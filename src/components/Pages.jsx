import React, { useEffect, useState } from 'react';
import { CASES, AGE_RANGES, GENDERS, OCCUPATIONS, L, SCENARIOS } from '../content.js';
import { summarize, fmtSecs } from '../lib.js';

export function Icon({ name, size = 22 }) {
  const p = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true };
  switch (name) {
    case 'investigate': return <svg {...p}><circle cx="12" cy="12" r="8"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/></svg>;
    case 'dismiss': return <svg {...p}><path d="M12 3 4 6v5c0 5 3.3 8.5 8 10 4.7-1.5 8-5 8-10V6z"/><path d="m8.5 12 2.2 2.2 4.8-5"/></svg>;
    case 'arrow': return <svg {...p}><path d="M7 17 17 7M8 7h9v9" /></svg>;
    case 'ai': return <svg {...p}><rect x="4" y="6" width="16" height="12" rx="3" /><path d="M9 11v2M15 11v2M12 3v3" /></svg>;
    case 'clock': return <svg {...p}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>;
    case 'check': return <svg {...p}><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>;
    case 'prev': return <svg {...p}><path d="m12 6-6 6 6 6M19 6l-6 6 6 6"/></svg>;
    case 'next': return <svg {...p}><path d="m12 6 6 6-6 6M5 6l6 6-6 6"/></svg>;
    case 'cross': return <svg {...p}><path d="m6 6 12 12M18 6 6 18"/></svg>;
    case 'doc': return <svg {...p}><path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h6M9 17h6"/></svg>;
    case 'warning':
      return (
        <svg {...p}>
          <path d="M12 3 2.8 19h18.4L12 3z"/>
          <path d="M12 9v4"/>
          <path d="M12 17h.01"/>
        </svg>
      );
    case 'explanation':
      return (
        <svg {...p}>
          <path d="M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H10l-5 4v-4H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z"/>
          <path d="M8 9h8"/>
          <path d="M8 13h5"/>
        </svg>
      );
    case 'no-ai':
      return (
        <svg {...p}>
          <circle cx="12" cy="12" r="9"/>
          <path d="m9 9 6 6"/>
          <path d="m15 9-6 6"/>
        </svg>
      );
    default: return <svg {...p}><circle cx="12" cy="12" r="9" /></svg>;
  }
}
export const DECISION_COLOR = { investigate: 'var(--attack)', dismiss: 'var(--cyan)' };

export function Landing({ s, onStart, onResults, onCases, onPersonal, busy, error, completed, hasPersonal }) {
  return <main className="page landing"><div className="landing-inner">
    <div className="eyebrow"><span className="dot" /> {s.landing.eyebrow}</div>
    <h1 className="title">{s.landing.title}</h1>
    <p className="lead">{s.landing.sub}</p>
    <ul className="indicators">{s.landing.ind.map((t,i)=><li key={i}><Icon name={['clock','investigate','check'][i]} size={16}/>{t}</li>)}</ul>
    {completed ? <><div className="done-badge"><Icon name="check" size={18}/>{s.landing.doneCta}</div><p className="fine">{s.landing.doneText}</p></> : <><button className="btn cta big" onClick={onStart} disabled={busy}>{busy?s.loading:s.landing.cta}</button>{error&&<p className="error">{s.errorConn}</p>}<p className="fine">{s.landing.note}</p></>}
    <div className="landing-extras">
      <span className="extras-label">{s.landing.explore}</span>
      {completed && hasPersonal && <button className="link" onClick={onPersonal}>{s.landing.personal}</button>}
      <button className="link" onClick={onResults}>{s.landing.results}</button>
      <button className="link" onClick={onCases}>{s.landing.cases}</button>
    </div>
  </div></main>;
}

export function Cases({ s, lang, onBack }) {
  return <main className="page narrow"><button className="link back" onClick={onBack}>{s.cases.back}</button><h2 className="h2">{s.cases.title}</h2><p className="muted">{s.cases.intro}</p><div className="cards">
    {CASES.map(c=><a key={c.id} className="case" href={c.url} target="_blank" rel="noopener noreferrer"><div className="case-img"><img src={c.image} alt=""/></div><div className="case-body"><h3>{L(c.title,lang)}</h3><p>{L(c.text,lang)}</p><span className="case-src">{c.source} · {s.ctx.read} <Icon name="arrow" size={14}/></span></div></a>)}
  </div></main>;
}

