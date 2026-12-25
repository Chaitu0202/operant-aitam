/* What Co-Operant may decide alone. No React here, so the rules can be tested in Node.
   It can start internal tasks and accept finished internal drafts. Everything else waits for the owner. */
const owned=[
 ['It involves money or a price.',/₹|\b(ads?|adverts?|spend|spending|budgets?|pric(?:e|es|ing)|pay|paid|payments?|invoices?|refunds?|discounts?|offers?|proposals?|quotes?|contracts?)\b/i],
 ['It would reach someone outside the business.',/\b(send|messages?|whatsapp|e-?mails?|sms|dms?|invit(?:e|es|ation|ations)|contact(?! details)|call|calls|phone|follow(?:ing)?[ -]up|reply to|pitch|interview \d+|ask .{0,20}(?:clients?|customers?|partners?))\b/i],
 ['It would be seen in public.',/\b(publish|deploy|go live|posts?|reels?|stories|captions?|press release|google (?:listing|profile))\b|\b(?:fix|change|update|edit)\b.*\b[\w-]+\.(?:in|com|app|org|net|io|example)\b/i]
]
/* The agent counts too: a task for the Google Ads agent is about ads even if it never says so. */
export function ownerOnly(job,e){
 if(String(job.id).startsWith('msg-'))return owned[1][0]
 const text=[e?.name,job.phase,job.text].filter(Boolean).join(' ')
 return owned.find(([,rule])=>rule.test(text))?.[0]||null
}
const words=text=>text.trim().split(/\s+/).filter(Boolean).length
const unanswered=/\bneeds? your (?:decision|input|approval)\b|\[(?:insert|add|your|name|date|amount)\b|\bTBD\b|(?<!\bno )\bblockers?\b\s*:?\s*(?!:|\s|none|no\b|n\/a)/i

export const later=/\b(?:at the end of|end of|next) (?:the |this )?(?:week|month|quarter|year)\b/i

export const jobKey=(e,job)=>e.id+':'+job.id
const drafting=r=>['Queued','Preparing draft','Writing'].includes(r?.status)

/* One verdict on one finished draft. */
export function judge(job,result,log,key,e){
 const mine=log.filter(l=>l.key===key)
 const outside=ownerOnly(job,e)
 if(outside)return {kind:'held',why:outside}
 if(/^outline\b/i.test(result.text.trim()))return {kind:'held',why:'It’s only an outline, not finished work.'}
 if(unanswered.test(result.text))return {kind:'held',why:'It needs a fact or a decision from you.'}
 if(words(result.text)<25)return mine.some(l=>l.kind==='changes')
  ?{kind:'held',why:'It’s still too short after a second draft.'}
  :{kind:'changes',why:'Too short to use. Asked for a new draft.'}
 return {kind:'approved',why:'Internal work, complete, and nothing in it needs you.'}
}

/* The next single thing to do, or null. `items` is [{e,job,result}] for open tasks, in plan order. */
export function nextStep(items,log,available=true){
 const decided=new Set(log.map(l=>l.sig).filter(Boolean))
 /* Once the owner reopens something Co-Operant approved, it belongs to the owner. */
 const closed=new Set(log.filter(l=>l.kind==='approved').map(l=>l.key))
 const ready=items.filter(({e,job,result})=>result?.status==='Ready for review'&&!closed.has(jobKey(e,job))&&!decided.has(jobKey(e,job)+'@'+result.finished))
  .sort((a,b)=>(a.result.finished||0)-(b.result.finished||0))
 for(const {e,job,result} of ready){
  const key=jobKey(e,job),verdict=judge(job,result,log,key,e)
  if(verdict.kind==='changes'&&!available)continue
  return {...verdict,e,job,key,sig:key+'@'+result.finished}
 }
 if(!available)return null
 const begun=new Set(log.filter(l=>['started','changes'].includes(l.kind)).map(l=>l.key))
 if(items.some(({e,job,result})=>begun.has(jobKey(e,job))&&drafting(result)))return null
 const next=items.find(({e,job,result})=>['Assigned','Interrupted'].includes(result?.status)&&!begun.has(jobKey(e,job))&&!closed.has(jobKey(e,job))&&!ownerOnly(job,e)&&!later.test(job.text))
 return next?{kind:'started',why:'Next open task that it can handle alone.',e:next.e,job:next.job,key:jobKey(next.e,next.job)}:null
}
