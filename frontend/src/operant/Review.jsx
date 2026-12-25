import React,{useState} from 'react'
import {Check,ArrowRight,Pencil,Search,PenTool,Send,BarChart3,Users,Target,Radio,CalendarDays,UserRound} from 'lucide-react'
import './review.css'

export default function Review({a,plan,employees,brand,exit,preview,busy,error,commit,next,hire,step,valid}){
 const [active,edit]=useState(-1),[value,type]=useState('')
 const locked=busy||active!==-1
 async function apply(){
  const items=plan.items.map((item,i)=>i===active?{...item,text:value.trim()}:item)
  if(await commit({...a,plan:{...plan,items}}))edit(-1)
 }
 return <main className="intake strategy">
 <div className="accountTop">{brand}<span>{preview?'Sample plan':a.company}</span><button disabled={busy} onClick={exit}>{preview?'Exit':'Sign out'}</button></div>
 <div className="strWrap">
 <div className="strSteps"><b><Check/> Workspace</b><i/><b><Check/> Business brief</b><i/><strong aria-current="step">Your plan</strong></div>
 <h1>Your plan for the next 30 days</h1>
 <p>Each week has one task and one owner. Edit anything that doesn’t sound right.</p>
 <div className="strGrid">
 <section aria-label="Weekly tasks">
 {plan.items.map(({idx,title,text},i)=>{
 const Icon=[Search,PenTool,Send,BarChart3][i]
 const [week,name]=title.split(' · ')
 return <article key={i}>
 <div className="strIcon"><Icon/></div>
 <div><div className="strMeta">{week}<span><UserRound/>{employees[idx].name}</span></div>
 <h2>{name}</h2>
 {active===i?<><textarea autoFocus aria-label={title} maxLength={1100} value={value} disabled={busy} onChange={e=>type(e.target.value)} onKeyDown={e=>{if(e.key==='Escape')edit(-1)}}/>
 <div className="strActions"><button disabled={busy} onClick={()=>edit(-1)}>Cancel</button><button disabled={!value.trim()||busy} onClick={apply}>{busy?'Saving…':'Save changes'}</button></div>{error&&<p role="alert">{error}</p>}</>:<p>{text}</p>}</div>
 {active!==i&&<button aria-label={'Edit '+title} title="Edit task" disabled={locked} onClick={()=>{type(text);edit(i)}}><Pencil/></button>}
 </article>
 })}
 </section>
 <aside><header><strong>{a.company.trim().charAt(0).toUpperCase()}</strong><div><h2>{a.company}</h2><p>{a.kind}</p></div></header>
 <dl>{[[Target,'Goal',a.goal],[Users,'Audience',a.buyer],[Radio,'Channel',plan.channel],[CalendarDays,'Length','30 days']].map(([Icon,label,v])=><div key={label}><dt><Icon/>{label}</dt><dd>{v}</dd></div>)}</dl>
 <button className="strBrief" disabled={locked} onClick={()=>next(1)}><Pencil/> Change your answers</button>
 <button className="strGo" disabled={locked||!valid} onClick={hire}>Find my team<ArrowRight/></button>
 <small>{active!==-1?'Save or cancel your edit to continue.':'Next, you’ll approve each agent. Nothing starts yet.'}</small>
 {error&&active===-1&&<p role="alert">{error}</p>}</aside>
 </div></div></main>
}
