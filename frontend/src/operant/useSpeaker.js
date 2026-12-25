import {useState,useEffect,useRef} from 'react'
import {spoken,sentences,captions} from './cofounder'
import {plain} from './gotchiProtocol'

const synth=globalThis.speechSynthesis,store='operant-voice'
const saved=()=>{try{return JSON.parse(localStorage.getItem(store))||{}}catch{return {}}}
/* Best first: natural voices, then Google's, then an Indian English one. */
const rank=v=>(/natural/i.test(v.name)?8:0)+(/google/i.test(v.name)?4:0)+(v.lang.replace('_','-')==='en-IN'?3:/en.GB/.test(v.lang)?1:0)

/* Speaks one reply at a time: through the Gotchi in `mouth` when it's there, otherwise through this computer. `saying` holds the words to show, a screenful at a time.
   With the voice off, `reading` is true while the words are shown in silence. */
export function useSpeaker(mouth){
 const [voices,found]=useState([]),[set,change]=useState(saved),[speaking,talk]=useState(false),[reading,read]=useState(false),[saying,caption]=useState('')
 const turn=useRef(0),alive=useRef([]),timer=useRef(0)
 useEffect(()=>{
  if(!synth)return
  const load=()=>found(synth.getVoices().filter(v=>/^en/i.test(v.lang)).sort((a,b)=>rank(b)-rank(a)))
  load();synth.addEventListener?.('voiceschanged',load)
  return ()=>{synth.removeEventListener?.('voiceschanged',load);turn.current++;clearTimeout(timer.current);synth.cancel()}
 },[])
 const voice=voices.find(v=>v.name===set.name)||voices[0]
 const keep=v=>{const next={...set,...v};change(next);try{localStorage.setItem(store,JSON.stringify(next))}catch{/* only a preference */}}
 function stop(){turn.current++;clearTimeout(timer.current);synth?.cancel();mouth.current?.hush();talk(false);read(false)}
 function roll(parts,done){
  clearTimeout(timer.current);const mine=turn.current;let i=0
  const next=()=>{
   if(turn.current!==mine)return
   if(i===parts.length)return done?.()
   caption(parts[i]);timer.current=setTimeout(next,Math.max(1200,parts[i++].length*62))
  }
  next()
 }
 function speak(text,done){
  stop()
  const parts=sentences(spoken(text)),shown=sentences(text),mine=turn.current
  if(!parts.length)return done?.()
  if(!set.quiet&&mouth.current){caption(captions(shown[0])[0]);talk(true);return aloud(parts,shown,mine,text,done)}
  here(parts,shown,mine,text,done)
 }
 async function aloud(parts,shown,mine,text,done){
  const m=mouth.current;let heard=false
  try{
   if(!await m.ready()){if(turn.current===mine)here(parts,shown,mine,text,done);return}
   if(turn.current!==mine)return
   await m.say(parts.map((p,i)=>({text:p,show:captions(shown[i]||p).map(s=>plain(s,92))})));heard=true
  }catch{/* no voice for it just now */}
  if(turn.current!==mine)return
  if(!heard)return here(parts,shown,mine,text,done)
  turn.current++;talk(false);done?.()
 }
 function here(parts,shown,mine,text,done){
  if(!synth||!voice||set.quiet){talk(false);read(true);return roll(shown.flatMap(captions),()=>{read(false);done?.()})}
  const end=()=>{if(turn.current!==mine)return;turn.current++;clearTimeout(timer.current);talk(false);done?.()}
  alive.current=parts.map((part,i)=>{
   const u=new SpeechSynthesisUtterance(part);u.voice=voice;u.lang=voice.lang;u.rate=1.03;u.pitch=1
   u.onstart=()=>turn.current===mine&&roll(captions(shown[i]||part))
   if(i===parts.length-1)u.onend=end
   u.onerror=end
   return u
  })
  caption(captions(shown[0])[0]);talk(true);alive.current.forEach(u=>synth.speak(u))
  /* Some voices never report the end. Don't leave the microphone off. */
  setTimeout(end,4000+text.length*110)
 }
 return {supported:!!synth&&voices.length>0,voices,voice,quiet:!!set.quiet,speaking,reading,saying,speak,stop,pick:name=>keep({name}),toggle(){if(!set.quiet)stop();keep({quiet:!set.quiet})}}
}