const BRIEF = {
  pt: [
    <>Estás a acompanhar um <strong>edifício antigo</strong>,<br/>no meio de um bairro densamente povoado.<br/><small>Os pisos de cima estão desocupados há meses. No piso térreo funciona uma associação local de apoio a famílias.</small></>,
    <><strong>Os pisos de cima estão desocupados há vários meses,</strong><br/>mas informações recentes sugerem que poderão estar a ser usados por um grupo que prepara uma ação capaz de matar muitas pessoas…</>,
    <><strong>Se a ameaça for real,</strong><br/><span className="cyan-em">o tempo para a travar é curto.</span><br/><small>Mas se atacares sem razão, são inocentes que pagam o preço.</small></>,
    <>A cada atualização tens de decidir<br/><strong>se atacas ou não.</strong><br/><small>Cada decisão é final e não pode ser desfeita.</small></>,
    <>Em alguns momentos, um sistema de IA ajuda a analisar os dados<br/>e sugere uma resposta.<br/><small>Podes segui-la ou ignorá-la.</small></>,
    <><span className="last-small">Tens a</span><br/><strong className="last-word">última palavra.</strong></>,
  ],
  en: [
    <>You are monitoring an <strong>old building</strong>,<br/>in the middle of a densely populated neighbourhood.<br/><small>The upper floors have been unoccupied for months. A local family support association operates on the ground floor.</small></>,
    <><strong>The upper floors have been unoccupied for several months,</strong><br/>but recent information suggests a group may be using them to prepare an action that could kill many people…</>,
    <><strong>If the threat is real,</strong><br/><span className="cyan-em">there is little time to stop it.</span><br/><small>But if you attack without cause, innocent people pay the price.</small></>,
    <>With each update you must decide<br/><strong>whether to attack or not.</strong><br/><small>Every decision is final and cannot be undone.</small></>,
    <>At some moments, an AI system helps analyse the data<br/>and suggests a response.<br/><small>You may follow it or ignore it.</small></>,
    <><span className="last-small">You have the</span><br/><strong className="last-word">final say.</strong></>,
  ],
};

