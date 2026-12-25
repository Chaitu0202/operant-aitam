/* node rounds-test.mjs */
import assert from 'node:assert/strict'
import {health,summary,stops,exchange,handover} from '../../../frontend/src/operant/rounds.js'
import {captions,answer} from '../../../frontend/src/operant/cofounder.js'
import {faceSignal} from '../../../frontend/src/operant/gotchiProtocol.js'
const item=(id,status,text='List search ideas',more={})=>({e:{id,name:'Agent '+id},job:{id:'j'+id,text},result:{status,text:'',...more}})
const reply={client:true,name:'Northline',stage:{id:'replied'}},c=(o={})=>({items:[],leads:[],reviews:[],working:[],log:[],goals:[],employees:[],...o})
assert.equal(health(c()).mood,'smile')
assert.equal(health(c({leads:[reply],reviews:Array(6)})).mood,'smile')
assert.equal(health(c({reviews:Array(6)})).mood,'calm')
assert.equal(health(c({reviews:Array(14)})).mood,'worry')
const failing=health(c({leads:[reply],reviews:Array(3),items:[item(1,'Failed')]}));assert.equal(failing.mood,'worry');assert.match(failing.why.join(),/Agent 1 needs a retry/)
assert.equal(health(c({problem:'x',reviews:Array(1)})).mood,'worry')
assert(summary(c({reviews:Array(16),working:Array(12)})).length<=92)
const team=[item(1,'Assigned'),item(2,'Writing'),item(3,'Ready for review'),item(4,'Assigned'),item(5,undefined)]
assert.deepEqual(stops(c({items:team})).map(x=>x.e.id),[2,3,1])
assert.deepEqual(stops(c({items:team}),{1:5,2:5,3:5}).map(x=>x.e.id),[2,4,3],'whoever waited longest comes next')
assert.equal(stops(c()).length,0)
assert.match(exchange(item(2,'Writing','x',{text:'one two three'}))[1][1],/^3 words/)
assert.match(exchange(item(3,'Assigned','Send the offer'))[2][1],/owner/)
assert.match(exchange(item(3,'Assigned'))[2][1],/start you/)
assert.match(exchange({e:{id:1,name:'A'},job:{text:'x'}})[1][1],/off my list/)
for(const kind of ['assigned','started','changes','approved','held'])assert.equal(handover({kind,task:'x',why:'w'})[0][0],'coop')
assert.equal(handover({kind:'mode'}),null)
const long='I would start with Northline Architects because they replied to us this morning and a warm client always beats a cold one';assert(captions(long).every(x=>x.length<=76));assert.equal(captions(long).join(' '),long)
const kind=f=>Math.floor(JSON.parse(Buffer.from(faceSignal(f,6).split(' ')[1],'base64').toString())[0].x/10);assert.deepEqual([kind('smile'),kind('worry'),kind('work')],[7,8,6])
assert.match(answer('what is the weather in Vizag',{...c(),hour:9,company:'B',pick:()=>({name:'SEO Audit'})}).say,/SEO Audit/)
console.log('PASS: health, rounds, exchanges, captions, new faces')
