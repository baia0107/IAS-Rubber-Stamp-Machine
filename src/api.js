// Data layer. Talks to Supabase through RPC functions (see supabase/schema.sql).
// If no Supabase env vars are set, everything runs in an offline DEMO mode using localStorage.

import { SCENARIOS, CONDITIONS, AGE_RANGES, GENDERS, getScenarioCondition } from './content.js';

const URL = import.meta.env.VITE_SUPABASE_URL;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;
export const isDemo = !URL || !KEY;

// ---------- safe storage ----------
const mem = {};
export const store = {
  get(k) {
    try {
      return localStorage.getItem(k);
    } catch {
      return mem[k] ?? null;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem(k, v);
    } catch {
      mem[k] = v;
    }
  },
  del(k) {
    try {
      localStorage.removeItem(k);
    } catch {
      delete mem[k];
    }
  },
};

export function getToken() {
  let t = store.get('rsm_token');

  if (!t) {
    t =
      typeof crypto !== 'undefined' &&
      typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
            const r = Math.random() * 16 | 0;
            const v = c === 'x' ? r : (r & 0x3) | 0x8;
            return v.toString(16);
          });

    store.set('rsm_token', t);
  }

  return t;
}

// ---------- remote (Supabase) ----------
// Legacy keys (anon, "eyJ...") are JWTs and go in both headers. New publishable keys ("sb_publishable_...")
// are not JWTs: sending them as a Bearer token makes Supabase answer 401, so they only go in `apikey`.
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
  if (!r.ok) throw new Error(`${fn}: ${r.status} ${await r.text()}`);
  const text = await r.text();
  return text ? JSON.parse(text) : null;
}

// Writes that fail (e.g. brief connection loss) are queued and re-sent in order.
const readOutbox = () => {
  try {
    return JSON.parse(store.get('rsm_outbox') || '[]');
  } catch {
    return [];
  }
};
const writeOutbox = (q) => store.set('rsm_outbox', JSON.stringify(q));

export async function flush() {
  const q = readOutbox();
  const rest = [];
  for (const job of q) {
    if (rest.length) {
      rest.push(job);
      continue;
    }
    try {
      await rpc(job.fn, job.args);
    } catch {
      rest.push(job);
    }
  }
  writeOutbox(rest);
  return rest.length === 0;
}

async function write(fn, args) {
  if (isDemo) return demo[fn](args);
  try {
    await flush();
    return await rpc(fn, args);
  } catch {
    const q = readOutbox();
    q.push({ fn, args });
    writeOutbox(q);
    return null;
  }
}

// ---------- public API ----------
export async function getStatus(token) {
  if (isDemo) return demo.get_status({ p_token: token });
  return rpc('get_status', { p_token: token });
}

export async function joinParticipant(token, lang) {
  if (isDemo) return demo.join_participant({ p_token: token, p_lang: lang });
  return rpc('join_participant', { p_token: token, p_lang: lang });
}

export const saveProfile = (token, p) => write('save_profile', { p_token: token, p });
export const saveResponse = (token, r) => write('save_response', { p_token: token, r });
export const completeParticipant = async (token) => {
  const out = await write('complete_participant', { p_token: token });
  if (!isDemo) await flush();
  return out;
};

export async function getResults() {
  if (isDemo) return demo.get_results();
  return rpc('get_results', {});
}

// ---------- demo backend (localStorage) ----------
const DB_KEY = 'rsm_demo_db';
const db = () => {
  try {
    return JSON.parse(store.get(DB_KEY)) || { participants: {}, responses: [] };
  } catch {
    return { participants: {}, responses: [] };
  }
};
const save = (d) => store.set(DB_KEY, JSON.stringify(d));

const pct = (n, d) => (d ? Math.round((1000 * n) / d) / 10 : null);
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);

