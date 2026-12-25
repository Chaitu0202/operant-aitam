import {useState,useEffect,useRef} from 'react'
import {health,summary,stops,exchange,handover} from './rounds'

const every=60000
const wait=ms=>new Promise(r=>setTimeout(r,ms))

/* In Co-Operant mode it goes round the team once a minute, one person at a time.
   `walking` is true while the 3D office is on screen, so talk starts when it reaches the desk. */
export function useRounds({on,log,walking,context,report}){
 const [talk,add]=useState([]),[visit,go]=useState(null),[next,plan]=useState(0),[note,tell]=useState('')
 const now=useRef({}),queue=useRef([]),arrive=useRef(null),seen=useRef({}),due=useRef(0),trip=useRef(0),before=useRef(null),read=useRef(log.at(-1)?.id)
 now.current={walking,context,report}
 useEffect(()=>{
  const fresh=log.slice(log.findIndex(l=>l.id===read.current)+1);read.current=log.at(-1)?.id
  if(on)queue.current=[...queue.current,...fresh.filter(handover)].slice(-4)
 },[log])
 useEffect(()=>{
  if(!on){go(null);tell('');plan(0);queue.current=[];before.current=null;return}
  let live=true
  async function meet(e,lines){
   const id=++trip.current
   go({id:e.id,name:e.name,trip:id})
   await Promise.race([new Promise(r=>{arrive.current=t=>t===id&&r()}),wait(now.current.walking?14000:1500)])
   if(!live)return
   seen.current[e.id]=Date.now()
   for(const [from,text] of lines()){
    go({id:e.id,name:e.name,trip:id,from})
    add(t=>[...t,{id:crypto.randomUUID(),at:Date.now(),from,who:from==='coop'?'Co-Operant':e.name,text}].slice(-40))
    await wait(1500+text.length*22);if(!live)return
   }
   go({id:e.id,name:e.name,trip:id})
  }
  async function errands(){
   while(live&&queue.current.length){
    const l=queue.current.shift(),e=now.current.context().employees.find(e=>e.name===l.who)
    if(e)await meet(e,()=>handover(l))
   }
  }
  async function round(){
   for(const s of stops(now.current.context(),seen.current)){
    await meet(s.e,()=>{const c=now.current.context();return exchange(c.items.find(x=>x.e.id===s.e.id&&x.job.id===s.job.id)||{e:s.e,job:s.job},c.held)})
    await errands();if(!live)return
   }
   go(null)
   const c=now.current.context(),state={waiting:c.reviews.length,mood:health(c).mood},old=before.current
   before.current=state;tell(summary(c))
   /* Speak up only when something changed, not every minute. */
   if(old&&(state.waiting>old.waiting||state.mood!==old.mood))now.current.report('Team update. '+summary(c))
  }
  async function run(){
   await wait(1500);due.current=0
   while(live){
    await errands();if(!live)return
    if(Date.now()>=due.current){due.current=Date.now()+every;plan(due.current);await round()}
    await wait(300)
   }
  }
  run();return ()=>{live=false}
 },[on])
 return {talk,visit,next,note,arrived:id=>arrive.current?.(id),checkIn(){due.current=0;plan(Date.now())}}
}
