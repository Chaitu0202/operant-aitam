import {useState,useEffect,useRef} from 'react'
import {operantApp,faceApp,encodeArgs,faceSignal,lineSignals,plain,parseReply,parseStatus,parseApps,parseLog,parseTap,voiceStart,voiceStop,voiceEnd,voiceSignals,canSpeak,hasSpoken} from './gotchiProtocol'

const pause=ms=>new Promise(r=>setTimeout(r,ms))
const usb=[{usbVendorId:0x303a}]
/* Remembers that Disconnect was pressed, in every tab, until Connect is. */
const off={get(){try{return !!localStorage.getItem('operant-gotchi-off')}catch{return false}},set(v){try{v?localStorage.setItem('operant-gotchi-off','1'):localStorage.removeItem('operant-gotchi-off')}catch{/* only a preference */}}}
async function voiceFor(part){
 const r=await fetch('/voice/say',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(part)})
 if(!r.ok)throw Error('no voice')
 return voiceSignals((await r.json()).touches)
}

/* One open USB port. Commands go out one at a time, and each waits for its own reply. */
class Link{
 constructor(port){this.port=port;this.n=Date.now()%100000;this.waiting=new Map();this.queue=Promise.resolve()}
 async open(){
  await this.port.open({baudRate:115200,bufferSize:16384})
  /* The order matters: dropping DTR while RTS is still on restarts the Gotchi. */
  await this.port.setSignals({requestToSend:false}).catch(()=>{})
  await this.port.setSignals({dataTerminalReady:false}).catch(()=>{})
  this.reader=this.port.readable.getReader();this.writer=this.port.writable.getWriter()
  this.done=this.listen()
 }
 async listen(){
  const text=new TextDecoder();let buffer=''
  try{for(;;){
   const {value,done}=await this.reader.read();if(done)break
   buffer+=text.decode(value,{stream:true});const lines=buffer.split('\n');buffer=lines.pop().slice(-20000)
   for(const line of lines){const r=parseReply(line),w=r&&this.waiting.get(r.id);if(w){this.waiting.delete(r.id);r.ok?w.yes(r.body):w.no(Error(r.body))}}
  }}catch{/* unplugged */}
  this.closed=true
  for(const w of this.waiting.values())w.no(Error('unplugged'));this.waiting.clear()
 }
 ask(command,limit=6000){
  const run=async()=>{
   if(this.closed)throw Error('unplugged')
   const id=++this.n
   const reply=new Promise((yes,no)=>{this.waiting.set(id,{yes,no});setTimeout(()=>{if(this.waiting.delete(id))no(Error('no reply'))},limit)})
   reply.catch(()=>{})
   await this.writer.write(new TextEncoder().encode('\nMPX1 '+id+' '+command+'\n'))
   return reply
  }
  const next=this.queue.then(run,run);this.queue=next.catch(()=>{});return next
 }
 async close(){
  this.closed=true
  try{await this.reader?.cancel()}catch{/* already gone */}
  await this.done
  try{this.reader?.releaseLock();this.writer?.releaseLock();await this.port.close()}catch{/* already gone */}
 }
}

/* Opening the port can restart the Gotchi. It misses anything said while it starts, so ask again until it answers. */
async function greet(l){
 for(let i=0;;i++)try{return await l.ask('HELLO',900)}catch(e){if(e.message!=='no reply'||i>12)throw e}
}
/* Reading can be repeated safely, so one missed reply isn't a lost connection. */
async function read(l,command){
 for(let i=0;;i++)try{return await l.ask(command,2500)}catch(e){if(e.message!=='no reply'||i>2)throw e}
}
const why=e=>/already open|failed to open/i.test(e.message)?'Another tab or app is using the Gotchi. Close other Operant and cgotchi tabs. Still trying.':e.message==='no reply'?'The Gotchi isn’t answering. Still trying.':'The Gotchi disconnected.'

