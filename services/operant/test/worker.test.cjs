const db=new (require('node:sqlite').DatabaseSync)(':memory:'),worker=require('../src/worker.cjs')(db),assert=require('node:assert/strict')
const profile={id:'owner',records:{'EMP-15':{jobs:[{id:'launch-0',text:'Interview guide'}]}}}
const act=(k,data={},u=profile)=>worker('/account/work/'+k,u,data,(v,status=200)=>({v,status}))
const stream=(text,finishReason)=>'data: '+JSON.stringify({candidates:[{content:{parts:[{text}]},finishReason}]})+'\n\n'
global.fetch=async(url,opt)=>url.includes('streamGenerateContent')?new Response(stream('test ')+stream('draft','STOP')):Response.json({models:[{name:'models/gemini-3.1-flash-lite',supportedGenerationMethods:['generateContent']}]})
;(async()=>{
process.env.OPERANT_AI_KEY='testing'.repeat(5)
const data={employee:'EMP-15',job:'launch-0'}
assert.equal((await act('run',data)).status,200)
await new Promise(resolve=>setImmediate(resolve))
const v=(await act('status')).v.results['EMP-15:launch-0']
assert.equal(v.text,'test draft');assert.equal(v.status,'Ready for review')
assert.deepEqual((await act('status',{}, {id:'other'})).v.results,{})
delete process.env.OPERANT_AI_KEY
assert.equal((await act('run',data)).status,503)
console.log('PASS: mock streaming, saved output, account isolation, missing configuration')
})()
