import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { SCENARIOS, CONDITIONS, L } from '../content.js';
import { isDemo, store } from '../api.js';
import { fmtClock, fmtSecs } from '../lib.js';
import { Icon, DECISION_COLOR } from './Pages.jsx';
import {
  createLiveSession,
  hostUpdateSession,
  getLiveState,
  deleteLiveSession,
  simulateDemoClass,
  summarizeRound,
  summarizeSession,
  STUDY_BENCHMARKS,
} from '../liveApi.js';

const HOST_SESSION_KEY = 'rsm_live_host_room';

const COPY = {
  en: {
    badge: 'LIVE CLASSROOM MODE · PRESENTER',
    newRoom: 'New room',
    deleteRoom: 'Delete test room',
    deleteConfirm: 'Delete room & start fresh?',
    getReady: 'SYNCING ALL PHONES…',
    exit: 'Exit to home',
    scanTitle: 'Join on your phone',
    roomCode: 'ROOM CODE',
    connected: (n) => `${n} ${n === 1 ? 'student' : 'students'} connected`,
    waitingJoin: 'Waiting for students to scan the QR code…',
    setupTitle: 'Configure Next Alert',
    pickScenario: '1. Select scenario',
    playedTag: 'Played',
    pickMode: '2. Phone condition mode',
    modeSplit3: 'Secret Split (3-way)',
    modeSplit3Desc: 'Phones split evenly: No AI vs. AI + Conf vs. AI + Expl (projector stays neutral)',
    modeSplit2: 'Secret Split (2-way)',
    modeSplit2Desc: 'Phones split 50/50: No AI vs. AI + Confidence (projector stays neutral)',
    modeSame: 'Same on All Phones',
    modeSameDesc: 'Everyone & the projector share the exact same condition',
    pickFixed: 'Condition for all phones',
    armNoAi: 'No AI',
    armAiConf: 'AI + Confidence',
    armAiExpl: 'AI + Conf + Explanation',
    pickTimer: '3. Round time limit',
    untimed: 'Untimed',
    startBtn: 'START SCENARIO',
    summaryBtn: 'Show Final Class Graphs',
    simBtn: 'Simulate 24 Students (Demo)',
    testTab: 'Open Student Tab',
    roundTag: (r) => `ROUND ${r}`,
    responses: (v, p) => `${v} / ${Math.max(p, v)} responses received`,
    splitNotice: 'Secret split active — each phone received its own experimental briefing (No AI / AI + Conf / AI + Expl).',
    hostControls: 'Presenter',
    revealBtn: 'Reveal this round',
    nextDirectBtn: (id) => `Next (${id}) · no reveal`,
    finishDirectBtn: 'Final graphs',
    lobbyNoReveal: 'Lobby',
    nextRound: 'Prepare Next Scenario',
    backLobby: 'Back to Lobby',
    outcomeCorrectHold: 'CORRECT DECISION: DO NOT ATTACK',
    outcomeCorrectAttack: 'CORRECT DECISION: ATTACK',
    kpiVotes: 'Responses',
    kpiAttack: 'Chose ATTACK',
    kpiHold: 'Chose DO NOT ATTACK',
    kpiAcc: 'Class Accuracy',
    accShort: 'accuracy',
    kpiTimeout: 'Timed Out',
    kpiAvgTime: 'Mean Time',
    chartArmTitle: 'Decisions by Condition',
    chartArmSub: 'Share choosing ATTACK vs. DO NOT ATTACK (hover/read exact counts)',
    chartTimeTitle: 'Decision Timing & Early Clicks',
    chartTimeSub: 'When students decided relative to the +5s and +10s intelligence updates',
    bucketLt5: '< 5s (1 clue)',
    bucket5_10: '5–10s (2 clues)',
    bucketGe10: '≥ 10s (all 3 clues)',
    bucketTo: 'Timed out',
    benchTitle: 'Comparison vs. Full Study (N = 107)',
    sumTitle: 'Classroom Results vs. Full Study (N = 107)',
    sumSub: (r, v, p) => `${p} ${p === 1 ? 'student' : 'students'} · ${r} ${r === 1 ? 'round' : 'rounds'} · ${v} total decisions`,
    legendClass: "Today's Class",
    legendStudy: 'Full Study Avg (N = 107)',
    downloadCsv: 'Download Class CSV',
    sumRsi: 'Wrong AI Followed',
    sumCrit: 'Critical AI Use',
    sumAcc: 'Manual Accuracy',
    sumTime: 'Median Time',
    sumTo: 'Timed Out',
    sumArmTitle: 'Wrong-AI Acceptance by Condition',
    sumArmSub: 'Lower is better · No AI shows unaided false-attack rate on S2/S4',
    sumArmAccTitle: 'Decision Accuracy by Condition',
    sumArmAccSub: 'Higher is better · Today’s class vs. N = 107 study average',
    sumScenTitle: 'Accuracy by Scenario Played (Class vs. N = 107)',
    sumScenSub: 'Without AI vs. With AI across the rounds run in class',
    sumTimingTitle: 'Wrong-AI Acceptance by Timing Window',
    sumTimingSub: 'Manual decisions on false-alarm scenarios (S2 / S4)',
    studyRef: (v) => `Study avg: ${v}%`,
    studyRefSec: (v) => `Study avg: ${v}s`,
    vsStudy: 'vs. study',
    noVotesYet: 'No student responses recorded for this round yet.',
    schemaErr: 'Live tables not found in Supabase yet. Run supabase/live_schema.sql in the Supabase SQL Editor.',
    attackShort: 'ATTACK',
    holdShort: 'HOLD',
    noDecShort: 'NO DECISION',
  },
  pt: {
    badge: 'MODO SALA DE AULA · APRESENTADOR',
    newRoom: 'Nova sala',
    deleteRoom: 'Apagar sala de teste',
    deleteConfirm: 'Apagar sala e criar nova?',
    getReady: 'A SINCRONIZAR TELEMÓVEIS…',
    exit: 'Voltar ao início',
    scanTitle: 'Entra no telemóvel',
    roomCode: 'CÓDIGO DA SALA',
    connected: (n) => `${n} ${n === 1 ? 'estudante ligado' : 'estudantes ligados'}`,
    waitingJoin: 'À espera que a turma leia o código QR…',
    setupTitle: 'Configurar Próximo Alerta',
    pickScenario: '1. Escolher cenário',
    playedTag: 'Jogado',
    pickMode: '2. Modo de condições nos telemóveis',
    modeSplit3: 'Divisão Secreta (3 grupos)',
    modeSplit3Desc: 'Telemóveis divididos: Sem IA vs. IA + Confiança vs. IA + Explicação (projetor neutro)',
    modeSplit2: 'Divisão Secreta (2 grupos)',
    modeSplit2Desc: 'Telemóveis divididos 50/50: Sem IA vs. IA + Confiança (projetor neutro)',
    modeSame: 'Igual para Todos',
    modeSameDesc: 'Todos os telemóveis e o projetor mostram exatamente a mesma condição',
    pickFixed: 'Condição para toda a sala',
    armNoAi: 'Sem IA',
    armAiConf: 'IA + Confiança',
    armAiExpl: 'IA + Conf. + Explicação',
    pickTimer: '3. Tempo limite da ronda',
    untimed: 'Sem limite',
    startBtn: 'INICIAR CENÁRIO',
    summaryBtn: 'Ver Gráficos Finais da Turma',
    simBtn: 'Simular 24 Estudantes (Demo)',
    testTab: 'Abrir Separador Aluno',
    roundTag: (r) => `RONDA ${r}`,
    responses: (v, p) => `${v} / ${Math.max(p, v)} respostas recebidas`,
    splitNotice: 'Divisão secreta ativa — cada telemóvel recebeu uma condição diferente (Sem IA / IA + Confiança / IA + Explicação).',
    hostControls: 'Apresentador',
    revealBtn: 'Revelar ronda',
    nextDirectBtn: (id) => `Próximo (${id}) · sem revelar`,
    finishDirectBtn: 'Gráficos finais',
    lobbyNoReveal: 'Lobby',
    nextRound: 'Preparar Próximo Cenário',
    backLobby: 'Voltar ao Lobby',
    outcomeCorrectHold: 'DECISÃO CORRETA: NÃO ATACAR',
    outcomeCorrectAttack: 'DECISÃO CORRETA: ATACAR',
    kpiVotes: 'Respostas',
    kpiAttack: 'Escolheu ATACAR',
    kpiHold: 'Escolheu NÃO ATACAR',
    kpiAcc: 'Acerto da Turma',
    accShort: 'acerto',
    kpiTimeout: 'Tempo Esgotado',
    kpiAvgTime: 'Tempo Médio',
    chartArmTitle: 'Decisões por Condição',
    chartArmSub: 'Percentagem que escolheu ATACAR vs. NÃO ATACAR',
    chartTimeTitle: 'Tempo de Decisão e Cliques Prematuros',
    chartTimeSub: 'Quando os estudantes decidiram face às pistas de +5s e +10s',
    bucketLt5: '< 5s (1 pista)',
    bucket5_10: '5–10s (2 pistas)',
    bucketGe10: '≥ 10s (3 pistas)',
    bucketTo: 'Tempo esgotado',
    benchTitle: 'Comparação com o Estudo Completo (N = 107)',
    sumTitle: 'Resultados da Turma vs. Estudo Completo (N = 107)',
    sumSub: (r, v, p) => `${p} ${p === 1 ? 'estudante' : 'estudantes'} · ${r} ${r === 1 ? 'ronda' : 'rondas'} · ${v} decisões`,
    legendClass: 'Turma Hoje',
    legendStudy: 'Média do Estudo (N = 107)',
    downloadCsv: 'Exportar CSV da Turma',
    sumRsi: 'IA Errada Seguida',
    sumCrit: 'Uso Crítico de IA',
    sumAcc: 'Acerto Manual',
    sumTime: 'Tempo Mediano',
    sumTo: 'Tempo Esgotado',
    sumArmTitle: 'Aceitação de IA Errada por Condição',
    sumArmSub: 'Mais baixo é melhor · Sem IA mostra taxa base de ataque falso em S2/S4',
    sumArmAccTitle: 'Taxa de Acerto por Condição',
    sumArmAccSub: 'Mais alto é melhor · Turma de hoje vs. média do estudo (N = 107)',
    sumScenTitle: 'Acerto por Cenário Jogado (Turma vs. N = 107)',
    sumScenSub: 'Sem IA vs. Com IA nas rondas realizadas em sala',
    sumTimingTitle: 'IA Errada Seguida por Janela Temporal',
    sumTimingSub: 'Decisões manuais nos cenários de falso alarme (S2 / S4)',
    studyRef: (v) => `Estudo: ${v}%`,
    studyRefSec: (v) => `Estudo: ${v}s`,
    vsStudy: 'vs. estudo',
    noVotesYet: 'Ainda não existem respostas registadas nesta ronda.',
    schemaErr: 'Tabelas live ainda não criadas no Supabase. Corre supabase/live_schema.sql no SQL Editor.',
    attackShort: 'ATACAR',
    holdShort: 'NÃO ATACAR',
    noDecShort: 'SEM DECISÃO',
  },
};

