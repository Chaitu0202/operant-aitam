import assert from 'node:assert/strict'
import {openDesk,deskStaff,confirmed,lossWarning} from '../../../frontend/src/operant/deskData.js'
const make=(company,idea)=>({company,brief:{idea,buyer:'people'},first:'Find first customers',goals:[{title:'Find first customers'}],
 launch:{channel:'Direct outreach',items:[14,3,1,7].map((idx,i)=>({idx,title:'Week '+(i+1),text:'old '+i}))},
 records:Object.fromEntries([['EMP-15',0],['EMP-04',1],['EMP-02',2],['EMP-08',3]].map(([e,i])=>[e,{chats:[1],jobs:[{id:'launch-'+i,text:'old '+i,done:i===0},{id:'mine-'+i,text:'my own task',done:false}]}]))})
const u=make('Sambrani Cups','cups for pooja'),c=openDesk(u)
const jobs=()=>Object.values(u.records).flatMap(r=>r.jobs)
assert.equal(c.staff.length,18);assert.equal(c.teams.length,6)
assert.equal(jobs().length,16);assert.equal(jobs().filter(j=>j.id.startsWith('mine-')).length,4)
assert.equal(jobs().find(j=>j.id==='launch-0').done,true)
assert.deepEqual(u.records['EMP-02'].chats,[1])
for(const j of c.jobs){assert.ok(j.text.length<=350,j.id+' '+j.text.length);assert.ok(u.records['EMP-'+String(j.idx+1).padStart(2,'0')].jobs.some(x=>x.id===j.id))}
for(const [, ,job] of c.findings)assert.ok(c.jobs.some(j=>j.id==='desk-'+job))
assert.equal(u.desk.written.idea,'cups for pooja')
const before=JSON.stringify(u);assert.equal(openDesk(u),c);assert.equal(JSON.stringify(u),before)
assert.equal(openDesk(make('Studio North','a booking app')),null);assert.equal(openDesk(null),null);assert.equal(openDesk({preview:true}),null)
assert.equal(confirmed(c,{}),null);assert.match(confirmed(c,{cost:' ₹3 '}),/one cup: ₹3$/)
assert.equal(deskStaff(c,Array.from({length:18},(_,i)=>({id:i})))[5].name,'Pricing')
const {readReply,deskLeads}=await import('../../../frontend/src/operant/deskLeads.js'),{cityMaps,place}=await import('../../../frontend/src/operant/cityMaps.js')
const phones=c.leads.filter(l=>l.phone)
assert.ok(c.leads.length>=1000);for(const k of Object.keys(cityMaps))assert.ok(c.leads.filter(l=>l.city===k&&l.at).length>=200,k)
assert.ok(phones.length>=45);assert.equal(new Set(phones.map(l=>l.phone)).size,phones.length);assert.equal(new Set(c.leads.map(l=>l.id)).size,c.leads.length)
for(const l of phones){assert.match(l.phone,/^910{5}\d{5}$/,l.id);for(const k of ['en','te']){assert.ok(l.message[k].length>80,l.id);assert.doesNotMatch(l.message[k],/undefined|purif/i)}}
for(const l of c.leads){assert.match(l.source,/^https?:/);assert.ok(l.why,l.id);if(!['Gated communities'].includes(l.area)){assert.ok(l.at,l.name+' '+l.area);const m=cityMaps[l.city],[x,y]=place(m,...l.at);assert.ok(x>0&&x<m.size[0]&&y>0&&y<m.size[1],l.name)}}
for(const [say,stage] of [['Yes, come tomorrow','sample'],['ok','sample'],['What is the price?','sample'],['Not interested','no'],['No','no'],['no thanks','no'],['వద్దు','no'],['సరే పంపండి','sample'],['who is this',null],['now I am busy',null]])assert.equal(readReply(say)?.stage??null,stage,say)
console.log(phones.length+' with a number, '+c.leads.length+' in total')
assert.match(lossWarning({cost:'3.5',pack:'30 Cups for 99/-'}),/cost ₹105 to make and sell for ₹99\. You lose ₹6/);assert.equal(lossWarning({cost:'₹3.50',pack:'12 cups for ₹99'}),null);assert.equal(lossWarning({}),null);assert.equal(lossWarning({cost:'not sure',pack:'small box'}),null)
const {waveOwner,waveIds,threadOf,delivered}=await import('../../../frontend/src/operant/deskWave.js')
const w={...make('Sambrani Cups','cups for pooja'),id:waveOwner},ran=openDesk(w)
assert.equal(waveIds.length,18);assert.equal(Object.keys(w.desk.leads).length,18);assert.deepEqual(Object.entries(w.desk.leads).filter(([,v])=>v.stage!=='sent').map(([k])=>k),['lotus'])
for(const id of waveIds){assert.ok(ran.leads.some(l=>l.id===id),id);assert.ok(threadOf(id)?.length,id)}
assert.equal(new Set(ran.leads.map(l=>l.id)).size,ran.leads.length);const nums=ran.leads.filter(l=>l.phone).map(l=>l.phone);assert.equal(new Set(nums).size,nums.length);for(const n of nums)assert.match(n,/^910{5}\d{5}$/)
for(const x of ran.events){assert.ok(x.at>=Date.parse('2026-12-25T00:00+05:30')&&x.at<Date.parse('2026-12-26T00:00+05:30'));if(x.lead)assert.ok(ran.leads.some(l=>l.id===x.lead),x.text)}
assert.deepEqual(ran.events.map(x=>x.at),ran.events.map(x=>x.at).sort((a,b)=>a-b))
const doneJobs=Object.values(w.records).flatMap(r=>r.jobs).filter(j=>j.id.startsWith('done-'));assert.equal(doneJobs.length,delivered.length);assert.ok(doneJobs.every(j=>j.done))
w.desk.leads['w-01']={stage:'no',at:1};const again=JSON.stringify(w);openDesk(w);assert.equal(JSON.stringify(w),again)
assert.equal(c.events,undefined);assert.ok(!c.leads.some(l=>l.id==='lotus'))
console.log('desk PASS')
