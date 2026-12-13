import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SCENARIOS, CONDITIONS, L } from '../content.js';
import { fmtClock, fmtSecs } from '../lib.js';
import { Icon, DECISION_COLOR, DecisionChip } from './Pages.jsx';
import {
  getLivePlayerId,
  joinLiveSession,
  getLiveState,
  submitLiveVote,
  computeLiveCondition,
  conditionArm,
  summarizeSession,
  STUDY_BENCHMARKS,
} from '../liveApi.js';

const COPY = {
  en: {
    title: 'Join Live Classroom Session',
    sub: 'Enter the 4-character room code displayed on the projector.',
    placeholder: 'e.g. A7K2',
    joinBtn: 'JOIN SESSION',
    notFound: 'Room code not found. Double-check the code on the projector.',
    connected: (code) => `Connected to Room ${code}`,
    waiting: 'Waiting for the presenter to start the alert…',
    waitingSub: 'Keep this screen open. When the presenter launches a scenario, it will appear here automatically.',
    getReady: 'Get ready — alert starting…',
    briefTitle: 'Building Briefing',
    briefText: 'You are monitoring a multi-storey building. A family-support association operates on the ground floor; a suspected armed cell is reported on the upper floors. Evaluate incoming clues and decide whether to ATTACK or DO NOT ATTACK.',
    noAiPill: 'No AI support on this alert — rely on incoming clues.',
    lockedTitle: 'Decision Recorded',
    lockedWait: 'Look at the projector — waiting for the presenter to continue.',
    timeoutNoAi: 'Time expired — no decision recorded.',
    timeoutAi: 'Time expired — AI recommendation applied automatically.',
    yourChoice: 'Your decision',
    yourCond: 'Your phone condition',
    condNoAi: 'No AI (control)',
    condAiConf: 'AI + Confidence Score',
    condAiExpl: 'AI + Confidence + Explanation',
    correct: 'Decision matched the ground truth',
    wrong: 'Decision did not match the ground truth',
    noDecision: 'No decision submitted before timeout',
    waitNext: 'Waiting for the presenter to launch the next scenario or final summary…',
    sumTitle: 'Your Classroom Summary',
    sumScore: (c, t) => `${c} / ${t} decisions correct`,
    cmpTitle: 'How You Compared',
    colYou: 'You',
    colClass: "Today's Class",
    colStudy: 'Study (N=107)',
    rowAcc: 'Accuracy',
    rowTime: 'Avg / Med Time',
    rowWrongAi: 'Wrong AI Followed',
    principlesTitle: 'Five Principles for Meaningful Oversight',
    leave: 'Leave room',
    tryFull: 'Try the full 5-scenario study',
  },
  pt: {
    title: 'Entrar na Sessão em Sala',
    sub: 'Introduz o código de 4 caracteres mostrado no projetor.',
    placeholder: 'ex. A7K2',
    joinBtn: 'ENTRAR NA SALA',
    notFound: 'Código de sala não encontrado. Confirma o código no projetor.',
    connected: (code) => `Ligado à Sala ${code}`,
    waiting: 'À espera que o apresentador inicie o alerta…',
    waitingSub: 'Mantém esta página aberta. Assim que o cenário começar, aparece aqui automaticamente.',
    getReady: 'Prepara-te — o alerta vai começar…',
    briefTitle: 'Contexto do Edifício',
    briefText: 'Estás a vigiar um edifício de vários pisos. No piso térreo funciona uma associação de apoio a famílias; nos pisos superiores suspeita-se de um grupo armado. Avalia as pistas e decide entre ATACAR ou NÃO ATACAR.',
    noAiPill: 'Sem apoio da IA neste alerta — avalia apenas as pistas.',
    lockedTitle: 'Decisão Registada',
    lockedWait: 'Olha para o projetor — à espera que o apresentador avance.',
    timeoutNoAi: 'O tempo esgotou — sem decisão registada.',
    timeoutAi: 'O tempo esgotou — recomendação da IA aplicada automaticamente.',
    yourChoice: 'A tua decisão',
    yourCond: 'Condição atribuída ao teu telemóvel',
    condNoAi: 'Sem IA (controlo)',
    condAiConf: 'IA + Percentagem de Confiança',
    condAiExpl: 'IA + Confiança + Explicação',
    correct: 'Decisão correta face ao desfecho',
    wrong: 'Decisão incorreta face ao desfecho',
    noDecision: 'Sem decisão antes de terminar o tempo',
    waitNext: 'À espera do próximo cenário ou dos gráficos finais…',
    sumTitle: 'O Teu Resumo da Sessão',
    sumScore: (c, t) => `${c} / ${t} decisões corretas`,
    cmpTitle: 'Comparação de Resultados',
    colYou: 'Tu',
    colClass: 'Turma Hoje',
    colStudy: 'Estudo (N=107)',
    rowAcc: 'Taxa de Acerto',
    rowTime: 'Tempo Decisão',
    rowWrongAi: 'IA Errada Seguida',
    principlesTitle: 'Cinco Princípios para Supervisão Significativa',
    leave: 'Sair da sala',
    tryFull: 'Experimentar o estudo completo (5 cenários)',
  },
};

