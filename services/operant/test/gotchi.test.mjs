import assert from 'node:assert/strict'
import fs from 'node:fs'
const src=fs.readFileSync(new URL('../../../frontend/src/operant/gotchiProtocol.js',import.meta.url),'utf8')
const p=await import('data:text/javascript,'+encodeURIComponent(src))
// Real replies captured from the Gotchi, firmware 0.9.8.
const status=p.parseReply('MPX1 2 OK DEVICE_STATUS MC45Ljg= Q2hlZWtvIEdvdGNoaQ== RVNQMzItUzM= 398056 cheeko.go-botface foreground 2 589824 8388608 17439 3968100 296 240 1 1 0\r')
assert.deepEqual(p.parseStatus(status.body),{firmware:'0.9.8',board:'Cheeko Gotchi',app:'cheeko.go-botface',wifi:false,front:true})
const apps=p.parseApps('APP_LIST 2 2 589824 8388608 2 cheeko.go-marble,262144,TWFyYmxlIFJ1bg==,0,not_running,8bde,0.1.0 cheeko.go-botface,262144,Qm90IEJ1ZGR5,1,foreground,991c,0.1.0')
assert.deepEqual(apps.map(a=>a.name),['Marble Run','Bot Buddy'])
assert.deepEqual(p.parseLog('LOG_PAGE 1bee 231 0 0 0'),{session:'1bee',next:'231',more:false,app:null,text:''})
const log=p.parseLog('LOG_PAGE 1bee 5 0 1 1 5 65954 2 app local.cooperant '+btoa('OPERANT:owner\n'))
assert.equal(log.app,'local.cooperant');assert.equal(log.more,true);assert.equal(p.parseTap(log.text),'owner')
assert.equal(p.parseTap('I (1) OPERANT:delete'),null);assert.equal(p.parseReply('I (6159) micropixel'),null)
assert.equal(atob(p.encodeArgs({mode:'owner',line:'Hi'})),'--mode\0owner\0--line\0Hi\0')
assert.equal(p.plain('Reviewing “Week 1 · Research” – ₹2,999'),'Reviewing "Week 1 - Research" - 2,999')
assert.ok(atob(p.encodeArgs({mode:'cooperant',waiting:999,busy:99,line:p.plain('x'.repeat(500))})).length<=512)
// Only sentences that name Co-Operant count.
assert.equal(p.spokenRequest('hey co-operant, compare three channels'),'compare three channels')
for(const t of ['cooperant list the risks','corporate','Cooperate list the risks','co operand list the risks'])t==='corporate'?assert.equal(p.spokenRequest(t),null):assert.equal(p.spokenRequest(t),'list the risks',t)
assert.equal(p.spokenRequest('we should order lunch'),null)
assert.equal(p.understand('switch back to owner mode.').kind,'owner');assert.equal(p.understand("what's waiting for review?").kind,'review')
assert.equal(p.understand('').kind,'none')
assert.deepEqual(p.understand('list competitors and then compare their prices').tasks,['list competitors','compare their prices'])
assert.deepEqual(p.understand('research pros and cons').tasks,['research pros and cons'])
const staff=[{name:'Growth'},{name:'SEO'},{name:'SEO Audit'},{name:'Budget & Invoices'}]
assert.deepEqual(p.named('Ask SEO Audit to check the home page',staff),{e:staff[2],text:'check the home page'})
assert.equal(p.named('Compare growth channels',staff),null)
console.log('PASS: Gotchi messages, taps, wake word, requests')
