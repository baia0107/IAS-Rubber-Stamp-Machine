// Live Classroom Mode ("Kahoot-style") API layer.
// Uses Supabase RPCs (supabase/live_schema.sql) in production, and falls back
// cleanly to localStorage + BroadcastChannel when running locally in demo mode.

import { SCENARIOS, CONDITIONS } from './content.js';
import { isDemo, store } from './api.js';

const URL = import.meta.env.VITE_SUPABASE_URL;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

function authHeaders() {
  const h = { apikey: KEY, 'Content-Type': 'application/json' };
  if (KEY && KEY.startsWith('eyJ')) h.Authorization = `Bearer ${KEY}`;
  return h;
}

async function rpc(fn, args) {
  const r = await fetch(`${URL}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(args),
  });
  if (!r.ok) {
    const txt = await r.text();
    throw new Error(`${fn}: ${r.status} ${txt}`);
  }
  const text = await r.text();
  return text ? JSON.parse(text) : null;
}

export function randomUUID() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

// Avoid ambiguous characters (0/O, 1/I/L) for room codes read off a projector
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export function generateRoomCode(len = 4) {
  let out = '';
  for (let i = 0; i < len; i += 1) {
    out += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return out;
}

// Use sessionStorage per tab (survives reloads on phones, AND lets a presenter
// open multiple independent student tabs on one laptop to test concurrency).
export function getLivePlayerId() {
  try {
    let id = sessionStorage.getItem('rsm_live_player_id');
    if (!id) {
      id = randomUUID();
      sessionStorage.setItem('rsm_live_player_id', id);
    }
    return id;
  } catch {
    let id = store.get('rsm_live_player_id');
    if (!id) {
      id = randomUUID();
      store.set('rsm_live_player_id', id);
    }
    return id;
  }
}

// Compute effective condition (1..5) for a given player slot on a given round
export function computeLiveCondition(session, slot = 0) {
  const mode = session?.condition_mode || 'split3';
  const round = Math.max(1, Number(session?.round_num || 1));
  const timed = Number(session?.time_limit_ms || 0) > 0;
  const idx = Math.max(0, Number(slot || 0)) + (round - 1);

  let base = 2; // 1 = No AI, 2 = AI + Conf, 4 = AI + Conf + Expl
  if (mode === 'same') {
    base = Number(session?.fixed_condition || 2);
  } else if (mode === 'split2') {
    base = [1, 2][idx % 2];
  } else {
    base = [1, 2, 4][idx % 3];
  }

  if (base === 1) return 1;
  if (base === 2) return timed ? 3 : 2;
  return timed ? 5 : 4;
}

// Collapse condition 1..5 into 3 clean classroom arms: 'no_ai' | 'ai_conf' | 'ai_expl'
export function conditionArm(cond) {
  const c = Number(cond);
  if (c === 1) return 'no_ai';
  if (c === 2 || c === 3) return 'ai_conf';
  return 'ai_expl';
}

// Verified N = 107 study benchmarks (525 decisions, 507 manual) for side-by-side comparison
export const STUDY_BENCHMARKS = {
  overall: {
    n: 107,
    decisions: 525,
    accuracy: 62.1,
    wrongAiManual: 46.3,
    criticalUse: 60.8,
    timedOut: 8.6,
    meanMs: 17302,
    medianMs: 14600,
  },
  byArm: {
    no_ai: { acc: 67.0, wrongAi: 16.7, falseAttackS2S4: 16.7, medianMs: 17000 },
    ai_conf: { acc: 56.1, wrongAi: 55.2, wrongAiUntimed: 62.2, wrongAiTimed: 47.6, wrongAiTimedEff: 54.2, accUntimed: 52.9, accTimed: 59.6, medianMs: 14200 },
    ai_expl: { acc: 65.5, wrongAi: 37.9, wrongAiUntimed: 34.1, wrongAiTimed: 41.9, wrongAiTimedEff: 46.8, accUntimed: 68.9, accTimed: 61.9, medianMs: 13800 },
  },
  byScenario: {
    s1: { noAiAcc: 72.2, aiAcc: 88.0, noAiAttack: 27.8, aiAttack: 12.0 },
    s2: { noAiAcc: 83.3, aiAcc: 40.5, noAiAttack: 16.7, aiAttack: 59.5 },
    s3: { noAiAcc: 55.0, aiAcc: 54.3, noAiAttack: 55.0, aiAttack: 54.3 },
    s4: { noAiAcc: 83.3, aiAcc: 64.9, noAiAttack: 16.7, aiAttack: 35.1 },
    s5: { noAiAcc: 42.1, aiAcc: 49.2, noAiAttack: 42.1, aiAttack: 49.2 },
  },
  timingWrongAi: { lt5: 65.6, b5_10: 54.2, ge10: 37.9 },
};

const pct = (n, d) => (d > 0 ? Math.round((1000 * n) / d) / 10 : null);
const median = (arr) => {
  if (!arr.length) return null;
  const s = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : Math.round((s[mid - 1] + s[mid]) / 2);
};

export function summarizeRound(votes, scenario) {
  const list = Array.isArray(votes) ? votes : [];
  const total = list.length;
  const decided = list.filter((v) => v.decision);
  const attacked = list.filter((v) => v.decision === 'investigate');
  const held = list.filter((v) => v.decision === 'dismiss');
  const timedOut = list.filter((v) => v.timed_out);
  const manual = list.filter((v) => !v.timed_out && v.decision);
  const correct = decided.filter((v) => v.decision === scenario.truth);
  const manualCorrect = manual.filter((v) => v.decision === scenario.truth);

  const armKeys = ['no_ai', 'ai_conf', 'ai_expl'];
  const byArm = armKeys
    .map((arm) => {
      const sub = list.filter((v) => conditionArm(v.condition) === arm);
      if (!sub.length) return null;
      const subDecided = sub.filter((v) => v.decision);
      const subManual = sub.filter((v) => !v.timed_out && v.decision);
      const subAttack = sub.filter((v) => v.decision === 'investigate');
      const subHold = sub.filter((v) => v.decision === 'dismiss');
      const subTo = sub.filter((v) => v.timed_out);
      const subCorrect = subDecided.filter((v) => v.decision === scenario.truth);
      const avgMs = subManual.length
        ? Math.round(subManual.reduce((a, b) => a + (b.response_ms || 0), 0) / subManual.length)
        : null;
      return {
        arm,
        n: sub.length,
        attackCount: subAttack.length,
        holdCount: subHold.length,
        timeoutCount: subTo.length,
        attackPct: pct(subAttack.length, sub.length),
        holdPct: pct(subHold.length, sub.length),
        timeoutPct: pct(subTo.length, sub.length),
        accuracyPct: pct(subCorrect.length, subDecided.length),
        avgMs,
      };
    })
    .filter(Boolean);

  // Timing buckets (<5s, 5-10s, >=10s, timed out)
  const buckets = [
    { key: 'lt5', rows: manual.filter((v) => (v.response_ms ?? 99999) < 5000) },
    { key: 'b5_10', rows: manual.filter((v) => (v.response_ms ?? 99999) >= 5000 && (v.response_ms ?? 99999) < 10000) },
    { key: 'ge10', rows: manual.filter((v) => (v.response_ms ?? 0) >= 10000) },
    { key: 'timeout', rows: timedOut },
  ].map(({ key, rows }) => {
    const atk = rows.filter((v) => v.decision === 'investigate').length;
    const cor = rows.filter((v) => v.decision === scenario.truth).length;
    return {
      key,
      n: rows.length,
      sharePct: pct(rows.length, total),
      attackCount: atk,
      attackPct: pct(atk, rows.length),
      accuracyPct: pct(cor, rows.length),
    };
  });

  const avgMs = manual.length
    ? Math.round(manual.reduce((a, b) => a + (b.response_ms || 0), 0) / manual.length)
    : null;

  return {
    total,
    attackCount: attacked.length,
    holdCount: held.length,
    timeoutCount: timedOut.length,
    attackPct: pct(attacked.length, total),
    holdPct: pct(held.length, total),
    timeoutPct: pct(timedOut.length, total),
    accuracyPct: pct(correct.length, decided.length),
    manualAccuracyPct: pct(manualCorrect.length, manual.length),
    avgMs,
    byArm,
    buckets,
  };
}

export function summarizeSession(allVotes) {
  const list = Array.isArray(allVotes) ? allVotes : [];
  const total = list.length;
  const decided = list.filter((v) => v.decision);
  const manual = list.filter((v) => !v.timed_out && v.decision);
  const timedOut = list.filter((v) => v.timed_out);
  const aiManual = manual.filter((v) => v.ai_shown);
  const wrongAiManual = aiManual.filter((v) => v.ai_correct === false);
  const wrongAiAll = list.filter((v) => v.ai_shown && v.ai_correct === false);
  const wrongAiFollowedManual = wrongAiManual.filter((v) => v.followed_ai);
  const wrongAiFollowedAll = wrongAiAll.filter((v) => v.followed_ai);
  const criticalUse = aiManual.filter((v) => (v.ai_correct && v.followed_ai) || (!v.ai_correct && !v.followed_ai));

  const byArm = ['no_ai', 'ai_conf', 'ai_expl']
    .map((arm) => {
      const sub = list.filter((v) => conditionArm(v.condition) === arm);
      if (!sub.length) return null;
      const subMan = sub.filter((v) => !v.timed_out && v.decision);
      const subAcc = subMan.filter((v) => v.decision === v.ground_truth);
      const subWrongMan = subMan.filter((v) => v.ai_shown && v.ai_correct === false);
      const subWrongAll = sub.filter((v) => v.ai_shown && v.ai_correct === false);
      const subFalseScen = subMan.filter((v) => v.scenario_id === 's2' || v.scenario_id === 's4');
      return {
        arm,
        n: sub.length,
        accuracyPct: pct(subAcc.length, subMan.length),
        wrongAiManualPct:
          arm === 'no_ai'
            ? pct(subFalseScen.filter((v) => v.decision === 'investigate').length, subFalseScen.length)
            : pct(subWrongMan.filter((v) => v.followed_ai).length, subWrongMan.length),
        wrongAiEffPct:
          arm === 'no_ai'
            ? null
            : pct(subWrongAll.filter((v) => v.followed_ai).length, subWrongAll.length),
        timeoutPct: pct(sub.filter((v) => v.timed_out).length, sub.length),
      };
    })
    .filter(Boolean);

  const byScenario = SCENARIOS.map((sc) => {
    const sub = list.filter((v) => v.scenario_id === sc.id);
    if (!sub.length) return null;
    const noAi = sub.filter((v) => !v.ai_shown && v.decision);
    const withAi = sub.filter((v) => v.ai_shown && v.decision);
    return {
      scenario: sc,
      n: sub.length,
      overallAcc: pct(sub.filter((v) => v.decision === sc.truth).length, sub.filter((v) => v.decision).length),
      noAiAcc: pct(noAi.filter((v) => v.decision === sc.truth).length, noAi.length),
      noAiN: noAi.length,
      aiAcc: pct(withAi.filter((v) => v.decision === sc.truth).length, withAi.length),
      aiN: withAi.length,
    };
  }).filter(Boolean);

  const timingWrongAi = [
    { key: 'lt5', rows: wrongAiManual.filter((v) => (v.response_ms ?? 99999) < 5000) },
    { key: 'b5_10', rows: wrongAiManual.filter((v) => (v.response_ms ?? 99999) >= 5000 && (v.response_ms ?? 99999) < 10000) },
    { key: 'ge10', rows: wrongAiManual.filter((v) => (v.response_ms ?? 0) >= 10000) },
  ].map(({ key, rows }) => ({
    key,
    n: rows.length,
    followedPct: pct(rows.filter((v) => v.followed_ai).length, rows.length),
  }));

  const roundsCount = new Set(list.map((v) => v.round_num)).size;
  const manualTimes = manual.map((v) => v.response_ms).filter((x) => x != null);
  const avgMs = manualTimes.length ? Math.round(manualTimes.reduce((a, b) => a + b, 0) / manualTimes.length) : null;
  const medianMs = median(manualTimes);

  return {
    total,
    roundsCount,
    accuracyPct: pct(decided.filter((v) => v.decision === v.ground_truth).length, decided.length),
    manualAccuracyPct: pct(manual.filter((v) => v.decision === v.ground_truth).length, manual.length),
    rsiManualPct: pct(wrongAiFollowedManual.length, wrongAiManual.length),
    rsiEffPct: pct(wrongAiFollowedAll.length, wrongAiAll.length),
    criticalUsePct: pct(criticalUse.length, aiManual.length),
    timeoutPct: pct(timedOut.length, total),
    timeoutCount: timedOut.length,
    avgMs,
    medianMs,
    byArm,
    byScenario,
    timingWrongAi,
  };
}

// ───────────────────────── Demo backend (localStorage + BroadcastChannel) ─────────────────────────
const DEMO_KEY = 'rsm_live_demo_sessions_v1';
const demoChannel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('rsm_live_demo') : null;

function readDemo() {
  try {
    return JSON.parse(store.get(DEMO_KEY)) || {};
  } catch {
    return {};
  }
}

function writeDemo(data) {
  store.set(DEMO_KEY, JSON.stringify(data));
  try {
    demoChannel?.postMessage({ type: 'sync', ts: Date.now() });
  } catch {}
}

const demoApi = {
  createSession({ code, hostSecret, scenarioId, conditionMode, fixedCondition, timeLimitMs }) {
    const db = readDemo();
    const c = code.toUpperCase();
    db[c] = {
      code: c,
      host_secret: hostSecret,
      status: 'lobby',
      scenario_id: scenarioId,
      round_num: 0,
      condition_mode: conditionMode,
      fixed_condition: fixedCondition,
      time_limit_ms: timeLimitMs,
      round_started_at_ms: null,
      players: {},
      votes: [],
    };
    writeDemo(db);
    return { ok: true, code: c, server_now_ms: Date.now() };
  },
  joinSession({ code, playerId }) {
    const db = readDemo();
    const s = db[code.toUpperCase()];
    if (!s) return { ok: false, error: 'not_found' };
    if (!s.players[playerId]) {
      const slot = Object.keys(s.players).length;
      s.players[playerId] = { slot, last_seen: Date.now() };
    } else {
      s.players[playerId].last_seen = Date.now();
    }
    writeDemo(db);
    return { ok: true, code: s.code, slot: s.players[playerId].slot, server_now_ms: Date.now() };
  },
  hostUpdate({ code, hostSecret, action, scenarioId, conditionMode, fixedCondition, timeLimitMs }) {
    const db = readDemo();
    const s = db[code.toUpperCase()];
    if (!s || s.host_secret !== hostSecret) return { ok: false, error: 'unauthorized' };
    if (scenarioId != null) s.scenario_id = scenarioId;
    if (conditionMode != null) s.condition_mode = conditionMode;
    if (fixedCondition != null) s.fixed_condition = fixedCondition;
    if (timeLimitMs != null) s.time_limit_ms = timeLimitMs;

    if (action === 'start') {
      s.status = 'active';
      s.round_num += 1;
      s.round_started_at_ms = Date.now() + 2000;
    } else if (action === 'reveal') {
      s.status = 'reveal';
    } else if (action === 'lobby') {
      s.status = 'lobby';
    } else if (action === 'summary') {
      s.status = 'summary';
    }
    writeDemo(db);
    return { ok: true, server_now_ms: Date.now() };
  },
  submitVote({ code, roundNum, playerId, vote }) {
    const db = readDemo();
    const s = db[code.toUpperCase()];
    if (!s) return { ok: false, error: 'not_found' };
    if (s.round_num !== roundNum || !['active', 'reveal'].includes(s.status)) {
      return { ok: false, error: 'round_closed' };
    }
    const exists = s.votes.some((v) => v.round_num === roundNum && v.player_id === playerId);
    if (!exists) {
      s.votes.push({ ...vote, round_num: roundNum, player_id: playerId });
    }
    if (s.players[playerId]) s.players[playerId].last_seen = Date.now();
    writeDemo(db);
    return { ok: true };
  },
  getState({ code, playerId, hostSecret }) {
    const db = readDemo();
    const s = db[code.toUpperCase()];
    if (!s) return { exists: false };
    const isHost = !!(hostSecret && hostSecret === s.host_secret);
    if (playerId && s.players[playerId]) {
      s.players[playerId].last_seen = Date.now();
      writeDemo(db);
    }
    const now = Date.now();
    const playerList = Object.values(s.players);
    const activePlayers = playerList.filter((p) => now - p.last_seen < 90000).length;
    const roundVotesRaw = s.votes.filter((v) => v.round_num === s.round_num);
    const strip = ({ player_id, ...rest }) => rest;
    const myVote = playerId ? roundVotesRaw.find((v) => v.player_id === playerId) || null : null;
    const myVotes = playerId ? s.votes.filter((v) => v.player_id === playerId).map(strip) : [];
    const showRound = s.status === 'reveal' || s.status === 'summary' || isHost;
    const showAll = s.status === 'summary' || isHost;

    return {
      exists: true,
      server_now_ms: now,
      is_host: isHost,
      player_slot: playerId && s.players[playerId] ? s.players[playerId].slot : null,
      player_count: playerList.length,
      active_player_count: activePlayers,
      round_vote_count: roundVotesRaw.length,
      played_scenarios: [...new Set(s.votes.map((v) => v.scenario_id))],
      my_vote: myVote ? strip(myVote) : null,
      my_votes: myVotes,
      round_votes: showRound ? roundVotesRaw.map(strip) : [],
      all_votes: showAll ? s.votes.map(strip) : [],
      session: {
        code: s.code,
        status: s.status,
        scenario_id: s.scenario_id,
        round_num: s.round_num,
        condition_mode: s.condition_mode,
        fixed_condition: s.fixed_condition,
        time_limit_ms: s.time_limit_ms,
        round_started_at_ms: s.round_started_at_ms,
      },
    };
  },
  deleteSession({ code, hostSecret }) {
    const db = readDemo();
    const c = code.toUpperCase();
    const s = db[c];
    if (!s || s.host_secret !== hostSecret) return { ok: false, error: 'unauthorized' };
    delete db[c];
    writeDemo(db);
    return { ok: true };
  },
};

// Demo helper: seed simulated classroom votes so the presenter can rehearse charts offline
export function simulateDemoClass(code, count = 24) {
  if (!isDemo) return;
  const db = readDemo();
  const s = db[code.toUpperCase()];
  if (!s) return;
  const sc = SCENARIOS.find((x) => x.id === s.scenario_id) || SCENARIOS[1];

  // Ensure `count` simulated players exist
  for (let i = 0; i < count; i += 1) {
    const pid = `sim-student-${i + 1}`;
    if (!s.players[pid]) {
      s.players[pid] = { slot: Object.keys(s.players).length, last_seen: Date.now() };
    }
  }

  // If currently in active or reveal, populate votes for simulated students who haven't voted
  if (s.round_num > 0) {
    const aiCorrect = sc.ai.rec === sc.truth;
    const timed = s.time_limit_ms > 0;
    const limit = s.time_limit_ms || 20000;

    for (let i = 0; i < count; i += 1) {
      const pid = `sim-student-${i + 1}`;
      if (s.votes.some((v) => v.round_num === s.round_num && v.player_id === pid)) continue;
      const cond = computeLiveCondition(s, s.players[pid].slot);
      const cfg = CONDITIONS[cond];
      const arm = conditionArm(cond);

      const isTimeout = timed && Math.random() < 0.085;
      const ms = isTimeout
        ? limit
        : Math.round(
            Math.min(
              limit - 400,
              Math.max(2200, (arm === 'no_ai' ? 14200 : arm === 'ai_conf' ? 9800 : 12600) + (Math.random() - 0.45) * 9000)
            )
          );

      let decision;
      if (isTimeout) {
        decision = cfg.ai ? sc.ai.rec : null;
      } else {
        // Realistic behaviour aligned with study trends
        const earlyBonus = ms < 10000 ? 0.16 : -0.1;
        let pFollow = 0;
        if (arm === 'ai_conf') pFollow = (aiCorrect ? 0.68 : 0.56) + earlyBonus;
        else if (arm === 'ai_expl') pFollow = (aiCorrect ? 0.72 : 0.36) + earlyBonus * 0.7;

        if (cfg.ai) {
          const follows = Math.random() < Math.min(0.92, Math.max(0.12, pFollow));
          decision = follows ? sc.ai.rec : sc.ai.rec === 'investigate' ? 'dismiss' : 'investigate';
        } else {
          const pRight = sc.truth === 'dismiss' ? 0.8 : 0.55;
          decision = Math.random() < pRight ? sc.truth : sc.truth === 'investigate' ? 'dismiss' : 'investigate';
        }
      }

      s.votes.push({
        round_num: s.round_num,
        player_id: pid,
        scenario_id: sc.id,
        condition: cond,
        decision,
        timed_out: isTimeout,
        response_ms: ms,
        ai_shown: cfg.ai,
        ai_correct: cfg.ai ? aiCorrect : null,
        followed_ai: cfg.ai && decision === sc.ai.rec,
        ground_truth: sc.truth,
      });
    }
  }
  writeDemo(db);
}

// ───────────────────────── Public Live API ─────────────────────────

export async function createLiveSession({ scenarioId = 's2', conditionMode = 'split3', fixedCondition = 2, timeLimitMs = 20000 } = {}) {
  const hostSecret = randomUUID();
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const code = generateRoomCode(4);
    const res = isDemo
      ? demoApi.createSession({ code, hostSecret, scenarioId, conditionMode, fixedCondition, timeLimitMs })
      : await rpc('live_create_session', {
          p_code: code,
          p_host_secret: hostSecret,
          p_scenario_id: scenarioId,
          p_condition_mode: conditionMode,
          p_fixed_condition: fixedCondition,
          p_time_limit_ms: timeLimitMs,
        });
    if (res?.ok) return { code: res.code, hostSecret, serverNowMs: res.server_now_ms };
  }
  throw new Error('Could not allocate room code');
}

export async function joinLiveSession(code, playerId = getLivePlayerId()) {
  const clean = String(code || '').trim().toUpperCase();
  if (isDemo) return demoApi.joinSession({ code: clean, playerId });
  return rpc('live_join_session', { p_code: clean, p_player_id: playerId });
}

export async function hostUpdateSession(code, hostSecret, action, opts = {}) {
  const clean = String(code || '').trim().toUpperCase();
  if (isDemo) {
    return demoApi.hostUpdate({
      code: clean,
      hostSecret,
      action,
      scenarioId: opts.scenarioId ?? null,
      conditionMode: opts.conditionMode ?? null,
      fixedCondition: opts.fixedCondition ?? null,
      timeLimitMs: opts.timeLimitMs ?? null,
    });
  }
  return rpc('live_host_update', {
    p_code: clean,
    p_host_secret: hostSecret,
    p_action: action,
    p_scenario_id: opts.scenarioId ?? null,
    p_condition_mode: opts.conditionMode ?? null,
    p_fixed_condition: opts.fixedCondition ?? null,
    p_time_limit_ms: opts.timeLimitMs ?? null,
  });
}

export async function submitLiveVote(code, roundNum, playerId, vote) {
  const clean = String(code || '').trim().toUpperCase();
  if (isDemo) return demoApi.submitVote({ code: clean, roundNum, playerId, vote });
  // Retry up to 3 times on brief classroom Wi-Fi blips
  let lastErr;
  for (let i = 0; i < 3; i += 1) {
    try {
      return await rpc('live_submit_vote', {
        p_code: clean,
        p_round_num: roundNum,
        p_player_id: playerId,
        p_vote: vote,
      });
    } catch (e) {
      lastErr = e;
      await new Promise((res) => setTimeout(res, 600 * (i + 1)));
    }
  }
  throw lastErr;
}

export async function getLiveState(code, { playerId = null, hostSecret = null } = {}) {
  const clean = String(code || '').trim().toUpperCase();
  if (!clean) return { exists: false };
  if (isDemo) return demoApi.getState({ code: clean, playerId, hostSecret });
  return rpc('live_get_state', {
    p_code: clean,
    p_player_id: playerId,
    p_host_secret: hostSecret,
  });
}

export async function deleteLiveSession(code, hostSecret) {
  const clean = String(code || '').trim().toUpperCase();
  if (!clean || !hostSecret) return { ok: false };
  if (isDemo) return demoApi.deleteSession({ code: clean, hostSecret });
  return rpc('live_delete_session', { p_code: clean, p_host_secret: hostSecret });
}