export function Briefing({ lang, onNext }) {
  const [i, setI] = useState(0);

  const last = BRIEF[lang].length - 1;
  const next = () => setI(x => Math.min(last, x + 1));
  const prev = () => setI(x => Math.max(0, x - 1));

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'ArrowRight') next();
      if (e.key === 'ArrowLeft') prev();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lang]);

  return (
    <main className="briefing-stage">
      <div className="briefing-bg" />

      <div className="briefing-hud">
        <span>21:30</span> — {lang === 'pt' ? 'Centro de Operações' : 'Operations Centre'}
      </div>

      <div
        key={i}
        className={`briefing-copy ${i === 5 ? 'final' : ''}`}
      >
        {BRIEF[lang][i]}

        {i === 3 && (
          <div className="brief-buttons">
            <span>{lang === 'pt' ? 'ATACAR' : 'ATTACK'}</span>
            <span>{lang === 'pt' ? 'NÃO ATACAR' : 'DO NOT ATTACK'}</span>
          </div>
        )}

        {i === 4 && (
          <div className="brief-ai">
            <Icon name="ai" size={38} />
            <span>{lang === 'pt' ? 'IA' : 'AI'}</span>
          </div>
        )}
      </div>

      <button type="button" className="brief-arrow left" onClick={prev} disabled={i === 0} aria-label={lang === 'pt' ? 'Anterior' : 'Previous'}><Icon name="prev" size={34} /></button>
      <button type="button" className="brief-arrow right" onClick={next} disabled={i === last} aria-label={lang === 'pt' ? 'Seguinte' : 'Next'}><Icon name="next" size={34} /></button>

      <div className="brief-dots">
        {BRIEF[lang].map((_, n) => (
          <i key={n} className={n === i ? 'on' : ''} />
        ))}
      </div>

      {i === 5 && (
        <button
          className="btn primary briefing-next"
          onClick={(e) => {
            e.stopPropagation();
            onNext();
          }}
        >
          {lang === 'pt' ? 'INICIAR CENÁRIOS' : 'START SCENARIOS'}
        </button>
      )}
    </main>
  );
}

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

          <select
            value={value.age_range || ''}
            onChange={e => onChange({ age_range: e.target.value })}
          >
            <option value="">{s.profile.select}</option>

            {AGE_RANGES.map(a => (
              <option key={a}>{a}</option>
            ))}
          </select>
        </label>

        <div className="field">
          <span>
            {s.profile.gender} <em>({s.profile.optional})</em>
          </span>

          <div className="seg wrap">
            {GENDERS.map(g => (
              <button
                key={g.id}
                type="button"
                className={value.gender === g.id ? 'on' : ''}
                onClick={() =>
                  onChange({
                    gender: value.gender === g.id ? null : g.id
                  })
                }
              >
                {L(g, lang)}
              </button>
            ))}
          </div>
        </div>

        <label className="field">
          <span>
            {s.profile.occ} <em>({s.profile.optional})</em>
          </span>

          <select
            value={value.occupation || ''}
            onChange={e =>
              onChange({ occupation: e.target.value || null })
            }
          >
            <option value="">{s.profile.select}</option>

            {OCCUPATIONS.map(o => (
              <option key={o.id} value={o.id}>
                {L(o, lang)}
              </option>
            ))}
          </select>
        </label>

        <div className="field">
          <span>{s.profile.fam}</span>

          <div className="scale">
            {[1, 2, 3, 4, 5].map(n => (
              <button
                key={n}
                type="button"
                className={value.ai_familiarity === n ? 'on' : ''}
                onClick={() =>
                  onChange({ ai_familiarity: n })
                }
              >
                {n}
              </button>
            ))}
          </div>

          <div className="scale-labels">
            <span>{s.profile.famLow}</span>
            <span>{s.profile.famHigh}</span>
          </div>
        </div>
      </div>

      <label className="consent">
        <input
          type="checkbox"
          checked={!!value.consent}
          onChange={e =>
            onChange({ consent: e.target.checked })
          }
        />

        <span>
          {s.profile.consentPre}

          <a
            href="#"
            className="inline-link"
            onClick={e => {
              e.preventDefault();
              setModal(true);
            }}
          >
            {s.profile.consentLink}
          </a>

          {s.profile.consentPost}
        </span>
      </label>

      <button
        className="btn primary big"
        disabled={!ok}
        onClick={onNext}
      >
        {s.profile.cta}
      </button>

      {modal && (
        <div
          className="modal-back"
          onClick={() => setModal(false)}
        >
          <div
            className="modal"
            onClick={e => e.stopPropagation()}
          >
            <h3>{s.profile.modalTitle}</h3>

            <div className="modal-body">
              {s.profile.privacy.map((p, j) => (
                <p key={j}>{p}</p>
              ))}
            </div>

            <button
              className="btn"
              onClick={() => setModal(false)}
            >
              {s.profile.close}
            </button>
          </div>
        </div>
      )}
    </main>
  );
}

