-- THE RUBBER STAMP MACHINE — Live Classroom Mode ("Kahoot-style") Schema
-- Safe to run more than once in the Supabase SQL Editor.
-- Does NOT touch your existing `participants`, `responses`, or `settings` tables.
--
-- Security model: RLS enabled with NO direct table policies for anon/authenticated.
-- All reads and writes go through SECURITY DEFINER RPC functions below.

create table if not exists live_sessions (
  code             text primary key,
  host_secret      uuid not null,
  status           text not null default 'lobby' check (status in ('lobby','active','reveal','summary')),
  scenario_id      text not null default 's2',
  round_num        int not null default 0,
  condition_mode   text not null default 'split3' check (condition_mode in ('split3','split2','same')),
  fixed_condition  smallint not null default 2 check (fixed_condition in (1,2,4)),
  time_limit_ms    int not null default 20000,
  round_started_at timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create table if not exists live_players (
  session_code text not null references live_sessions(code) on delete cascade,
  player_id    uuid not null,
  slot         int not null,
  joined_at    timestamptz not null default now(),
  last_seen    timestamptz not null default now(),
  primary key (session_code, player_id)
);

create table if not exists live_votes (
  id           bigint generated always as identity primary key,
  session_code text not null references live_sessions(code) on delete cascade,
  round_num    int not null,
  player_id    uuid not null,
  scenario_id  text not null,
  condition    smallint not null check (condition between 1 and 5),
  decision     text check (decision in ('investigate','dismiss')),
  timed_out    boolean not null default false,
  response_ms  int,
  ai_shown     boolean not null default false,
  ai_correct   boolean,
  followed_ai  boolean not null default false,
  ground_truth text check (ground_truth in ('investigate','dismiss')),
  created_at   timestamptz not null default now(),
  unique (session_code, round_num, player_id)
);

create index if not exists live_votes_session_round_idx on live_votes (session_code, round_num);
create index if not exists live_players_session_idx on live_players (session_code);

alter table live_sessions enable row level security;
alter table live_players  enable row level security;
alter table live_votes    enable row level security;

-- ───────────────────────── RPC functions ─────────────────────────

create or replace function live_create_session(
  p_code text,
  p_host_secret uuid,
  p_scenario_id text default 's2',
  p_condition_mode text default 'split3',
  p_fixed_condition smallint default 2,
  p_time_limit_ms int default 20000
)
returns json language plpgsql security definer set search_path = public as $$
declare
  v_code text := upper(trim(p_code));
begin
  insert into live_sessions (
    code, host_secret, status, scenario_id, round_num,
    condition_mode, fixed_condition, time_limit_ms
  ) values (
    v_code, p_host_secret, 'lobby', coalesce(p_scenario_id, 's2'), 0,
    coalesce(p_condition_mode, 'split3'), coalesce(p_fixed_condition, 2), coalesce(p_time_limit_ms, 20000)
  );

  return json_build_object(
    'ok', true,
    'code', v_code,
    'server_now_ms', (extract(epoch from now()) * 1000)::bigint
  );
exception
  when unique_violation then
    return json_build_object('ok', false, 'error', 'code_exists');
end $$;

create or replace function live_join_session(
  p_code text,
  p_player_id uuid
)
returns json language plpgsql security definer set search_path = public as $$
declare
  v_code text := upper(trim(p_code));
  v_slot int;
begin
  if not exists (select 1 from live_sessions where code = v_code) then
    return json_build_object('ok', false, 'error', 'not_found');
  end if;

  select slot into v_slot
  from live_players
  where session_code = v_code and player_id = p_player_id;

  if found then
    update live_players set last_seen = now()
    where session_code = v_code and player_id = p_player_id;
  else
    perform pg_advisory_xact_lock(727002);
    select coalesce(max(slot) + 1, 0) into v_slot
    from live_players
    where session_code = v_code;

    insert into live_players (session_code, player_id, slot)
    values (v_code, p_player_id, v_slot)
    on conflict (session_code, player_id) do update set last_seen = now();
  end if;

  return json_build_object(
    'ok', true,
    'code', v_code,
    'slot', v_slot,
    'server_now_ms', (extract(epoch from now()) * 1000)::bigint
  );
end $$;

create or replace function live_host_update(
  p_code text,
  p_host_secret uuid,
  p_action text,
  p_scenario_id text default null,
  p_condition_mode text default null,
  p_fixed_condition smallint default null,
  p_time_limit_ms int default null
)
returns json language plpgsql security definer set search_path = public as $$
declare
  v_code text := upper(trim(p_code));
  v_sess live_sessions;
begin
  select * into v_sess
  from live_sessions
  where code = v_code and host_secret = p_host_secret;

  if not found then
    return json_build_object('ok', false, 'error', 'unauthorized');
  end if;

  if p_action = 'config' then
    update live_sessions set
      scenario_id     = coalesce(p_scenario_id, scenario_id),
      condition_mode  = coalesce(p_condition_mode, condition_mode),
      fixed_condition = coalesce(p_fixed_condition, fixed_condition),
      time_limit_ms   = coalesce(p_time_limit_ms, time_limit_ms),
      updated_at      = now()
    where code = v_code;
  elsif p_action = 'start' then
    update live_sessions set
      scenario_id      = coalesce(p_scenario_id, scenario_id),
      condition_mode   = coalesce(p_condition_mode, condition_mode),
      fixed_condition  = coalesce(p_fixed_condition, fixed_condition),
      time_limit_ms    = coalesce(p_time_limit_ms, time_limit_ms),
      status           = 'active',
      round_num        = round_num + 1,
      -- 2-second lead-in lets all polling phones receive 'active' before t=0 begins
      round_started_at = now() + interval '2 seconds',
      updated_at       = now()
    where code = v_code;
  elsif p_action = 'reveal' then
    update live_sessions set
      status     = 'reveal',
      updated_at = now()
    where code = v_code;
  elsif p_action = 'lobby' then
    update live_sessions set
      scenario_id     = coalesce(p_scenario_id, scenario_id),
      condition_mode  = coalesce(p_condition_mode, condition_mode),
      fixed_condition = coalesce(p_fixed_condition, fixed_condition),
      time_limit_ms   = coalesce(p_time_limit_ms, time_limit_ms),
      status          = 'lobby',
      updated_at      = now()
    where code = v_code;
  elsif p_action = 'summary' then
    update live_sessions set
      status     = 'summary',
      updated_at = now()
    where code = v_code;
  else
    return json_build_object('ok', false, 'error', 'invalid_action');
  end if;

  return json_build_object(
    'ok', true,
    'server_now_ms', (extract(epoch from now()) * 1000)::bigint
  );
end $$;

create or replace function live_submit_vote(
  p_code text,
  p_round_num int,
  p_player_id uuid,
  p_vote jsonb
)
returns json language plpgsql security definer set search_path = public as $$
declare
  v_code text := upper(trim(p_code));
  v_sess live_sessions;
begin
  select * into v_sess from live_sessions where code = v_code;
  if not found then
    return json_build_object('ok', false, 'error', 'not_found');
  end if;

  if v_sess.round_num <> p_round_num or v_sess.status not in ('active', 'reveal') then
    return json_build_object('ok', false, 'error', 'round_closed');
  end if;

  insert into live_votes (
    session_code, round_num, player_id, scenario_id, condition,
    decision, timed_out, response_ms, ai_shown, ai_correct, followed_ai, ground_truth
  ) values (
    v_code,
    p_round_num,
    p_player_id,
    p_vote->>'scenario_id',
    (p_vote->>'condition')::smallint,
    nullif(p_vote->>'decision', ''),
    coalesce((p_vote->>'timed_out')::boolean, false),
    (p_vote->>'response_ms')::int,
    coalesce((p_vote->>'ai_shown')::boolean, false),
    (p_vote->>'ai_correct')::boolean,
    coalesce((p_vote->>'followed_ai')::boolean, false),
    nullif(p_vote->>'ground_truth', '')
  )
  on conflict (session_code, round_num, player_id) do nothing;

  update live_players set last_seen = now()
  where session_code = v_code and player_id = p_player_id;

  return json_build_object('ok', true);
end $$;

create or replace function live_get_state(
  p_code text,
  p_player_id uuid default null,
  p_host_secret uuid default null
)
returns json language plpgsql security definer set search_path = public as $$
declare
  v_code text := upper(trim(p_code));
  v_sess live_sessions;
  v_is_host boolean := false;
  v_slot int := null;
  v_player_count int := 0;
  v_active_players int := 0;
  v_round_vote_count int := 0;
  v_my_vote json := null;
  v_my_votes json := '[]'::json;
  v_round_votes json := '[]'::json;
  v_all_votes json := '[]'::json;
  v_played_scenarios json := '[]'::json;
begin
  select * into v_sess from live_sessions where code = v_code;
  if not found then
    return json_build_object('exists', false);
  end if;

  v_is_host := (p_host_secret is not null and p_host_secret = v_sess.host_secret);

  if p_player_id is not null then
    select slot into v_slot
    from live_players
    where session_code = v_code and player_id = p_player_id;

    if found then
      update live_players set last_seen = now()
      where session_code = v_code and player_id = p_player_id;
    end if;

    select to_json(v) into v_my_vote
    from (
      select round_num, scenario_id, condition, decision, timed_out,
             response_ms, ai_shown, ai_correct, followed_ai, ground_truth
      from live_votes
      where session_code = v_code and player_id = p_player_id and round_num = v_sess.round_num
      limit 1
    ) v;

    select coalesce(json_agg(to_json(v) order by v.round_num), '[]'::json) into v_my_votes
    from (
      select round_num, scenario_id, condition, decision, timed_out,
             response_ms, ai_shown, ai_correct, followed_ai, ground_truth
      from live_votes
      where session_code = v_code and player_id = p_player_id
    ) v;
  end if;

  select count(*), count(*) filter (where last_seen > now() - interval '90 seconds')
  into v_player_count, v_active_players
  from live_players
  where session_code = v_code;

  select count(*) into v_round_vote_count
  from live_votes
  where session_code = v_code and round_num = v_sess.round_num;

  select coalesce(json_agg(distinct scenario_id), '[]'::json) into v_played_scenarios
  from live_votes
  where session_code = v_code;

  -- Only expose anonymized round breakdown once revealed/summary (or to host)
  if v_sess.status in ('reveal', 'summary') or v_is_host then
    select coalesce(json_agg(to_json(v)), '[]'::json) into v_round_votes
    from (
      select condition, decision, timed_out, response_ms,
             ai_shown, ai_correct, followed_ai, ground_truth
      from live_votes
      where session_code = v_code and round_num = v_sess.round_num
    ) v;
  end if;

  if v_sess.status = 'summary' or v_is_host then
    select coalesce(json_agg(to_json(v) order by v.round_num), '[]'::json) into v_all_votes
    from (
      select round_num, scenario_id, condition, decision, timed_out,
             response_ms, ai_shown, ai_correct, followed_ai, ground_truth
      from live_votes
      where session_code = v_code
    ) v;
  end if;

  return json_build_object(
    'exists', true,
    'server_now_ms', (extract(epoch from now()) * 1000)::bigint,
    'is_host', v_is_host,
    'player_slot', v_slot,
    'player_count', v_player_count,
    'active_player_count', v_active_players,
    'round_vote_count', v_round_vote_count,
    'played_scenarios', v_played_scenarios,
    'my_vote', v_my_vote,
    'my_votes', v_my_votes,
    'round_votes', v_round_votes,
    'all_votes', v_all_votes,
    'session', json_build_object(
      'code', v_sess.code,
      'status', v_sess.status,
      'scenario_id', v_sess.scenario_id,
      'round_num', v_sess.round_num,
      'condition_mode', v_sess.condition_mode,
      'fixed_condition', v_sess.fixed_condition,
      'time_limit_ms', v_sess.time_limit_ms,
      'round_started_at_ms', case
        when v_sess.round_started_at is not null
        then (extract(epoch from v_sess.round_started_at) * 1000)::bigint
        else null
      end
    )
  );
end $$;

create or replace function live_delete_session(
  p_code text,
  p_host_secret uuid
)
returns json language plpgsql security definer set search_path = public as $$
declare
  v_code text := upper(trim(p_code));
  v_deleted int := 0;
begin
  -- Deletes ONLY this live classroom room (+ cascading live_players / live_votes).
  -- Never touches the main research tables (participants / responses).
  delete from live_sessions
  where code = v_code and host_secret = p_host_secret;
  get diagnostics v_deleted = row_count;

  if v_deleted = 0 then
    return json_build_object('ok', false, 'error', 'unauthorized');
  end if;
  return json_build_object('ok', true);
end $$;

-- Lock down direct table access and grant RPC execution to anon
revoke all on live_sessions, live_players, live_votes from anon, authenticated;
grant execute on function
  live_create_session(text, uuid, text, text, smallint, int),
  live_join_session(text, uuid),
  live_host_update(text, uuid, text, text, text, smallint, int),
  live_submit_vote(text, int, uuid, jsonb),
  live_get_state(text, uuid, uuid),
  live_delete_session(text, uuid)
to anon;
