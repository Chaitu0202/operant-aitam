import {useState,useEffect,useRef} from 'react'
import {spokenRequest} from './gotchiProtocol'

const Engine=globalThis.SpeechRecognition||globalThis.webkitSpeechRecognition
const problems={'not-allowed':'Microphone blocked. Allow it from the icon beside the address, then press the mic.','service-not-allowed':'This browser can’t turn speech into text. Use Chrome.','audio-capture':'No microphone found.',network:'Speech needs an internet connection and Chrome or Edge.'}

/* In Co-Operant mode it listens all the time. It acts on sentences that say "Co-Operant", and on
   anything said while it's your turn: just after a reply, or after a tap on the face.
   `hush` pauses it while Co-Operant speaks, so it never hears itself.
   In Owner mode one press takes one sentence into the task bar. */
export function useVoice({always,hush,onRequest,onDictate}){
 const [muted,mute]=useState(false),[once,single]=useState(false),[heard,hear]=useState(''),[error,fail]=useState(''),[turn,yours]=useState(false)
 const act=useRef({}),until=useRef(0),closing=useRef(0);act.current={onRequest,onDictate}
 const on=!!Engine&&(once||always&&!muted)&&!error,open=on&&!hush
 function listen(ms){
  until.current=Date.now()+ms;yours(ms>0);clearTimeout(closing.current)
  if(ms>0)closing.current=setTimeout(()=>yours(false),ms)
 }
 useEffect(()=>{if(!always){mute(false);hear('');listen(0)}fail('')},[always])
 useEffect(()=>()=>clearTimeout(closing.current),[])
 useEffect(()=>{
  if(!open)return
  const engine=new Engine();let live=true,timer,quick=0,began=0
  engine.lang='en-IN';engine.continuous=!once;engine.interimResults=true
  engine.onresult=ev=>{
   quick=0
   for(let i=ev.resultIndex;i<ev.results.length;i++){
    const text=ev.results[i][0].transcript.trim(),final=ev.results[i].isFinal
    if(once){hear(text);if(final)act.current.onDictate(text);continue}
    const called=spokenRequest(text),free=Date.now()<until.current
    if(called===null&&!free){hear('');continue}
    hear(text)
    if(!final){if(free)listen(5000);continue}
    if(!text)continue
    listen(0);hear('');act.current.onRequest(called??text,{overheard:called===null})
   }
  }
  engine.onerror=ev=>{if(problems[ev.error]&&(ev.error!=='network'||quick>1)){live=false;fail(problems[ev.error])}}
  /* Browsers stop listening after a silence, so start again. */
  engine.onend=()=>{
   if(once){single(false);hear('');return}
   if(!live)return
   quick=Date.now()-began<1500?quick+1:0
   timer=setTimeout(start,Math.min(400*2**quick,15000))
  }
  function start(){if(!live)return;began=Date.now();try{engine.start()}catch{/* already running */}}
  start()
  return ()=>{live=false;clearTimeout(timer);engine.onend=null;engine.onresult=null;engine.abort();hear('')}
 },[open,once])
 return {supported:!!Engine,on,once,muted,heard,error,turn:turn&&open,listen(ms){if(always&&!error&&!muted)listen(ms)},wake(ms){if(error)fail('');if(muted)mute(false);listen(ms)},press(){
  if(error){fail('');mute(false);if(!always)single(true)}
  else if(always)mute(!muted)
  else single(!once)
 }}
}