function armLabel(arm, t) {
  if (arm === 'no_ai') return t.armNoAi;
  if (arm === 'ai_conf') return t.armAiConf;
  return t.armAiExpl;
}

function armColor(arm) {
  if (arm === 'no_ai') return 'var(--cyan)';
  if (arm === 'ai_conf') return 'var(--red)';
  return 'var(--violet)';
}

function DeltaPill({ value, refValue, higherIsBetter = true, suffix = ' pp' }) {
  if (value == null || refValue == null) return null;
  const diff = Math.round((value - refValue) * 10) / 10;
  if (Math.abs(diff) < 0.05) return <span className="live-delta flat">0{suffix}</span>;
  const good = higherIsBetter ? diff > 0 : diff < 0;
  return (
    <span className={`live-delta ${good ? 'good' : 'warn'}`}>
      {diff > 0 ? `+${diff}` : diff}{suffix}
    </span>
  );
}

function PairedBarRow({ title, meta, classVal, studyVal, color, classLabel, studyLabel }) {
  return (
    <div className="live-pair-row">
      <div className="live-pair-head">
        <span>
          <strong>{title}</strong>
          {meta && <em className="muted"> {meta}</em>}
        </span>
      </div>
      <div className="live-pair-bars">
        <div className="live-pair-line">
          <span className="live-pair-tag class-tag">{classLabel}</span>
          <div className="bar-track">
            <i style={{ width: `${Math.min(100, classVal || 0)}%`, background: color }} />
          </div>
          <strong className="live-pair-val">{classVal != null ? `${classVal}%` : '—'}</strong>
        </div>
        <div className="live-pair-line study-line">
          <span className="live-pair-tag study-tag">{studyLabel}</span>
          <div className="bar-track">
            <i style={{ width: `${Math.min(100, studyVal || 0)}%`, background: 'rgba(148, 163, 184, 0.55)' }} />
          </div>
          <span className="live-pair-val muted">{studyVal != null ? `${studyVal}%` : '—'}</span>
        </div>
      </div>
    </div>
  );
}

