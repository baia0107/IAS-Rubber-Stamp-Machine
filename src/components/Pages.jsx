import React, { useState } from 'react';
import { CASES, AGE_RANGES, GENDERS, OCCUPATIONS, L, SCENARIOS } from '../content.js';
import { summarize, fmtSecs } from '../lib.js';
import CaseArt from './CaseArt.jsx';

export function Icon({ name, size = 22 }) {
  const p = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true };
  switch (name) {
    case 'investigate':
      return <svg {...p}><path d="M5 21V4" /><path d="M5 4h11l-2 4 2 4H5" /></svg>;
    case 'dismiss':
      return <svg {...p}><circle cx="12" cy="12" r="9" /><path d="m8.5 8.5 7 7M15.5 8.5l-7 7" /></svg>;
    case 'arrow':
      return <svg {...p}><path d="M7 17 17 7M8 7h9v9" /></svg>;
    case 'ai':
      return <svg {...p}><rect x="4" y="6" width="16" height="12" rx="3" /><path d="M9 11v2M15 11v2M12 3v3" /></svg>;
    case 'evidence':
      return <svg {...p}><path d="M4 5h16v11H9l-5 4z" /></svg>;
    case 'clock':
      return <svg {...p}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>;
    case 'check':
      return <svg {...p}><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>;
    default:
      return null;
  }
}

export const DECISION_COLOR = { investigate: 'var(--amber)', dismiss: 'var(--green)' };

/* ───────────── Landing ───────────── */
export function Landing({ s, onStart, onResults, onCases, busy, error, completed }) {
  return (
    <main className="page landing">
      <div className="landing-inner">
        <div className="eyebrow"><span className="dot" /> LIVE ALERT REVIEW · SIMULATION</div>
        <h1 className="title">
          THE RUBBER<br />STAMP MACHINE
        </h1>
        <p className="lead">{s.landing.sub}</p>
        <ul className="indicators">
          {s.landing.ind.map((t, i) => (
            <li key={i}><Icon name={['clock', 'investigate', 'check'][i]} size={16} />{t}</li>
          ))}
        </ul>
        {completed ? (
          <>
            <button className="btn primary big" disabled>{s.landing.doneCta}</button>
            <p className="fine">{s.landing.doneText}</p>
          </>
        ) : (
          <>
            <button className="btn primary big" onClick={onStart} disabled={busy}>
              {busy ? s.loading : s.landing.cta}
            </button>
            {error && <p className="error">{s.errorConn}</p>}
            <p className="fine">{s.landing.note}</p>
          </>
        )}
        <button className="link" onClick={onResults}>{s.landing.results} →</button>
        <button className="link" onClick={onCases}>{s.landing.cases} →</button>
      </div>
    </main>
  );
}

export function Briefing({ s, onNext }) {
  const b = s.brief;
  return (
    <main className="page narrow">
      <div className="eyebrow"><span className="dot" /> {b.tag}</div>
      <h2 className="h2">{b.title}</h2>
      {b.paras.map((t, i) => <p key={i} className="muted">{t}</p>)}
      <h3 className="h3">{b.mission}</h3>
      <div className="decisions">
        {['investigate', 'dismiss'].map((k) => (
          <div key={k} className="decision-card" style={{ '--c': DECISION_COLOR[k] }}>
            <div className="ic"><Icon name={k} size={26} /></div>
            <div><strong>{s.how[k]}</strong><p>{s.how[k + 'D']}</p></div>
          </div>
        ))}
      </div>
      <p className="fine">{b.fiction}</p>
      <button className="btn primary big" onClick={onNext}>{b.cta}</button>
    </main>
  );
}

export function Cases({ s, lang, onBack }) {
  return (
    <main className="page narrow">
      <button className="link back" onClick={onBack}>← {s.cases.back}</button>
      <h2 className="h2">{s.cases.title}</h2>
      <p className="muted">{s.cases.intro}</p>
      <div className="cards">
        {CASES.map((c) => (
          <a key={c.id} className="case" href={c.url} target="_blank" rel="noopener noreferrer">
            <div className="case-img">{c.image ? <img src={c.image} alt="" loading="lazy" /> : <CaseArt kind={c.art} />}</div>
            <div className="case-body">
              <h3>{L(c.title, lang)}</h3>
              <p>{L(c.text, lang)}</p>
              <span className="case-src">{c.source} · {s.ctx.read} <Icon name="arrow" size={14} /></span>
            </div>
          </a>
        ))}
      </div>
    </main>
  );
}

/* ───────────── Context ───────────── */
function Choice({ options, value, onChange }) {
  return (
    <div className="seg" role="radiogroup">
      {options.map(([id, label]) => (
        <button key={id} type="button" role="radio" aria-checked={value === id} className={value === id ? 'on' : ''} onClick={() => onChange(id)}>
          {label}
        </button>
      ))}
    </div>
  );
}

