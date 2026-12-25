/* What Co-Operant says. It answers only from the open workspace, so it can't invent a fact.
   No React or browser APIs here, so it can be tested in Node. */
import {understand} from './gotchiProtocol.js'

const some=(n,one,many=one+'s')=>(['No','One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten'][n]||n)+' '+(n===1?one:many)
const low=s=>s[0].toLowerCase()+s.slice(1)
const list=xs=>xs.length<2?xs.join(''):xs.slice(0,-1).join(', ')+' and '+xs.at(-1)
const title=d=>d.job.phase||d.job.text
const rated=l=>'rated '+l.rating.toFixed(1)+' from '+l.reviews+' Google reviews'
const alias={northline:'north ?line',meridian:'meridian',forge:'forge',crumb:'crumb(?: ?house)?',s3:'pulse',fire:'daybreak',wild:'summit'}
const strength=l=>(l.rating-4)*Math.log(l.reviews)

export const partOfDay=h=>h<12?'Good morning':h<17?'Good afternoon':'Good evening'

/* The best-reviewed lead whose message is ready but not approved yet. */
const best=c=>c.leads.filter(l=>!l.client&&l.stage.id==='review').sort((a,b)=>strength(b)-strength(a))[0]
/* The latest news from a client, or the words they replied with. */
const said=l=>l.news||'replied “'+l.reply+'”'
const replied=c=>c.leads.filter(l=>l.client&&l.stage.id==='replied')
const silent=c=>c.leads.filter(l=>l.client&&l.stage.id==='waiting')
const waitingLine=c=>c.reviews.length?some(c.reviews.length,'draft')+(c.reviews.length===1?' is':' are')+' waiting for you.':'Nothing is waiting for you.'

function nextMove(c){
 const r=replied(c)[0],b=best(c)
 if(r)return {say:'I’d start with '+r.name+'. They '+said(r)+', and a warm client beats a cold one. Shall I open it?',yes:{do:{lead:r.id},say:'Here’s '+r.name+'.'}}
 if(b)return {say:'I’d go for '+b.name+' in '+b.area+'. It’s '+rated(b)+' with no website, and its sample is ready. Shall I open it?',yes:{do:{lead:b.id},say:'Here’s '+b.name+'. Read the message before you approve it.'}}
 if(c.reviews.length)return {say:'Clear your approvals first. '+waitingLine(c)+' Shall I open them?',yes:{do:{page:'approvals'},say:'Here they are.'}}
 return {say:'You’re clear for now. Give me something new to hand out.'}
}
export function greeting(c){
 const r=replied(c)[0]
 return partOfDay(c.hour)+'. '+(r?r.name+' '+(r.news?r.news+'. ':'replied: “'+r.reply+'” '):'')+waitingLine(c)+' Where shall we start?'
}
function brief(c){
 const out=c.leads.filter(l=>l.client),r=replied(c),parts=[]
 if(out.length)parts.push(some(out.length,'website')+(out.length===1?' is':' are')+' out with clients'+(r.length?', and '+list(r.map(l=>l.name))+' replied.':', with no replies yet.'))
 if(c.working.length)parts.push(some(c.working.length,'agent')+(c.working.length===1?' is':' are')+' writing now.')
 parts.push(waitingLine(c))
 const next=nextMove(c)
 return {...next,say:parts.join(' ')+' '+next.say}
}
function aboutLead(l){
 const where=l.name+' is a '+l.kind.toLowerCase()+' in '+l.area
 if(l.client)return {say:where+'. We sent their website at '+l.sent+'. '+(l.news||l.reply?'They '+said(l)+(l.news?'.':''):l.seen?'They’ve seen it but haven’t replied.':'No reply yet.')+' Shall I open it?',yes:{do:{lead:l.id},say:'Here it is.'}}
 const s=l.stage
 return {say:where+', '+rated(l)+' and no website. '+(s.id==='review'?'The sample and the message are ready for your approval.':s.id==='approved'?'You’ve approved the message.':s.id==='hold'?'We can’t reach them yet, because the listing has no phone number.':'The sample is '+s.pct+' percent done.')+' Shall I open it?',yes:{do:{lead:l.id},say:'Here it is.'}}
}
function decisions(c){
 const mine=c.log.filter(l=>['approved','held','assigned','started','changes'].includes(l.kind))
 if(!mine.length)return {say:'Nothing yet. I’ll note every decision here, with the reason.'}
 const n=k=>mine.filter(l=>l.kind===k).length,parts=[n('approved')&&'approved '+n('approved'),n('held')&&'left '+n('held')+' for you',n('assigned')&&'handed out '+n('assigned'),n('started')&&'started '+n('started')].filter(Boolean)
 const last=mine.findLast(l=>l.kind==='held')
 return {say:'So far I’ve '+list(parts)+'.'+(last?' The last one I left for you was “'+last.task+'”. '+last.why:'')}
}
const pages=[['approvals',/\b(approvals?|reviews?|drafts?)\b/],['outreach',/\b(outreach|leads?|clients?|messages?)\b/],['tasks',/\btasks?\b/],['office',/\boffice\b/],['team',/\b(team|agents|employees|staff)\b/],['dashboard',/\b(dashboard|home)\b/],['activity',/\bactivity\b/],['objectives',/\b(objectives?|goals?)\b/]]
const verbs=/^(ask|tell|get|have|write|draft|prepare|make|create|build|design|find|list|rank|check|compare|research|plan|review|summari[sz]e|update|fix|collect|analy[sz]e|improve|suggest|outline|test|audit|count|sort|organi[sz]e|schedule|record|edit|translate|give me|look (?:for|into|up)|come up with|work on|send|post|publish|call|email|message|start|run|do|add|launch|follow up|set up)\b/i
const polite=/^(?:(?:hey|ok|okay|so|and|now|alright|right|please|can you|could you|will you|would you|i want you to|i need you to|i'd like you to|let's|lets|kindly)[\s,]+)+/i
const asks=/^(what|how|why|who|when|where|which|is|are|am|do|does|did|was|were|will|should|shall|has|have (?:we|you|they|i)|can (?:we|i)|tell me|any|give me (?:a |an |the )?(?:update|brief|status|summary))\b/i

