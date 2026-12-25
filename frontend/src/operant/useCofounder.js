import {useState,useEffect,useRef} from 'react'
import {answer,greeting,assignedLine,outcome,openEnded,facts,fromModel} from './cofounder'
import {ownerOnly} from './cooperantRules'

const turnMs=9000

/* The conversation: what was said, what to say next, and which face goes with it. */
export function useCofounder({coop,context,assign,perform,speaker,voice,ai}){
 const [turns,write]=useState([]),[thinking,think]=useState(false),[glad,smile]=useState(false)
 const offer=useRef(null),now=useRef({}),timer=useRef(0),mine=useRef(new Set()),seen=useRef(coop.log.at(-1)?.id),pending=useRef([])
 const asking=useRef(0),said=useRef(turns);said.current=turns
 now.current={context,assign,perform,speaker,voice,ai,on:coop.on}
 const add=(from,text)=>write(t=>[...t,{id:crypto.randomUUID(),from,text}].slice(-40))
 function say(text,{end,happy}={}){
  if(happy){smile(true);setTimeout(()=>smile(false),1600)}
  if(!text)return now.current.speaker.stop()
  add('coop',text)
  now.current.speaker.speak(text,()=>{if(!end&&now.current.on)now.current.voice.listen(turnMs)})
 }
 function respond(r){
  offer.current=r.yes||null
  if(r.tasks){
   const given=now.current.assign(r.tasks)
   given.forEach(g=>mine.current.add(g.key))
   say(assignedLine(given,given.some(g=>ownerOnly({id:'',text:g.text},g.e))),{end:true})
  }else say(r.say,r)
  if(r.do)now.current.perform(r.do)
 }
 async function consult(text,r,overheard){
  const mine=++asking.current,c=now.current.context();let next
  try{next=fromModel(await now.current.ai.ask({question:text,overheard:!!overheard,conversation:said.current.slice(-10).map(({from,text})=>({from,text})),workspace:facts(c)}),c)}
  catch(e){next=overheard&&!r?null:{say:e.message+(r&&!r.yes?.tasks?' From the workspace: '+r.say:''),...(r&&!r.yes?.tasks&&{yes:r.yes})}}
  if(asking.current!==mine||!now.current.on)return
  think(false)
  if(!next)return
  if(overheard)add('you',text[0].toUpperCase()+text.slice(1))
  respond(next)
 }
 function hear(text,{overheard,quick}={}){
  const c=now.current.context(),r=answer(text,c,{offer:offer.current,overheard})
  asking.current++
  if(now.current.ai.ready()&&openEnded(text,r,c,{offer:offer.current,quick})){
   text=text.trim();clearTimeout(timer.current);now.current.speaker.stop();think(true)
   consult(text,r,overheard);if(!overheard)add('you',text[0].toUpperCase()+text.slice(1))
   return
  }
  if(!r)return think(false)
  if(text.trim())add('you',text.trim()[0].toUpperCase()+text.trim().slice(1))
  clearTimeout(timer.current);now.current.speaker.stop();think(true)
  timer.current=setTimeout(()=>{think(false);respond(r)},450)
 }
 function talk(){
  asking.current++;now.current.speaker.stop();clearTimeout(timer.current);think(false);now.current.voice.wake(turnMs)
 }
 /* Tell the owner how the work they asked for turned out, once nobody is speaking. */
 useEffect(()=>{
  const fresh=coop.log.slice(coop.log.findIndex(l=>l.id===seen.current)+1);seen.current=coop.log.at(-1)?.id
  pending.current.push(...fresh.filter(l=>['approved','held'].includes(l.kind)&&mine.current.has(l.key)))
 },[coop.log])
 const free=coop.on&&!thinking&&!speaker.speaking&&!speaker.reading&&!voice.turn&&!voice.heard
 useEffect(()=>{
  if(!free||!pending.current.length)return
  const id=setTimeout(()=>{const l=pending.current.shift();if(!l)return;offer.current=l.kind==='held'?{do:{page:'approvals'},say:'Here it is.'}:null;say(outcome(l)+(l.kind==='held'?' Shall I open it?':''),{end:l.kind!=='held'})},700)
  return ()=>clearTimeout(id)
 },[free,coop.log,turns])
 useEffect(()=>{if(!coop.on){asking.current++;clearTimeout(timer.current);think(false);speaker.stop();pending.current=[]}},[coop.on])
 useEffect(()=>()=>clearTimeout(timer.current),[])
 const face=!coop.on?'sleep':speaker.speaking||speaker.reading&&!voice.heard?'speak':thinking?'think':glad?'happy':voice.turn||voice.heard?'listen':context().working.length?'work':'idle'
 return {face,hear,talk,
  /* News from the team. It waits for a quiet moment and doesn't open the microphone. */
  update(text){if(free)say(text,{end:true})},
  /* Called from the click that switches it on, so the browser lets it speak. */
  greet(){const c=context();offer.current=null;smile(true);setTimeout(()=>smile(false),1600);const text=greeting(c);add('coop',text);speaker.speak(text,()=>now.current.on&&now.current.voice.listen(turnMs))}}
}
