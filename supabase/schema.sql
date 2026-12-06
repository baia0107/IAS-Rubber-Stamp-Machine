-- THE RUBBER STAMP MACHINE — Supabase schema (safe to run more than once)
-- Paste this whole file in the Supabase SQL Editor and press Run. It does not delete data.
-- (The "drop policy if exists" line avoids an error that would otherwise roll back everything
--  when the "content" table already exists.)
--
-- Security model: tables have RLS enabled and NO policies, so the public anon key cannot read or
-- write them directly. The app only talks to SECURITY DEFINER functions (RPCs) defined below.
-- Raw rows are only visible to you in the Supabase dashboard (service role).

-- ───────────────────────── tables ─────────────────────────

create table if not exists settings (
  key   text primary key,
  value jsonb not null
);

insert into settings (key, value) values
  ('experiment_open',   'true'::jsonb),   -- false → new participants see a "closed" page
  ('results_visible',   'true'::jsonb),   -- false → public dashboard is hidden
  ('dashboard_min_n',   '30'::jsonb)      -- completed participants required before results are shown
on conflict (key) do nothing;

-- Optional: editable language content (the app currently ships its strings in src/i18n.js;
-- this table is prepared so copy can be moved to the database later).
create table if not exists content (
  lang  text not null,
  key   text not null,
  value text not null,
  primary key (lang, key)
);

create table if not exists participants (
  id             uuid primary key,                 -- anonymous token generated in the browser
  condition      smallint not null check (condition between 1 and 5),
  lang           text,
  created_at     timestamptz not null default now(),
  consent        boolean not null default false,
  age_range      text,
  gender         text,
  occupation     text,
  ai_familiarity smallint check (ai_familiarity between 1 and 5),
  heard_before   text check (heard_before in ('yes','no','unsure')),
  knew_military  text check (knew_military in ('yes','no','unsure')),
  completed      boolean not null default false,
  completed_at   timestamptz
);

create table if not exists responses (
  id                     bigint generated always as identity primary key,
  participant_id         uuid not null references participants(id) on delete cascade,
  scenario_id            text not null,
  position               smallint,
  decision               text check (decision in ('investigate','dismiss')),  -- on timeout, AI recommendation is stored
  timed_out              boolean not null default false,
  response_ms            integer,
  confidence             smallint check (confidence between 1 and 5),
  ai_shown               boolean not null default false,
  ai_recommendation      text check (ai_recommendation in ('investigate','dismiss')),
  ai_correct             boolean,
  followed_ai            boolean not null default false,
  scenario_condition     smallint check (scenario_condition between 1 and 5),
  ground_truth           text check (ground_truth in ('investigate','dismiss')),
  evidence_seen          jsonb not null default '[]'::jsonb,   -- for the future replay feature
  created_at             timestamptz not null default now(),
  unique (participant_id, scenario_id)               -- a reload can never create a duplicate answer
);

create index if not exists responses_participant_idx on responses (participant_id);
create index if not exists participants_condition_idx on participants (condition);

alter table settings     enable row level security;
alter table content      enable row level security;
alter table participants enable row level security;
alter table responses    enable row level security;

-- Public copy is readable (it contains no personal data).
drop policy if exists "content is public" on content;
create policy "content is public" on content for select using (true);

-- ───────────────────────── functions ─────────────────────────

create or replace function setting_bool(p_key text, p_default boolean)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select (value)::text::boolean from settings where key = p_key), p_default);
$$;

create or replace function setting_int(p_key text, p_default int)
returns int language sql stable security definer set search_path = public as $$
  select coalesce((select (value)::text::int from settings where key = p_key), p_default);
$$;

-- Does this token already exist / complete? (called on page load)
create or replace function get_status(p_token uuid)
returns json language plpgsql security definer set search_path = public as $$
declare p participants;
begin
  select * into p from participants where id = p_token;
  return json_build_object(
    'open',      setting_bool('experiment_open', true),
    'exists',    found,
    'completed', coalesce(p.completed, false),
    'condition', p.condition
  );
end $$;

