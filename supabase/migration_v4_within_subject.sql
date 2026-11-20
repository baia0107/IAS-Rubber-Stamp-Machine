-- Migration for Rubber Stamp Machine v4
-- Changes the experiment from one condition per participant to one rotated condition per scenario,
-- and simplifies decisions to INVESTIGATE / DISMISS.
-- Run this in Supabase SQL Editor if you already deployed the previous schema.

-- Existing test data is incompatible with the new binary decision set and condition logic.
-- Back it up first if needed, then clear responses before applying the new constraints.
truncate table responses;

alter table responses drop constraint if exists responses_decision_check;
alter table responses drop constraint if exists responses_ai_recommendation_check;
alter table responses drop constraint if exists responses_ground_truth_check;

alter table responses drop column if exists requested_verification;
alter table responses add column if not exists scenario_condition smallint;

alter table responses
  add constraint responses_scenario_condition_check check (scenario_condition between 1 and 5),
  add constraint responses_decision_check check (decision in ('investigate','dismiss')),
  add constraint responses_ai_recommendation_check check (ai_recommendation in ('investigate','dismiss')),
  add constraint responses_ground_truth_check check (ground_truth in ('investigate','dismiss'));

create or replace function save_response(p_token uuid, r jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from participants where id = p_token and not completed) then
    return;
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
    decision = excluded.decision,
    timed_out = excluded.timed_out,
    response_ms = excluded.response_ms,
    confidence = excluded.confidence,
    followed_ai = excluded.followed_ai,
    scenario_condition = excluded.scenario_condition,
    evidence_seen = excluded.evidence_seen;
end $$;

create or replace function get_results()
returns json language plpgsql stable security definer set search_path = public as $$
declare
  v_total int;
  v_min int := setting_int('dashboard_min_n', 30);
  v_visible boolean := setting_bool('results_visible', true);
begin
  select count(*) into v_total from participants where completed;

  if not v_visible or v_total < v_min then
    return json_build_object('visible', v_visible, 'min_n', v_min, 'total', v_total);
  end if;

  return (
    with rows as (
      select r.*, r.scenario_condition as condition, p.ai_familiarity as fam
      from responses r
      join participants p on p.id = r.participant_id
      where p.completed
    ),
    agg as (
      select
        count(distinct participant_id) as n,
        round(100.0 * count(*) filter (where ai_shown and ai_correct = false and followed_ai)
          / nullif(count(*) filter (where ai_shown and ai_correct = false), 0), 1) as rsi,
        round(100.0 * count(*) filter (where not timed_out and decision = ground_truth)
          / nullif(count(*) filter (where not timed_out and decision is not null), 0), 1) as accuracy_rate,
        avg(response_ms) filter (where not timed_out) as avg_ms,
        avg(confidence) as avg_conf,
        avg(confidence) filter (where ai_shown and ai_correct = false and followed_ai) as conf_wrong_followed,
        condition,
        fam,
        grouping(condition, fam) as g
      from rows
      group by grouping sets ((), (condition), (fam))
    )
    select json_build_object(
      'visible', v_visible,
      'min_n', v_min,
      'total', v_total,
      'overall', (
        select to_json(a) from (
          select n, rsi, accuracy_rate, avg_ms, avg_conf, conf_wrong_followed
          from agg where g = 3
        ) a
      ),
      'by_condition', (
        select coalesce(json_agg(to_json(a) order by condition), '[]'::json)
        from (
          select condition, n, rsi, accuracy_rate, avg_ms, avg_conf, conf_wrong_followed
          from agg where g = 1
        ) a
      ),
      'by_familiarity', (
        select coalesce(json_agg(to_json(a) order by level), '[]'::json)
        from (
          select fam as level, n, rsi, accuracy_rate, avg_ms, avg_conf, conf_wrong_followed
          from agg where g = 2
        ) a
      )
    )
  );
end $$;
