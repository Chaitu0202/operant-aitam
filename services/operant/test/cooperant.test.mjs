import assert from 'node:assert/strict'
import fs from 'node:fs'
const src=fs.readFileSync(new URL('../../../frontend/src/operant/cooperantRules.js',import.meta.url),'utf8')
const {ownerOnly,judge,nextStep}=await import('data:text/javascript,'+encodeURIComponent(src))
const long='Finding one is that customers compare three suppliers before they decide. Finding two is that most of them read reviews first. Finding three is that speed matters more than features to nearly everyone here.'
const e={id:'EMP-01',name:'Research'},job=(text,id='a',phase)=>({id,text,phase,done:false})
const ready=(text=long,finished=1)=>({status:'Ready for review',text,finished})

// Anything outward, public or costing money stays with the owner.
for(const t of ['Send approved messages, one business at a time','Draft a follow-up email from hello@studionorth.example','Write the first Instagram post','Plan a small search test with Google ads','Price the open leads','Ask happy clients for a Google review','Fix the logo file and YouTube link on studionorth.example','Publish the landing page','Approve ₹25,000','Write a one-page digital services offer','Call the eight leads','Make 10 offers'])assert.ok(ownerOnly(job(t)),t)
assert.ok(ownerOnly(job('Invite the bakery to see its sample','msg-crumb')))
assert.ok(ownerOnly(job('Prepare text','x','Week 3 · Paid ads')))
for(const t of ['Check studionorth.example for problems that cost trust','List searches a local business owner would type','Score leads by reviews and rating','Choose one Studio North logo for every profile','Describe who to interview first. Draft five questions about what they use today.'])assert.equal(ownerOnly(job(t)),null,t)

for(const name of ['Google Ads','Meta Ads','WhatsApp Outreach','Proposals & Pricing','Budget & Invoices'])assert.ok(ownerOnly(job('Plan a small search test'),{name}),name)
assert.equal(ownerOnly(job('Score leads by reviews, rating and contact details'),{name:'Lead Qualifier'}),null)
assert.ok(ownerOnly(job('Contact ten customers')))
assert.equal(nextStep([{e:{id:'EMP-06',name:'Google Ads'},job:job('Plan a small search test'),result:{status:'Assigned',text:''}}],[]),null)

assert.equal(nextStep([{e,job:job('Report results at the end of the month'),result:{status:'Assigned',text:''}}],[]),null,'work for later is not started early')

// Verdicts
const j=job('Compare three suppliers')
assert.equal(judge(j,ready(),[],'k').kind,'approved')
assert.equal(judge(j,ready('Too short'),[],'k').kind,'changes')
assert.equal(judge(j,ready('Too short'),[{key:'k',kind:'changes'}],'k').kind,'held')
assert.equal(judge(j,ready('Outline\n\n'+long),[],'k').kind,'held')
for(const t of ['Budget: needs your decision.','Owner: [insert name]','Launch date TBD','Blockers: missing customer list','Blockers\nWe have no customer list'])assert.equal(judge(j,ready(long+' '+t),[],'k').kind,'held',t)
for(const t of ['Blockers: none','Blockers: None.','No blockers.'])assert.equal(judge(j,ready(long+' '+t),[],'k').kind,'approved',t)

// One step at a time, reviews before new work, no repeats.
const a={e,job:j,result:ready()},b={e:{id:'EMP-02'},job:job('Compare tools','b'),result:{status:'Assigned',text:''}}
const first=nextStep([b,a],[]);assert.equal(first.kind,'approved');assert.equal(first.key,'EMP-01:a')
assert.equal(nextStep([b,a],[first]).kind,'started')
assert.equal(nextStep([a],[first]),null,'reopened work stays with the owner')
assert.equal(nextStep([{...a,result:ready(long,99)}],[first]),null,'even after a new draft')
const begun={key:'EMP-02:b',kind:'started'},c={e:{id:'EMP-03'},job:job('Compare plans','c'),result:{status:'Assigned',text:''}}
assert.equal(nextStep([{...b,result:{status:'Writing',text:'x'}},c],[begun]),null,'one draft at a time')
assert.equal(nextStep([{e,job:job('Send the email'),result:{status:'Assigned',text:''}}],[]),null,'never starts owner work')
assert.equal(nextStep([b],[],false),null,'starts nothing while drafting is offline')
const short={e,job:j,result:ready('Too short')},ask=nextStep([short],[]);assert.equal(ask.kind,'changes')
assert.equal(nextStep([short],[ask]),null,'waits for the new draft')
assert.equal(nextStep([{...short,result:ready('Still short',2)}],[ask]).kind,'held')
console.log('PASS: owner-only work, verdicts, single steps, no repeat decisions')
