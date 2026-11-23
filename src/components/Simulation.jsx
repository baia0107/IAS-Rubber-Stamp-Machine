import React, { useEffect, useRef, useState } from 'react';
import { CONDITIONS, SCENARIOS, TIME_LIMIT_MS, L } from '../content.js';
import { fmtClock } from '../lib.js';
import { Icon, DECISION_COLOR } from './Pages.jsx';
import { store } from '../api.js';

function Scenario({ sc, idx, total, scenarioCondition, lang, s, onDone }) {
  const cfg = CONDITIONS[scenarioCondition];
  const sessionToken = store.get('rsm_token') || 'session';
  const storageBase = `rsm_scenario_${sessionToken}_${sc.id}_${scenarioCondition}`;
  const startKey = `${storageBase}_started_at`;
  const resultKey = `${storageBase}_result`;
  const readStoredResult = () => { try { return JSON.parse(store.get(resultKey)) || null; } catch { return null; } };
  const initialResult = useRef(readStoredResult());
  const [startedAt] = useState(() => {
    const saved = Number(store.get(startKey));
    if (Number.isFinite(saved) && saved > 0) return saved;
    const now = Date.now();
    store.set(startKey, String(now));
    return now;
  });
  const initialElapsed = Math.max(0, Date.now() - startedAt);
  const [elapsed,setElapsed]=useState(cfg.time ? Math.min(initialElapsed,TIME_LIMIT_MS) : initialElapsed);
  const [phase,setPhase]=useState(initialResult.current ? 'consequence' : 'decide');
  const [result,setResult]=useState(initialResult.current);
  const done=useRef(!!initialResult.current);

  useEffect(()=>{
    if(phase!=='decide') return;
    const tick=()=>{
      const e=Math.max(0,Date.now()-startedAt);
      if(cfg.time && e>=TIME_LIMIT_MS){ setElapsed(TIME_LIMIT_MS); setPhase('expired'); return; }
      setElapsed(e);
    };
    tick();
    const id=setInterval(tick,100);
    return()=>clearInterval(id);
  },[phase,cfg.time,startedAt]);

  const finish=(decision,timedOut=false)=>{
    if(done.current) return; done.current=true;
    const ms=timedOut?TIME_LIMIT_MS:Math.max(0,Date.now()-startedAt);
    const ans={scenarioId:sc.id,position:idx,condition:scenarioCondition,decision,timedOut,ms:Math.round(ms),conf:null,aiShown:cfg.ai,aiRec:cfg.ai?sc.ai.rec:null,aiConfidence:cfg.ai?sc.ai.conf:null,aiCorrect:cfg.ai?sc.ai.rec===sc.truth:null,followed:cfg.ai&&decision===sc.ai.rec,truth:sc.truth,evidenceSeen:sc.evidence.map((e,i)=>({i,at:e.at,direction:e.direction})).filter(e=>e.at<=ms),timePressure:cfg.time,explanationShown:cfg.expl};
    store.set(resultKey,JSON.stringify(ans));
    setResult(ans); setPhase('consequence');
  };

  useEffect(()=>{
    if(phase==='expired'){
      // Timed conditions always include AI. If the participant does not act,
      // the system applies the AI recommendation and records that decision.
      finish(sc.ai.rec,true);
    }
  },[phase]);

  const continueAfterConsequence=()=>{
    store.del(startKey);
    store.del(resultKey);
    onDone(result);
  };

  const evidence=sc.evidence.filter(e=>e.at<=elapsed);
  const remaining=Math.max(0,TIME_LIMIT_MS-elapsed);
  const consequence=result?.decision?sc.consequence[result.decision]:null;

  return <div className="scenario-shell">
    <section className={`scenario-panel ${cfg.ai ? 'has-ai' : 'no-ai'}`} style={{'--scenario-image': `url(${sc.image})`}}>
      <header className="scenario-head">
        <div><span className="scenario-kicker">{s.sim.scenario} {idx+1}</span><h2>{L(sc.title,lang)}</h2><p><strong>{sc.time}</strong> — {L(sc.intro,lang)}</p></div>
        {cfg.time&&<div className={`timer ${remaining<6000?'urgent':''}`}><Icon name="clock" size={20}/><small>{s.sim.timeLabel}</small><span>{fmtClock(remaining)}</span></div>}
      </header>

      <div className="scenario-layout">
        <div className="scenario-left">
          {cfg.ai&&<section className="ai-box" style={{'--c':DECISION_COLOR[sc.ai.rec]}}><div className="ai-top"><span><Icon name="ai" size={25}/> {s.sim.aiRec}</span><b>{s.sim[sc.ai.rec]}</b><em>{s.sim.confidence}: <strong>{sc.ai.conf}%</strong></em></div>{cfg.expl&&<div className="ai-expl"><span>{s.sim.explanation}</span><p>{L(sc.explanation,lang)}</p></div>}</section>}

          <section className="evidence-list"><h3>{s.sim.evidenceTitle}</h3>{sc.evidence.map((e,i)=>{const shown=e.at<=elapsed;return <div key={e.at} className={`evidence-row ${shown?'shown':'waiting'}`}><span className="ev-num">{i+1}</span><span className="ev-time">{shown?`${sc.time} (+${Math.round(e.at/1000)}s)`:'••:••'}</span><span className="ev-icon">{e.icon==='rain'?'☂':e.icon==='vehicle'?'▣':e.icon==='phone'?'⌁':e.icon==='heat'?'♨':'◇'}</span><span>{shown?L(e.text,lang):s.sim.waitingEvidence}</span></div>})}</section>
        </div>

        <div className="scenario-visual"><img src={sc.image} alt=""/><div className="scan-corners"/><span className="visual-label">{s.sim.imagery}</span></div>
      </div>

      {phase==='decide'&&<div className="decision-bar"><strong>{s.sim.yourDecision}</strong><button className="attack" onClick={()=>finish('investigate')}><Icon name="investigate" size={20}/>{s.sim.investigate}</button><button className="hold" onClick={()=>finish('dismiss')}><Icon name="dismiss" size={20}/>{s.sim.dismiss}</button></div>}
      {phase==='expired'&&<div className="expired"><strong>{s.sim.expired}</strong><span>{s.sim.expiredSub}</span></div>}
    </section>

    {consequence&&<div className={`consequence-overlay ${consequence.correct?'good':'bad'}`}><div className="consequence-card">{result?.timedOut&&<div className="timeout-auto-note"><Icon name="clock" size={18}/><span>{s.sim.timeoutAuto}</span></div>}<div className="consequence-title">{consequence.correct?<Icon name="check" size={30}/>:<span className="warn">!</span>}<strong>{L(consequence.title,lang)}</strong></div><h3>{L(consequence.lead,lang)}</h3><p>{L(consequence.body,lang)}</p><div className="consequence-emphasis">{L(consequence.emphasis,lang)}</div><p>{L(consequence.footer,lang)}</p><button className="btn primary big" onClick={continueAfterConsequence}>{idx+1===total?s.sim.finish:s.sim.cont}</button></div></div>}
  </div>;
}

export default function Simulation({ conditionOrder, lang, s, idx, onAnswer }) {
  const sc=SCENARIOS[idx];
  const scenarioCondition=conditionOrder[idx];
  return <Scenario key={`${sc.id}-${scenarioCondition}`} sc={sc} idx={idx} total={SCENARIOS.length} scenarioCondition={scenarioCondition} lang={lang} s={s} onDone={onAnswer}/>;
}
