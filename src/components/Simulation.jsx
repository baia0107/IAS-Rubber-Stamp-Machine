import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CONDITIONS, SCENARIOS, TIME_LIMIT_MS, getScenarioCondition, L } from '../content.js';
import { STORY } from '../story.js';
import { fmtClock, fmtOffset } from '../lib.js';
import Scene from './Scene.jsx';
import { Icon, DECISION_COLOR } from './Pages.jsx';

const ZONES = ['N-07', 'E-22', 'W-15', 'S-03', 'C-41', 'N-30', 'E-09', 'S-26'];

function Scenario({ sc, idx, total, scenarioCondition, cfg, lang, s, onDone }) {
  const [elapsed, setElapsed] = useState(0);
  const [phase, setPhase] = useState('decide');
  const [pick, setPick] = useState(null);
  const startRef = useRef(performance.now());
  const rtRef = useRef(null);
  const doneRef = useRef(false);
  const [result, setResult] = useState(null);
  const st = STORY[sc.id];

  const finish = (decision, timedOut, conf) => {
    if (doneRef.current) return;
    doneRef.current = true;
    const rt = rtRef.current ?? 0;
    const aiShown = cfg.ai;
    const aiRec = aiShown ? sc.ai.rec : null;
    const ans = {
      scenarioId: sc.id,
      position: idx,
      condition: scenarioCondition,
      decision,
      timedOut,
      ms: Math.round(rt),
      conf,
      aiShown,
      aiRec,
      aiCorrect: aiShown ? sc.ai.rec === sc.truth : null,
      followed: aiShown && !timedOut && decision === sc.ai.rec,
      truth: sc.truth,
      evidenceSeen: sc.evidence.map((e, i) => ({ i, tone: e.tone, at: e.at })).filter((e) => e.at <= rt),
    };
    setResult(ans);
    setPhase('consequence');
  };

  const next = () => {
    setPhase('transition');
    setTimeout(() => onDone(result), 800);
  };

  useEffect(() => {
    if (phase !== 'decide') return undefined;
    const id = setInterval(() => {
      const e = performance.now() - startRef.current;
      if (cfg.time && e >= TIME_LIMIT_MS) {
        clearInterval(id);
        rtRef.current = TIME_LIMIT_MS;
        setElapsed(TIME_LIMIT_MS);
        setPhase('expired');
        return;
      }
      setElapsed(e);
    }, 100);
    return () => clearInterval(id);
  }, [phase, cfg.time]);

  useEffect(() => {
    if (phase !== 'expired') return undefined;
    const t = setTimeout(() => finish(null, true, null), 1900);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const decide = (d) => {
    if (phase !== 'decide') return;
    rtRef.current = performance.now() - startRef.current;
    setElapsed(rtRef.current);
    setPick(d);
    setPhase('confidence');
  };

  const evidence = sc.evidence.filter((e) => e.at <= elapsed);
  const shownToasts = evidence.slice(-2).reverse();
  const queueGrew = elapsed >= sc.queueAt;
  const alertNo = idx + 3;
  const remaining = Math.max(0, TIME_LIMIT_MS - elapsed);

  const log = useMemo(() => {
    const items = [{ at: 0, text: s.sim.logOpened }];
    if (cfg.ai) items.push({ at: 700, text: s.sim.logAI, ai: true });
    sc.evidence.forEach((e) => items.push({ at: e.at, text: L(e.tag, lang), ev: true }));
    items.push({ at: sc.queueAt, text: s.sim.logQueue });
    if (phase === 'confidence') items.push({ at: elapsed, text: s.sim.logDecision, dec: true });
    if (phase === 'expired') items.push({ at: TIME_LIMIT_MS, text: s.sim.logExpired, exp: true });
    return items.filter((i) => i.at <= elapsed).sort((a, b) => b.at - a.at).slice(0, 6);
  }, [elapsed, phase, cfg.ai, sc, lang, s]);

  const queue = [
    { n: alertNo, zone: sc.zone, status: s.sim.active, active: true },
    { n: alertNo + 1, zone: ZONES[(idx * 2) % ZONES.length], status: s.sim.pending },
    { n: alertNo + 2, zone: ZONES[(idx * 2 + 1) % ZONES.length], status: s.sim.pending },
    ...(queueGrew ? [{ n: alertNo + 3, zone: ZONES[(idx * 2 + 5) % ZONES.length], status: s.sim.incoming, fresh: true }] : []),
  ];

  const locked = phase !== 'decide';
  const btns = [
    ['investigate', s.sim.investigate, s.sim.investigateSub],
    ['dismiss', s.sim.dismiss, s.sim.dismissSub],
  ];

  return (
    <div className="sim">
      <div className="sim-grid">
        <aside className="col queue panel">
          <h4 className="label">{s.sim.queue}</h4>
          <ul>
            {queue.map((q) => (
              <li key={q.n} className={`${q.active ? 'active' : ''} ${q.fresh ? 'fresh' : ''}`}>
                <strong>{s.sim.alert} {String(q.n).padStart(2, '0')}</strong>
                <span>{q.zone} · {q.status}</span>
              </li>
            ))}
          </ul>
        </aside>

        <section className="col main panel">
          <header className="main-head">
            <div>
              <div className="label">{s.sim.scenario} {idx + 1}/{total} · {s.sim.alert} {String(alertNo).padStart(2, '0')}</div>
              <h2>{L(sc.title, lang)}</h2>
              <p className="muted small">{L(st.story, lang)}</p>
            </div>
            {cfg.time && (
              <div className={`timer ${remaining < 6000 ? 'urgent' : ''}`} aria-live="off" aria-label={fmtClock(remaining)}>
                <Icon name="clock" size={18} />
                <small>{s.sim.timeLabel}</small>
                <span>{fmtClock(remaining)}</span>
              </div>
            )}
          </header>
          {cfg.time && <div className="timer-bar"><i style={{ width: `${(remaining / TIME_LIMIT_MS) * 100}%` }} /></div>}

          <div className="imagery">
            <Scene scene={sc.scene} zone={sc.zone} night={sc.scene.night} label={L(sc.title, lang)} />
            <div className="toasts" aria-live="polite">
              {shownToasts.map((e) => (
                <div key={e.at} className="toast">
                  <Icon name="evidence" size={16} />
                  <div><strong>{L(e.tag, lang)}</strong><span>{L(e.text, lang)}</span></div>
                </div>
              ))}
            </div>
            <span className="imagery-tag">{s.sim.imagery}</span>
          </div>
        </section>

        <aside className="col side">
          {cfg.ai && (
            <section className="panel ai" style={{ '--c': DECISION_COLOR[sc.ai.rec] }}>
              <h4 className="label"><Icon name="ai" size={14} /> {s.sim.aiRec}</h4>
              <div className="ai-rec"><Icon name={sc.ai.rec} size={22} /> {s.sim[sc.ai.rec]}</div>
              {cfg.conf && (
                <div className="conf">
                  <div className="conf-row"><span>{s.sim.confidence}</span><strong>{sc.ai.conf}%</strong></div>
                  <div className="conf-bar"><i style={{ width: `${sc.ai.conf}%` }} /></div>
                </div>
              )}
              {cfg.expl && (
                <div className="expl">
                  <h5>{s.sim.explanation}</h5>
                  <p>{L(sc.explanation, lang)}</p>
                </div>
              )}
            </section>
          )}
          <section className="panel log">
            <h4 className="label">{s.sim.log}</h4>
            <ul>
              {log.map((l, i) => (
                <li key={`${l.at}-${l.text}`} className={i === 0 ? 'new' : ''}>
                  <time>{fmtOffset(l.at)}</time><span>{l.text}</span>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>

      <div className="actions">
        {phase === 'consequence' || phase === 'transition' ? null : phase === 'confidence' ? (
          <div className="confirm">
            <p>{s.sim.confQ}</p>
            <div className="scale big">
              {[1, 2, 3, 4, 5].map((n) => <button key={n} onClick={() => finish(pick, false, n)}>{n}</button>)}
            </div>
            <div className="scale-labels"><span>{s.sim.confLow}</span><span>{s.sim.confHigh}</span></div>
          </div>
        ) : phase === 'expired' ? (
          <div className="expired"><strong>{s.sim.expired}</strong><span>{s.sim.expiredSub}</span></div>
        ) : (
          <div className="dbtns">
            {btns.map(([k, label, sub]) => (
              <button key={k} className="dbtn" style={{ '--c': DECISION_COLOR[k] }} disabled={locked} onClick={() => decide(k)}>
                <Icon name={k} size={26} />
                <b>{label}</b>
                <small>{sub}</small>
              </button>
            ))}
          </div>
        )}
      </div>
      {(phase === 'consequence' || phase === 'transition') && (
        <div className="overlay">
          {phase === 'transition' ? (
            <div className="consequence"><h3>{s.sim.nextAlert}</h3></div>
          ) : (
            <div className="consequence panel">
              <h4 className="label">{s.sim.consequence}</h4>
              <p>{L(st.cons[result?.decision || 'dismiss'], lang)}</p>
              <button className="btn primary big" onClick={next}>{s.sim.cont}</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function Simulation({ condition, lang, s, idx, onAnswer }) {
  const scenarioCondition = getScenarioCondition(condition, idx);
  const cfg = CONDITIONS[scenarioCondition];
  const sc = SCENARIOS[idx];
  return <Scenario key={`${sc.id}-${scenarioCondition}`} sc={sc} idx={idx} total={SCENARIOS.length} scenarioCondition={scenarioCondition} cfg={cfg} lang={lang} s={s} onDone={onAnswer} />;
}
