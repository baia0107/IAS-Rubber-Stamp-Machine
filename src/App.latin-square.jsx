import React, { useCallback, useEffect, useRef, useState } from 'react';
import { S } from './i18n.js';
import { SCENARIOS, makeConditionOrder, getScenarioCondition } from './content.js';
import { getToken, getStatus, joinParticipant, saveProfile, saveResponse, completeParticipant, store, isDemo } from './api.js';
import { Landing, Cases, Briefing, Profile, Results, Debrief, Message } from './components/Pages.jsx';
import Simulation from './components/Simulation.jsx';
import Dashboard from './components/Dashboard.jsx';
import LiveHost from './components/LiveHost.jsx';
import LivePlayer from './components/LivePlayer.jsx';

const parseHashRoute = () => {
  const h = (window.location.hash || '').trim();
  if (h === '#/results') return { view: 'results' };
  if (h === '#/host' || h.startsWith('#/host/')) return { view: 'host' };
  const m = h.match(/^#\/live(?:\/([A-Za-z0-9]+))?/);
  if (m) return { view: 'live', code: (m[1] || '').toUpperCase() };
  return { view: 'app' };
};

const initialLang=()=>{const saved=store.get('rsm_lang');if(saved==='pt'||saved==='en')return saved;return(navigator.language||'en').toLowerCase().startsWith('pt')?'pt':'en'};
const loadJSON=(k)=>{try{return JSON.parse(store.get(k))||null}catch{return null}};
// Quadrado latino: a 'receita' (1-5) vem do servidor (participants.condition), que a distribui de forma equilibrada.
const orderFrom=(c)=>[0,1,2,3,4].map(i=>getScenarioCondition(c,i));
const toRow=a=>({scenario_id:a.scenarioId,position:a.position,decision:a.decision,timed_out:a.timedOut,response_ms:a.ms,confidence:a.conf,ai_shown:a.aiShown,ai_recommendation:a.aiRec,ai_correct:a.aiCorrect,followed_ai:a.followed,scenario_condition:a.condition,ground_truth:a.truth,evidence_seen:a.evidenceSeen,explanation_shown:a.explanationShown,time_pressure:a.timePressure,ai_confidence:a.aiConfidence});

export default function App(){
  const[lang,setLang]=useState(initialLang);const s=S[lang];
  const[step,setStep]=useState('boot');const[route,setRoute]=useState(parseHashRoute);
  const[profile,setProfile]=useState({});const[answers,setAnswers]=useState([]);const[idx,setIdx]=useState(0);const[busy,setBusy]=useState(false);const[error,setError]=useState(false);const[completed,setCompleted]=useState(false);const[conditionOrder,setConditionOrder]=useState([1,2,3,4,5]);
  const token=useRef(null);
  const loadProgress=()=>loadJSON('rsm_progress');
  const personal=()=>loadJSON('rsm_personal_results');

  useEffect(()=>{document.documentElement.lang=lang==='pt'?'pt-PT':'en';document.title=s.landing.title;store.set('rsm_lang',lang)},[lang,s.landing.title]);
  useEffect(()=>{const onHash=()=>setRoute(parseHashRoute());window.addEventListener('hashchange',onHash);return()=>window.removeEventListener('hashchange',onHash)},[]);
  useEffect(()=>{(async()=>{token.current=getToken();const savedOrder=loadJSON('rsm_condition_order')||makeConditionOrder(token.current);setConditionOrder(savedOrder);store.set('rsm_condition_order',JSON.stringify(savedOrder));try{const st=await getStatus(token.current);if(st.condition){const o=orderFrom(st.condition);setConditionOrder(o);store.set('rsm_condition_order',JSON.stringify(o))}if(st.completed){setCompleted(true);return setStep('landing')}if(st.exists){const pr=loadProgress();const j=await joinParticipant(token.current,lang);if(j.completed){setCompleted(true);return setStep('landing')}if(pr&&pr.step&&pr.step!=='landing'){setProfile(pr.profile||{});setAnswers(pr.answers||[]);setIdx(pr.idx||0);return setStep(pr.step)}}else if(st.open===false)return setStep('closed')}catch{}setStep('landing')})()},[]);
  const persist=useCallback(patch=>{const cur=loadProgress()||{};store.set('rsm_progress',JSON.stringify({...cur,...patch}))},[]);
  const go=(next,extra={})=>{setStep(next);persist({step:next,...extra});window.scrollTo(0,0)};
  const start=async()=>{setBusy(true);setError(false);try{const j=await joinParticipant(token.current,lang);if(j.closed)return setStep('closed');if(j.completed){setCompleted(true);return setStep('landing')}const order=j.condition?orderFrom(j.condition):makeConditionOrder(token.current);setConditionOrder(order);store.set('rsm_condition_order',JSON.stringify(order));go('profile')}catch{setError(true)}finally{setBusy(false)}};
  const patchProfile=p=>{const next={...profile,...p};setProfile(next);persist({profile:next})};
  const submitProfile=()=>{saveProfile(token.current,{consent:!!profile.consent,age_range:profile.age_range,gender:profile.gender||null,occupation:profile.occupation||null,ai_familiarity:profile.ai_familiarity,heard_before:null,knew_military:null,lang});go('briefing')};
  const onAnswer=a=>{saveResponse(token.current,toRow(a));const next=[...answers,a];setAnswers(next);if(idx+1<SCENARIOS.length){setIdx(idx+1);persist({answers:next,idx:idx+1});window.scrollTo(0,0)}else{completeParticipant(token.current);setCompleted(true);store.set('rsm_personal_results',JSON.stringify(next));go('results',{answers:next});}};
  const openDash=()=>{window.location.hash='#/results'};const goHome=()=>{history.replaceState(null,'',window.location.pathname+window.location.search);setRoute({view:'app'})};const closeDash=goHome;
  const openPersonal=()=>{const p=personal();if(p){setAnswers(p);setStep('savedResults');window.scrollTo(0,0)}};
  // Public results are only available after completing the simulation (or when the experiment is closed).
  const dashOn=route.view==='results'&&(completed||step==='closed'||import.meta.env.DEV);
  const isLiveRoute=route.view==='host'||route.view==='live';
  const inSim=step==='sim'&&!dashOn&&!isLiveRoute;
  let body;
  if(route.view==='host')body=<LiveHost lang={lang} s={s} onExit={goHome}/>;
  else if(route.view==='live')body=<LivePlayer initialCode={route.code||''} lang={lang} s={s} onExit={goHome}/>;
  else if(dashOn)body=<Dashboard s={s} lang={lang} onBack={closeDash}/>;else switch(step){
    case'boot':body=<main className="page landing"><p className="muted">{s.loading}</p></main>;break;
    case'landing':body=<Landing s={s} onStart={start} onResults={openDash} onCases={()=>setStep('cases')} onPersonal={openPersonal} busy={busy} error={error} completed={completed} hasPersonal={!!personal()}/>;break;
    case'profile':body=<Profile s={s} lang={lang} value={profile} onChange={patchProfile} onNext={submitProfile}/>;break;
    case'briefing':body=<Briefing lang={lang} onNext={()=>go('sim',{idx:0,answers:[]})}/>;break;
    case'cases':body=<Cases s={s} lang={lang} onBack={()=>setStep('landing')}/>;break;
    case'sim':body=<Simulation conditionOrder={conditionOrder} lang={lang} s={s} idx={idx} onAnswer={onAnswer}/>;break;
    case'results':body=<Results s={s} lang={lang} answers={answers} onNext={()=>go('debrief')}/>;break;
    case'savedResults':body=<Results s={s} lang={lang} answers={answers} saved onNext={()=>setStep('landing')} onBack={()=>setStep('landing')}/>;break;
    case'debrief':body=<Debrief s={s} onResults={openDash} onHome={()=>{setCompleted(true);setStep('landing');window.scrollTo(0,0)}}/>;break;
    case'closed':body=<Message title={s.closed.title} text={s.closed.text} onResults={openDash} resultsLabel={s.landing.results}/>;break;
    default:body=null;
  }
  return <div className={`app ${inSim?'is-sim':''} ${isLiveRoute?'is-live':''}`}><div className="ambience" aria-hidden="true"><i className="scr a"/><i className="scr b"/><i className="scr c"/><i className="scr d"/><div className="grid"/><div className="vignette"/></div><header className="topbar"><div className="brand"><span className="logo"><i/><i/></span><span>{s.brand}</span></div><div className="lang"><button className={lang==='pt'?'on':''} onClick={()=>setLang('pt')}>PT</button><button className={lang==='en'?'on':''} onClick={()=>setLang('en')}>EN</button></div></header><div className="content">{body}</div>{!inSim&&!isLiveRoute&&<footer className="foot">{s.footer}{isDemo?' · demo mode':''} · <a href="#/live" className="foot-live">{lang==='pt'?'Entrar em Sala':'Join Live'}</a> · <a href="#/host" className="foot-live">{lang==='pt'?'Modo Apresentador':'Host Live'}</a></footer>}</div>;
}