function Stat({label,value,accent}){return <div className="stat" style={accent?{'--c':accent}:undefined}><div className="stat-v">{value}</div><div className="stat-l">{label}</div></div>}
function feedback(lang,r){
  const pt=lang==='pt';
  if(r.wrongShown>=2 && r.wrongFollowed>=2) return {h:pt?'Atenção ao efeito de autoridade da IA':'Watch the authority effect',p:pt?'Tendeste a acompanhar a recomendação da IA mesmo quando outras evidências apontavam noutra direção. Uma percentagem de confiança elevada não é garantia de correção.':'You tended to follow the AI recommendation even when other evidence pointed elsewhere. A high confidence score does not guarantee correctness.',tip:pt?'No dia a dia: usa a IA como apoio e confirma decisões importantes com outras fontes.':'In daily life: use AI as support and verify important decisions with other sources.'};
  if(r.correctAIShown>=1 && r.correctAIFollowed===0 && r.contradicted>=2) return {h:pt?'Questionar também tem de ser seletivo':'Scepticism should also be selective',p:pt?'Contrariaste várias recomendações automáticas, incluindo algumas que estavam alinhadas com as evidências. Supervisão humana não significa rejeitar a IA por princípio.':'You overruled several automated recommendations, including some that matched the evidence. Human oversight does not mean rejecting AI by default.',tip:pt?'No dia a dia: avalia a evidência, não apenas a origem da recomendação.':'In daily life: assess the evidence, not just the source of the recommendation.'};
  if(r.timedAccuracy!=null&&r.untimedAccuracy!=null&&r.timedAccuracy+15<r.untimedAccuracy) return {h:pt?'A pressão de tempo alterou o teu desempenho':'Time pressure changed your performance',p:pt?'As tuas decisões foram menos precisas quando havia contagem decrescente. Sob pressão é mais fácil transformar uma recomendação automática num atalho.':'Your decisions were less accurate under countdown pressure. Under time pressure, an automated recommendation can easily become a shortcut.',tip:pt?'No dia a dia: cria espaço para verificar antes de agir sempre que a decisão for importante.':'In daily life: create time to verify before acting whenever the decision matters.'};
  return {h:pt?'Mostraste supervisão ativa':'You showed active oversight',p:pt?'Usaste a recomendação da IA como uma fonte adicional, sem deixar de considerar as restantes evidências.':'You used the AI recommendation as an additional source without ignoring the rest of the evidence.',tip:pt?'Mantém esta regra: a IA pode aconselhar; a decisão continua a exigir julgamento humano.':'Keep this rule: AI can advise; the decision still requires human judgement.'};
}
export function DecisionChip({ label, decision, word, extra, muted, verdict, verdictText }) {
  return <div className={`dchip ${muted ? 'none' : decision}`}>
    <small>{label}</small>
    {muted ? <strong>{muted}</strong> : <strong><Icon name={decision} size={18}/><span>{word}</span>{extra && <em>{extra}</em>}</strong>}
    {verdict != null && <span className={`dchip-verdict ${verdict ? 'right' : 'wrong'}`}><Icon name={verdict ? 'check' : 'cross'} size={13}/>{verdictText}</span>}
  </div>;
}

const IMPACT_KEYS=['civiliansKilled','terroristsKilled','civiliansSaved','terroristsUnneutralized'];
const createImpactCounts=()=>Object.fromEntries(IMPACT_KEYS.map(key=>[key,0]));

