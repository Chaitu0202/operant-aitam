import React,{useState,useEffect} from 'react'
import {ArrowLeft,ArrowRight,Check,LoaderCircle} from 'lucide-react'
import './hire.css'

/* What each employee is good at, in seed order. */
const skills=['Plans campaigns and compares messages','Finds prospects and writes outreach','Compares channels and growth tests','Turns ideas into pitches and concepts','Plans integrations and technical work','Reviews spend and margins','Writes emails, posts and pages','Prepares offers and follow-ups','Plans search topics and page fixes','Lays out pages and graphics','Shapes pilots and signup flows','Organises reports and routines','Keeps the message consistent','Reads results and pipeline numbers','Prepares interviews and customer research','Scripts and plans videos','Plans automated steps and routing','Builds budgets and limits']
const stages=['Reading your plan','Matching each week to a specialist','Preparing your shortlist']

export default function Hire({a,plan,employees,brand,exit,preview,busy,error,back,build}){
 const [stage,advance]=useState(0),[picks,set]=useState(()=>plan.items.map(item=>({item,idx:item.idx,ok:null})))
 useEffect(()=>{
  if(stage>=stages.length)return
  const t=setTimeout(()=>advance(stage+1),matchMedia('(prefers-reduced-motion: reduce)').matches?150:850)
  return ()=>clearTimeout(t)
 },[stage])
 const loading=stage<stages.length
 const approved=picks.filter(p=>p.ok),waiting=picks.filter(p=>p.ok===null).length,skipped=picks.filter(p=>p.ok===false)
 const change=(i,v)=>set(picks.map((p,k)=>k===i?{...p,...v}:p))
 const drafts=n=>n+(n===1?' draft':' drafts')
 return <main className="intake strategy">
 <div className="accountTop">{brand}<span>{preview?'Sample plan':a.company}</span><button disabled={busy} onClick={exit}>{preview?'Exit':'Sign out'}</button></div>
 <div className="strWrap">
 <div className="strSteps"><b><Check/> Business brief</b><i/><b><Check/> Your plan</b><i/><strong aria-current="step">Your team</strong></div>
 {loading?<section className="matching" role="status" aria-label={stages[stage]}>
  <h1>Finding the right agents</h1>
  <ol>{stages.map((s,i)=><li key={s} className={i<stage?'done':i===stage?'now':''}>{i<stage?<Check/>:<LoaderCircle/>}{s}</li>)}</ol>
  <div className="matchRow" aria-hidden="true">{employees.map((e,i)=><span key={e.id} className={'symbol tone'+i%6+(stage===2&&!picks.some(p=>p.idx===i)?' out':'')}>{e.name.slice(0,2)}</span>)}</div>
 </section>:<>
 <h1>Approve your AI team</h1>
 <p>Operant suggests one agent for each week. Nobody starts until you approve them and build the team.</p>
 <div className="strGrid">
 <div className="candidates">{picks.map((p,i)=>{
  const e=employees[p.idx],[week,job]=p.item.title.split(' · ')
  return <article key={i} className={'candidate'+(p.ok?' yes':p.ok===false?' no':'')} aria-label={e.name+' for '+week}>
   <div className="candidateHead"><span className={'symbol tone'+p.idx%6}>{e.name.slice(0,2)}</span><div><h2>{e.name}</h2><small>{e.department}. {skills[p.idx]}.</small></div></div>
   <div className="candidateTask"><strong>{week}: {job}</strong><p>{p.item.text}</p></div>
   <div className="candidateFoot">
    <label>Someone else<select value={p.idx} disabled={busy} onChange={ev=>change(i,{idx:+ev.target.value,ok:null})}>{employees.map((x,k)=>(k===p.idx||!picks.some(q=>q.idx===k))&&<option key={x.id} value={k}>{x.name}, {x.department}{k===p.item.idx?' (suggested)':''}</option>)}</select></label>
    <button type="button" className="secondary" aria-pressed={p.ok===false} disabled={busy} onClick={()=>change(i,{ok:p.ok===false?null:false})}>{p.ok===false?'Skipped':'Skip'}</button>
    <button type="button" className="approve" aria-pressed={!!p.ok} disabled={busy} onClick={()=>change(i,{ok:p.ok?null:true})}>{p.ok&&<Check/>}{p.ok?'Approved':'Approve'}</button>
   </div>
  </article>})}</div>
 <aside><h2>Your team</h2>
  <ul className="seats">{picks.map((p,i)=><li key={i} className={p.ok?'filled':''}><span className={p.ok?'symbol tone'+p.idx%6:'symbol'}>{p.ok?employees[p.idx].name.slice(0,2):i+1}</span>{p.ok?employees[p.idx].name:p.ok===false?'Skipped':'Waiting for you'}</li>)}</ul>
  {waiting>0&&<button type="button" className="strBrief" disabled={busy} onClick={()=>set(picks.map(p=>p.ok===null?{...p,ok:true}:p))}><Check/> {waiting===picks.length?'Approve all '+waiting:'Approve the other '+waiting}</button>}
  <button type="button" className="strGo" disabled={busy||waiting>0||!approved.length} onClick={()=>build(approved.map(p=>({...p.item,idx:p.idx})))}>{busy?'Building your team…':preview?'Build the sample team':'Build team and start '+drafts(approved.length||picks.length)}{!busy&&<ArrowRight/>}</button>
  <small>{waiting?'Approve or skip each agent to continue.':!approved.length?'Approve at least one agent to continue.':preview?'This is a sample, so no drafts will be written.':'You agree to start '+drafts(approved.length)+' with a cloud AI service. Usage charges may apply. Nothing is sent to customers.'}</small>
  {skipped.length>0&&<small>{skipped.map(p=>p.item.title.split(' · ')[0]).join(', ')} will be left out of your plan.</small>}
  {error&&<p role="alert">{error}</p>}
  <button type="button" className="strBrief" disabled={busy} onClick={back}><ArrowLeft/> Back to the plan</button>
 </aside></div></>}
 </div></main>
}
