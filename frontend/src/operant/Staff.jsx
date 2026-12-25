import {Work,live} from './Work'
import React,{useState,useEffect,useRef} from 'react'
import {ArrowUpRight,ArrowUp,Search,Building2,Check,MessageCircle,Plus,MapPin,Mic,MicOff} from 'lucide-react'
export const insights=[
 ['62','campaign leads','The product demo generated 41 of 62 leads this week.','Test a shorter demo signup form.'],
 ['24','qualified leads','24 of 40 inbound leads fit the target customer profile.','Call the eight leads who requested pricing.'],
 ['31%','organic lead share','Search accounted for 31% of leads, up from 26% last week.','Expand the comparison pages that drove the most visits.'],
 ['9','approved designs','Nine of twelve launch assets passed brand review.','Check contrast on the three remaining mobile banners.'],
 ['96%','CRM sync rate','Four of 100 test records failed because company IDs were missing.','Validate IDs before sending the next batch.'],
 ['₹18,400','ad spend','The team spent ₹18,400 of its ₹25,000 test budget.','Review channel costs before releasing the balance.'],
 ['4.8%','email click rate','The demo link drew 48 clicks from 1,000 delivered emails.','Compare two subject lines on the next send.'],
 ['12','demos booked','Eight of twelve bookings came from direct follow-ups.','Confirm attendance for the next four calls.'],
 ['16','top-ten keywords','Four new comparison keywords reached the first page.','Refresh the five articles nearest the top ten.'],
 ['6','page layouts','Mobile visitors preferred the single-column signup page in the design test.','Prepare the mobile layout for a performance check.'],
 ['74%','signup completion','Of 100 signup attempts, 26 stopped before email verification.','Test a clearer resend link on the verification screen.'],
 ['5/6','reports received','Five teams submitted weekly reports. Finance is still pending.','Collect the spend summary before the weekly review.'],
 ['7','interviews reviewed','Five of seven founders mentioned scattered approvals.','Use a concrete approval example in the homepage copy.'],
 ['₹3.6L','weighted pipeline','Two large opportunities account for half the weighted pipeline.','Confirm next steps with both buyers.'],
 ['35','target accounts','14 of 35 accounts have recently hired a sales lead.','Prioritize those 14 accounts for research.'],
 ['68%','video completion','Most viewers who dropped out left during the opening logo sequence.','Open with the office walkthrough in the next edit.'],
 ['42','leads routed','Two of 44 leads lacked a territory and need manual review.','Add a fallback queue for missing regions.'],
 ['₹920','cost per client','₹18,400 in ad spend brought in 20 paid clients in the test cohort.','Compare acquisition cost with the first invoice for each client.']
]
export function Staff({jobId,engine,personalized,e,record,save,locate,mode='Analysis',draft=''}){
 const [tab,switchTo]=useState(mode),[msg,type]=useState(''),[task,write]=useState(draft),[due,date]=useState(''),[picked,pick]=useState(jobId)
 const {chats=[],jobs=[]}=record||{}
 const [value,metric,note,next]=personalized?[jobs.filter(j=>j.done).length,'tasks completed',jobs.filter(j=>!j.done).length+' still open.','Check the task and set a due date.']:insights[e.idx]
 const current=jobs.find(j=>!j.done)?.text||(personalized?'Free to take on a task':e.currentTask)
 const end=useRef(null)
 useEffect(()=>{end.current?.scrollIntoView({block:'nearest'})},[tab,chats.length])
 function ask(q){
  q=q.trim();if(!q)return
  const latest=jobs.map(j=>engine.results[e.id+':'+j.id]).find(r=>r?.text);const reply=latest&&/results|output|draft/i.test(q)?latest.text.slice(0,600):/next|recommend|improve|suggest/i.test(q)?next:/task|working|doing|assignment|priority/i.test(q)?'My current task is to '+current.charAt(0).toLowerCase()+current.slice(1).replace(/[.]+$/,'')+'.':/data|report|performance|metric|result|how many|status|analysis/i.test(q)?value+' '+metric+'. '+note:/^hi\b|^hey\b|^hello/i.test(q)?'Hi, I’m '+e.name+'. I can share my numbers, my current task or my next step.':'I can answer questions about my demo results, priorities or next steps. To give me work, choose Tasks.'
  save({jobs,chats:[...chats,{q,reply}]});type('')
 }
 return <div className="staff">
 <div className="staffHead"><span className={'symbol tone'+e.idx%6}>{e.name.slice(0,2)}</span><div><h2>{e.name}</h2>{e.department}</div></div>
 <div className="tabstrip">{['Work','Analysis','Chat','Tasks'].map(t=><button key={t} aria-pressed={tab===t} onClick={()=>switchTo(t)}>{{Work:'Drafts',Analysis:'Summary'}[t]||t}{t==='Tasks'&&jobs.length?' ('+jobs.length+')':''}</button>)}</div>
 {tab==='Work'?<Work {...{engine,e,jobs,save,chats}} jobId={picked} assign={()=>switchTo('Tasks')}/>:tab==='Analysis'?<>
 <div className="reading"><span>{personalized?'So far':'Last 7 days · Sample data'}</span><div><b>{value}</b> {metric}</div>{note}</div>
 <h4>Working on</h4><p>{current}</p><h4>Suggested next step</h4><p>{next}</p>
 <div className="actions"><button className="primary" onClick={()=>switchTo('Chat')}><MessageCircle/>Chat</button><button className="secondary" onClick={()=>{write(next);switchTo('Tasks')}}><Plus/>Assign this</button></div>
 <button className="link locate" onClick={locate}><MapPin/>Find in the office</button>
 </>:tab==='Chat'?<>
 <div className="log"><div>{e.name} · {note}</div>{chats.map(({q,reply},i)=><React.Fragment key={i}><div className="mine">{q}</div><div>{reply}</div></React.Fragment>)}<span ref={end}/></div>
 <div className="prompts">{['Current task','Results','Next step'].map(q=><button key={q} onClick={()=>ask(q)}>{q}</button>)}</div>
 <form className="send" onSubmit={ev=>{ev.preventDefault();ask(msg)}}><input aria-label="Chat message" placeholder={'Message '+e.name} value={msg} onChange={ev=>type(ev.target.value)} maxLength={400}/><button aria-label="Send message" disabled={!msg.trim()}><ArrowUp/></button></form>
 <small>Simulated replies from this employee’s demo data.</small>
 </>:<>
 <form onSubmit={ev=>{ev.preventDefault();if(!task.trim())return;save({chats,jobs:[{id:crypto.randomUUID(),text:task.trim(),due,done:false},...jobs]});write('');date('');if(engine.enabled)switchTo('Work')}}>
 <label>What should {e.name} do?<textarea required maxLength={350} value={task} onChange={ev=>write(ev.target.value)} placeholder="Describe the result you need"/></label>
 <label>Due date (optional)<input type="date" value={due} onChange={ev=>date(ev.target.value)}/></label>
 {engine.enabled&&engine.simulated?<small>The agent prepares a draft on this computer.</small>:engine.enabled&&<small>This starts a draft with a cloud AI service, using your business brief. Usage charges may apply.</small>}<button className="primary" disabled={!task.trim()}>{engine.enabled?'Assign and start draft':'Assign task'}</button></form>
 <h4>Tasks</h4>{!jobs.length&&<p>{e.currentTask}</p>}
 {jobs.map((j,i)=>{const drafting=!j.done&&live(engine.results[e.id+':'+j.id]);return <div key={j.id??i} className="job">
 <button type="button" className="jobCheck" aria-pressed={!!j.done} aria-label={(j.done?'Reopen: ':'Complete: ')+j.text} disabled={drafting} title={drafting?'Stop the draft before completing this task':undefined} onClick={()=>save({chats,jobs:jobs.map((v,k)=>i===k?{...v,done:!v.done,by:undefined}:v)})}><span>{j.done&&<Check/>}</span></button>
 <button type="button" className="jobOpen" onClick={()=>{pick(j.id);switchTo('Work')}}>{j.text}<small>{j.done?'Completed':drafting?'Draft in progress':'Assigned'}{j.due?' · '+j.due:''}</small></button></div>})}
 </>}
 </div>
}
export function Command({voice,told,dictated,clearDictated,handsOff,signed,start,examples,employees,teams,visit,choose}){
 const [term,set]=useState(''),[open,toggle]=useState(false),[active,select]=useState(0)
 const input=useRef(null),box=useRef(null)
 useEffect(()=>{
  const key=ev=>{if((ev.ctrlKey||ev.metaKey)&&ev.key.toLowerCase()==='k'&&!document.querySelector('dialog[open]:not(.beside)')){ev.preventDefault();input.current?.focus();toggle(true)}if(ev.key==='Escape'){toggle(false);input.current?.blur()}}
  const close=ev=>{if(!box.current?.contains(ev.target))toggle(false)}
  window.addEventListener('keydown',key);document.addEventListener('pointerdown',close)
  return ()=>{window.removeEventListener('keydown',key);document.removeEventListener('pointerdown',close)}
 },[])
 useEffect(()=>{if(dictated){set(dictated);toggle(true);input.current?.focus();clearDictated()}},[dictated])
 const caption=told||voice?.error||voice?.heard
 const q=term.trim().toLowerCase(),results=[]
 teams.forEach((t,i)=>{if(t.toLowerCase().includes(q))results.push({title:t,sub:'Visit department',run:()=>visit(i)})})
 employees.forEach(e=>{
  const name=e.name.toLowerCase()
  const rest=q.includes(name)?term.slice(q.indexOf(name)+name.length).replace(/^[\s,:-]*(to )?/i,'').trim():''
  if(!q||[e.name,e.designation,e.department,e.currentTask].join(' ').toLowerCase().includes(q)||q.includes(name))
   results.push({title:e.name,sub:rest?'Assign: '+rest:e.department,run:()=>rest?choose(e,'Tasks',rest):choose(e,'Analysis')})
 })
 if(!q)results.splice(0,results.length,...examples.map(title=>({title,sub:signed?'Assign this task':'Guided demo',run:()=>start(title)})))
 else if(!results.length)results.push({title:term.trim(),sub:handsOff?'Co-Operant will assign this':signed?'Assign this task':'Try it in the demo',run:()=>start(term.trim())})
 else results.splice(5)
 /* In Co-Operant mode a sentence goes to Co-Operant first. */
 if(handsOff&&q.includes(' ')&&results[0]?.sub!=='Ask Co-Operant')results.splice(0,results[0]?.title===term.trim()?1:0,{title:term.trim(),sub:'Ask Co-Operant',run:()=>start(term.trim())})
 function run(i){if(!results[i])return;results[i].run();toggle(false);set('');select(0);input.current?.blur()}
 return <div ref={box} className="command">
 {caption&&!open&&<p className="voiceNote" role="status">{caption}</p>}
 {open&&<div className="suggestions">{!results.length&&<p>Try a department, a role or “Campaigns: review launch ads”.</p>}{results.map((r,i)=><button key={r.title} aria-current={active===i} onClick={()=>run(i)}>{teams.includes(r.title)?<Building2/>:<MessageCircle/>}{r.title}<span>{r.sub}</span><ArrowUpRight/></button>)}</div>}
 <div className="bar"><Search/><input ref={input} aria-label="Find an employee or department, or assign a task" value={term} placeholder={handsOff?'Ask Co-Operant, or type a task':'Find someone, or type a task to assign'} onChange={ev=>{set(ev.target.value);select(0);toggle(true);if(box.current.firstChild.scrollTop)box.current.firstChild.scrollTop=0}} onFocus={()=>toggle(true)} onClick={()=>toggle(true)} onKeyDown={ev=>{
 if(ev.key==='Enter'){ev.preventDefault();run(active)}
 if(ev.key==='ArrowDown'||ev.key==='ArrowUp'){ev.preventDefault();const j=Math.max(0,Math.min(results.length-1,active+(ev.key==='ArrowDown'?1:-1)));select(j);box.current.querySelectorAll('.suggestions button')[j]?.scrollIntoView({block:'nearest'})}
 }}/>{term?<button aria-label="Open result" onClick={()=>run(active)}><ArrowUp/></button>:<kbd>Ctrl K</kbd>}
 {voice?.supported&&<button type="button" className={'mic'+(voice.on?' on':'')} aria-pressed={voice.on} aria-label={voice.on?'Turn the microphone off':'Turn the microphone on'} title={voice.on?'Listening. Press to stop':'Speak a task'} onClick={voice.press}>{voice.muted||voice.error?<MicOff/>:<Mic/>}</button>}</div></div>
}

