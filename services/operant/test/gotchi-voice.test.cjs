/* The Gotchi's voice, without a Gotchi or Windows' voices: node gotchi-voice-test.cjs */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),v=require('../src/gotchi-voice.cjs')
const open=([id,at])=>{const n=BigInt(id)<<16n|BigInt(at);return {mark:id>=2**31,g:Number(n>>42n&31n),p:Number(n>>36n&63n),shape:n&0xfffffffffn,type:Number(n>>39n&7n),n}}
/* A made-up voice: a 120 Hz buzz through a changing filter, with a pause in the middle. */
const tone=[];let a=0,b=0
for(let i=0;i<16000;i++){const on=i<6400||i>9600,c=1.2+0.5*Math.sin(i/2500),x=(on&&i%67===0?1:0)+(on?0.01*Math.sin(i*i):0),y=x+c*a-0.8*b;b=a;a=on?y:0;tone.push(on?y*0.2:0)}
;(async()=>{
 const frames=v.squeeze(Float64Array.from(tone)),touches=v.toWords(frames)
 assert.ok(frames.length>75&&frames.length<90);assert.ok(touches.length<frames.length-10,'pauses are packed')
 for(const t of touches){assert.ok(open(t).mark);assert.ok(t[0]<2**32&&t[1]<65536);assert.ok(Math.floor(t[1]/296)<240,'fits on the screen')}
 const voiced=frames.filter(f=>f.g&&f.p);assert.ok(voiced.length>40);for(const f of voiced.slice(5,30))assert.ok(Math.abs(v.lagOf(f.p)-67)<4,'keeps the pitch')
 // What is sent can be read back exactly.
 const sounds=touches.map(open).filter(t=>t.g),kept=frames.filter(f=>f.g);assert.equal(sounds.length,kept.length)
 sounds.forEach((t,i)=>{let at=36;assert.equal(t.g,kept[i].g);assert.equal(t.p,kept[i].p);assert.deepEqual(v.bits.map(b=>{at-=b;return Number(t.shape>>BigInt(at)&((1n<<BigInt(b))-1n))}),kept[i].q)})
 const y=v.rebuild(frames);assert.ok(y.every(Number.isFinite));assert.ok(Math.max(...y.map(Math.abs))<3)
 const say=ts=>ts.map(open).filter(t=>!t.g&&t.type===1).map(t=>[28n,21n,14n,7n,0n].map(s=>Number(t.n>>s&127n)).filter(Boolean).map(c=>String.fromCharCode(c)).join('')).join('')
 assert.equal(say(v.words('Shall I open it?')),'Shall I open it?')
 const both=v.withCaptions(frames,['First half here','second half here']);assert.equal(say(both),'First half heresecond half here')
 assert.equal(both.filter(t=>open(t).g).length,kept.length,'captions lose no sound')
 // The page and the app use the same numbers.
 const p=await import('data:text/javascript,'+encodeURIComponent(fs.readFileSync(path.join(__dirname,'../../../frontend/src/operant/gotchiProtocol.js'),'utf8')))
 assert.deepEqual([p.voiceStart,p.voiceStop,p.voiceEnd],[v.control(3,1n),v.control(3),v.control(2)])
 const sent=p.voiceSignals(both).flatMap(s=>JSON.parse(atob(s.split(' ')[1])));assert.deepEqual(sent.map(t=>[t.id,t.y*296+t.x]),both);assert.ok(sent.every(t=>t.phase==='up'&&t.x<296&&t.y<240))
 assert.equal(p.canSpeak([{id:p.operantApp,version:'0.3.0'}]),true);assert.equal(p.canSpeak([{id:p.operantApp,version:'0.2.0'}]),false);assert.equal(p.canSpeak([]),false)
 assert.equal(p.hasSpoken('OPERANT:said\n'),true);assert.equal(p.hasSpoken('OPERANT:talk'),false);assert.equal(p.parseTap('OPERANT:said'),null)
 const header=fs.readFileSync(path.join(__dirname,'../../../devices/gotchi-app/src/voice_tables.hpp'),'utf8'),numbers=h=>h.match(/-?[\d.]+(?:e-?\d+)?(?=F)/g).map(Number)
 const near=(got,want)=>{assert.equal(got.length,want.length);got.forEach((g,i)=>assert.ok(Math.abs(g-want[i])<=1e-5*Math.max(1,Math.abs(want[i]))))}
 near(numbers(header.split('kLoudness[32]')[1].split(';')[0]),[0,...Array.from({length:31},(_,i)=>v.loud(i+1))])
 near(numbers(header.split('kPitch[64]')[1].split(';')[0]),Array.from({length:64},(_,i)=>v.lagOf(i)))
 near(numbers(header.split('kFilter[10][32]')[1].split(';')[0]),v.bits.flatMap((b,i)=>Array.from({length:2**b},(_,q)=>v.filter(q,i))))
 // The server's answers.
 let reads=0,broken=false;const handle=require('../src/gotchi-voice.cjs')({read:async()=>{reads++;if(broken)throw Error('secret detail');return Float64Array.from(tone)}})
 const ask=async(data,url='/voice/say')=>{let r;await handle(url,data,(b,status=200)=>{r={b,status}});return r}
 const one=await ask({text:'Hello there.',show:['Hello there.','₹']});assert.equal(one.status,200);assert.equal(say(one.b.touches),'Hello there.')
 await ask({text:'Hello there.'});assert.equal(reads,1,'repeats are remembered')
 for(const bad of [{},{text:''},{text:5},{text:'x'.repeat(601)}])assert.equal((await ask(bad)).status,400)
 assert.equal((await ask({text:'Hi'},'/voice/other')).status,404)
 broken=true;const lost=await ask({text:'New words'});assert.equal(lost.status,503);assert.ok(!JSON.stringify(lost.b).includes('secret'))
 console.log('PASS: speech packing, captions, shared numbers, server answers')
})()
