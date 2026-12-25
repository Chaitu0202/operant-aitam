/* Co-Operant's voice for the Gotchi. Windows' own David voice reads the words on this computer, and the sound is
   squeezed until it fits the Gotchi's USB control channel, about 47 touches a second. Nothing leaves the computer.

   Each touch carries 48 bits: 32 in its ID and 16 in its position. The first bit is always 1, which no finger's ID has.
     sound    loudness 1-31 (5 bits), pitch (6), ten filter values (36): 22.5 ms of speech
     control  loudness 0, then a type (3 bits) and up to 39 bits: 0 silence, 1 words to show, 2 end, 3 begin or stop */
const {spawn}=require('node:child_process'),path=require('node:path')
const rate=8000,frame=180,win=240,order=10
const bits=[5,5,4,4,4,4,3,3,2,2],limit=[5.5,5.5,3,3,2.5,2.5,2,2,1.6,1.6]
const loud=g=>2**(g/2.4-14),lagOf=p=>p?20*(147/20)**((p-1)/62):0
const filter=(q,i)=>Math.tanh((q/(2**bits[i]-1)*2-1)*limit[i]/2)

function lowpass(x,cut,half){
 const h=[];let sum=0
 for(let n=-half;n<=half;n++){const v=(n?Math.sin(Math.PI*cut*n)/(Math.PI*cut*n):1)*(0.54+0.46*Math.cos(Math.PI*n/half));h.push(v);sum+=v}
 const y=new Float64Array(x.length)
 for(let i=0;i<x.length;i++){let s=0;for(let k=Math.max(0,i+half-x.length+1);k<=Math.min(2*half,i+half);k++)s+=h[k]*x[i+half-k];y[i]=s/sum}
 return y
}
function readWav(b){
 let at=12,speed=0
 while(at+8<=b.length){
  const id=b.toString('latin1',at,at+4),size=b.readUInt32LE(at+4)
  if(id==='fmt ')speed=b.readUInt32LE(at+12)
  if(id==='data'){
   const n=Math.min(size,b.length-at-8)>>1,x=new Float64Array(n);for(let i=0;i<n;i++)x[i]=b.readInt16LE(at+8+i*2)/32768
   if(speed!==2*rate)throw Error('unexpected sound format')
   return lowpass(x,0.46,40).filter((_,i)=>i%2===0)
  }
  at+=8+size+(size&1)
 }
 throw Error('no sound')
}
/* Describes each 22.5 ms by loudness, pitch and the shape of the mouth. */
function analyse(x){
 const pre=x.map((v,i)=>i?v-0.94*x[i-1]:v),low=lowpass(x,0.225,30),out=[]
 for(let s=0;s+480<x.length;s+=frame){
  const seg=new Float64Array(win),r=[];for(let i=0;i<win;i++)seg[i]=pre[s+i]*(0.54-0.46*Math.cos(2*Math.PI*i/(win-1)))
  for(let k=0;k<=order;k++){let v=0;for(let i=k;i<win;i++)v+=seg[i]*seg[i-k];r.push(v)}
  r[0]=r[0]*1.0005+1e-9
  let a=[],e=r[0];const ks=[]
  for(let i=0;i<order;i++){
   let v=r[i+1];for(let j=0;j<i;j++)v-=a[j]*r[i-j]
   const k=v/e;a=[...a.map((c,j)=>c-k*a[i-1-j]),k];ks.push(Math.max(-0.985,Math.min(0.985,k)));e*=1-k*k
  }
  const score=new Float64Array(149);let lag=20
  for(let t=20;t<148;t++){let uv=0,uu=0,vv=0;for(let i=0;i<320-t;i++){const u=low[s+i],v=low[s+i+t];uv+=u*v;uu+=u*u;vv+=v*v}score[t]=uv/Math.sqrt(uu*vv+1e-9);if(score[t]>score[lag])lag=t}
  const best=score[lag]
  for(const d of [3,2]){const t=Math.floor(lag/d);if(t>=20&&Math.max(score[t-1],score[t],score[t+1])>0.88*best){lag=t;break}}
  out.push({ks,gain:Math.sqrt(Math.max(e,1e-12)/win),lag:best>0.52?lag:0})
 }
 const lags=out.map(f=>f.lag);for(let i=1;i<out.length-1;i++)out[i].lag=lags.slice(i-1,i+2).sort((a,b)=>a-b)[1]
 return out.map(f=>({
  q:f.ks.map((k,i)=>{const top=2**bits[i]-1;return Math.max(0,Math.min(top,Math.round((Math.log((1+k)/(1-k))+limit[i])/(2*limit[i])*top)))}),
  g:Math.max(0,Math.min(31,Math.round((Math.log2(f.gain)+14)*2.4))),p:f.lag?1+Math.round(Math.log(f.lag/20)/Math.log(147/20)*62):0}))
}
/* The same sums the Gotchi does, to set the volume and to test with. */
function rebuild(frames){
 const out=[],state=new Float64Array(order);let phase=0,old=null,seed=1,last=0
 const noise=()=>{let s=0;for(let i=0;i<3;i++){seed=(Math.imul(seed,1103515245)+12345)>>>0;s+=(seed>>>16)/32768-1}return s}
 for(const f of frames){
  const now={k:f.q.map(filter),gain:f.g?loud(f.g):0,lag:lagOf(f.p)};old??=now
  for(let part=1;part<=4;part++){
   const w=part/4,gain=old.gain+(now.gain-old.gain)*w,lag=old.lag&&now.lag?old.lag+(now.lag-old.lag)*w:now.lag;let a=[]
   for(let i=0;i<order;i++){const k=old.k[i]+(now.k[i]-old.k[i])*w;a=[...a.map((c,j)=>c-k*a[i-1-j]),k]}
   for(let n=0;n<frame/4;n++){
    let e=noise();if(lag){e*=0.18;if(++phase>=lag){phase-=lag;e+=Math.sqrt(lag)}}
    let y=e*gain;for(let i=0;i<order;i++)y+=a[i]*state[i]
    state.copyWithin(1,0);state[0]=y;last=y+0.94*last;out.push(last)
   }
  }
  old=now
 }
 return out
}
/* 48 bits as [touch ID, position]. */
const pack=n=>[Number(n>>16n),Number(n&0xffffn)]
const control=(type,value=0n)=>pack(1n<<47n|BigInt(type)<<39n|value)
function sound(f){let n=BigInt(f.g)<<42n|BigInt(f.p)<<36n,at=36;f.q.forEach((v,i)=>{at-=bits[i];n|=BigInt(v)<<BigInt(at)});return pack(1n<<47n|n)}
function words(text){
 const parts=text.match(/[\s\S]{1,5}/g)||[' ']
 return parts.map((p,i)=>{let n=(i===0?1n:0n)<<36n|(i===parts.length-1?1n:0n)<<35n;for(let c=0;c<5;c++)n|=BigInt(c<p.length?p.charCodeAt(c)&127:0)<<BigInt(28-c*7);return control(1,n)})
}
function squeeze(x){
 let frames=analyse(x)
 const size=rebuild(frames).map(Math.abs).sort((a,b)=>a-b),peak=size[Math.floor(size.length*0.997)]||1
 const shift=Math.round(Math.log2(0.65/peak)*2.4),quiet=Math.max(...frames.map(f=>f.g))-15
 frames=frames.map(f=>({...f,g:f.g<=quiet?0:Math.max(1,Math.min(31,f.g+shift))}))
 while(frames.length&&!frames[0].g)frames.shift()
 while(frames.length&&!frames.at(-1).g)frames.pop()
 return frames
}
/* Pauses take one touch however long they are, which lets the channel catch up. */
function toWords(frames){
 const out=[];let still=0
 const flush=()=>{while(still){const n=Math.min(255,still);out.push(control(0,BigInt(n)));still-=n}}
 for(const f of frames)if(f.g)flush(),out.push(sound(f));else still++
 flush();return out
}
/* Adds each caption where its words are spoken, then a short breath. */
function withCaptions(frames,show){
 const all=show.reduce((n,s)=>n+s.length,0),out=[];let read=0
 show.forEach((s,i)=>{const from=Math.round(frames.length*read/all);read+=s.length;const to=i===show.length-1?frames.length:Math.round(frames.length*read/all);out.push(...words(s),...toWords(frames.slice(from,to)))})
 return [...(show.length?out:toWords(frames)),control(0,8n)]
}
const script=`$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Speech
$v=New-Object System.Speech.Synthesis.SpeechSynthesizer
$v.SelectVoice('Microsoft David Desktop')
$f=New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo 16000,([System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen),([System.Speech.AudioFormat.AudioChannel]::Mono)
$out=[Console]::Out
$out.WriteLine('ready');$out.Flush()
while($null -ne ($l=[Console]::In.ReadLine())){
 $m=New-Object System.IO.MemoryStream
 try{$v.SetOutputToAudioStream($m,$f);$v.Speak([Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($l)));$v.SetOutputToNull();$out.WriteLine([Convert]::ToBase64String($m.ToArray()))}catch{$out.WriteLine('failed')}
 $out.Flush()
}`
/* One reader stays open while it's in use, because starting it takes about a second. */
function createReader(){
 let child=null,waiting=[],buffer='',idle=0,queue=Promise.resolve()
 const end=why=>{const c=child;child=null;buffer='';clearTimeout(idle);c?.kill();for(const w of waiting.splice(0))w.no(Error(why))}
 const line=()=>new Promise((yes,no)=>waiting.push({yes,no}))
 function start(){
  const c=child=spawn(path.join(process.env.SystemRoot||'C:\\Windows','System32','WindowsPowerShell','v1.0','powershell.exe'),['-NoProfile','-NonInteractive','-EncodedCommand',Buffer.from(script,'utf16le').toString('base64')],{windowsHide:true,stdio:['pipe','pipe','ignore']})
  c.on('error',()=>c===child&&end('no voice'));c.on('exit',()=>c===child&&end('no voice'));c.stdin.on('error',()=>{})
  c.stdout.setEncoding('latin1');c.stdout.on('data',d=>{if(c!==child)return;buffer+=d;let i;while((i=buffer.indexOf('\n'))>=0){const l=buffer.slice(0,i).trim();buffer=buffer.slice(i+1);waiting.shift()?.yes(l)}})
  return line()
 }
 async function read(text){
  const limit=setTimeout(()=>end('too slow'),15000)
  try{
   if(!child&&await start()!=='ready')throw Error('no voice')
   const reply=line();child.stdin.write(Buffer.from(text,'utf8').toString('base64')+'\n');const got=await reply
   if(!got||got==='failed')throw Error('no voice')
   const pcm=Buffer.from(got,'base64'),x=new Float64Array(pcm.length>>1);for(let i=0;i<x.length;i++)x[i]=pcm.readInt16LE(i*2)/32768
   return lowpass(x,0.46,40).filter((_,i)=>i%2===0)
  }finally{clearTimeout(limit);clearTimeout(idle);idle=setTimeout(()=>end('idle'),300000);idle.unref?.()}
 }
 return {read:text=>{const next=queue.then(()=>read(text));queue=next.catch(()=>{});return next},end:()=>end('closed')}
}
module.exports=function createVoice(reader=createReader()){
 const kept=new Map()
 return async function handle(url,data,send){
  if(url!=='/voice/say')return send({},404)
  const text=typeof data.text==='string'?data.text.replace(/[\x00-\x1f]+/g,' ').trim():''
  if(!text||text.length>600)return send({error:'Nothing to say.'},400)
  const show=(Array.isArray(data.show)?data.show:[]).slice(0,12).map(s=>String(s).replace(/[^\x20-\x7e]/g,'').trim().slice(0,96)).filter(Boolean)
  try{
   if(!kept.has(text)){kept.set(text,squeeze(await reader.read(text)));if(kept.size>60)kept.delete(kept.keys().next().value)}
   return send({touches:withCaptions(kept.get(text),show)})
  }catch{kept.delete(text);return send({error:'The Gotchi’s voice isn’t available.'},503)}
 }
}
Object.assign(module.exports,{createReader,readWav,analyse,squeeze,rebuild,toWords,withCaptions,words,control,filter,loud,lagOf,bits,rate})
