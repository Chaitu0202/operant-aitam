import React,{useState} from 'react'
import {ArrowRight,Check,ChevronRight,Flame,TriangleAlert} from 'lucide-react'
import {lossWarning} from './deskData'
import {Delivered,FirstOrder,LogList} from './DeskLog'
import './clientDesk.css'

export function ClientDesk({desk,user,facts,learn,reviews,toSend,done,total,staff,records,results,open,openJob,events,leadLog,pick}){
 const [form,edit]=useState(facts),[saved,mark]=useState(false)
 const known=desk.facts.filter(([k])=>facts[k]?.trim()).length,changed=desk.facts.some(([k])=>(form[k]||'').trim()!==(facts[k]||'').trim())
 const work=desk.jobs.map(j=>{const e=staff[j.idx],job=records[e.id]?.jobs?.find(x=>x.id===j.id);return job&&{e,job,status:job.done?'Approved':results[e.id+':'+j.id]?.status||'Assigned'}}).filter(Boolean)
 const most=Math.max(...desk.prices.rows.map(r=>r[1])),written=user.desk.written,loss=lossWarning(facts)
 const stages=Object.values(leadLog||{}).map(l=>l.stage),contacted=stages.filter(x=>x!=='new').length,keen=stages.filter(x=>['sample','replied'].includes(x)).length
 return <div className="bx clientDesk">
  <div className="bxHead"><span className="clientMark" aria-hidden="true"><Flame/></span><div><h1>{user.company} <span className="leadStage approved">New client</span></h1><p>{desk.tagline}</p></div><button className="secondary" onClick={()=>open(0)}>Watch the team</button><button className="primary" onClick={()=>open(10)}>Message leads<ArrowRight/></button></div>
  {loss&&<p className="lossNote" role="alert"><TriangleAlert/>{loss} Fix the price before you quote it.</p>}
  <div className="tiles">
   <button onClick={()=>open(3)}><span>Waiting for you</span><b>{reviews}</b><small>Drafts to read and approve</small></button>
   <button onClick={()=>open(9)}><span>30-day plan</span><b>{done} of {total}</b><small>{user.first}</small></button>
   <button onClick={()=>document.getElementById('client-facts')?.scrollIntoView({behavior:'smooth',block:'center'})}><span>Facts confirmed</span><b>{known} of {desk.facts.length}</b><small>{known===desk.facts.length?'Your team has what it needs':'The team needs these from you'}</small></button>
   <button onClick={()=>open(10)}><span>Leads to message</span><b>{toSend}</b><small>{events?contacted+' messaged, '+keen+' interested':toSend?'Messages written, ready to send':'Everyone has been messaged'}</small></button>
  </div>
  {events&&<><div className="bxGrid"><section className="panel live" aria-label="Latest activity"><header><h2>Latest activity</h2><button className="link" onClick={()=>open(12)}>See all<ArrowRight/></button></header><LogList events={events} limit={6}/></section><FirstOrder open={pick}/></div><Delivered staff={staff}/></>}
  <div className="bxGrid">
   <section className="panel" aria-label="What we found in the brief"><header><h2>What we found in the brief</h2></header>
    <ol className="findings">{desk.findings.map(([title,text,job])=>{const w=work.find(w=>w.job.id==='desk-'+job);return <li key={title}><div><strong>{title}</strong><p>{text}</p></div>{w&&<button className="link" onClick={()=>openJob(w.e,w.job)}>{w.e.name}<ChevronRight/></button>}</li>})}</ol></section>
   <section className="sent briefFacts" aria-label="Client brief"><header><h2>Client brief</h2></header>
    <dl><div><dt>Product</dt><dd>{user.brief.idea}</dd></div><div><dt>Customer</dt><dd>{user.brief.buyer}</dd></div><div><dt>Goal</dt><dd>{user.first} in 30 days</dd></div><div><dt>Channel</dt><dd>{user.launch.channel}</dd></div></dl>
    <p>As first written: “{written.idea}”, for “{written.buyer}”.</p></section>
  </div>
  <div className="bxHalf">
   <section className="panel" id="client-facts" aria-label="Facts your team needs"><header><h2>Facts your team needs</h2></header>
    <form onSubmit={e=>{e.preventDefault();learn(Object.fromEntries(desk.facts.map(([k])=>[k,(form[k]||'').trim()])));mark(true)}}>
     {desk.facts.map(([k,label,hint])=><label key={k}>{label}<input maxLength={120} value={form[k]||''} placeholder={'For example: '+hint} onChange={e=>{edit({...form,[k]:e.target.value});mark(false)}}/></label>)}
     <div className="factsFoot"><button className="primary" disabled={!changed}>{saved&&!changed?<><Check/>Saved</>:'Save facts'}</button><small>New drafts use these. Choose Regenerate to update a finished one.</small></div></form></section>
   <div className="deskSide">
    <section className="panel" aria-label={desk.prices.title}><header><h2>{desk.prices.title}</h2></header>
     <div className="funnel prices">{desk.prices.rows.map(([label,n])=><div key={label}><span>{label}</span><div><i style={{width:n/most*100+'%'}}/></div><b>₹{n.toFixed(1)}</b></div>)}</div><p className="chartNote">{desk.prices.note}</p></section>
    <section className="panel" aria-label="Work under way"><header><h2>Work under way</h2><button className="link" onClick={()=>open(7)}>All tasks<ArrowRight/></button></header>
     <div className="deskWork">{work.map(({e,job,status})=><button key={job.id} onClick={()=>openJob(e,job)}><span><strong>{job.phase}</strong><small>{e.name}</small></span><span className={'leadStage '+(status==='Approved'?'approved':status==='Ready for review'?'review':'')}>{status}</span><ChevronRight/></button>)}</div></section>
   </div>
  </div>
 </div>
}
