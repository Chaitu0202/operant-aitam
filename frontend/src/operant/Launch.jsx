import Review from './Review'
import Hire from './Hire'
import {live} from './Work'
import React,{useState} from 'react'
import {ArrowRight,ArrowLeft,Check,ChevronRight} from 'lucide-react'
import art from './reception.jpg?inline'
import './launch.css'

const questions=a=>[
 ['idea',a.kind==='Existing business'?'What do you sell?':'What do you want to build?',a.kind==='Existing business'?'Say what it is and the problem it solves.':'A rough description is fine.',null,'A booking app that helps salons reduce no-shows'],
 ['buyer','Who needs it most?','Pick one group to start with. The more specific, the better the plan.',null,'Independent salon owners in Bengaluru'],
 ['goal','What should happen in 30 days?','Your team will plan all four weeks around this.',a.kind==='Existing business'?['Grow sales','Improve retention','Launch a new offer']:['Validate demand','Find first customers','Launch a pilot']],
 ['channel','How will you reach them?','Pick one channel for the first test.',['Direct outreach','Local partnerships','Content and communities','Paid ads','Help me choose']],
 ...(a.kind==='Existing business'?[['baseline','How is it going today?','A recent number or a known bottleneck helps most.',null,'We receive 30 referrals a month but only 4 convert.']]:[]),
 ...(a.channel==='Paid ads'?[['budget','What can you spend on this test?','This only sets a limit for the plan. Operant never spends money.',['₹0','₹5,000','₹15,000','₹30,000']]]:[])
]
function draft(input){
 const clean=v=>v?.trim().replace(/\s+/g,' ').replace(/[.!?]+$/,'')
 const a={...input,idea:clean(input.idea),buyer:clean(input.buyer),baseline:clean(input.baseline)}
 const local=/local|salon|restaurant|neighbourhood|clinic|cafe|shop\b/i.test(a.buyer+' '+a.idea)
 const business=/business|company|companies|founder|manager|team|enterprise|owner|b2b/i.test(a.buyer+' '+a.idea)
 const channel=a.channel==='Help me choose'?(local?'Local partnerships':business?'Direct outreach':'Content and communities'):a.channel==='Paid ads'&&a.budget==='₹0'?'Direct outreach':a.channel
 const method={
 'Direct outreach':[1,'Shortlist 20 prospects and draft a personal invitation. Ask for a 15-minute call.'],
 'Local partnerships':[1,'Identify five local partners serving the same audience. Draft a referral offer for two of them.'],
 'Content and communities':[0,'Choose two relevant communities. Draft a useful post and invite readers to a short conversation.'],
 'Paid ads':[0,'Compare two ad messages on one landing page. Cap total proposed spend at '+a.budget+'. Require approval before publishing.']
 }[channel]
 const [offer,target,idx]={
 'Validate demand':['Ask about the last time this problem occurred and how the customer solved it.','Interview 10 people. Look for 5 with the same problem and 3 willing to test.',14],
 'Find first customers':['Propose a small paid starter package with one clear outcome.','Make 10 offers and aim for 2 paying customers.',7],
 'Launch a pilot':['Define a limited pilot with a guided first session.','Recruit 5 testers and aim for 3 repeat users within a week.',10],
 'Grow sales':['Review lost deals and test a simpler follow-up offer.','Compare qualified leads with the previous month. Aim for a 10% increase.',13],
 'Improve retention':['Find the first point customers stop using the product and draft a return offer.','Contact 10 inactive customers after approval and aim for 3 reactivations.',10],
 'Launch a new offer':['Show the new offer to existing customers before expanding.','Collect 10 reactions and seek 3 pilot commitments.',7]
 }[a.goal]
 return {channel,items:[
 {idx:14,title:'Week 1 · Customer research',text:'Describe who to interview first from this audience: '+a.buyer+'. Draft five questions about what they use today.'+(a.baseline?' Starting point: '+a.baseline+'.':'')},
 {idx:3,title:'Week 2 · Offer design',text:'Write a one-page pitch for “'+a.idea+'”. '+offer},
 {idx:method[0],title:'Week 3 · '+channel,text:method[1]},
 {idx:idx===14?2:idx,title:'Week 4 · Results and next steps',text:target+' Review the results before doing more.'}
 ]}
}
export function Launch({profile,save,brand,employees,exit}){
 const [a,set]=useState(profile.brief||{}),[step,move]=useState(profile.step||0),[error,warn]=useState(''),[busy,wait]=useState(false),[hiring,hire]=useState(false)
 const qs=questions(a),q=qs[step-1],review=step>qs.length,plan=a.plan||draftSafe()
 function draftSafe(){return review?draft(a):null}
 const valid=step===0?a.company?.trim()&&a.kind:review?plan.items.every(x=>x.text.trim()):a[q[0]]?.trim()
 function edit(k,v){if(a[k]===v)return;set({...a,[k]:v,plan:undefined,...(k==='kind'?{goal:null,baseline:null}:{}),...(k==='channel'?{budget:null}:{})})}
 async function next(n,team){
 wait(true);warn('')
 try{
 const changes={brief:a,step:n}
 if(team){
 const records={...profile.records}
 team.forEach(({idx,text,title},i)=>{
 const id=employees[idx].id,old=records[id]||{}
 records[id]={...old,jobs:[{id:'launch-'+i,text,phase:title,done:false},...(old.jobs||[])]}
 })
 Object.assign(changes,{company:a.company.trim(),first:a.goal,launch:{...plan,items:team},records,goals:[{title:a.goal,period:'30 days',n:0,total:team.length,team:2}]})
 }
 await save({...profile,...changes})
 move(n);window.scrollTo(0,0)
 }catch(e){warn(e.message)}finally{wait(false)}
 }
 async function commit(brief){
 wait(true);warn('')
 try{await save({...profile,brief,step});set(brief);return true}
 catch(e){warn(e.message);return false}finally{wait(false)}
 }
 if(review&&hiring)return <Hire {...{a,plan,employees,brand,exit,busy,error}} preview={profile.preview} back={()=>hire(false)} build={team=>next(step+1,team)}/>
 if(review)return <Review {...{a,plan,employees,brand,exit,busy,error,commit,next,step,valid}} hire={()=>{warn('');hire(true);window.scrollTo(0,0)}} preview={profile.preview}/>
 return <main className="intake"><div className="accountTop">{brand}<span>{profile.preview?'Sample plan':a.company}</span><button disabled={busy} onClick={exit}>{profile.preview?'Exit':'Sign out'}</button></div>
 <div className={'interview'+(review?' review':'')}>
 <form key={step} onSubmit={e=>{e.preventDefault();if(valid&&!busy)next(step+1)}}>
 <div className="phase"><span>{step?'Business brief':'Your workspace'}</span><span>{step?'Question '+step+' of '+qs.length:'Four to six questions follow'}</span></div>
 <progress max={qs.length+1} value={step+1} aria-label="Setup progress"/>
 <h1>{step?q[1]:'Let’s start with the basics'}</h1>
 <fieldset disabled={busy}>
 {step?<><p>{q[2]}</p>
 {q[3]?<div className="options">{q[3].map(v=><button key={v} type="button" aria-pressed={a[q[0]]===v} onClick={()=>edit(q[0],v)}>{v}{a[q[0]]===v&&<Check/>}</button>)}</div>:<textarea aria-label={q[1]} required maxLength={350} value={a[q[0]]||''} placeholder={q[4]} onChange={e=>edit(q[0],e.target.value)}/>}</>:<>
 <label>Workspace name<input placeholder="Studio North" maxLength={48} required value={a.company||''} onChange={e=>edit('company',e.target.value)}/></label>
 <fieldset><legend>Is it up and running yet?</legend><div className="options">{['New startup','Existing business'].map(v=><button type="button" key={v} aria-pressed={a.kind===v} onClick={()=>edit('kind',v)}>{v==='New startup'?'No, it’s a new startup':'Yes, it’s an existing business'}{a.kind===v&&<Check/>}</button>)}</div></fieldset></>}
 </fieldset>
 {error&&<p role="alert">{error}</p>}
 <div className="nextRow">{step>0&&<button type="button" disabled={busy} onClick={()=>next(step-1)}><ArrowLeft/> Back</button>}<button className="solid" disabled={!valid||busy}>{busy?(review?'Saving team…':'Saving…'):review?'Create my team':step===qs.length?'See my plan':'Continue'} <ArrowRight/></button></div>
 <small>{profile.preview?'This is a sample. Your answers disappear when you reload.':'Your answers are saved as you go.'}</small>
 </form>
 <aside className="briefPanel"><div className="accountArt" aria-hidden="true" style={{backgroundImage:'url('+art+')'}}/>
 {step>0&&<div className="briefCard"><h2>{a.company}</h2><dl>{qs.map(([key],i)=>{const label={idea:'Business',buyer:'Audience',goal:'Goal',channel:'Channel',baseline:'Today',budget:'Budget'}[key];return <div key={key} aria-current={i===step-1?'step':undefined}><dt>{label}</dt><dd>{a[key]||(i===step-1?'Answering now':'Not answered')}</dd></div>})}</dl></div>}</aside>
 </div></main>
}
export function Plan({engine,user,employees,records,choose,toggleJob}){
 const list=user.launch.items.map(({idx},i)=>{const e=employees[idx],k=records[e.id].jobs.findIndex(j=>j.id==='launch-'+i);return {...records[e.id].jobs[k],e,k}})
 const done=list.filter(j=>j.done).length
 return <div className="launchPlan"><div className="planHead"><h2>{user.first}</h2><dl><div><dt>Business</dt><dd>{user.brief.idea}</dd></div><div><dt>Audience</dt><dd>{user.brief.buyer}</dd></div><div><dt>Channel</dt><dd>{user.launch.channel}</dd></div></dl></div><div className="phase"><span>{done===list.length?'All tasks complete':done+' of '+list.length+' tasks complete'}</span></div><progress max={list.length} value={done}/>
 {list.map(j=><article key={j.id}><button aria-label={(j.done?'Reopen ':'Complete ')+j.phase} aria-pressed={j.done} disabled={!j.done&&live(engine.results[j.e.id+':'+j.id])} title={!j.done&&live(engine.results[j.e.id+':'+j.id])?'Stop the draft before completing this task':undefined} onClick={()=>toggleJob(j)}>{j.done&&<Check/>}</button><div><small>{j.phase} · {j.done?'Completed':engine.results[j.e.id+':'+j.id]?.status||'Assigned'}</small><h3>{j.e.name}</h3><p>{j.text}</p></div><button className="link" onClick={()=>choose(j.e,'Tasks',undefined,j.id)}>{engine.results[j.e.id+':'+j.id]?.text?'Read draft':'Open task'} <ChevronRight/></button></article>)}</div>
}
