/* Runs in Node: node cofounder-test.mjs */
import assert from 'node:assert/strict'
import {answer,greeting,spoken,sentences,assignedLine} from '../../../frontend/src/operant/cofounder.js'
import {faceSignal,lineSignals,parseTap} from '../../../frontend/src/operant/gotchiProtocol.js'

const lead=(id,name,extra)=>({id,name,kind:'Gym',area:'Madhapur',...extra})
const people=['Lead Qualifier','SEO Audit','Website Builder'].map((name,i)=>({id:'E'+i,name}))
const c={hour:19,company:'Studio North',offer:'Websites from ₹2,999',employees:people,goals:[{title:'Win five Hyderabad clients',n:0,total:4}],log:[],working:[],
 reviews:[{e:people[1],job:{text:'Check studionorth.example'}},{e:people[2],job:{phase:'Message to Forge Fitness'}}],
 leads:[lead('northline','Northline Architects',{client:true,sent:'03:17',reply:'Will connect soon!',stage:{id:'replied'}}),lead('meridian','Meridian Travels',{client:true,sent:'03:23',stage:{id:'waiting'}}),
  lead('forge','Forge Fitness',{rating:4.9,reviews:166,stage:{id:'review'}}),lead('crumb','Crumb House',{rating:4.4,reviews:494,stage:{id:'review'}}),lead('wild','The Summit Fitness Gym',{rating:4.8,reviews:64,stage:{id:'building',pct:12}})]}
const says=(q,o)=>answer(q,c,o)

assert.match(greeting(c),/^Good evening\. Northline Architects replied: “Will connect soon!” Two drafts are waiting/)
{const n={...c,leads:c.leads.map(l=>l.id==='northline'?{...l,news:'requested a ₹35,000 monthly scope'}:l)}
 assert.match(greeting(n),/Northline Architects requested a ₹35,000 monthly scope\. Two drafts/)
 assert.match(answer('Any replies?',n).say,/requested a ₹35,000 monthly scope\. Still waiting/)
 assert.match(answer('What should I do next?',n).say,/They requested a ₹35,000 monthly scope, and/)}
for(const q of ['How are we doing?','so how is it going','brief me','Give me an update','what’s happening today'])assert.match(says(q).say,/Two websites are out/,q)
assert.equal(says('What should I do next?').yes.do.lead,'northline')
assert.match(says('Any replies?').say,/Northline Architects replied “Will connect soon!” Still waiting on Meridian Travels\./)
assert.match(says('Tell me about Forge Fitness').say,/rated 4\.9 from 166 Google reviews/)
for(const q of ['tell me about forge','what about the forge gym'])assert.equal(says(q).yes.do.lead,'forge',q)
assert.equal(says('open crumb den').do.lead,'crumb')
assert.match(says('how is the summit fitness gym coming along').say,/12 percent done/)
assert.match(says('who is our best lead').say,/Forge Fitness/)
assert.match(says('How many leads do we have?').say,/^Three leads/)
assert.match(says('what is waiting for me').say,/Two drafts are waiting for you/)
assert.match(says('What is SEO Audit doing').say,/one draft waiting for you/i)
assert.match(says('what have you done').say,/Nothing yet/)
assert.match(says('What are our goals?').say,/0 of 4/)
assert.equal(says('open approvals').do.page,'approvals')
/* It never approves for the owner by voice. */
assert.deepEqual(says('approve the Forge message').do,{lead:'forge'});assert.equal(says('approve everything').do.page,'approvals')
assert.equal(says('switch to owner mode').do.mode,'owner')
/* Work is handed out, politely phrased or not. */
assert.deepEqual(says('Ask Lead Qualifier to rank the leads and then list search ideas').tasks,['Ask Lead Qualifier to rank the leads','list search ideas'])
assert.equal(says('can you please write a welcome note for new clients').tasks.length,1)
assert.equal(says('Check the website on a phone').tasks.length,1)
/* Yes and no only mean something after an offer. */
const offer=says('What should I do next?').yes
assert.equal(says('yes please',{offer}),offer);assert.equal(says('no',{offer}).say,'No problem.')
assert.equal(says('stop').say,'')
/* It doesn't invent answers, and ignores talk that wasn't meant for it. */
const unknown=says('What is the capital of France?');assert.match(unknown.say,/won’t guess/);assert.equal(unknown.yes.tasks.length,1)
assert.equal(says('and then she went to the market yesterday evening with him',{overheard:true}),null)
assert.match(says('who are you').say,/AI co-founder for Studio North/)
assert.equal(says('').say,'Yes? I’m listening.')

assert.equal(spoken('Websites from ₹2,999 by Studio North'),'Websites from 2,999 rupees by Byte X')
assert.deepEqual(sentences('Rated 4.9 today. Open studionorth.example now? Yes!'),['Rated 4.9 today.','Open studionorth.example now?','Yes!'])
assert.equal(assignedLine([{e:people[0]}],false),'On it. Lead Qualifier has it now. I’ll check it when it’s done.')

/* Live signals: read them back the way the Gotchi app does. */
const ops=s=>JSON.parse(atob(s.replace('INPUT_SEQUENCE ','')))
const [down,up]=ops(faceSignal('speak',6));assert.deepEqual([Math.floor(down.x/10),(down.y-30)/2,down.id,up.phase],[4,6,913,'up'])
const text='I’d go for Forge Fitness in Madhapur. It is rated 4.9 ~ ok'.replace('’',"'"),signals=lineSignals(text).map(ops)
assert.equal(signals.slice(0,-1).flatMap(o=>o.filter(x=>x.phase==='move')).map(m=>String.fromCharCode(32+m.x/3,32+(m.y-20)/2)).join('').trimEnd(),text)
assert(signals.every(o=>o.length<=16&&o.every(x=>x.x<296&&x.y<240&&x.id===913)));assert.equal(Math.floor(signals.at(-1)[0].x/10),22)
assert.equal(parseTap('OPERANT:talk'),'talk')
console.log('PASS: answers, offers, tasks, limits, speech text, Gotchi signals')
