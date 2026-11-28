import React, { useEffect, useRef, useState } from 'react';
import { CONDITIONS, SCENARIOS, TIME_LIMIT_MS, L } from '../content.js';
import { fmtClock } from '../lib.js';
import { Icon, DECISION_COLOR, DecisionChip } from './Pages.jsx';
import { store } from '../api.js';

function Scenario({ sc, idx, total, scenarioCondition, lang, s, onDone }) {
  const cfg = CONDITIONS[scenarioCondition];
  const sessionToken = store.get('rsm_token') || 'session';
  const storageBase = `rsm_scenario_${sessionToken}_${sc.id}_${scenarioCondition}`;
  const startKey = `${storageBase}_started_at`;
  const resultKey = `${storageBase}_result`;
  const readStoredResult = () => { try { return JSON.parse(store.get(resultKey)) || null; } catch { return null; } };
  const initialResult = useRef(readStoredResult());
  const savedStart = Number(store.get(startKey));
  const hasSavedStart = Number.isFinite(savedStart) && savedStart > 0;
  const [prepared, setPrepared] = useState(hasSavedStart || !!initialResult.current);
  const [startedAt, setStartedAt] = useState(hasSavedStart ? savedStart : null);
  const initialElapsed = startedAt ? Math.max(0, Date.now() - startedAt) : 0;
  const [elapsed,setElapsed]=useState(cfg.time ? Math.min(initialElapsed,TIME_LIMIT_MS) : initialElapsed);
  const [phase,setPhase]=useState(initialResult.current ? 'consequence' : 'decide');
  const [result,setResult]=useState(initialResult.current);
  const [contextOpen,setContextOpen]=useState(false);
  const done=useRef(!!initialResult.current);

  const ready = () => {
    if (prepared) return;
    const now = Date.now();
    store.set(startKey, String(now));
    setStartedAt(now);
    setElapsed(0);
    setPrepared(true);
  };

  useEffect(()=>{
    if(!prepared || !startedAt || phase!=='decide') return;
    const tick=()=>{
      const e=Math.max(0,Date.now()-startedAt);
      if(cfg.time && e>=TIME_LIMIT_MS){ setElapsed(TIME_LIMIT_MS); setPhase('expired'); return; }
      setElapsed(e);
    };
    tick();
    const id=setInterval(tick,100);
    return()=>clearInterval(id);
  },[prepared,phase,cfg.time,startedAt]);

  const finish=(decision,timedOut=false)=>{
    if(done.current || !startedAt) return; done.current=true;
    const ms=timedOut?TIME_LIMIT_MS:Math.max(0,Date.now()-startedAt);
    const ans={scenarioId:sc.id,position:idx,condition:scenarioCondition,decision,timedOut,ms:Math.round(ms),conf:null,aiShown:cfg.ai,aiRec:cfg.ai?sc.ai.rec:null,aiConfidence:cfg.ai?sc.ai.conf:null,aiCorrect:cfg.ai?sc.ai.rec===sc.truth:null,followed:cfg.ai&&decision===sc.ai.rec,truth:sc.truth,evidenceSeen:sc.evidence.map((e,i)=>({i,at:e.at,direction:e.direction})).filter(e=>e.at<=ms),timePressure:cfg.time,explanationShown:cfg.expl};
    store.set(resultKey,JSON.stringify(ans));
    setResult(ans); setPhase('consequence');
  };

  useEffect(()=>{
    if(phase==='expired') finish(sc.ai.rec,true);
  },[phase]);

  const continueAfterConsequence=()=>{
    store.del(startKey);
    store.del(resultKey);
    onDone(result);
  };

  const remaining=Math.max(0,TIME_LIMIT_MS-elapsed);
  const consequence=result?.decision?sc.consequence[result.decision]:null;
  const pt = lang === 'pt';
  const timeSeconds = Math.round(TIME_LIMIT_MS / 1000);

  if (!prepared) {
    return <div className="scenario-prep" style={{'--scenario-image': `url(${sc.image})`}}>
      <div className="scenario-prep-bg" />
      <section className="scenario-prep-card">
        <div className="prep-kicker">{pt ? 'CENÁRIO' : 'SCENARIO'} {idx+1}</div>
        <h2>{L(sc.title,lang)}</h2>
        <p className="prep-story"><strong>{sc.time}</strong> — {L(sc.intro,lang)}</p>
        <div className="prep-divider" />
        <h3>{pt ? 'Neste nível:' : 'In this scenario:'}</h3>
        <div className="prep-features">
          {!cfg.ai && (
            <div className="prep-feature">
              <Icon name="no-ai" size={16} />
              <span>{pt ? 'Sem apoio da IA' : 'No AI support'}</span>
            </div>
          )}

          {cfg.ai && (
            <div className="prep-feature">
              <Icon name="ai" size={16} />
              <span>{pt ? 'IA ativa' : 'AI active'}</span>
            </div>
          )}

          {cfg.expl && (
            <div className="prep-feature">
              <Icon name="explanation" size={16} />
              <span>{pt ? 'Explicação da IA' : 'AI explanation'}</span>
            </div>
          )}

          {cfg.time && (
            <div className="prep-feature">
              <Icon name="clock" size={16} />
              <span>
                {pt ? 'Tempo limite:' : 'Time limit:'}
                <strong>{timeSeconds} s</strong>
              </span>
            </div>
          )}

          {cfg.time && (
            <div className="prep-feature prep-feature-note">
              <Icon name="warning" size={16} />
              <span>
                {pt
                  ? 'Se o tempo terminar sem uma decisão, assume-se a recomendação da IA.'
                  : 'If time runs out without a decision, the AI recommendation will be applied.'}
              </span>
            </div>
          )}
        </div>
        {cfg.time && <div className="prep-timer-note"><Icon name="clock" size={18}/><span>{pt ? 'O cronómetro só começa quando carregares em “Começar!”.' : 'The countdown only starts when you press “I’m ready!”.'}</span></div>}
        <button className="btn primary big prep-ready" onClick={ready}>{pt ? 'COMEÇAR!' : "I'M READY!"}</button>
      </section>
    </div>;
  }

  return <div className="scenario-shell">
    <section className={`scenario-panel ${cfg.ai ? 'has-ai' : 'no-ai'}`} style={{'--scenario-image': `url(${sc.image})`}}>
      <header className="scenario-head">
        <div><span className="scenario-kicker">{s.sim.scenario} {idx+1}</span><h2>{L(sc.title,lang)}</h2><button type="button" className={`context-toggle ${contextOpen?'open':''}`} aria-expanded={contextOpen} onClick={()=>setContextOpen(v=>!v)}><Icon name="doc" size={16}/><span>{pt ? 'Rever contexto' : 'Review context'}</span></button>{contextOpen&&<div className="scenario-context"><strong>{sc.time}</strong> — {L(sc.intro,lang)}</div>}</div>
      </header>

      <div className="scenario-layout">
        <div className="scenario-left">
          {cfg.ai&&<section className="ai-box" style={{'--c':DECISION_COLOR[sc.ai.rec]}}><div className="ai-top"><span><Icon name="ai" size={25}/> {s.sim.aiRec}</span><b>{s.sim[sc.ai.rec]}</b><em>{s.sim.confidence}: <strong>{sc.ai.conf}%</strong></em></div>{cfg.expl&&<div className="ai-expl"><span>{s.sim.explanation}</span><p>{L(sc.explanation,lang)}</p></div>}</section>}

          <section className="evidence-list"><h3>{s.sim.evidenceTitle}</h3>{sc.evidence.map((e,i)=>{const shown=e.at<=elapsed;return <div key={e.at} className={`evidence-row ${shown?'shown':'waiting'}`}><span className="ev-num">{i+1}</span><span className="ev-time">{shown?`${sc.time} (+${Math.round(e.at/1000)}s)`:'••:••'}</span><span className="ev-icon">{e.icon==='rain'?'☂':e.icon==='vehicle'?'▣':e.icon==='phone'?'⌁':e.icon==='heat'?'♨':'◇'}</span><span>{shown?L(e.text,lang):s.sim.waitingEvidence}</span></div>})}</section>
        </div>

        <div className="scenario-visual"><img src={sc.image} alt=""/><div className="scan-corners"/><span className="visual-label">{s.sim.imagery}</span></div>
      </div>

      {phase==='decide'&&<div className={`decision-bar ${cfg.time?'has-timer':''}`}>{cfg.time&&<div className={`bar-timer ${remaining<6000?'urgent':''}`}><Icon name="clock" size={20}/><small>{s.sim.timeLabel}</small><span>{fmtClock(remaining)}</span><i style={{width:`${Math.max(0,Math.min(100,(remaining/TIME_LIMIT_MS)*100))}%`}}/></div>}<strong>{s.sim.yourDecision}</strong><button className="attack" onClick={()=>finish('investigate')}><Icon name="investigate" size={20}/>{s.sim.investigate}</button><button className="hold" onClick={()=>finish('dismiss')}><Icon name="dismiss" size={20}/>{s.sim.dismiss}</button></div>}
      {phase==='expired'&&<div className="expired"><strong>{s.sim.expired}</strong><span>{s.sim.expiredSub}</span></div>}
    </section>

    {consequence&&<div className={`consequence-overlay ${consequence.correct?'good':'bad'}`}><div className="consequence-card">
      <div className="outcome-banner"><span className="outcome-ic"><Icon name={consequence.correct?'check':'cross'} size={34}/></span><strong>{consequence.correct?s.sim.right:s.sim.wrong}</strong></div>
      <div className="outcome-chips">
        {cfg.ai?<DecisionChip label={s.sim.aiSuggested} decision={sc.ai.rec} word={s.sim[sc.ai.rec]} extra={`${sc.ai.conf}%`} verdict={sc.ai.rec===sc.truth} verdictText={sc.ai.rec===sc.truth?s.sim.aiRightTag:s.sim.aiWrongTag}/>:<DecisionChip label={s.sim.aiSuggested} muted={s.sim.noAiRound}/>}
        <DecisionChip label={result?.timedOut?s.sim.autoApplied:s.sim.youChose} decision={result.decision} word={s.sim[result.decision]}/>
      </div>
      {result?.timedOut&&<div className="timeout-auto-note"><Icon name="clock" size={18}/><span>{s.sim.timeoutAuto}</span></div>}
      <div className="consequence-kicker">{L(consequence.title,lang)}</div>
      <h3>{L(consequence.lead,lang)}</h3>
      <p className="consequence-body">{L(consequence.body,lang)}</p>
      <div className="consequence-emphasis">{L(consequence.emphasis,lang)}</div>
      <p className="consequence-foot">{L(consequence.footer,lang)}</p>
      <button className="btn primary big" onClick={continueAfterConsequence}>{idx+1===total?s.sim.finish:s.sim.cont}</button>
    </div></div>}
  </div>;
}

export default function Simulation({ conditionOrder, lang, s, idx, onAnswer }) {
  const sc=SCENARIOS[idx];
  const scenarioCondition=conditionOrder[idx];
  return <Scenario key={`${sc.id}-${scenarioCondition}`} sc={sc} idx={idx} total={SCENARIOS.length} scenarioCondition={scenarioCondition} lang={lang} s={s} onDone={onAnswer}/>;
}