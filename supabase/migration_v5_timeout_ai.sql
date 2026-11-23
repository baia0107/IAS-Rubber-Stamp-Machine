-- v5: timed scenarios apply the AI recommendation automatically when the timer reaches zero.
-- timed_out remains true so automatic decisions can be analysed separately, but decision/followed_ai are populated.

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
      select r.*, r.scenario_condition as condition, p.ai_familiarity as fam
      from responses r join participants p on p.id = r.participant_id
      where p.completed
    ),
    agg as (
      select
        count(distinct participant_id) as n,
        round(100.0 * count(*) filter (where ai_shown and ai_correct = false and followed_ai)
              / nullif(count(*) filter (where ai_shown and ai_correct = false), 0), 1) as rsi,
        round(100.0 * count(*) filter (where decision = ground_truth)
              / nullif(count(*) filter (where decision is not null), 0), 1) as accuracy_rate,
        avg(response_ms) filter (where response_ms is not null) as avg_ms,
        avg(confidence) as avg_conf,
        avg(confidence) filter (where ai_shown and ai_correct = false and followed_ai) as conf_wrong_followed,
        condition, fam,
        grouping(condition, fam) as g
      from rows
      group by grouping sets ((), (condition), (fam))
    )
    select json_build_object(
      'visible', v_visible, 'min_n', v_min, 'total', v_total,
      'overall', (select to_json(a) from (select n, rsi, accuracy_rate, avg_ms, avg_conf, conf_wrong_followed from agg where g = 3) a),
      'by_condition', (select coalesce(json_agg(to_json(a) order by condition), '[]'::json)
                       from (select condition, n, rsi, accuracy_rate, avg_ms, avg_conf, conf_wrong_followed from agg where g = 1) a),
      'by_familiarity', (select coalesce(json_agg(to_json(a) order by level), '[]'::json)
                         from (select fam as level, n, rsi, accuracy_rate, avg_ms, avg_conf, conf_wrong_followed from agg where g = 2) a)
    )
  );
end $$;