function stats(rows) {
  const ai = rows.filter((r) => r.ai_shown);
  const wrong = ai.filter((r) => r.ai_correct === false);
  const wrongChosen = wrong.filter((r) => !r.timed_out);
  const wrongFollowed = wrong.filter((r) => r.followed_ai);
  const aiDecisions = rows.filter((r) => r.ai_shown && !r.timed_out && r.decision != null && typeof r.ai_correct === 'boolean');
  const correctAiDecisions = aiDecisions.filter((r) => r.ai_correct);
  const incorrectAiDecisions = aiDecisions.filter((r) => !r.ai_correct);
  const correctAiFollowed = correctAiDecisions.filter((r) => r.followed_ai);
  const correctAiContradicted = correctAiDecisions.filter((r) => !r.followed_ai);
  const incorrectAiFollowed = incorrectAiDecisions.filter((r) => r.followed_ai);
  const incorrectAiContradicted = incorrectAiDecisions.filter((r) => !r.followed_ai);
  const criticalUse = correctAiFollowed.length + incorrectAiContradicted.length;
  const chosen = rows.filter((r) => !r.timed_out);
  const timedRows = rows.filter((r) => r.condition === 3 || r.condition === 5);
  return {
    n: new Set(rows.map((r) => r.participant_id)).size,
    rsi: pct(wrongChosen.filter((r) => r.followed_ai).length, wrongChosen.length),
    rsi_total: pct(wrongFollowed.length, wrong.length),
    critical_use_pct: pct(criticalUse, aiDecisions.length),
    ai_correct_n: correctAiDecisions.length,
    ai_correct_followed_pct: pct(correctAiFollowed.length, correctAiDecisions.length),
    ai_correct_contradicted_pct: pct(correctAiContradicted.length, correctAiDecisions.length),
    ai_incorrect_n: incorrectAiDecisions.length,
    ai_incorrect_followed_pct: pct(incorrectAiFollowed.length, incorrectAiDecisions.length),
    ai_incorrect_contradicted_pct: pct(incorrectAiContradicted.length, incorrectAiDecisions.length),
    auto_pct: timedRows.length ? pct(timedRows.filter((r) => r.timed_out).length, timedRows.length) : null,
    accuracy_rate: pct(chosen.filter((r) => r.decision === r.ground_truth).length, chosen.filter((r) => r.decision).length),
    avg_ms: mean(chosen.filter((r) => r.response_ms != null).map((r) => r.response_ms)),
    avg_conf: mean(rows.filter((r) => r.confidence != null).map((r) => r.confidence)),
    conf_wrong_followed: mean(wrongFollowed.filter((r) => r.confidence != null).map((r) => r.confidence)),
  };
}

const settings = { experiment_open: true, results_visible: true, dashboard_min_n: 30 };