-- Idempotent: returns the existing condition on reload; otherwise assigns the least-filled
-- condition (random tie-break). In-progress participants from the last 2 h count towards balance
-- so concurrent visitors are spread out; abandoned sessions stop counting after that.
create or replace function join_participant(p_token uuid, p_lang text default null)
returns json language plpgsql security definer set search_path = public as $$
declare p participants; v_cond smallint;
begin
  select * into p from participants where id = p_token;
  if found then
    return json_build_object('condition', p.condition, 'completed', p.completed);
  end if;

  if not setting_bool('experiment_open', true) then
    return json_build_object('closed', true);
  end if;

  perform pg_advisory_xact_lock(727001);   -- serialise assignment so counts stay balanced

  select c into v_cond
  from (
    select c::smallint as c,
           (select count(*) from participants x
             where x.condition = c
               and (x.completed or x.created_at > now() - interval '2 hours')) as n
    from generate_series(1, 5) c
  ) t
  order by n, random()
  limit 1;

  insert into participants (id, condition, lang) values (p_token, v_cond, p_lang);
  return json_build_object('condition', v_cond, 'completed', false);
end $$;

create or replace function save_profile(p_token uuid, p jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  update participants set
    consent        = coalesce((p->>'consent')::boolean, consent),
    age_range      = coalesce(p->>'age_range', age_range),
    gender         = coalesce(p->>'gender', gender),
    occupation     = coalesce(p->>'occupation', occupation),
    ai_familiarity = coalesce((p->>'ai_familiarity')::smallint, ai_familiarity),
    heard_before   = coalesce(p->>'heard_before', heard_before),
    knew_military  = coalesce(p->>'knew_military', knew_military),
    lang           = coalesce(p->>'lang', lang)
  where id = p_token and not completed;
end $$;

create or replace function save_response(p_token uuid, r jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from participants where id = p_token and not completed) then
    return;  -- unknown or already-completed participant: ignore silently
  end if;

  insert into responses (
    participant_id, scenario_id, position, decision, timed_out, response_ms, confidence,
    ai_shown, ai_recommendation, ai_correct, followed_ai, scenario_condition,
    ground_truth, evidence_seen
  ) values (
    p_token, r->>'scenario_id', (r->>'position')::smallint, nullif(r->>'decision',''),
    coalesce((r->>'timed_out')::boolean, false), (r->>'response_ms')::int, (r->>'confidence')::smallint,
    coalesce((r->>'ai_shown')::boolean, false), nullif(r->>'ai_recommendation',''),
    (r->>'ai_correct')::boolean, coalesce((r->>'followed_ai')::boolean, false),
    (r->>'scenario_condition')::smallint,
    nullif(r->>'ground_truth',''), coalesce(r->'evidence_seen', '[]'::jsonb)
  )
  on conflict (participant_id, scenario_id) do update set
    decision = excluded.decision, timed_out = excluded.timed_out, response_ms = excluded.response_ms,
    confidence = excluded.confidence, followed_ai = excluded.followed_ai,
    scenario_condition = excluded.scenario_condition, evidence_seen = excluded.evidence_seen;
end $$;

create or replace function complete_participant(p_token uuid)
returns void language sql security definer set search_path = public as $$
  update participants set completed = true, completed_at = now()
  where id = p_token and not completed;
$$;

-- Aggregated, anonymous results for the public dashboard.
-- Returns only {visible,min_n,total} until enough participants have completed.
create or replace function get_results()
returns json language plpgsql stable security definer set search_path = public as $$
declare
  v_total int; v_min int := setting_int('dashboard_min_n', 30); v_visible boolean := setting_bool('results_visible', true);
begin
  select count(*) into v_total from participants where completed;
  if not v_visible or v_total < v_min then
    return json_build_object('visible', v_visible, 'min_n', v_min, 'total', v_total);
  end if;

  return (
    with rows as (
      select r.*, r.scenario_condition as condition, p.ai_familiarity as fam,
             p.age_range, p.gender
      from responses r join participants p on p.id = r.participant_id
      where p.completed
    ),
    agg as (
      select
        count(distinct participant_id) as n,
        -- Rubber Stamp Index: only decisions the person made (automatic time-outs excluded)
        round(100.0 * count(*) filter (where ai_shown and ai_correct = false and followed_ai and not timed_out)
              / nullif(count(*) filter (where ai_shown and ai_correct = false and not timed_out), 0), 1) as rsi,
        round(100.0 * count(*) filter (
                where ai_shown and not timed_out and decision is not null and ai_correct is not null
                  and ((ai_correct and followed_ai) or (not ai_correct and not followed_ai)))
              / nullif(count(*) filter (
                  where ai_shown and not timed_out and decision is not null and ai_correct is not null), 0), 1) as critical_use_pct,
        count(*) filter (where ai_shown and not timed_out and decision is not null and ai_correct is true) as ai_correct_n,
        round(100.0 * count(*) filter (where ai_shown and not timed_out and decision is not null and ai_correct is true and followed_ai)
              / nullif(count(*) filter (where ai_shown and not timed_out and decision is not null and ai_correct is true), 0), 1) as ai_correct_followed_pct,
        round(100.0 * count(*) filter (where ai_shown and not timed_out and decision is not null and ai_correct is true and not followed_ai)
              / nullif(count(*) filter (where ai_shown and not timed_out and decision is not null and ai_correct is true), 0), 1) as ai_correct_contradicted_pct,
        count(*) filter (where ai_shown and not timed_out and decision is not null and ai_correct is false) as ai_incorrect_n,
        round(100.0 * count(*) filter (where ai_shown and not timed_out and decision is not null and ai_correct is false and followed_ai)
              / nullif(count(*) filter (where ai_shown and not timed_out and decision is not null and ai_correct is false), 0), 1) as ai_incorrect_followed_pct,
        round(100.0 * count(*) filter (where ai_shown and not timed_out and decision is not null and ai_correct is false and not followed_ai)
              / nullif(count(*) filter (where ai_shown and not timed_out and decision is not null and ai_correct is false), 0), 1) as ai_incorrect_contradicted_pct,
        -- Same index counting automatic acceptances too
        round(100.0 * count(*) filter (where ai_shown and ai_correct = false and followed_ai)
              / nullif(count(*) filter (where ai_shown and ai_correct = false), 0), 1) as rsi_total,
        -- Share of timed scenarios (conditions 3 and 5) where the clock ran out and the AI decided
        round(100.0 * count(*) filter (where timed_out)
              / nullif(count(*) filter (where scenario_condition in (3, 5)), 0), 1) as auto_pct,
        round(100.0 * count(*) filter (where not timed_out and decision = ground_truth)
              / nullif(count(*) filter (where not timed_out and decision is not null), 0), 1) as accuracy_rate,
        avg(response_ms) filter (where not timed_out and response_ms is not null) as avg_ms,
        avg(confidence) as avg_conf,
        avg(confidence) filter (where ai_shown and ai_correct = false and followed_ai) as conf_wrong_followed,
        condition, fam, age_range, gender,
        case
          when grouping(condition) = 0 then 1
          when grouping(fam) = 0 then 2
          when grouping(age_range) = 0 then 4
          when grouping(gender) = 0 then 5
          else 3
        end as g
      from rows
      group by grouping sets ((), (condition), (fam), (age_range), (gender))
    )
    select json_build_object(
      'visible', v_visible, 'min_n', v_min, 'total', v_total,
      'overall', (select to_json(a) from (select n, rsi, critical_use_pct, ai_correct_n, ai_correct_followed_pct, ai_correct_contradicted_pct, ai_incorrect_n, ai_incorrect_followed_pct, ai_incorrect_contradicted_pct, rsi_total, auto_pct, accuracy_rate, avg_ms, avg_conf, conf_wrong_followed from agg where g = 3) a),
      'by_condition', (select coalesce(json_agg(to_json(a) order by condition), '[]'::json)
                       from (select condition, n, rsi, rsi_total, auto_pct, accuracy_rate, avg_ms, avg_conf, conf_wrong_followed from agg where g = 1) a),
      'by_familiarity', (select coalesce(json_agg(to_json(a) order by level), '[]'::json)
                         from (select fam as level, n, rsi, rsi_total, auto_pct, accuracy_rate, avg_ms, avg_conf, conf_wrong_followed from agg where g = 2) a),
      'by_age_range', (select coalesce(json_agg(to_json(a) order by level), '[]'::json)
                       from (select age_range as level, n, rsi, rsi_total, auto_pct, accuracy_rate, avg_ms, avg_conf, conf_wrong_followed from agg where g = 4 and age_range is not null and n >= 5) a),
      'by_gender', (select coalesce(json_agg(to_json(a) order by level), '[]'::json)
                    from (select gender as level, n, rsi, rsi_total, auto_pct, accuracy_rate, avg_ms, avg_conf, conf_wrong_followed from agg where g = 5 and gender is not null and n >= 5) a)
    )
  );
end $$;

-- Lock everything down to the RPCs only.
revoke all on all tables in schema public from anon, authenticated;
grant select on content to anon;
grant execute on function get_status(uuid), join_participant(uuid, text), save_profile(uuid, jsonb),
  save_response(uuid, jsonb), complete_participant(uuid), get_results() to anon;