export function Context({ s, lang, value, onChange, onNext }) {
  const opts = Object.entries(s.ctx.opts);
  const ok = value.heard_before && value.knew_military;
  return (
    <main className="page narrow">
      <h2 className="h2">{s.ctx.title}</h2>
      <p className="muted">{s.ctx.lead}</p>
      <div className="cards">
        {CASES.map((c) => (
          <a key={c.id} className="case" href={c.url} target="_blank" rel="noopener noreferrer">
            <div className="case-img">{c.image ? <img src={c.image} alt="" loading="lazy" /> : <CaseArt kind={c.art} />}</div>
            <div className="case-body">
              <h3>{L(c.title, lang)}</h3>
              <p>{L(c.text, lang)}</p>
              <span className="case-src">{c.source} · {s.ctx.read} <Icon name="arrow" size={14} /></span>
            </div>
          </a>
        ))}
      </div>

      <section className="panel before">
        <h3>{s.ctx.before}</h3>
        <div className="q">
          <p>{s.ctx.q1}</p>
          <Choice options={opts} value={value.heard_before} onChange={(v) => onChange({ heard_before: v })} />
        </div>
        <div className="q">
          <p>{s.ctx.q2}</p>
          <Choice options={opts} value={value.knew_military} onChange={(v) => onChange({ knew_military: v })} />
        </div>
      </section>

      <p className="closing">{s.ctx.closing}</p>
      <button className="btn primary big" disabled={!ok} onClick={onNext}>{s.ctx.cta}</button>
    </main>
  );
}

/* ───────────── Profile + consent ───────────── */
export function Profile({ s, lang, value, onChange, onNext }) {
  const [modal, setModal] = useState(false);
  const ok = value.age_range && value.ai_familiarity && value.consent;
  return (
    <main className="page narrow">
      <h2 className="h2">{s.profile.title}</h2>
      <p className="muted">{s.profile.intro}</p>

      <div className="panel form">
        <label className="field">
          <span>{s.profile.age}</span>
          <select value={value.age_range || ''} onChange={(e) => onChange({ age_range: e.target.value })}>
            <option value="">{s.profile.select}</option>
            {AGE_RANGES.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
        </label>

        <div className="field">
          <span>{s.profile.gender} <em>({s.profile.optional})</em></span>
          <div className="seg wrap">
            {GENDERS.map((g) => (
              <button key={g.id} type="button" className={value.gender === g.id ? 'on' : ''} onClick={() => onChange({ gender: value.gender === g.id ? null : g.id })}>
                {L(g, lang)}
              </button>
            ))}
          </div>
        </div>

        <label className="field">
          <span>{s.profile.occ} <em>({s.profile.optional})</em></span>
          <select value={value.occupation || ''} onChange={(e) => onChange({ occupation: e.target.value || null })}>
            <option value="">{s.profile.select}</option>
            {OCCUPATIONS.map((o) => <option key={o.id} value={o.id}>{L(o, lang)}</option>)}
          </select>
        </label>

        <div className="field">
          <span>{s.profile.fam}</span>
          <div className="scale">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" className={value.ai_familiarity === n ? 'on' : ''} onClick={() => onChange({ ai_familiarity: n })}>{n}</button>
            ))}
          </div>
          <div className="scale-labels"><span>{s.profile.famLow}</span><span>{s.profile.famHigh}</span></div>
        </div>
      </div>

      <label className="consent">
        <input type="checkbox" checked={!!value.consent} onChange={(e) => onChange({ consent: e.target.checked })} />
        <span>
          {s.profile.consentPre}
          <button type="button" className="inline-link" onClick={(e) => { e.preventDefault(); setModal(true); }}>{s.profile.consentLink}</button>
          {s.profile.consentPost}
        </span>
      </label>

      <button className="btn primary big" disabled={!ok} onClick={onNext}>{s.profile.cta}</button>

      {modal && (
        <div className="modal-back" onClick={() => setModal(false)} role="dialog" aria-modal="true" aria-label={s.profile.modalTitle}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>{s.profile.modalTitle}</h3>
            <div className="modal-body">{s.profile.privacy.map((p, i) => <p key={i}>{p}</p>)}</div>
            <button className="btn" onClick={() => setModal(false)}>{s.profile.close}</button>
          </div>
        </div>
      )}
    </main>
  );
}

/* ───────────── How it works ───────────── */
export function How({ s, onNext }) {
  const d = [
    ['investigate', s.how.investigate, s.how.investigateD],
    ['dismiss', s.how.dismiss, s.how.dismissD],
  ];
  return (
    <main className="page narrow">
      <h2 className="h2">{s.how.title}</h2>
      <ul className="how-list">
        {s.how.items.map((t, i) => <li key={i}><span className="num">{i + 1}</span>{t}</li>)}
      </ul>
      <h3 className="h3">{s.how.decisions}</h3>
      <div className="decisions">
        {d.map(([k, name, desc]) => (
          <div key={k} className="decision-card" style={{ '--c': DECISION_COLOR[k] }}>
            <div className="ic"><Icon name={k} size={26} /></div>
            <div><strong>{name}</strong><p>{desc}</p></div>
          </div>
        ))}
      </div>
      <button className="btn primary big" onClick={onNext}>{s.how.cta}</button>
    </main>
  );
}