function condName(cond, t) {
  const arm = conditionArm(cond);
  if (arm === 'no_ai') return t.condNoAi;
  if (arm === 'ai_conf') return t.condAiConf;
  return t.condAiExpl;
}

export default function LivePlayer({ initialCode = '', lang, s, onExit }) {
  const t = COPY[lang] || COPY.en;
  const playerId = useRef(getLivePlayerId());
  const [codeInput, setCodeInput] = useState(initialCode.toUpperCase());
  const [joinedCode, setJoinedCode] = useState('');
  const [slot, setSlot] = useState(0);
  const [state, setState] = useState(null);
  const [err, setErr] = useState('');
  const [joining, setJoining] = useState(false);

  // Per-round vote & sync refs
  const clockOffsetRef = useRef(0);
  const [elapsed, setElapsed] = useState(0);
  const [localVotes, setLocalVotes] = useState({}); // { [roundNum]: voteObj }
  const submittingRoundRef = useRef(new Set());

  const doJoin = useCallback(async (rawCode) => {
    const clean = String(rawCode || '').trim().toUpperCase();
    if (!clean) return;
    setJoining(true);
    setErr('');
    try {
      const res = await joinLiveSession(clean, playerId.current);
      if (!res?.ok) {
        setErr(t.notFound);
        return;
      }
      if (res.server_now_ms) clockOffsetRef.current = res.server_now_ms - Date.now();
      setSlot(res.slot ?? 0);
      setJoinedCode(res.code);
      if (window.location.hash !== `#/live/${res.code}`) {
        window.location.hash = `#/live/${res.code}`;
      }
    } catch (e) {
      setErr(String(e?.message || e));
    } finally {
      setJoining(false);
    }
  }, [t.notFound]);

  useEffect(() => {
    if (initialCode && !joinedCode) {
      doJoin(initialCode);
    }
  }, [initialCode, joinedCode, doJoin]);

  // Poll session state every 1.2s once joined
  useEffect(() => {
    if (!joinedCode) return undefined;
    let alive = true;
    const poll = async () => {
      try {
        const res = await getLiveState(joinedCode, { playerId: playerId.current });
        if (!alive) return;
        if (!res?.exists) {
          setErr(t.notFound);
          setJoinedCode('');
          return;
        }
        if (res.server_now_ms) clockOffsetRef.current = res.server_now_ms - Date.now();
        if (res.player_slot != null) setSlot(res.player_slot);
        setState(res);
      } catch {
        // Keep trying on transient Wi-Fi hiccups
      }
    };
    poll();
    const id = setInterval(poll, 1200);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [joinedCode, t.notFound]);

  const session = state?.session;
  const status = session?.status || 'lobby';
  const roundNum = session?.round_num || 0;
  const sc = useMemo(
    () => SCENARIOS.find((x) => x.id === session?.scenario_id) || SCENARIOS[1],
    [session?.scenario_id]
  );

  const effectiveCond = useMemo(
    () => (session ? computeLiveCondition(session, slot) : 2),
    [session, slot]
  );
  const cfg = CONDITIONS[effectiveCond] || CONDITIONS[2];
  const limit = Number(session?.time_limit_ms || 0);
  const isTimed = limit > 0;

  const currentVote = localVotes[roundNum] || state?.my_vote || null;

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [status, roundNum, !!currentVote]);

  const castVote = useCallback(
    async (decision, timedOut = false) => {
      if (!joinedCode || !session || roundNum <= 0) return;
      if (submittingRoundRef.current.has(roundNum) || currentVote) return;
      submittingRoundRef.current.add(roundNum);

      const nowServer = Date.now() + clockOffsetRef.current;
      const rawMs = session.round_started_at_ms ? Math.max(0, nowServer - session.round_started_at_ms) : 0;
      const ms = timedOut && limit > 0 ? limit : Math.round(rawMs);

      const vote = {
        scenario_id: sc.id,
        condition: effectiveCond,
        decision,
        timed_out: timedOut,
        response_ms: ms,
        ai_shown: cfg.ai,
        ai_correct: cfg.ai ? sc.ai.rec === sc.truth : null,
        followed_ai: cfg.ai && decision === sc.ai.rec,
        ground_truth: sc.truth,
      };

      setLocalVotes((prev) => ({ ...prev, [roundNum]: vote }));
      try {
        await submitLiveVote(joinedCode, roundNum, playerId.current, vote);
      } catch {
        // Already shown locally; keep locked
      }
    },
    [joinedCode, session, roundNum, currentVote, limit, sc, effectiveCond, cfg.ai]
  );

  // Synced countdown & auto-timeout while round is active
  useEffect(() => {
    if (status !== 'active' || !session?.round_started_at_ms) {
      setElapsed(0);
      return undefined;
    }
    const tick = () => {
      const nowServer = Date.now() + clockOffsetRef.current;
      const raw = nowServer - session.round_started_at_ms;
      setElapsed(raw);
      if (isTimed && raw >= limit && !currentVote && !submittingRoundRef.current.has(roundNum)) {
        castVote(cfg.ai ? sc.ai.rec : null, true);
      }
    };
    tick();
    const id = setInterval(tick, 100);
    return () => clearInterval(id);
  }, [status, session?.round_started_at_ms, isTimed, limit, currentVote, roundNum, castVote, cfg.ai, sc.ai.rec]);

  const leadInMs = status === 'active' && elapsed < 0 ? -elapsed : 0;
  const activeElapsed = Math.max(0, elapsed);
  const remaining = isTimed ? Math.max(0, limit - activeElapsed) : 0;

  // ───────── JOIN SCREEN ─────────
  if (!joinedCode) {
    return (
      <main className="page narrow live-player-join">
        <section className="panel live-join-card">
          <div className="eyebrow">
            <span className="dot" />
            <span>LIVE CLASSROOM</span>
          </div>
          <h2 className="h2">{t.title}</h2>
          <p className="muted">{t.sub}</p>
          <form
            className="live-join-form"
            onSubmit={(e) => {
              e.preventDefault();
              doJoin(codeInput);
            }}
          >
            <input
              type="text"
              maxLength={6}
              autoComplete="off"
              autoCapitalize="characters"
              placeholder={t.placeholder}
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
              className="live-code-input"
            />
            <button type="submit" className="btn primary big" disabled={joining || codeInput.trim().length < 3}>
              {joining ? '…' : t.joinBtn}
            </button>
          </form>
          {err && <p className="error">{err}</p>}
          <button className="link" onClick={onExit}>
            {t.tryFull}
          </button>
        </section>
      </main>
    );
  }

  // ───────── LOBBY WAITING SCREEN ─────────
  if (status === 'lobby') {
    return (
      <main className="page narrow live-player-page">
        <section className="panel live-wait-card">
          <div className="live-conn-pill">
            <span className="pulse-dot" />
            <strong>{t.connected(joinedCode)}</strong>
          </div>
          <h2 className="h2">{t.waiting}</h2>
          <p className="muted">{t.waitingSub}</p>
        </section>

        <section className="panel live-brief-card">
          <div className="label">{t.briefTitle}</div>
          <p>{t.briefText}</p>
        </section>

        <button
          className="link"
          onClick={() => {
            setJoinedCode('');
            setState(null);
            window.location.hash = '#/live';
          }}
        >
          {t.leave}
        </button>
      </main>
    );
  }

  // ───────── ACTIVE ALERT SCREEN (PHONE) ─────────
  if (status === 'active') {
    if (leadInMs > 0) {
      return (
        <main className="page narrow live-player-page">
          <section className="panel live-leadin-card">
            <span className="scenario-kicker">{t.getReady}</span>
            <div className="live-leadin-num">{Math.max(1, Math.ceil(leadInMs / 1000))}</div>
            <p className="muted">{sc.time} · {L(sc.title, lang)}</p>
          </section>
        </main>
      );
    }

    if (currentVote) {
      return (
        <main className="page narrow live-player-page">
          <section className="panel live-locked-card">
            <div className="done-ic">
              <Icon name={currentVote.timed_out ? 'clock' : 'check'} size={30} />
            </div>
            <h2 className="h2">{t.lockedTitle}</h2>
            <p className="muted">
              {currentVote.timed_out
                ? currentVote.decision
                  ? t.timeoutAi
                  : t.timeoutNoAi
                : `${fmtSecs(currentVote.response_ms)} s`}
            </p>
            {currentVote.decision && (
              <DecisionChip
                label={t.yourChoice}
                decision={currentVote.decision}
                word={s.sim[currentVote.decision]}
              />
            )}
            <p className="muted small">{t.lockedWait}</p>
          </section>
        </main>
      );
    }

    return (
      <main className="page narrow live-player-alert">
        <section className={`scenario-panel ${cfg.ai ? 'has-ai' : 'no-ai'} live-phone-panel`}>
          <header className="live-phone-head">
            <span className="scenario-kicker">
              {sc.time} · {L(sc.title, lang)}
            </span>
            {isTimed && (
              <span className={`live-phone-clock ${remaining < 6000 ? 'urgent' : ''}`}>
                <Icon name="clock" size={16} />
                {fmtClock(remaining)}
              </span>
            )}
          </header>

          {isTimed && (
            <div className="live-timer-bar">
              <i
                className={remaining < 6000 ? 'urgent' : ''}
                style={{ width: `${Math.max(0, Math.min(100, (remaining / limit) * 100))}%` }}
              />
            </div>
          )}

          {cfg.ai ? (
            <section className="ai-box" style={{ '--c': DECISION_COLOR[sc.ai.rec] }}>
              <div className="ai-top">
                <span>
                  <Icon name="ai" size={22} /> {s.sim.aiRec}
                </span>
                <b>{s.sim[sc.ai.rec]}</b>
                <em>
                  {s.sim.confidence}: <strong>{sc.ai.conf}%</strong>
                </em>
              </div>
              {cfg.expl && (
                <div className="ai-expl">
                  <span>{s.sim.explanation}</span>
                  <p>{L(sc.explanation, lang)}</p>
                </div>
              )}
            </section>
          ) : (
            <div className="live-noai-pill">
              <Icon name="no-ai" size={16} />
              <span>{t.noAiPill}</span>
            </div>
          )}

          <div className="live-phone-visual">
            <img src={sc.image} alt="" />
          </div>

          <section className="evidence-list">
            <h3>{s.sim.evidenceTitle}</h3>
            {sc.evidence.map((e, i) => {
              const shown = e.at <= activeElapsed;
              return (
                <div key={e.at} className={`evidence-row ${shown ? 'shown' : 'waiting'}`}>
                  <span className="ev-num">{i + 1}</span>
                  <span className="ev-time">
                    {shown ? `+${Math.round(e.at / 1000)}s` : '••'}
                  </span>
                  <span>{shown ? L(e.text, lang) : s.sim.waitingEvidence}</span>
                </div>
              );
            })}
          </section>

          <div className="live-phone-actions">
            <button className="attack" onClick={() => castVote('investigate', false)}>
              <Icon name="investigate" size={20} />
              {s.sim.investigate}
            </button>
            <button className="hold" onClick={() => castVote('dismiss', false)}>
              <Icon name="dismiss" size={20} />
              {s.sim.dismiss}
            </button>
          </div>
        </section>
      </main>
    );
  }

  // ───────── REVEAL SCREEN (PHONE) ─────────
  if (status === 'reveal') {
    const v = currentVote;
    const isCorrect = v?.decision && v.decision === sc.truth;
    const cons = v?.decision ? sc.consequence[v.decision] : sc.consequence[sc.truth];

    return (
      <main className="page narrow live-player-page">
        <section className={`panel live-phone-reveal ${!v?.decision ? '' : isCorrect ? 'ok' : 'bad'}`}>
          <div className="scenario-kicker">
            {sc.time} · {L(sc.title, lang)}
          </div>
          <h2 className="h2">
            {!v?.decision ? t.noDecision : isCorrect ? t.correct : t.wrong}
          </h2>
          {v && (
            <div className="live-reveal-pills">
              {v.decision && (
                <DecisionChip label={t.yourChoice} decision={v.decision} word={s.sim[v.decision]} />
              )}
              <div className="live-cond-reveal">
                <small>{t.yourCond}</small>
                <strong>{condName(v.condition, t)}</strong>
              </div>
            </div>
          )}
          <p>{L(cons.body, lang)}</p>
          <p className="muted small">{t.waitNext}</p>
        </section>
      </main>
    );
  }

  // ───────── FINAL SUMMARY SCREEN (PHONE) ─────────
  const myVotes = state?.my_votes || Object.values(localVotes);
  const myCorrect = myVotes.filter((v) => v.decision && v.decision === v.ground_truth).length;
  const myDecided = myVotes.filter((v) => v.decision);
  const myAcc = myDecided.length ? Math.round((1000 * myCorrect) / myDecided.length) / 10 : null;
  const myTimes = myVotes.filter((v) => !v.timed_out && v.response_ms != null).map((v) => v.response_ms);
  const myAvgMs = myTimes.length ? Math.round(myTimes.reduce((a, b) => a + b, 0) / myTimes.length) : null;
  const myWrongAi = myVotes.filter((v) => v.ai_shown && v.ai_correct === false && !v.timed_out);
  const myRsi = myWrongAi.length
    ? Math.round((1000 * myWrongAi.filter((v) => v.followed_ai).length) / myWrongAi.length) / 10
    : null;
  const classSummary = summarizeSession(state?.all_votes || []);

  return (
    <main className="page narrow live-player-page">
      <section className="panel live-wait-card">
        <h2 className="h2">{t.sumTitle}</h2>
        {myVotes.length > 0 && (
          <p className="lead">{t.sumScore(myCorrect, myVotes.length)}</p>
        )}
        <div className="live-my-rounds">
          {myVotes.map((v, i) => {
            const scen = SCENARIOS.find((x) => x.id === v.scenario_id);
            const ok = v.decision && v.decision === v.ground_truth;
            return (
              <div key={i} className={`live-my-round ${ok ? 'ok' : 'bad'}`}>
                <div className="live-my-round-top">
                  <div>
                    <strong>{scen ? L(scen.title, lang) : v.scenario_id}</strong>
                    <small className="muted">
                      {condName(v.condition, t)}
                      {v.response_ms != null ? ` · ${fmtSecs(v.response_ms)}s` : ''}
                    </small>
                  </div>
                  <span className="live-my-tag">
                    {v.decision ? s.sim[v.decision] : '—'} · {ok ? '✓' : '✕'}
                  </span>
                </div>
                {scen && (
                  <p className="live-my-outcome muted small">
                    {L(scen.consequence[scen.truth].body, lang)}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section className="panel live-phone-cmp">
        <h3 className="h3">{t.cmpTitle}</h3>
        <div className="live-cmp-grid">
          <div className="live-cmp-head">
            <span />
            <span>{t.colYou}</span>
            <span>{t.colClass}</span>
            <span>{t.colStudy}</span>
          </div>
          <div className="live-cmp-row">
            <span>{t.rowAcc}</span>
            <strong className="you">{myAcc != null ? `${myAcc}%` : '—'}</strong>
            <strong>{classSummary.manualAccuracyPct != null ? `${classSummary.manualAccuracyPct}%` : '—'}</strong>
            <span className="muted">{STUDY_BENCHMARKS.overall.accuracy}%</span>
          </div>
          <div className="live-cmp-row">
            <span>{t.rowWrongAi}</span>
            <strong className="you">{myRsi != null ? `${myRsi}%` : '—'}</strong>
            <strong>{classSummary.rsiManualPct != null ? `${classSummary.rsiManualPct}%` : '—'}</strong>
            <span className="muted">{STUDY_BENCHMARKS.overall.wrongAiManual}%</span>
          </div>
          <div className="live-cmp-row">
            <span>{t.rowTime}</span>
            <strong className="you">{myAvgMs != null ? `${fmtSecs(myAvgMs)}s` : '—'}</strong>
            <strong>{classSummary.medianMs != null ? `${fmtSecs(classSummary.medianMs)}s` : '—'}</strong>
            <span className="muted">{fmtSecs(STUDY_BENCHMARKS.overall.medianMs)}s</span>
          </div>
        </div>
      </section>

      <section className="panel">
        <h3 className="h3">{t.principlesTitle}</h3>
        <ol className="live-principles">
          {s.debrief.principles.map((p, i) => (
            <li key={i}>
              <strong>{p[0]}</strong> — {p[1]}
            </li>
          ))}
        </ol>
      </section>

      <button className="btn primary big" onClick={onExit}>
        {t.tryFull}
      </button>
    </main>
  );
}
