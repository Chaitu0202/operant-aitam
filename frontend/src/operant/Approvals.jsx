import React from 'react'
import {CircleCheck,ChevronRight} from 'lucide-react'

const when=t=>new Date(t).toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})

/* Every draft waiting for a decision, oldest first. Approval happens inside the draft, after reading it. */
export function Approvals({engine,reviews,drafting,review,openTasks,held={}}){
 const {enabled,available,error,action}=engine
 return <>
 {error&&<div className="queueNote" role="alert">{error} <button className="link" onClick={()=>action()}>Try again</button></div>}
 {enabled&&available===false&&<p className="queueNote">The drafting service is offline. New drafts will start when it’s back.</p>}
 {drafting>0&&<p className="queueNote" role="status">{drafting===1?'1 more draft is being written':drafting+' more drafts are being written'}</p>}
 <section className="directory" aria-label="Drafts ready for review">
 {reviews.map(({e,job,result})=><article className="issueRow" key={e.id+job.id}>
  <span className={'symbol tone'+e.idx%6} aria-hidden="true">{e.name.slice(0,2)}</span>
  <div><strong>{job.phase||job.text}</strong><small>{e.name} · Ready {when(result.finished||result.started)}</small>{held[e.id+':'+job.id]&&<p className="heldWhy">Left for you. {held[e.id+':'+job.id]}</p>}<p className="excerpt">{result.text}</p></div>
  <button className="primary" aria-label={'Review draft: '+(job.phase||job.text)} onClick={()=>review(e,job)}>Review draft<ChevronRight/></button>
 </article>)}
 {!reviews.length&&<div className="empty queueEmpty"><CircleCheck/><div>{enabled&&available===undefined&&!error?'Looking for drafts…':<><strong>You’re all caught up</strong><p>{enabled?'When an employee finishes a draft, it waits here until you approve it.':'Sample plans don’t write drafts. In your own workspace, each finished draft waits here until you approve it.'}</p><button className="link" onClick={openTasks}>See open tasks<ChevronRight/></button></>}</div></div>}
 </section></>
}