/* ───────────── Personal results + replay ───────────── */
function Stat({ label, value, sub, accent }) {
  return (
    <div className="stat" style={accent ? { '--c': accent } : undefined}>
      <div className="stat-v">{value}</div>
      <div className="stat-l">{label}</div>
      {sub && <div className="stat-s">{sub}</div>}
    </div>
  );
}

// Future-ready replay: everything it needs is already stored per answer (decision, ms, evidence seen, tone).
export function ReplayPanel({ s, lang, answers }) {
  return (
    <div className="replay">
      {answers.map((a, i) => {
        const sc = SCENARIOS.find((x) => x.id === a.scenarioId);
        const contraSeen = a.evidenceSeen.some((e) => e.tone === 'contradicts');
        const contraExists = sc.evidence.some((e) => e.tone === 'contradicts');
        const lines = [];
        if (a.timedOut) lines.push(s.results.replayExpired);
        else lines.push(s.results.replayDecided(s.sim.decisionWord[a.decision], fmtSecs(a.ms)));
        if (a.aiShown && a.followed) lines.push(a.aiCorrect ? s.results.replayAccepted : s.results.replayAcceptedWrong);
        if (a.aiShown && contraSeen) lines.push(s.results.replayContra);
        else if (a.aiShown && contraExists) lines.push(s.results.replayContraLater);
        return (
          <div key={a.scenarioId} className="replay-item">
            <div className="replay-head">
              <span>{i + 1}</span><strong>{L(sc.title, lang)}</strong>
              <em style={{ color: DECISION_COLOR[sc.truth] }}>{s.results.correctWas}: {s.sim.decisionWord[sc.truth]}</em>
            </div>
            <ul>{lines.map((l, j) => <li key={j}>{l}</li>)}</ul>
          </div>
        );
      })}
    </div>
  );
}

export function Results({ s, lang, answers, hasAI, onNext }) {
  const [open, setOpen] = useState(false);
  const r = summarize(answers);
  const na = s.results.na;
  return (
    <main className="page narrow">
      <h2 className="h2">{s.results.title}</h2>
      <div className="stats">
        <Stat label={s.results.completed} value={`${r.completed}/${SCENARIOS.length}`} />
        <Stat label={s.results.followed} value={hasAI ? `${r.followed}/${r.aiShown}` : na} accent="var(--violet)" />
        <Stat label={s.results.wrongFollowed} value={hasAI ? `${r.wrongFollowed}/${r.wrongShown}` : na} accent="var(--red)" />
        <Stat label={s.results.avgTime} value={r.avgMs != null ? `${fmtSecs(r.avgMs)} ${s.results.secs}` : na} />
        <Stat label={s.results.accuracy} value={r.accuracy != null ? `${r.accuracy.toFixed(0)}%` : na} accent="var(--cyan)" />
        <Stat label={s.results.avgConf} value={r.avgConf != null ? `${r.avgConf.toFixed(1)}/5` : na} />
      </div>
      <p className="reflect">{hasAI ? s.results.reflect : s.results.reflectNoAI}</p>
      <div className="reveal"><Icon name="ai" size={20} /><p>{hasAI ? s.results.reveal : s.results.revealNoAI}</p></div>

      <button className="replay-toggle" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span>{s.results.replay}</span><small>{open ? s.results.replayHide : s.results.replaySoon}</small>
      </button>
      {open && <ReplayPanel s={s} lang={lang} answers={answers} />}

      <button className="btn primary big" onClick={onNext}>{s.results.cta}</button>
    </main>
  );
}

/* ───────────── Debrief ───────────── */
export function Debrief({ s, onResults, onHome }) {
  return (
    <main className="page narrow debrief">
      <h2 className="debrief-title">
        {s.debrief.title1}<br /><span>{s.debrief.title2}</span>
      </h2>
      <ol className="principles">
        {s.debrief.principles.map(([h, d], i) => (
          <li key={i} style={{ '--i': i }}>
            <span className="pn">{i + 1}</span>
            <div><strong>{h}</strong><p>{d}</p></div>
          </li>
        ))}
      </ol>
      <p className="muted center">{s.debrief.thanks}</p>
      <button className="btn primary big" onClick={onResults}>{s.debrief.cta}</button>
      <button className="link" onClick={onHome}>{s.debrief.home}</button>
    </main>
  );
}

/* ───────────── Simple message page (done / closed) ───────────── */
export function Message({ title, text, onResults, resultsLabel }) {
  return (
    <main className="page landing">
      <div className="landing-inner">
        <div className="done-ic"><Icon name="check" size={30} /></div>
        <h2 className="h2 center">{title}</h2>
        <p className="lead">{text}</p>
        {onResults && <button className="link" onClick={onResults}>{resultsLabel} →</button>}
      </div>
    </main>
  );
}