/* Returns {say, do?, yes?, tasks?, end?}. `yes` is what happens if the owner agrees. null means it wasn't meant for Co-Operant. */
export function answer(raw,c,{offer,overheard}={}){
 const text=raw.trim().replace(/\s+/g,' ').replace(/[’]/g,"'").replace(/[.?!]+$/,''),t=text.toLowerCase().replace(polite,''),body=text.replace(polite,'')
 if(!text)return {say:'Yes? I’m listening.'}
 if(/^(stop|quiet|be quiet|shut up|enough|cancel|never ?mind)$/.test(t))return {say:'',end:true}
 if(offer&&/^(yes|yeah|yep|yup|sure|ok|okay|do it|go ahead|go on|please do|open it|sounds good|absolutely|haan)\b/.test(text.toLowerCase())&&text.split(' ').length<6)return offer
 if(offer&&/^(no|nope|nah|not now|later|not yet)\b/.test(text.toLowerCase())&&text.split(' ').length<6)return {say:'No problem.',end:true}
 if(/^(thanks|thank you|great|nice|good job|well done|perfect|awesome|super)\b/.test(t)&&t.split(' ').length<6)return {say:'Any time. I’m here.',end:true,happy:true}
 if(/^(bye|goodbye|good night|that's all|that is all)\b/.test(t))return {say:'Talk soon. I’ll keep an eye on things while Operant is open.',end:true,happy:true}
 if(understand(t).kind==='owner')return {say:'Handing the reviews back to you.',do:{mode:'owner'},end:true}
 if(/^(hi|hello|hey|namaste|good (?:morning|afternoon|evening))\b/.test(text.toLowerCase())&&text.split(' ').length<5)return {say:greeting(c),happy:true}
 if(/\b(who are you|what are you|what can you do|introduce yourself|your name|are you (?:an? )?(?:ai|real|human|robot))\b|^help( me)?$/.test(t))return {say:'I’m Co-Operant, the AI co-founder for '+c.company+'. I hand work to your agents, approve the safe internal drafts and tell you where things stand. Clients, money and anything public stay with you.'}
 if(/\bhow are you\b/.test(t))return {say:'Ready to work. '+waitingLine(c),happy:true}

 const isAsk=asks.test(t)||/\?$/.test(raw.trim()),go=/^(open|show(?: me)?|go to|take me to|bring up)\b/.test(t)
 const lead=c.leads.find(l=>t.includes(l.name.toLowerCase().replace(/[’]/g,"'"))||alias[l.id]&&new RegExp('\\b(?:'+alias[l.id]+')(?![a-z])','i').test(t))
 if(/^approve\b/.test(t)){
  if(lead)return {say:'That one goes to a client, so read it first. I’ve opened it for you.',do:{lead:lead.id}}
  return {say:'Those need your eyes. I’ve opened Approvals.',do:{page:'approvals'}}
 }
 if(lead&&go)return {say:'Here’s '+lead.name+'.',do:{lead:lead.id}}
 if(lead&&(isAsk||t.split(' ').length<6&&!verbs.test(body)))return aboutLead(lead)
 if(go){const p=pages.find(([,rule])=>rule.test(t));if(p)return {say:'Here you go.',do:{page:p[0]},end:true}}
 if(isAsk||t.split(' ').length<5&&!verbs.test(body)){
  const person=c.employees.filter(e=>t.includes(e.name.toLowerCase())).sort((a,b)=>b.name.length-a.name.length)[0]
  if(person){
   const now=c.working.find(d=>d.e.id===person.id),done=c.reviews.filter(d=>d.e.id===person.id)
   return {say:now?person.name+' is writing “'+title(now)+'” now.':done.length?person.name+' has '+low(some(done.length,'draft'))+' waiting for you, starting with “'+title(done[0])+'”.':person.name+' isn’t writing anything right now. Want to give them something?'}
  }
  if(/\b(what (?:should|do) (?:i|we) (?:do|focus|start|work)|what's next|what is next|next step|focus|priorit|advice|suggest|recommend|where (?:do|should) (?:i|we) start)/.test(t))return nextMove(c)
  if(/\b(best|strongest|top|hottest)\b/.test(t)&&/\b(lead|client|prospect|one)\b/.test(t)){const b=best(c);if(b)return aboutLead(b)}
  if(/\b(repl(?:y|ied|ies)|respond|response|heard back|sent)\b/.test(t)){
   const r=replied(c),s=silent(c)
   return {say:(r.length?r.map(l=>l.name+' '+said(l)).join('. ')+(r.at(-1).news?'. ':' '):'No replies yet. ')+(s.length?'Still waiting on '+list(s.map(l=>l.name))+'.':'')}
  }
  if(/\b(waiting|approvals?|approve|review|pending)\b/.test(t))return c.reviews.length?{say:waitingLine(c)+' First up is “'+title(c.reviews[0])+'”. Shall I open them?',yes:{do:{page:'approvals'},say:'Here they are.'}}:{say:waitingLine(c)}
  if(/\b(leads?|prospects?|pipeline)\b/.test(t)&&c.leads.length){
   const cold=c.leads.filter(l=>!l.client),b=best(c)
   return {say:some(cold.length,'lead')+' with no website. '+some(cold.filter(l=>['review','approved'].includes(l.stage.id)).length,'sample')+' ready.'+(b?' The strongest is '+b.name+', '+rated(b)+'. Shall I open it?':''),...(b&&{yes:{do:{lead:b.id},say:'Here’s '+b.name+'.'}})}
  }
  if(/\b(who|what).*\b(working|busy|writing|doing)\b|\bteam\b|\bagents?\b/.test(t)&&!/\byou\b/.test(t))return {say:c.working.length?list(c.working.slice(0,3).map(d=>d.e.name))+(c.working.length>3?' and others':'')+(c.working.length===1?' is':' are')+' writing now.':some(c.employees.length,'agent')+' on the team, and nobody is writing right now. Give me something to hand out.'}
  if(/\b(have you|did you|you (?:done|decide|approve)|decisions?|you doing|you been)\b/.test(t))return decisions(c)
  if(/\b(goals?|objectives?|targets?)\b/.test(t)&&c.goals.length)return {say:c.goals.slice(0,3).map(g=>g.title+': '+g.n+' of '+g.total).join('. ')+'.'}
  if(/\b(price|cost|charge|pricing)\b/.test(t)&&c.offer)return {say:'We offer '+low(c.offer)+'. Any change to prices is your call.'}
  if(/\b(how(?:'s| is| are) (?:it|things|we|business|everything|the business)|how are we|update|status|brief|summary|what's (?:up|new|happening|going on)|what is happening|today|progress|where (?:are|do) we)\b/.test(t)||/^(update|status|brief me|catch me up)/.test(t))return brief(c)
 }
 if(/^(brief me|catch me up|update me|give me (?:a |an |the )?(?:update|brief|status|summary))/.test(t))return brief(c)
 if(verbs.test(body)&&!isAsk){const ask=understand(body);return {tasks:ask.tasks||[body]}}
 if(overheard)return null
 return {say:'I don’t have that in the workspace, and I won’t guess. Shall I give it to '+(c.pick?c.pick('Find out: '+text).name:'an agent')+' to look into?',yes:{tasks:['Find out: '+text]}}
}

/* With the AI connected, commands and quick buttons are still handled here; open questions go to the model. */
const discuss=/^(give me|suggest|come up with|compare|summari[sz]e|help me|explain)\b/i
export function openEnded(raw,r,c,{offer,quick}={}){
 const text=raw.trim()
 if(quick||!text||r&&(r===offer||r.do||r.end||r.happy))return false
 if(r?.tasks)return discuss.test(text.replace(polite,''))&&!c.employees.some(e=>text.toLowerCase().includes(e.name.toLowerCase()))
 return true
}
/* Everything the model gets to know. No draft texts, phone numbers or account details. */
export const facts=c=>({business:c.company,offer:c.offer,localHour:c.hour,
 goals:c.goals.map(g=>({goal:g.title,done:g.n,target:g.total})),
 leads:c.leads.map(l=>({name:l.name,kind:l.kind,area:l.area,rating:l.rating,googleReviews:l.reviews,client:!!l.client,status:l.stage.label||l.stage.id,percentBuilt:l.stage.pct,websiteSentAt:l.sent,reply:l.news||l.reply})),
 waitingForOwner:c.reviews.slice(0,30).map(d=>({draft:title(d).slice(0,160),by:d.e.name})),
 writingNow:c.working.map(d=>({draft:title(d).slice(0,160),by:d.e.name})),
 agents:c.employees.map(e=>e.name),
 yourDecisions:c.log.filter(l=>l.kind!=='mode').slice(-10).map(l=>({decision:l.kind,task:l.task?.slice(0,160),agent:l.who,why:l.why}))})
/* A suggestion becomes an offer. Nothing happens until the owner says yes, and then the usual limits apply. */
export function fromModel(v,c){
 if(v.ignore)return null
 const s=v.suggestion,same=x=>x.toLowerCase().replace(/[’]/g,"'"),lead=s?.kind==='lead'&&c.leads.find(l=>same(l.name)===same(s.value))
 const yes=lead?{do:{lead:lead.id},say:'Here’s '+lead.name+'.'}:s?.kind==='page'&&pages.some(([p])=>p===s.value)?{do:{page:s.value},say:'Here you go.'}:s?.kind==='task'?{tasks:[s.value]}:null
 return {say:v.say,...(yes&&{yes})}
}

/* Plain words for the voice: symbols and names that speech engines misread. */
export const spoken=s=>s.replace(/₹\s?([\d,]+)/g,'$1 rupees').replace(/Studio North/g,'Byte X').replace(/Co-Operant/g,'Co-operant').replace(/[“”]/g,'').replace(/([A-Z]{2,}) FORMA/g,'$1 Forma')
/* Some voices stop after about 15 seconds, so speak a sentence at a time. */
export const sentences=s=>s.split(/(?<=[.!?]”?)\s+/).map(x=>x.trim()).filter(Boolean)

/* The Gotchi shows two short lines, so split long sentences to fit. */
export function captions(s){
 const out=[]
 for(const w of s.split(' ')){const l=out.at(-1);if(l!==undefined&&(l+' '+w).length<=76)out[out.length-1]=l+' '+w;else out.push(w)}
 return out
}

export function assignedLine(given,why){
 const names=[...new Set(given.map(g=>g.e.name))]
 return (given.length===1?'On it. '+names[0]+' has it now.':'On it. I’ve split that between '+list(names)+'.')+(why?' You’ll get the final say on '+(given.length===1?'it':'some of it')+'.':' I’ll check it when it’s done.')
}
export const outcome=l=>l.kind==='approved'?l.who+' finished “'+l.task+'”. It looks good, so I approved it.':l.who+' finished “'+l.task+'”. I’ve left it for you. '+l.why