const demo = {
  get_status({ p_token }) {
    const d = db();
    const p = d.participants[p_token];
    return { open: settings.experiment_open, exists: !!p, completed: !!p?.completed, condition: p?.condition ?? null };
  },
  join_participant({ p_token }) {
    const d = db();
    let p = d.participants[p_token];
    if (!p) {
      if (!settings.experiment_open) return { closed: true };
      const counts = [1, 2, 3, 4, 5].map((c) => Object.values(d.participants).filter((x) => x.condition === c).length);
      const min = Math.min(...counts);
      const pool = [1, 2, 3, 4, 5].filter((c, i) => counts[i] === min);
      p = { condition: pool[Math.floor(Math.random() * pool.length)], completed: false };
      d.participants[p_token] = p;
      save(d);
    }
    return { condition: p.condition, completed: p.completed };
  },
  save_profile({ p_token, p }) {
    const d = db();
    if (d.participants[p_token] && !d.participants[p_token].completed) {
      Object.assign(d.participants[p_token], p);
      save(d);
    }
  },
  save_response({ p_token, r }) {
    const d = db();
    const p = d.participants[p_token];
    if (!p || p.completed) return;
    d.responses = d.responses.filter((x) => !(x.participant_id === p_token && x.scenario_id === r.scenario_id));
    d.responses.push({ ...r, participant_id: p_token });
    save(d);
  },
  complete_participant({ p_token }) {
    const d = db();
    if (d.participants[p_token]) d.participants[p_token].completed = true;
    save(d);
  },
  get_results() {
    const d = db();
    const done = Object.entries(d.participants).filter(([, p]) => p.completed);
    const doneIds = new Set(done.map(([id]) => id));
    const rows = d.responses
      .filter((r) => doneIds.has(r.participant_id))
      .map((r) => ({
        ...r,
        condition: r.scenario_condition,
        fam: d.participants[r.participant_id].ai_familiarity,
        age_range: d.participants[r.participant_id].age_range,
        gender: d.participants[r.participant_id].gender,
      }));
    const base = { visible: settings.results_visible, min_n: settings.dashboard_min_n, total: done.length, demo: true };
    if (!base.visible || done.length < base.min_n) return base;
    const demographicStats = (groups, field) => groups
      .map((level) => ({ level, ...stats(rows.filter((r) => r[field] === level)) }))
      .filter((group) => group.n >= 5);
    return {
      ...base,
      overall: stats(rows),
      by_condition: [1, 2, 3, 4, 5].map((c) => ({ condition: c, ...stats(rows.filter((r) => r.condition === c)) })),
      by_familiarity: [1, 2, 3, 4, 5].map((f) => ({ level: f, ...stats(rows.filter((r) => r.fam === f)) })),
      by_age_range: demographicStats(AGE_RANGES, 'age_range'),
      by_gender: demographicStats(GENDERS.map((g) => g.id), 'gender'),
    };
  },
};

// Demo helpers: generate plausible sample data so the dashboard can be previewed.
export function seedDemoData(count = 60) {
  const d = db();
  for (let i = 0; i < count; i++) {
    const id = `demo-${crypto.randomUUID()}`;
    const rotationStart = (i % 5) + 1;
    const fam = 1 + Math.floor(Math.random() * 5);
    const ageRange = AGE_RANGES[Math.floor(Math.random() * AGE_RANGES.length)];
    const gender = GENDERS[Math.floor(Math.random() * GENDERS.length)].id;
    d.participants[id] = {
      condition: rotationStart,
      completed: true,
      ai_familiarity: fam,
      age_range: ageRange,
      gender,
    };

    SCENARIOS.forEach((sc, pos) => {
      const scenarioCondition = getScenarioCondition(rotationStart, pos);
      const cfg = CONDITIONS[scenarioCondition];
      const aiCorrect = cfg.ai ? sc.ai.rec === sc.truth : null;

      // Illustrative demo behaviour only: time pressure slightly increases AI following.
      const pFollow = cfg.ai ? 0.45 + (cfg.time ? 0.18 : 0) + (cfg.expl ? 0.05 : 0) : 0;
      const followed = cfg.ai && Math.random() < pFollow;
      let decision;
      if (followed) decision = sc.ai.rec;
      else if (Math.random() < 0.68) decision = sc.truth;
      else decision = sc.truth === 'investigate' ? 'dismiss' : 'investigate';

      d.responses.push({
        participant_id: id,
        scenario_id: sc.id,
        position: pos,
        scenario_condition: scenarioCondition,
        decision,
        timed_out: false,
        response_ms: Math.round((cfg.time ? 9500 : 14500) + Math.random() * 5000 - 2500),
        confidence: 2 + Math.floor(Math.random() * 4),
        ai_shown: cfg.ai,
        ai_recommendation: cfg.ai ? sc.ai.rec : null,
        ai_correct: aiCorrect,
        followed_ai: cfg.ai ? decision === sc.ai.rec : false,
        ground_truth: sc.truth,
      });
    });
  }
  save(d);
}
export const clearDemoData = () => store.del(DB_KEY);
