import React,{useState,useEffect,useRef} from 'react'
import {Download,Play,Square,Check} from 'lucide-react'
import './work.css'
export const live=r=>['Queued','Preparing draft','Writing'].includes(r?.status)
export function useWork(enabled,request){
 const [data,set]=useState({results:{}}),[error,fail]=useState(''),[busy,wait]=useState(false)
 const seq=useRef(0)
 const active=Object.values(data.results).some(live)
 async function action(path='status',body={}){
 if(!enabled)return
 const i=++seq.current
 if(path!=='status'){wait(true);fail('')}
 try{const result=await request('work/'+path,body);if(seq.current===i){set(result);fail('')}}
 catch(err){if(i===seq.current)fail(err.message)}
 finally{if(path!=='status')wait(false)}
 }
 useEffect(()=>{if(enabled)action()},[enabled])
 useEffect(()=>{
 if(!enabled||busy)return
 const timer=setTimeout(()=>action(),active?700:9000)
 return ()=>clearTimeout(timer)
 },[enabled,busy,active,data,error])
 return {...data,action,error,busy,active,enabled}
}
export function Work({jobId,engine,e,jobs,assign,save,chats}){
 const {enabled,available,action,busy,error,results}=engine
 const [selected,pick]=useState(jobId??null)
 const j=jobs.find(v=>v.id===selected)||jobs.find(v=>!v.done&&live(results[e.id+':'+v.id]))||jobs.find(v=>!v.done)||jobs[0]
 const r=results[e.id+':'+j?.id],running=live(r),file=engine.files?.[j?.id]
 const run=verb=>action(verb,{employee:e.id,job:j.id})
 function approve(){save({chats,jobs:jobs.map(v=>v===j?{...v,done:true,by:undefined}:v)})}
 return <section className="outputs">
 {jobs.length?<><label>Task<select value={jobs.indexOf(j)} onChange={ev=>pick(jobs[+ev.target.value].id)}>{jobs.map((v,i)=><option key={i} value={i}>{v.phase||v.text.slice(0,55)}</option>)}</select></label><p>{j.text}</p></>:<p>Nothing assigned yet. Give this employee a task to get a first draft.</p>}
 {!enabled?<p>Drafts are only written in your own workspace. <a href="#signup">Create one</a></p>:available===false?<small>The drafting service is offline.</small>:null}
 {error&&<div role="alert">{error} <button onClick={()=>action()}>Try again</button></div>}
 {j&&enabled&&<><div className="runStatus" aria-live="polite"><b>{j.done?'Completed':r?.status||'Scheduling'}</b>{r&&<small>{new Date(r.finished||r.started).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})} · {r.text.trim().split(/\s+/).filter(Boolean).length} words</small>}</div>
 {running?<progress aria-label="Generating draft"/>:<progress value={r?.status==='Ready for review'||j.done?1:0} max="1" aria-label="Draft progress"/>}
 {running&&<small>You can close this. The draft keeps going.</small>}
 <div className="actions">
 {!j.done&&r&&!running&&available&&!file&&<button className={r.status==='Ready for review'?'secondary':'primary'} disabled={busy} onClick={()=>run('run')}><Play/>{r.status==='Ready for review'?'Regenerate':r.status==='Assigned'?'Start':'Retry'}</button>}
 {running&&<button className="secondary" onClick={()=>run('stop')}><Square/>Stop</button>}
 {file&&<a className="secondary" download={file.name+(j.done?'':' - draft')+'.pdf'} href={j.done?file.final:file.draft}><Download/>{j.done?'Download approved PDF':'Download PDF'}</a>}
 {r?.text&&!running&&!file&&<a className="secondary" download={e.name+'-draft.txt'} href={'data:text/plain;charset=utf-8,'+encodeURIComponent(r.text)}><Download/>Save a copy</a>}
 </div>
 {r?.error&&<p role="alert">{r.error}</p>}
 {r?.text&&<pre>{r.text}</pre>}
 {r?.previous&&<details><summary>Previous draft</summary><pre>{r.previous}</pre></details>}
 {!j.done&&r?.status==='Ready for review'&&<button className="primary" onClick={approve}><Check/>Approve and complete</button>}
 </>}
 <button className="link" onClick={assign}>{jobs.length?'Assign another task':'Assign a task'}</button>
 </section>
}