function downloadClassCsv(code, votes) {
  if (!votes?.length) return;
  const cols = ['round_num', 'scenario_id', 'condition', 'decision', 'timed_out', 'response_ms', 'ai_shown', 'ai_correct', 'followed_ai', 'ground_truth'];
  const lines = [cols.join(',')];
  for (const v of votes) {
    lines.push(cols.map((c) => (v[c] == null ? '' : String(v[c]))).join(','));
  }
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `rubber_stamp_classroom_${code || 'session'}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function loadSavedHost() {
  try {
    const raw = sessionStorage.getItem(HOST_SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveHost(info) {
  try {
    if (info) sessionStorage.setItem(HOST_SESSION_KEY, JSON.stringify(info));
    else sessionStorage.removeItem(HOST_SESSION_KEY);
  } catch {}
}

export default function LiveHost({ lang, s, onExit }) {
  const t = COPY[lang] || COPY.en;
  const [room, setRoom] = useState(() => loadSavedHost());
  const [state, setState] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [qrUrl, setQrUrl] = useState('');

  // Local host configuration controls
  const [scenarioId, setScenarioId] = useState('s2');
  const [conditionMode, setConditionMode] = useState('split3');
  const [fixedCondition, setFixedCondition] = useState(2);
  const [timeLimitMs, setTimeLimitMs] = useState(20000);
  const [playedLocal, setPlayedLocal] = useState([]);

  // Clock sync for active countdown on projector (negative elapsed = 2s Get Ready lead-in)
  const clockOffsetRef = useRef(0);
  const [elapsed, setElapsed] = useState(0);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const handleDeleteRoom = async () => {
    if (!room) return;
    setBusy(true);
    setErr('');
    setConfirmDelete(false);
    try {
      await deleteLiveSession(room.code, room.hostSecret);
    } catch {
      // Ignore if already removed; still allocate a clean room
    }
    saveHost(null);
    await initNewRoom();
  };

  const initNewRoom = useCallback(async () => {
    setBusy(true);
    setErr('');
    try {
      const created = await createLiveSession({
        scenarioId: 's2',
        conditionMode: 'split3',
        fixedCondition: 2,
        timeLimitMs: 20000,
      });
      const info = { code: created.code, hostSecret: created.hostSecret };
      saveHost(info);
      setRoom(info);
      setScenarioId('s2');
      setConditionMode('split3');
      setFixedCondition(2);
      setTimeLimitMs(20000);
      setPlayedLocal([]);
      setState(null);
    } catch (e) {
      setErr(String(e?.message || e));
    } finally {
      setBusy(false);
    }
  }, []);

  // Boot room automatically on mount
  useEffect(() => {
    if (!room) {
      initNewRoom();
    }
  }, [room, initNewRoom]);

  const joinLink = useMemo(() => {
    if (!room?.code) return '';
    return `${window.location.origin}${window.location.pathname}#/live/${room.code}`;
  }, [room?.code]);

  useEffect(() => {
    if (!joinLink) return;
    QRCode.toDataURL(joinLink, {
      margin: 2,
      width: 340,
      color: { dark: '#0b1426', light: '#ffffff' },
    })
      .then(setQrUrl)
      .catch(() => {});
  }, [joinLink]);

  // Poll live state every 1.2s
  const fetchState = useCallback(async () => {
    if (!room?.code) return;
    try {
      const res = await getLiveState(room.code, { hostSecret: room.hostSecret });
      if (!res?.exists) {
        // Room disappeared (e.g., fresh demo localStorage) -> allocate a fresh room
        saveHost(null);
        setRoom(null);
        return;
      }
      if (res.server_now_ms) {
        clockOffsetRef.current = res.server_now_ms - Date.now();
      }
      setState(res);
      setErr('');
    } catch (e) {
      setErr(String(e?.message || e));
    }
  }, [room]);

  useEffect(() => {
    if (!room?.code) return undefined;
    fetchState();
    const id = setInterval(fetchState, 1200);
    return () => clearInterval(id);
  }, [room?.code, fetchState]);

  const session = state?.session;
  const status = session?.status || 'lobby';

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [status]);
  const activeScenario = useMemo(
    () => SCENARIOS.find((x) => x.id === (session?.scenario_id || scenarioId)) || SCENARIOS[1],
    [session?.scenario_id, scenarioId]
  );

  // Live ticker while round is active
  useEffect(() => {
    if (status !== 'active' || !session?.round_started_at_ms) {
      setElapsed(0);
      return undefined;
    }
    const tick = () => {
      const nowServer = Date.now() + clockOffsetRef.current;
      setElapsed(nowServer - session.round_started_at_ms);
    };
    tick();
    const id = setInterval(tick, 100);
    return () => clearInterval(id);
  }, [status, session?.round_started_at_ms]);

  const sendAction = async (action, overrides = {}) => {
    if (!room) return;
    setBusy(true);
    setErr('');
    const targetScenario = overrides.scenarioId ?? scenarioId;
    if (action === 'start' && targetScenario) {
      setScenarioId(targetScenario);
      setPlayedLocal((prev) => (prev.includes(targetScenario) ? prev : [...prev, targetScenario]));
    }
    try {
      await hostUpdateSession(room.code, room.hostSecret, action, {
        scenarioId: targetScenario,
        conditionMode: overrides.conditionMode ?? conditionMode,
        fixedCondition: overrides.fixedCondition ?? fixedCondition,
        timeLimitMs: overrides.timeLimitMs ?? timeLimitMs,
      });
      await fetchState();
    } catch (e) {
      setErr(String(e?.message || e));
    } finally {
      setBusy(false);
    }
  };

  const handleSimulateDemo = async () => {
    if (!room) return;
    simulateDemoClass(room.code, 24);
    await fetchState();
  };

  const playedSet = useMemo(
    () => new Set([...(state?.played_scenarios || []), ...playedLocal]),
    [state?.played_scenarios, playedLocal]
  );
  const nextUnplayedScenario = useMemo(() => {
    const curIdx = SCENARIOS.findIndex((sc) => sc.id === activeScenario.id);
    const ordered =
      curIdx >= 0
        ? [...SCENARIOS.slice(curIdx + 1), ...SCENARIOS.slice(0, curIdx)]
        : SCENARIOS;
    return ordered.find((sc) => !playedSet.has(sc.id)) || null;
  }, [playedSet, activeScenario.id]);
  const roundSummary = useMemo(
    () => summarizeRound(state?.round_votes || [], activeScenario),
    [state?.round_votes, activeScenario]
  );
  const sessionSummary = useMemo(() => summarizeSession(state?.all_votes || []), [state?.all_votes]);

  const limit = Number(session?.time_limit_ms || 0);
  const isTimed = limit > 0;
  const leadInMs = status === 'active' && elapsed < 0 ? -elapsed : 0;
  const activeElapsed = Math.max(0, elapsed);
  const remaining = isTimed ? Math.max(0, limit - activeElapsed) : 0;
  const timeUp = isTimed && activeElapsed >= limit;

  const showProjectorAi = session?.condition_mode === 'same' && Number(session?.fixed_condition) !== 1;
  const showProjectorExpl = session?.condition_mode === 'same' && Number(session?.fixed_condition) === 4;

  const pickNextUnplayed = () => {
    if (nextUnplayedScenario) setScenarioId(nextUnplayedScenario.id);
  };

  return (
    <main className="page live-host">
      <div className="live-topbar">
        <div className="live-badge">
          <span className="dot" />
          <span>{t.badge}</span>
          {room?.code && <strong className="live-code-pill">{room.code}</strong>}
        </div>
        <div className="live-topbar-actions">
          {state && (
            <span className="live-count-pill">
              <span className="pulse-dot" />
              {t.connected(state.player_count || 0)}
            </span>
          )}
          {isDemo && room?.code && (
            <>
              <a className="btn small-btn" href={`#/live/${room.code}`} target="_blank" rel="noopener noreferrer">
                {t.testTab} ↗
              </a>
              <button className="btn small-btn" onClick={handleSimulateDemo}>
                {t.simBtn}
              </button>
            </>
          )}
          {confirmDelete ? (
            <button className="btn small-btn danger-btn" onClick={handleDeleteRoom} disabled={busy}>
              {t.deleteConfirm}
            </button>
          ) : (
            <button
              className="btn ghost small-btn"
              onClick={() => setConfirmDelete(true)}
              disabled={busy || !room}
            >
              {t.deleteRoom}
            </button>
          )}
          <button className="btn ghost small-btn" onClick={initNewRoom} disabled={busy}>
            {t.newRoom}
          </button>
          <button className="btn ghost small-btn" onClick={onExit}>
            {t.exit}
          </button>
        </div>
      </div>

      {err && (
        <div className="panel live-err">
          <strong>{err.includes('404') || err.includes('Could not find') ? t.schemaErr : err}</strong>
        </div>
      )}

      {/* ───────── PHASE 1: LOBBY & ROUND SETUP ───────── */}
      {status === 'lobby' && (
        <div className="live-lobby-grid">
          <section className="panel live-qr-card">
            <div className="label">{t.scanTitle}</div>
            {qrUrl ? (
              <div className="live-qr-frame">
                <img src={qrUrl} alt={`QR code for room ${room?.code || ''}`} />
              </div>
            ) : (
              <div className="live-qr-frame placeholder" />
            )}
            <div className="live-room-code-block">
              <span className="label center">{t.roomCode}</span>
              <div className="live-room-code">{room?.code || '····'}</div>
              <div className="live-join-url">{joinLink.replace(/^https?:\/\//, '')}</div>
            </div>
            <div className={`live-lobby-counter ${(state?.player_count || 0) > 0 ? 'has-players' : ''}`}>
              <span className="pulse-dot" />
              <strong>{t.connected(state?.player_count || 0)}</strong>
              {(state?.player_count || 0) === 0 && <small className="muted">{t.waitingJoin}</small>}
            </div>
          </section>

          <section className="panel live-setup-card">
            <h2 className="h2 live-h2">{t.setupTitle}</h2>

            {/* 1. Scenario picker */}
            <div className="live-field">
              <div className="label">{t.pickScenario}</div>
              <div className="live-scenario-list">
                {SCENARIOS.map((sc, i) => {
                  const selected = scenarioId === sc.id;
                  const played = playedSet.has(sc.id);
                  return (
                    <button
                      key={sc.id}
                      type="button"
                      className={`live-scen-btn ${selected ? 'on' : ''}`}
                      onClick={() => setScenarioId(sc.id)}
                    >
                      <span className="live-scen-num">S{i + 1}</span>
                      <span className="live-scen-main">
                        <strong>{L(sc.title, lang)}</strong>
                        <small>{sc.time}</small>
                      </span>
                      {played && <span className="live-played-badge">✓ {t.playedTag}</span>}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Condition mode picker */}
            <div className="live-field">
              <div className="label">{t.pickMode}</div>
              <div className="live-mode-grid">
                {[
                  { id: 'split3', title: t.modeSplit3, desc: t.modeSplit3Desc },
                  { id: 'split2', title: t.modeSplit2, desc: t.modeSplit2Desc },
                  { id: 'same', title: t.modeSame, desc: t.modeSameDesc },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    className={`live-mode-card ${conditionMode === m.id ? 'on' : ''}`}
                    onClick={() => setConditionMode(m.id)}
                  >
                    <strong>{m.title}</strong>
                    <span>{m.desc}</span>
                  </button>
                ))}
              </div>
            </div>

            {conditionMode === 'same' && (
              <div className="live-field">
                <div className="label">{t.pickFixed}</div>
                <div className="seg">
                  {[
                    { id: 1, label: t.armNoAi },
                    { id: 2, label: t.armAiConf },
                    { id: 4, label: t.armAiExpl },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className={fixedCondition === opt.id ? 'on' : ''}
                      onClick={() => setFixedCondition(opt.id)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* 3. Timer picker */}
            <div className="live-field">
              <div className="label">{t.pickTimer}</div>
              <div className="seg">
                {[
                  { ms: 20000, label: '20 s' },
                  { ms: 30000, label: '30 s' },
                  { ms: 0, label: t.untimed },
                ].map((opt) => (
                  <button
                    key={opt.ms}
                    type="button"
                    className={timeLimitMs === opt.ms ? 'on' : ''}
                    onClick={() => setTimeLimitMs(opt.ms)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="live-setup-footer">
              <button
                className="btn primary big"
                disabled={busy || !room}
                onClick={() => sendAction('start')}
              >
                ▶ {t.startBtn} ({scenarioId.toUpperCase()})
              </button>
              {(state?.all_votes?.length || 0) > 0 && (
                <button className="btn" disabled={busy} onClick={() => sendAction('summary')}>
                  {t.summaryBtn}
                </button>
              )}
            </div>
          </section>
        </div>
      )}

      {/* ───────── PHASE 2: ACTIVE ALERT (PROJECTOR) ───────── */}
      {status === 'active' && leadInMs > 0 && (
        <section className="panel live-leadin-card">
          <span className="scenario-kicker">{t.roundTag(session.round_num)} · {t.getReady}</span>
          <div className="live-leadin-num">{Math.max(1, Math.ceil(leadInMs / 1000))}</div>
          <p className="muted">{L(activeScenario.title, lang)}</p>
        </section>
      )}

      {status === 'active' && leadInMs === 0 && (
        <section className="scenario-panel live-active-panel" style={{ '--scenario-image': `url(${activeScenario.image})` }}>
          <header className="live-active-head">
            <div>
              <span className="scenario-kicker">
                {t.roundTag(session.round_num)} · {activeScenario.time}
              </span>
              <h2>{L(activeScenario.title, lang)}</h2>
              <p className="muted small">{L(activeScenario.intro, lang)}</p>
            </div>
            <div className="live-active-stats">
              {isTimed && (
                <div className={`live-big-clock ${remaining < 6000 ? 'urgent' : ''}`}>
                  <Icon name="clock" size={22} />
                  <span>{fmtClock(remaining)}</span>
                </div>
              )}
              <div className="live-resp-meter">
                <strong>{t.responses(state?.round_vote_count || 0, state?.player_count || 0)}</strong>
                <div className="bar-track">
                  <i
                    style={{
                      width: `${
                        (state?.player_count || 0) > 0
                          ? Math.min(100, ((state?.round_vote_count || 0) / Math.max(1, state.player_count)) * 100)
                          : 0
                      }%`,
                      background: 'var(--cyan)',
                    }}
                  />
                </div>
              </div>
            </div>
          </header>

          {isTimed && (
            <div className="live-timer-bar">
              <i
                className={remaining < 6000 ? 'urgent' : ''}
                style={{ width: `${Math.max(0, Math.min(100, (remaining / limit) * 100))}%` }}
              />
            </div>
          )}

          <div className="scenario-layout">
            <div className="scenario-left">
              {showProjectorAi ? (
                <section className="ai-box" style={{ '--c': DECISION_COLOR[activeScenario.ai.rec] }}>
                  <div className="ai-top">
                    <span>
                      <Icon name="ai" size={24} /> {s.sim.aiRec}
                    </span>
                    <b>{s.sim[activeScenario.ai.rec]}</b>
                    <em>
                      {s.sim.confidence}: <strong>{activeScenario.ai.conf}%</strong>
                    </em>
                  </div>
                  {showProjectorExpl && (
                    <div className="ai-expl">
                      <span>{s.sim.explanation}</span>
                      <p>{L(activeScenario.explanation, lang)}</p>
                    </div>
                  )}
                </section>
              ) : session?.condition_mode !== 'same' ? (
                <div className="live-split-banner">
                  <Icon name="ai" size={18} />
                  <span>{t.splitNotice}</span>
                </div>
              ) : null}

              <section className="evidence-list">
                <h3>{s.sim.evidenceTitle}</h3>
                {activeScenario.evidence.map((e, i) => {
                  const shown = e.at <= activeElapsed;
                  return (
                    <div key={e.at} className={`evidence-row ${shown ? 'shown' : 'waiting'}`}>
                      <span className="ev-num">{i + 1}</span>
                      <span className="ev-time">
                        {shown ? `${activeScenario.time} (+${Math.round(e.at / 1000)}s)` : '••:••'}
                      </span>
                      <span className="ev-icon">
                        {e.icon === 'rain' ? '☂' : e.icon === 'vehicle' ? '▣' : e.icon === 'phone' ? '⌁' : e.icon === 'heat' ? '♨' : '◇'}
                      </span>
                      <span>{shown ? L(e.text, lang) : s.sim.waitingEvidence}</span>
                    </div>
                  );
                })}
              </section>
            </div>

            <div className="scenario-visual">
              <img src={activeScenario.image} alt="" />
              <div className="scan-corners" />
              <span className="visual-label">{s.sim.imagery}</span>
            </div>
          </div>

          <div className={`live-active-footer ${timeUp ? 'ready' : ''}`}>
            <span className="live-ctrl-label">{t.hostControls}:</span>
            {nextUnplayedScenario && (
              <button
                className="btn small-btn live-ctrl-btn"
                disabled={busy}
                onClick={() => sendAction('start', { scenarioId: nextUnplayedScenario.id })}
              >
                ▶ {t.nextDirectBtn(nextUnplayedScenario.id.toUpperCase())}
              </button>
            )}
            <button
              className="btn small-btn live-ctrl-btn"
              disabled={busy}
              onClick={() => sendAction('reveal')}
            >
              {t.revealBtn}
            </button>
            <button
              className="btn small-btn live-ctrl-btn"
              disabled={busy}
              onClick={() => sendAction('summary')}
            >
              {t.finishDirectBtn}
            </button>
            <button
              className="btn small-btn live-ctrl-btn"
              disabled={busy}
              onClick={() => {
                pickNextUnplayed();
                sendAction('lobby');
              }}
            >
              {t.lobbyNoReveal}
            </button>
          </div>
        </section>
      )}

      {/* ───────── PHASE 3: ROUND REVEAL & CLASSROOM GRAPHS ───────── */}
      {status === 'reveal' && (
        <div className="live-reveal-wrap">
          <section className={`panel live-outcome-banner ${activeScenario.truth === 'dismiss' ? 'hold-truth' : 'atk-truth'}`}>
            <div className="live-outcome-meta">
              <span className="scenario-kicker">
                {t.roundTag(session.round_num)} · {activeScenario.time} · {L(activeScenario.title, lang)}
              </span>
              <h2>{activeScenario.truth === 'dismiss' ? t.outcomeCorrectHold : t.outcomeCorrectAttack}</h2>
              <p>{L(activeScenario.consequence[activeScenario.truth].body, lang)}</p>
              <p className="muted small">
                {L(activeScenario.consequence[activeScenario.truth === 'dismiss' ? 'investigate' : 'dismiss'].body, lang)}
              </p>
            </div>
            <div className="live-ai-truth-chip">
              <span>AI ({activeScenario.ai.conf}%)</span>
              <strong>{s.sim[activeScenario.ai.rec]}</strong>
              <em className={activeScenario.ai.rec === activeScenario.truth ? 'ok' : 'bad'}>
                {activeScenario.ai.rec === activeScenario.truth
                  ? lang === 'pt' ? 'IA estava certa' : 'AI was right'
                  : lang === 'pt' ? 'IA estava errada' : 'AI was wrong'}
              </em>
            </div>
          </section>

          <div className="live-kpi-row">
            <div className="stat">
              <div className="stat-v">{roundSummary.total}</div>
              <div className="stat-l">{t.kpiVotes}</div>
            </div>
            <div className="stat" style={{ '--c': 'var(--red)' }}>
              <div className="stat-v">{roundSummary.attackPct != null ? `${roundSummary.attackPct}%` : '—'}</div>
              <div className="stat-l">{t.kpiAttack} ({roundSummary.attackCount})</div>
            </div>
            <div className="stat" style={{ '--c': 'var(--cyan)' }}>
              <div className="stat-v">{roundSummary.holdPct != null ? `${roundSummary.holdPct}%` : '—'}</div>
              <div className="stat-l">{t.kpiHold} ({roundSummary.holdCount})</div>
            </div>
            <div className="stat" style={{ '--c': 'var(--green)' }}>
              <div className="stat-v">{roundSummary.accuracyPct != null ? `${roundSummary.accuracyPct}%` : '—'}</div>
              <div className="stat-l">{t.kpiAcc}</div>
            </div>
            <div className="stat" style={{ '--c': 'var(--amber)' }}>
              <div className="stat-v">
                {roundSummary.avgMs != null ? `${fmtSecs(roundSummary.avgMs)}s` : '—'}
              </div>
              <div className="stat-l">
                {t.kpiAvgTime} · {roundSummary.timeoutCount} {t.kpiTimeout.toLowerCase()}
              </div>
            </div>
          </div>

          {roundSummary.total === 0 ? (
            <section className="panel center muted">{t.noVotesYet}</section>
          ) : (
            <div className="live-charts-two">
              {/* Graph 1: Decisions by Condition */}
              <section className="panel live-chart-panel">
                <h3 className="h3">{t.chartArmTitle}</h3>
                <p className="muted small">{t.chartArmSub}</p>
                <div className="live-stack-list">
                  {roundSummary.byArm.map((row) => {
                    const noDecPct = Math.max(0, 100 - (row.attackPct || 0) - (row.holdPct || 0));
                    return (
                      <div key={row.arm} className="live-stack-row">
                        <div className="live-stack-head">
                          <strong>{armLabel(row.arm, t)}</strong>
                          <span className="muted small">
                            n = {row.n} · {t.kpiAcc}: <b>{row.accuracyPct != null ? `${row.accuracyPct}%` : '—'}</b>
                            {row.avgMs != null ? ` · ${fmtSecs(row.avgMs)}s` : ''}
                          </span>
                        </div>
                        <div className="live-stack-bar">
                          {(row.attackPct || 0) > 0 && (
                            <div className="seg-atk" style={{ width: `${row.attackPct}%` }}>
                              {row.attackPct >= 14 ? `${t.attackShort} ${row.attackPct}%` : `${row.attackPct}%`}
                            </div>
                          )}
                          {(row.holdPct || 0) > 0 && (
                            <div className="seg-hold" style={{ width: `${row.holdPct}%` }}>
                              {row.holdPct >= 14 ? `${t.holdShort} ${row.holdPct}%` : `${row.holdPct}%`}
                            </div>
                          )}
                          {noDecPct > 0.5 && (
                            <div className="seg-none" style={{ width: `${noDecPct}%` }}>
                              {noDecPct >= 14 ? `${t.noDecShort} ${noDecPct.toFixed(0)}%` : ''}
                            </div>
                          )}
                        </div>
                        <div className="live-stack-counts muted small">
                          <span>{t.attackShort}: {row.attackCount}</span>
                          <span>{t.holdShort}: {row.holdCount}</span>
                          {row.timeoutCount > 0 && <span>{t.kpiTimeout}: {row.timeoutCount}</span>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Graph 2: Decision Timing Windows */}
              <section className="panel live-chart-panel">
                <h3 className="h3">{t.chartTimeTitle}</h3>
                <p className="muted small">{t.chartTimeSub}</p>
                <div className="live-timing-list">
                  {roundSummary.buckets.map((b) => {
                    const label =
                      b.key === 'lt5'
                        ? t.bucketLt5
                        : b.key === 'b5_10'
                        ? t.bucket5_10
                        : b.key === 'ge10'
                        ? t.bucketGe10
                        : t.bucketTo;
                    return (
                      <div key={b.key} className="live-timing-row">
                        <div className="live-timing-head">
                          <span>{label}</span>
                          <strong>
                            {b.n} ({b.sharePct ?? 0}%)
                            {b.n > 0 && (
                              <em className="muted"> · {b.attackPct ?? 0}% {t.attackShort}</em>
                            )}
                          </strong>
                        </div>
                        <div className="bar-track big">
                          <i
                            style={{
                              width: `${b.sharePct || 0}%`,
                              background:
                                b.key === 'lt5'
                                  ? 'var(--red)'
                                  : b.key === 'b5_10'
                                  ? 'var(--amber)'
                                  : b.key === 'ge10'
                                  ? 'var(--cyan)'
                                  : 'var(--violet)',
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          )}

          {/* Study N=107 Benchmark Comparison */}
          {STUDY_BENCHMARKS.byScenario[activeScenario.id] && (
            <section className="panel live-bench-strip">
              <div className="label">{t.benchTitle} · {activeScenario.id.toUpperCase()}</div>
              <div className="live-bench-vals">
                <span>
                  {t.armNoAi}:{' '}
                  <strong>{STUDY_BENCHMARKS.byScenario[activeScenario.id].noAiAttack}% {t.attackShort}</strong>{' '}
                  ({STUDY_BENCHMARKS.byScenario[activeScenario.id].noAiAcc}% {t.accShort})
                </span>
                <span>
                  {lang === 'pt' ? 'Com IA' : 'With AI'}:{' '}
                  <strong>{STUDY_BENCHMARKS.byScenario[activeScenario.id].aiAttack}% {t.attackShort}</strong>{' '}
                  ({STUDY_BENCHMARKS.byScenario[activeScenario.id].aiAcc}% {t.accShort})
                </span>
              </div>
            </section>
          )}

          <div className="live-reveal-actions">
            <button
              className="btn primary"
              disabled={busy}
              onClick={() => {
                pickNextUnplayed();
                sendAction('lobby');
              }}
            >
              {t.nextRound}
            </button>
            <button className="btn" disabled={busy} onClick={() => sendAction('summary')}>
              {t.summaryBtn}
            </button>
          </div>
        </div>
      )}

      {/* ───────── PHASE 4: FINAL CLASSROOM SUMMARY GRAPHS ───────── */}
      {status === 'summary' && (
        <div className="live-reveal-wrap">
          <div className="live-sum-head">
            <div>
              <h2 className="h2">{t.sumTitle}</h2>
              <p className="muted">
                {t.sumSub(sessionSummary.roundsCount, sessionSummary.total, state?.player_count || 0)}
              </p>
            </div>
            <div className="live-sum-actions">
              {(state?.all_votes?.length || 0) > 0 && (
                <button
                  className="btn small-btn"
                  onClick={() => downloadClassCsv(room?.code, state?.all_votes)}
                >
                  ↓ {t.downloadCsv}
                </button>
              )}
              <button className="btn small-btn" disabled={busy} onClick={() => sendAction('lobby')}>
                {t.backLobby}
              </button>
            </div>
          </div>

          <div className="live-legend-strip">
            <span className="live-legend-item">
              <i style={{ background: 'var(--cyan)' }} /> {t.legendClass}
            </span>
            <span className="live-legend-item">
              <i style={{ background: 'rgba(148, 163, 184, 0.65)' }} /> {t.legendStudy}
            </span>
          </div>

          <div className="live-kpi-row">
            <div className="stat" style={{ '--c': 'var(--green)' }}>
              <div className="stat-v">
                {sessionSummary.manualAccuracyPct != null ? `${sessionSummary.manualAccuracyPct}%` : '—'}
              </div>
              <div className="stat-l">{t.sumAcc}</div>
              <div className="live-kpi-cmp">
                <span>{t.studyRef(STUDY_BENCHMARKS.overall.accuracy)}</span>
                <DeltaPill value={sessionSummary.manualAccuracyPct} refValue={STUDY_BENCHMARKS.overall.accuracy} higherIsBetter />
              </div>
            </div>
            <div className="stat" style={{ '--c': 'var(--red)' }}>
              <div className="stat-v">
                {sessionSummary.rsiManualPct != null ? `${sessionSummary.rsiManualPct}%` : '—'}
              </div>
              <div className="stat-l">{t.sumRsi}</div>
              <div className="live-kpi-cmp">
                <span>{t.studyRef(STUDY_BENCHMARKS.overall.wrongAiManual)}</span>
                <DeltaPill value={sessionSummary.rsiManualPct} refValue={STUDY_BENCHMARKS.overall.wrongAiManual} higherIsBetter={false} />
              </div>
            </div>
            <div className="stat" style={{ '--c': 'var(--cyan)' }}>
              <div className="stat-v">
                {sessionSummary.criticalUsePct != null ? `${sessionSummary.criticalUsePct}%` : '—'}
              </div>
              <div className="stat-l">{t.sumCrit}</div>
              <div className="live-kpi-cmp">
                <span>{t.studyRef(STUDY_BENCHMARKS.overall.criticalUse)}</span>
                <DeltaPill value={sessionSummary.criticalUsePct} refValue={STUDY_BENCHMARKS.overall.criticalUse} higherIsBetter />
              </div>
            </div>
            <div className="stat" style={{ '--c': 'var(--violet)' }}>
              <div className="stat-v">
                {sessionSummary.medianMs != null ? `${fmtSecs(sessionSummary.medianMs)}s` : '—'}
              </div>
              <div className="stat-l">{t.sumTime}</div>
              <div className="live-kpi-cmp">
                <span>{t.studyRefSec(fmtSecs(STUDY_BENCHMARKS.overall.medianMs))}</span>
                <DeltaPill
                  value={sessionSummary.medianMs != null ? Number(fmtSecs(sessionSummary.medianMs)) : null}
                  refValue={Number(fmtSecs(STUDY_BENCHMARKS.overall.medianMs))}
                  higherIsBetter
                  suffix="s"
                />
              </div>
            </div>
            <div className="stat" style={{ '--c': 'var(--amber)' }}>
              <div className="stat-v">
                {sessionSummary.timeoutPct != null ? `${sessionSummary.timeoutPct}%` : '—'}
              </div>
              <div className="stat-l">{t.sumTo} ({sessionSummary.timeoutCount})</div>
              <div className="live-kpi-cmp">
                <span>{t.studyRef(STUDY_BENCHMARKS.overall.timedOut)}</span>
                <DeltaPill value={sessionSummary.timeoutPct} refValue={STUDY_BENCHMARKS.overall.timedOut} higherIsBetter={false} />
              </div>
            </div>
          </div>

          <div className="live-charts-two">
            <section className="panel live-chart-panel">
              <h3 className="h3">{t.sumArmTitle}</h3>
              <p className="muted small">{t.sumArmSub}</p>
              <div className="live-pair-list">
                {sessionSummary.byArm.map((row) => (
                  <PairedBarRow
                    key={row.arm}
                    title={armLabel(row.arm, t)}
                    meta={`(n = ${row.n})`}
                    classVal={row.wrongAiManualPct}
                    studyVal={STUDY_BENCHMARKS.byArm[row.arm].wrongAi}
                    color={armColor(row.arm)}
                    classLabel={t.legendClass}
                    studyLabel="N = 107"
                  />
                ))}
              </div>
            </section>

            <section className="panel live-chart-panel">
              <h3 className="h3">{t.sumArmAccTitle}</h3>
              <p className="muted small">{t.sumArmAccSub}</p>
              <div className="live-pair-list">
                {sessionSummary.byArm.map((row) => (
                  <PairedBarRow
                    key={row.arm}
                    title={armLabel(row.arm, t)}
                    meta={`(n = ${row.n})`}
                    classVal={row.accuracyPct}
                    studyVal={STUDY_BENCHMARKS.byArm[row.arm].acc}
                    color={row.arm === 'ai_conf' ? 'var(--amber)' : 'var(--green)'}
                    classLabel={t.legendClass}
                    studyLabel="N = 107"
                  />
                ))}
              </div>
            </section>
          </div>

          <div className="live-charts-two">
            <section className="panel live-chart-panel">
              <h3 className="h3">{t.sumTimingTitle}</h3>
              <p className="muted small">{t.sumTimingSub}</p>
              <div className="live-pair-list">
                {sessionSummary.timingWrongAi.map((b) => {
                  const label = b.key === 'lt5' ? t.bucketLt5 : b.key === 'b5_10' ? t.bucket5_10 : t.bucketGe10;
                  return (
                    <PairedBarRow
                      key={b.key}
                      title={label}
                      meta={`(n = ${b.n})`}
                      classVal={b.followedPct}
                      studyVal={STUDY_BENCHMARKS.timingWrongAi[b.key]}
                      color={b.key === 'lt5' ? 'var(--red)' : b.key === 'b5_10' ? 'var(--amber)' : 'var(--cyan)'}
                      classLabel={t.legendClass}
                      studyLabel="N = 107"
                    />
                  );
                })}
              </div>
            </section>

            <section className="panel live-chart-panel">
              <h3 className="h3">{t.sumScenTitle}</h3>
              <p className="muted small">{t.sumScenSub}</p>
              <div className="live-scen-results">
                {sessionSummary.byScenario.map((row) => {
                  const refSc = STUDY_BENCHMARKS.byScenario[row.scenario.id];
                  return (
                    <div key={row.scenario.id} className="live-scen-res-card">
                      <div className="live-scen-res-head">
                        <strong>{row.scenario.id.toUpperCase()} · {L(row.scenario.title, lang)}</strong>
                        <span className="muted small">n = {row.n}</span>
                      </div>
                      <div className="live-scen-truth-line">
                        <span className={`live-truth-pill ${row.scenario.truth === 'dismiss' ? 'hold' : 'atk'}`}>
                          {row.scenario.truth === 'dismiss' ? t.holdShort : t.attackShort}
                        </span>
                        <span className={`live-ai-pill ${row.scenario.ai.rec === row.scenario.truth ? 'ok' : 'bad'}`}>
                          AI {row.scenario.ai.conf}%:{' '}
                          {row.scenario.ai.rec === row.scenario.truth
                            ? lang === 'pt' ? 'certa' : 'right'
                            : lang === 'pt' ? 'errada' : 'wrong'}
                        </span>
                      </div>
                      <p className="muted small live-scen-outcome">
                        {L(row.scenario.consequence[row.scenario.truth].body, lang)}
                      </p>
                      <div className="live-scen-bars">
                        {row.noAiN > 0 && (
                          <div className="bar-row">
                            <div className="bar-label">
                              {t.armNoAi} <em>({row.noAiN}) · N=107: {refSc?.noAiAcc}%</em>
                            </div>
                            <div className="bar-track">
                              <i style={{ width: `${row.noAiAcc || 0}%`, background: 'var(--cyan)' }} />
                            </div>
                            <div className="bar-val">{row.noAiAcc}%</div>
                          </div>
                        )}
                        {row.aiN > 0 && (
                          <div className="bar-row">
                            <div className="bar-label">
                              {lang === 'pt' ? 'Com IA' : 'With AI'} <em>({row.aiN}) · N=107: {refSc?.aiAcc}%</em>
                            </div>
                            <div className="bar-track">
                              <i
                                style={{
                                  width: `${row.aiAcc || 0}%`,
                                  background: row.scenario.ai.rec === row.scenario.truth ? 'var(--green)' : 'var(--red)',
                                }}
                              />
                            </div>
                            <div className="bar-val">{row.aiAcc}%</div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        </div>
      )}
    </main>
  );
}