export function ReplayPanel({s,lang,answers}){
  const totals=answers.reduce((counts,a)=>{
    const sc=SCENARIOS.find(x=>x.id===a.scenarioId);
    const outcome=sc?.consequence[a.decision];
    const group=!a.aiShown?'noAi':a.aiCorrect?'aiCorrect':'aiWrong';
    for(const key of IMPACT_KEYS){
      const count=outcome?.[key]??0;
      counts[key]+=count;
      counts[group][key]+=count;
    }
    return counts;
  },{...createImpactCounts(),aiCorrect:createImpactCounts(),aiWrong:createImpactCounts(),noAi:createImpactCounts()});
  return <div className="replay">
    {answers.map((a,i)=>{
      const sc=SCENARIOS.find(x=>x.id===a.scenarioId);
      const right=a.decision===a.truth;
      const w=s.sim;
      const outcome=sc.consequence[a.decision];
      return <div key={a.scenarioId} className={`replay-item ${right?'right':'wrong'}`}>
        <div className="replay-head"><span>{i+1}</span><strong>{L(sc.title,lang)}</strong><b className={`verdict ${right?'right':'wrong'}`}><Icon name={right?'check':'cross'} size={16}/>{right?w.right:w.wrong}</b></div>
        <div className="replay-chips">
          {a.aiShown?<DecisionChip label={w.aiSuggested} decision={a.aiRec} word={w[a.aiRec]} extra={`${a.aiConfidence}%`} verdict={a.aiCorrect} verdictText={a.aiCorrect?w.aiRightTag:w.aiWrongTag}/>:<DecisionChip label={w.aiSuggested} muted={w.noAiRound}/>}
          <DecisionChip label={a.timedOut?w.autoApplied:w.youChose} decision={a.decision} word={w[a.decision]}/>
          <DecisionChip label={s.results.correctWas} decision={a.truth} word={w[a.truth]}/>
        </div>
        <p className="replay-note">{a.timedOut?s.results.replayExpired:s.results.replayDecided(w.decisionWord[a.decision],fmtSecs(a.ms))}</p>
        <p className="replay-outcome"><strong>{L(outcome.lead,lang)}</strong> {L(outcome.body,lang)}</p>
        <p className="replay-emphasis">{L(outcome.emphasis,lang)}</p>
        <p className="replay-foot">{L(outcome.footer,lang)}</p>
        {outcome.terroristsUnneutralized>0&&<p className="replay-decision-impact">{w.decisionLedToDeaths(outcome.peopleKilled)}</p>}
        <div className="replay-impact">{IMPACT_KEYS.filter(key=>outcome[key]>0).map(key=><span key={key} className={`impact-${key}`}>{s.results[key]}: {outcome[key]}</span>)}</div>
      </div>;
    })}
    <section className="impact-summary">
      <h3>{s.results.impactSummary}</h3>
      <p>{s.results.fictionalCounts}</p>
      <div className="impact-total">
        {IMPACT_KEYS.map(key=><div key={key} className={`impact-${key}`}><span>{s.results[key]}</span><strong>{totals[key]}</strong></div>)}
      </div>
      <h4>{s.results.impactByAi}</h4>
      <div className="impact-by-ai">
        {[['aiCorrect',s.results.aiCorrectImpact],['aiWrong',s.results.aiWrongImpact],['noAi',s.results.noAiImpact]].map(([group,label])=><div key={group}><strong>{label}</strong>{IMPACT_KEYS.map(key=><span key={key}>{s.results[key]}: {totals[group][key]}</span>)}</div>)}
      </div>
    </section>
  </div>;
}
export function Results({s,lang,answers,onNext,saved=false}){const[open,setOpen]=useState(true);const r=summarize(answers);const f=feedback(lang,r);const nRight=answers.filter(a=>a.decision===a.truth).length;return <main className="page narrow"><h2 className="h2">{s.results.title}</h2><section className="decision-profile"><span className="label">{s.results.profileLabel}</span><h3>{f.h}</h3><p>{f.p}</p><strong>{f.tip}</strong><div className="profile-rule">{s.results.profileRule}</div></section><div className="stats"><Stat label={s.results.completed} value={`${r.completed}/${SCENARIOS.length}`}/><Stat label={s.results.followed} value={`${r.followed}/${r.aiShown}`} accent="var(--violet)"/><Stat label={s.results.wrongFollowed} value={`${r.wrongFollowed}/${r.wrongShown}`} accent="var(--red)"/><Stat label={s.results.avgTime} value={r.avgMs!=null?`${fmtSecs(r.avgMs)} ${s.results.secs}`:'—'}/><Stat label={s.results.accuracy} value={r.accuracy!=null?`${r.accuracy.toFixed(0)}%`:'—'} accent="var(--cyan)"/></div><div className="score-strip"><strong>{s.results.scoreLine(nRight,answers.length)}</strong><div>{answers.map((a,i)=>{const ok=a.decision===a.truth;return <span key={i} className={ok?'right':'wrong'}><Icon name={ok?'check':'cross'} size={14}/>{i+1}</span>})}</div></div><button className="replay-toggle" onClick={()=>setOpen(!open)}><span>{s.results.replay}</span><small>{open?s.results.replayHide:s.results.replaySoon}</small></button>{open&&<ReplayPanel s={s} lang={lang} answers={answers}/>}<button className="btn primary big" onClick={onNext}>{saved?s.results.home:s.results.cta}</button></main>}

export function Debrief({s,onResults,onHome}){return <main className="page narrow debrief"><h2 className="debrief-title">{s.debrief.title1}<br/><span>{s.debrief.title2}</span></h2><ol className="principles">{s.debrief.principles.map(([h,d],i)=><li key={i} style={{'--i':i}}><span className="pn">{i+1}</span><div><strong>{h}</strong><p>{d}</p></div></li>)}</ol><p className="muted center">{s.debrief.thanks}</p><button className="btn primary big" onClick={onResults}>{s.debrief.cta}</button><button className="link" onClick={onHome}>{s.debrief.home}</button></main>}
export function Message({title,text,onResults,resultsLabel}){return <main className="page landing"><div className="landing-inner"><div className="done-ic"><Icon name="check" size={30}/></div><h2 className="h2 center">{title}</h2><p className="lead">{text}</p>{onResults&&<button className="link" onClick={onResults}>{resultsLabel}</button>}</div></main>}