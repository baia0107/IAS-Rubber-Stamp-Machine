import React, { useCallback, useEffect, useRef, useState } from 'react';
import { S } from './i18n.js';
import { SCENARIOS } from './content.js';
import { getToken, getStatus, joinParticipant, saveProfile, saveResponse, completeParticipant, store, isDemo } from './api.js';
import { Landing, Cases, Briefing, Profile, Results, Debrief, Message } from './components/Pages.jsx';
import Simulation from './components/Simulation.jsx';
import Dashboard from './components/Dashboard.jsx';

const initialLang = () => {
  const saved = store.get('rsm_lang');
  if (saved === 'pt' || saved === 'en') return saved;
  return (navigator.language || 'en').toLowerCase().startsWith('pt') ? 'pt' : 'en';
};

const loadProgress = () => {
  try {
    return JSON.parse(store.get('rsm_progress')) || null;
  } catch {
    return null;
  }
};

const toRow = (a) => ({
  scenario_id: a.scenarioId,
  position: a.position,
  decision: a.decision,
  timed_out: a.timedOut,
  response_ms: a.ms,
  confidence: a.conf,
  ai_shown: a.aiShown,
  ai_recommendation: a.aiRec,
  ai_correct: a.aiCorrect,
  followed_ai: a.followed,
  scenario_condition: a.condition,
  ground_truth: a.truth,
  evidence_seen: a.evidenceSeen,
});

export default function App() {
  const [lang, setLang] = useState(initialLang);
  const s = S[lang];
  const [step, setStep] = useState('boot'); // boot | landing | context | profile | how | sim | results | debrief | done | closed
  const [showDash, setShowDash] = useState(() => window.location.hash === '#/results');
  const [condition, setCondition] = useState(null);
  const [profile, setProfile] = useState({});
  const [answers, setAnswers] = useState([]);
  const [idx, setIdx] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [completed, setCompleted] = useState(false);
  const token = useRef(null);

  useEffect(() => {
    document.documentElement.lang = lang === 'pt' ? 'pt-PT' : 'en';
    store.set('rsm_lang', lang);
  }, [lang]);

  useEffect(() => {
    const onHash = () => setShowDash(window.location.hash === '#/results');
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // Boot: one participation per browser. Same token → same condition, never a second submission.
  useEffect(() => {
    (async () => {
      token.current = getToken();
      try {
        const st = await getStatus(token.current);
        if (st.completed) { setCompleted(true); return setStep('landing'); }
        if (st.exists) {
          const pr = loadProgress();
          const j = await joinParticipant(token.current, lang);
          if (j.completed) { setCompleted(true); return setStep('landing'); }
          setCondition(j.condition);
          if (pr && pr.step && pr.step !== 'landing') {
            setProfile(pr.profile || {});
            setAnswers(pr.answers || []);
            setIdx(pr.idx || 0);
            return setStep(pr.step === 'context' ? 'profile' : pr.step === 'how' ? 'briefing' : pr.step);
          }
        } else if (st.open === false) {
          return setStep('closed');
        }
      } catch {
        /* offline at boot: fall through to landing; start will retry */
      }
      setStep('landing');
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const persist = useCallback((patch) => {
    const cur = loadProgress() || {};
    store.set('rsm_progress', JSON.stringify({ ...cur, ...patch }));
  }, []);

  const go = (next, extra = {}) => {
    setStep(next);
    persist({ step: next, ...extra });
    window.scrollTo(0, 0);
  };

  const start = async () => {
    setBusy(true);
    setError(false);
    try {
      const j = await joinParticipant(token.current, lang);
      if (j.closed) return setStep('closed');
      if (j.completed) { setCompleted(true); return setStep('landing'); }
      setCondition(j.condition);
      go('profile');
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  };

  const patchProfile = (p) => {
    const next = { ...profile, ...p };
    setProfile(next);
    persist({ profile: next });
  };

  const submitProfile = () => {
    saveProfile(token.current, {
      consent: !!profile.consent,
      age_range: profile.age_range,
      gender: profile.gender || null,
      occupation: profile.occupation || null,
      ai_familiarity: profile.ai_familiarity,
      heard_before: profile.heard_before,
      knew_military: profile.knew_military,
      lang,
    });
    go('briefing');
  };

  const onAnswer = (a) => {
    saveResponse(token.current, toRow(a));
    const next = [...answers, a];
    setAnswers(next);
    if (idx + 1 < SCENARIOS.length) {
      setIdx(idx + 1);
      persist({ answers: next, idx: idx + 1 });
      window.scrollTo(0, 0);
    } else {
      completeParticipant(token.current);
      go('results', { answers: next });
    }
  };

  const openDash = () => {
    window.location.hash = '#/results';
  };
  const closeDash = () => {
    history.replaceState(null, '', window.location.pathname + window.location.search);
    setShowDash(false);
  };

  const inSim = step === 'sim' && !showDash;

  let body;
  if (showDash) body = <Dashboard s={s} lang={lang} onBack={closeDash} />;
  else {
    switch (step) {
      case 'boot':
        body = <main className="page landing"><p className="muted">{s.loading}</p></main>;
        break;
      case 'landing':
        body = <Landing s={s} onStart={start} onResults={openDash} onCases={() => setStep('cases')} busy={busy} error={error} completed={completed} />;
        break;
      case 'profile':
        body = <Profile s={s} lang={lang} value={profile} onChange={patchProfile} onNext={submitProfile} />;
        break;
      case 'briefing':
        body = <Briefing s={s} onNext={() => go('sim', { idx: 0, answers: [] })} />;
        break;
      case 'cases':
        body = <Cases s={s} lang={lang} onBack={() => setStep('landing')} />;
        break;
      case 'sim':
        body = <Simulation condition={condition} lang={lang} s={s} idx={idx} onAnswer={onAnswer} />;
        break;
      case 'results':
        body = <Results s={s} lang={lang} answers={answers} hasAI={answers.some((a) => a.aiShown)} onNext={() => go('debrief')} />;
        break;
      case 'debrief':
        body = <Debrief s={s} onResults={openDash} onHome={() => { setCompleted(true); setStep('landing'); window.scrollTo(0, 0); }} />;
        break;
      case 'done':
        body = <Message title={s.done.title} text={s.done.text} onResults={openDash} resultsLabel={s.landing.results} />;
        break;
      case 'closed':
        body = <Message title={s.closed.title} text={s.closed.text} onResults={openDash} resultsLabel={s.landing.results} />;
        break;
      default:
        body = null;
    }
  }

  return (
    <div className={`app ${inSim ? 'is-sim' : ''}`}>
      <div className="ambience" aria-hidden="true">
        <i className="scr a" /><i className="scr b" /><i className="scr c" /><i className="scr d" />
        <div className="grid" />
        <div className="vignette" />
      </div>
      <header className="topbar">
        <div className="brand">
          <span className="logo" aria-hidden="true"><i /><i /></span>
          <span>{s.brand}</span>
        </div>
        <div className="lang" role="group" aria-label="Language">
          <button className={lang === 'pt' ? 'on' : ''} onClick={() => setLang('pt')}>PT</button>
          <button className={lang === 'en' ? 'on' : ''} onClick={() => setLang('en')}>EN</button>
        </div>
      </header>
      <div className="content">{body}</div>
      {!inSim && <footer className="foot">{s.footer}{isDemo ? ' · demo mode' : ''}</footer>}
    </div>
  );
}
