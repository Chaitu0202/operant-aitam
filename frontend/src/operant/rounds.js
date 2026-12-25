/* How the business is doing, and what Co-Operant asks the team each minute. Everything said comes
   from the real status of a task. No React here, so it can be tested in Node. */
import {ownerOnly,later} from './cooperantRules.js'

const title=x=>'“'+(x.job.phase||x.job.text)+'”'
const count=(n,one)=>n+' '+one+(n===1?'':'s')
const stuck=['Failed','Interrupted'],writing=['Writing','Preparing draft']

/* smile, calm or worry. A reply, work under way or a clear desk help; a pile of drafts or a failed task hurt. */
export function health(c){
 const failed=c.items.filter(x=>stuck.includes(x.result?.status)),replied=c.leads.filter(l=>l.client&&l.stage.id==='replied'),n=c.reviews.length
 const score=70+(replied.length?15:0)+(c.working.length?10:0)+(n?0:10)-Math.max(0,n-5)*5-(failed.length||c.problem?45:0)
 const why=[c.problem&&'The AI service has a problem',failed.length&&(failed.length===1?failed[0].e.name+' needs a retry':failed.length+' tasks need a retry'),replied.length&&(replied.length===1?replied[0].name+' replied':replied.length+' clients replied'),
  n?count(n,'draft')+(n===1?' waits':' wait')+' for you':'Nothing waits for you',c.working.length&&count(c.working.length,'agent')+' writing'].filter(Boolean)
 const mood=score>=75?'smile':score>=45?'calm':'worry'
 return {mood,word:{smile:'Going well',calm:'Steady',worry:'Needs attention'}[mood],why}
}
export function summary(c){
 const n=c.reviews.length,w=c.working.length
 return health(c).word+'. '+(w?count(w,'agent')+' writing':'Nobody is writing')+', '+(n?count(n,'draft')+' waiting for you.':'nothing waiting for you.')
}
/* Up to three people each round: whoever is writing first, then whoever hasn't been asked for longest. */
export function stops(c,seen={}){
 const order=[...stuck,...writing,'Ready for review','Queued','Assigned'],rank=x=>order.indexOf(x.result?.status)
 const best=new Map()
 for(const x of c.items)if(rank(x)>=0&&(!best.has(x.e.id)||rank(x)<rank(best.get(x.e.id))))best.set(x.e.id,x)
 const busy=x=>writing.includes(x.result.status)?0:1
 return [...best.values()].sort((a,b)=>busy(a)-busy(b)||(seen[a.e.id]||0)-(seen[b.e.id]||0)||rank(a)-rank(b)).slice(0,3)
}
/* One short exchange as [speaker, words]. */
export function exchange(x,held={}){
 const t=title(x),status=x.result?.status,why=ownerOnly(x.job,x.e)
 if(!status)return [['coop','How is '+t+' going?'],['agent','It’s off my list now.']]
 if(status==='Writing')return [['coop','How is '+t+' going?'],['agent',count(x.result.text.trim().split(/\s+/).filter(Boolean).length,'word')+' so far. Still writing.']]
 if(status==='Preparing draft')return [['coop','How is '+t+' going?'],['agent','I’m just starting it.']]
 if(status==='Queued')return [['coop','How is '+t+' going?'],['agent','It’s next in line.']]
 if(stuck.includes(status))return [['coop','What happened with '+t+'?'],['agent','It stopped before I finished.'],['coop','I’ll flag it for the owner.']]
 if(status==='Ready for review'){const reason=held[x.e.id+':'+x.job.id]||why;return [['coop','Is '+t+' finished?'],['agent','Yes, the draft is ready.'],['coop',reason?'It’s with the owner. '+reason:'I’ll review it next.']]}
 return [['coop','Have you started '+t+'?'],['agent','Not yet.'],['coop',why?'Leave it for the owner to start. '+why:later.test(x.job.text)?'Good. It isn’t due yet.':'I’ll start you on it when the current draft is done.']]
}
/* When Co-Operant hands out, starts or judges something, it goes over and says so. */
export function handover(l){
 const t='“'+l.task+'”'
 return {assigned:[['coop','New one for you: '+t+'.'],['agent','Got it.']],started:[['coop','Please start '+t+'.'],['agent','On it.']],
  changes:[['coop',t+' is too short to use. Please draft it again.'],['agent','I’ll redo it.']],approved:[['coop',t+' is complete, so I approved it.'],['agent','Thanks.']],
  held:[['coop','I’ve passed '+t+' to the owner. '+(l.why||'')],['agent','Understood.']]}[l.kind]||null
}