/* `wanted` is true in Co-Operant mode. `status` is what the Gotchi shows. `onTap` hears taps on it. */
export function useGotchi({wanted,status,onTap}){
 const supported='serial' in navigator
 const [view,show]=useState({state:supported?'off':'unsupported'})
 const link=useRef(null),tap=useRef(onTap),shown=useRef(''),busy=useRef(false),sent=useRef({}),want=useRef({}),sending=useRef(false),front=useRef(false),able=useRef(false),talking=useRef(null);tap.current=onTap
 async function drop(next){const l=link.current;link.current=null;shown.current='';sent.current={};talking.current?.end(false);if(l)await l.close();show(next)}
 async function connect(ask){
  if(!supported||busy.current||link.current)return
  if(ask)off.set(false);else if(off.get())return
  busy.current=true
  let l
  try{
   let port=(await navigator.serial.getPorts()).find(p=>p.getInfo().usbVendorId===0x303a)
   if(!port&&ask)port=await navigator.serial.requestPort({filters:usb})
   if(!port)return
   if(ask)show({state:'connecting'})
   l=new Link(port);await l.open()
   await greet(l)
   const device=parseStatus(await read(l,'DEVICE_STATUS')),apps=parseApps(await read(l,'APP_LIST 0'))
   /* Skip old log lines so earlier taps aren't replayed. */
   let cursor=parseLog(await read(l,'LOG_READ - 0 app'))
   for(let i=0;i<200&&cursor.more;i++)cursor=parseLog(await read(l,'LOG_READ '+cursor.session+' '+cursor.next+' app'))
   link.current=l;able.current=canSpeak(apps)
   show({state:'on',device,apps,custom:apps.some(a=>a.id===operantApp)})
   watch(l,cursor)
  }catch(e){
   if(l)await l.close()
   if(e.name==='NotFoundError')show({state:'off'})
   else show({state:'error',error:why(e)})
  }finally{busy.current=false}
 }
 async function look(l){const device=parseStatus(await read(l,'DEVICE_STATUS'));front.current=device.app===operantApp&&device.front;show(v=>v.state==='on'&&(v.device?.app!==device.app||v.device?.front!==device.front)?{...v,device}:v);return device}
 /* Send only what changed, newest first. Never touch another app: check what is open each time. */
 async function sync(){
  const l=link.current
  if(sending.current||talking.current||!l||shown.current!==operantApp)return
  sending.current=true
  try{for(;;){
   const w=want.current,s=sent.current,face=w.face!==s.face||w.waiting!==s.waiting,line=w.line!==s.line
   if(!face&&!line||link.current!==l||talking.current)break
   const device=await look(l);if(device.app!==operantApp||!device.front)break
   if(face){await l.ask(faceSignal(w.face,w.waiting));sent.current={...sent.current,face:w.face,waiting:w.waiting}}
   else{for(const part of lineSignals(w.line)){await l.ask(part);if(want.current.face!==sent.current.face)break}
    if(want.current.face===sent.current.face)sent.current={...sent.current,line:w.line}}
  }}catch{/* the watcher reports lost connections */}
  sending.current=false
 }
 async function open(l){
  const w=want.current
  await l.ask('APP_STOP').catch(e=>{if(e.message==='unplugged')throw e})
  const start='APP_START '+operantApp+' '+encodeArgs({mode:w.face==='sleep'?'owner':'cooperant',waiting:w.waiting,brand:status.brand||'operant',name:plain(status.name||'Co-Operant',28),line:w.line})
  for(let i=0;;i++)try{await l.ask(start);break}catch(e){if(e.message==='unplugged'||i>4)throw e;await pause(800)}
  shown.current=operantApp;sent.current={waiting:w.waiting,line:w.line};await look(l);await pause(500);sync()
 }
 async function watch(l,cursor){
  try{for(let i=1;link.current===l;i++){
   await pause(talking.current?.sending?600:300)
   if(link.current!==l)return
   do{
    cursor=parseLog(await read(l,'LOG_READ '+cursor.session+' '+cursor.next+' app'))
    const own=cursor.app===operantApp,t=own&&parseTap(cursor.text);if(t)tap.current(t)
    if(own&&hasSpoken(cursor.text)&&talking.current&&!talking.current.sending)talking.current.end(true)
   }while(cursor.more)
   if(i%8===0)await look(l)
   /* The app falls asleep if it hears nothing for 40 seconds. */
   if(i%28===0)sent.current={...sent.current,face:null},sync()
  }}catch(e){if(link.current===l)drop({state:'error',error:why(e)})}
 }
 /* True when it can speak. If it's just connecting, wait a moment for it. */
 async function ready(){
  for(let i=0;i<50&&(busy.current||link.current&&shown.current==='starting');i++)await pause(100)
  return !!link.current&&able.current&&shown.current===operantApp&&front.current
 }
 /* Speaks sentences in order. True once they've been heard, false if it was stopped. Throws if it couldn't start. */
 async function say(parts){
  hush()
  const l=link.current,me={sending:true};let begun=false
  const heard=new Promise(yes=>{me.end=ok=>{if(talking.current===me)talking.current=null;clearTimeout(me.limit);yes(ok)}})
  talking.current=me
  try{
   let next=voiceFor(parts[0])
   for(let i=0;i<parts.length;i++){
    const signals=await next;if(talking.current!==me)break
    if(i+1<parts.length){next=voiceFor(parts[i+1]);next.catch(()=>{})}
    if(!i)signals.unshift(...voiceSignals([voiceStart]))
    for(const s of signals){if(talking.current!==me)break;await l.ask(s);begun=true}
   }
   if(talking.current===me){await l.ask(voiceSignals([voiceEnd])[0]);me.sending=false;me.limit=setTimeout(()=>me.end(true),20000)}
  }catch(e){
   if(!begun){me.end(false);throw e}
   if(talking.current===me)hush()
  }
  const ok=await heard
  if(!talking.current){sent.current={};sync()}
  return ok
 }
 function hush(){const me=talking.current;if(!me)return;me.end(false);link.current?.ask(voiceSignals([voiceStop])[0]).catch(()=>{})}
 /* The Co-Operant app starts once and then takes live signals. Until it's installed, Bot Buddy is the face. */
 want.current={face:status.face,waiting:Math.min(80,status.waiting),line:plain(status.line,92)}
 useEffect(()=>{
  const l=link.current
  if(view.state!=='on'||!l)return
  if(view.custom){if(!shown.current){shown.current='starting';open(l).catch(e=>{if(link.current===l)drop({state:'error',error:why(e)})})}return}
  if(!wanted||shown.current||!view.apps.some(a=>a.id===faceApp))return
  shown.current=faceApp
  l.ask('APP_STOP').catch(()=>{}).then(()=>l.ask('APP_START '+faceApp)).catch(()=>{})
 },[view.state,view.custom,wanted])
 useEffect(()=>{sync()},[status.face,status.waiting,status.line,view.device?.app,view.device?.front])
 useEffect(()=>{
  if(!supported)return
  if(wanted)connect(false)
  const back=()=>{if(wanted)setTimeout(()=>connect(false),1200)}
  navigator.serial.addEventListener('connect',back)
  return ()=>navigator.serial.removeEventListener('connect',back)
 },[wanted])
 /* Keep trying after a problem, so a Gotchi that was busy or restarting comes back by itself. */
 useEffect(()=>{
  if(!wanted||view.state!=='error')return
  const id=setInterval(()=>connect(false),3000)
  return ()=>clearInterval(id)
 },[wanted,view.state])
 useEffect(()=>()=>{const l=link.current;link.current=null;l?.close()},[])
 return {...view,away:view.state==='on'&&view.custom&&shown.current===operantApp&&(view.device?.app!==operantApp||!view.device?.front),show:()=>link.current&&open(link.current).catch(()=>{}),connect:()=>connect(true),disconnect:()=>{off.set(true);drop({state:'off'})},speaks:view.state==='on'&&canSpeak(view.apps),ready,say,hush}
}
