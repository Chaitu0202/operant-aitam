/* Runs offline with a pretend Gemini: node cofounder-ai-test.cjs */
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{pathToFileURL}=require('node:url')
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'cofounder-')),config=path.join(dir,'.env.local')
for(const k of ['OPERANT_COFOUNDER_KEY','OPERANT_COFOUNDER_SHARED'])delete process.env[k]
const saved='saved-key-000000000000000000',good='own-key-11111111111111111111';process.env.OPERANT_AI_KEY=saved
fs.writeFileSync(config,'OPERANT_AI_KEY='+saved+'\r\nOTHER=1\r\n')
let calls=[],reply,refuse={}
global.fetch=async(url,o)=>{
 const key=o.headers['x-goog-api-key'];calls.push({url,key,body:o.body&&JSON.parse(o.body)})
 if(![saved,good].includes(key))return new Response('{"error":{"message":"secret detail"}}',{status:400})
 if(!o.body)return Response.json({models:['gemini-2.5-flash','gemini-10.0-flash','gemini-3.1-flash-lite','gemini-3.1-pro','gemini-9-flash-preview'].map(n=>({name:'models/'+n,supportedGenerationMethods:['generateContent']}))})
 const model=/models\/([^:]+):/.exec(url)[1];if(refuse[model])return new Response('{}',{status:refuse[model]})
 return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:'thinking',thought:true},{text:JSON.stringify(reply)}]}}]})
}
;(async()=>{
 const handle=require('../src/cofounder-ai.cjs')(config),ask=async(url,data={})=>{let r;await handle('/cofounder/'+url,data,(v,status=200)=>{r={v,status}});return r}
 const file=()=>fs.readFileSync(config,'utf8'),q={question:'Why?',workspace:{business:'Studio North'}}
 assert.deepEqual((await ask('status')).v,{connected:false,source:null,saved:true})
 assert.equal((await ask('ask',q)).status,409);assert.equal(calls.length,0,'nothing is sent before the owner connects')
 const bad=await ask('connect',{key:'wrong-key-222222222222222222'});assert.equal(bad.status,502);assert(!JSON.stringify(bad).includes('secret'));assert(!file().includes('wrong-key'))
 assert.equal((await ask('connect',{key:'x\nEVIL=1'+'0'.repeat(30)})).status,400)
 assert.equal((await ask('connect',{shared:true})).v.source,'shared')
 const own=await ask('connect',{key:good});assert.deepEqual(own.v,{connected:true,source:'own',saved:true});assert(!JSON.stringify(own).includes(good))
 assert(file().includes('OPERANT_AI_KEY='+saved)&&file().includes('OTHER=1')&&file().includes(good));assert(!file().includes('SHARED'))
 calls=[];reply={ignore:false,say:'**Start** with Forge Fitness.\nShall I open it?',suggestion:{kind:'lead',value:'Forge Fitness'}}
 assert.deepEqual((await ask('ask',{...q,conversation:Array(30).fill({from:'you',text:'hi'})})).v,{say:'Start with Forge Fitness. Shall I open it?',suggestion:{kind:'lead',value:'Forge Fitness'}})
 assert(calls[0].url.includes('/gemini-10.0-flash:'));assert.equal(calls[0].key,good);assert(!calls[0].url.includes(good));assert.equal(JSON.parse(calls[0].body.contents[0].parts[0].text).conversation.length,10)
 reply={ignore:false,say:'Done',suggestion:{kind:'approve',value:'everything'}};assert.equal((await ask('ask',q)).v.suggestion,null)
 reply={ignore:false,say:'Done',suggestion:{kind:'page',value:'settings'}};assert.equal((await ask('ask',q)).v.suggestion,null)
 refuse={'gemini-10.0-flash':429};assert.equal((await ask('ask',q)).status,200,'falls back to the lighter model')
 refuse={'gemini-10.0-flash':429,'gemini-3.1-flash-lite':429};assert.match((await ask('ask',q)).v.error,/quota/)
 refuse={};reply={ignore:true,say:'',suggestion:{kind:'none',value:''}};assert.deepEqual((await ask('ask',q)).v,{ignore:true})
 assert.equal((await ask('ask',{...q,workspace:{x:'y'.repeat(50000)}})).status,400)
 let last;for(let i=0;i<20;i++)last=await ask('ask',q);assert.equal(last.status,429)
 assert.equal((await ask('disconnect')).v.connected,false);assert(!file().includes(good)&&file().includes('OPERANT_AI_KEY='+saved))
 fs.rmSync(dir,{recursive:true})

 const f=await import(pathToFileURL(path.join(__dirname,'../../../frontend/src/operant/cofounder.js')))
 const c={hour:9,company:'Studio North',employees:[{name:'Lead Qualifier'}],goals:[],log:[],working:[],reviews:[{e:{name:'Copywriter'},job:{text:'Write'},result:{text:'PRIVATE DRAFT'}}],leads:[{id:'forge',name:'Forge Fitness',kind:'Gym',area:'Madhapur',rating:4.9,reviews:166,message:'PRIVATE',stage:{id:'review',label:'Message ready'}}]}
 const open=(t,o)=>f.openEnded(t,f.answer(t,c,o),c,o)
 for(const t of ['Why would a gym need a website?','what should we say to Forge Fitness about pricing','give me three ideas to win clients','How are we doing?'])assert(open(t),t)
 for(const t of ['open approvals','approve everything','switch to owner mode','stop','Ask Lead Qualifier to rank the leads','write a welcome note','hello',''])assert(!open(t),'local: '+t)
 assert(!open('How are we doing?',{quick:true}));const offer={do:{lead:'forge'},say:''};assert(!open('yes',{offer}))
 assert(!JSON.stringify(f.facts(c)).includes('PRIVATE'))
 assert.deepEqual(f.fromModel({say:'a',suggestion:{kind:'lead',value:'forge fitness'}},c).yes.do,{lead:'forge'})
 assert.equal(f.fromModel({say:'a',suggestion:{kind:'lead',value:'Invented Gym'}},c).yes,undefined)
 const task=f.fromModel({say:'a',suggestion:{kind:'task',value:'Draft a pitch'}},c);assert.deepEqual(task.yes,{tasks:['Draft a pitch']});assert.equal(task.tasks,undefined,'a task waits for yes')
 console.log('PASS: key safety, consent, limits, fallbacks, what is sent, suggestions')
})().catch(e=>{console.error(e);process.exit(1)})
