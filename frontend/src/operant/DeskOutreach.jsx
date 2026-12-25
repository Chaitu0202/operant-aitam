import React,{useState,useRef,useEffect} from 'react'
import {ArrowRight,ArrowUpRight,Check,Copy,MapPin,MessageCircle,Phone,Search,TriangleAlert} from 'lucide-react'
import {lossWarning} from './deskData'
import {homePost,readReply,replies,cityNames,stages,stageOf,waitLimit} from './deskLeads'
import {LeadMap} from './LeadMap'
import {DeskThread,OrderCheck} from './DeskLog'

function CopyText({text,label='Copy'}){
 const [done,mark]=useState(false)
 return <button type="button" className="secondary" onClick={async()=>{try{await navigator.clipboard.writeText(text);mark(true);setTimeout(()=>mark(false),1600)}catch{mark(false)}}}>{done?<Check/>:<Copy/>}{done?'Copied':label}</button>
}
const Language=({value,set})=><span className="language" role="group" aria-label="Message language">{[['en','English'],['te','తెలుగు']].map(([k,t])=><button type="button" key={k} aria-pressed={value===k} onClick={()=>set(k)}>{t}</button>)}</span>

/* Nothing is sent from here. WhatsApp opens with the message filled in, and the owner presses send. */
export function DeskOutreach({leads,log,save,facts,start}){
 const stage=l=>stageOf(log,l),[picked,pick]=useState((leads.find(l=>l.id===start)||leads.find(l=>l.phone&&stage(l)==='new')||leads[0]).id),[lang,speak]=useState('en'),[edits,edit]=useState({})
 const [show,filter]=useState('all'),[find,search]=useState(''),[city,enter]=useState('all'),[type,sort]=useState(''),[most,more]=useState(60),[reply,paste]=useState(''),[now,tick]=useState(Date.now)
 useEffect(()=>{const id=setInterval(()=>tick(Date.now()),30000);return()=>clearInterval(id)},[])
 const detail=useRef(null),lead=leads.find(l=>l.id===picked),key=lead.id+lang,text=edits[key]??lead.message?.[lang]??''
 const late=l=>l.phone&&stage(l)==='sent'&&now-log[l.id].at>waitLimit,inCity=leads.filter(l=>city==='all'||l.city===city),count=id=>inCity.filter(l=>stage(l)===id).length,waiting=inCity.filter(late).length
 const loss=lossWarning(facts),ready=l=>l.id!==lead.id&&l.phone&&stage(l)==='new',next=inCity.find(ready)||leads.find(ready)
 const kinds=[...new Set(inCity.map(l=>l.kind))],rows=inCity.filter(l=>(!type||(type==='phone'?l.phone:l.kind===type))&&(show==='all'||(show==='late'?late(l):stage(l)===show))&&(l.name+' '+l.area+' '+l.kind).toLowerCase().includes(find.toLowerCase().trim()))
 const go=c=>{enter(c);more(60);if(type&&type!=='phone'&&!leads.some(l=>(c==='all'||l.city===c)&&l.kind===type))sort('')}
 const open=id=>{pick(id);paste('');if(innerWidth<1000)setTimeout(()=>detail.current?.scrollIntoView({block:'start'}),50)}
 const set=(id,s)=>{save(all=>({...all,[id]:{stage:s,at:Date.now()}}));tick(Date.now())}
 const label=l=>late(l)?'No reply, call':stages.find(s=>s[0]===stage(l))[1],answers=replies(facts),guess=reply.trim()?readReply(reply):null
 const near='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(lead.name+' '+lead.area+' '+(cityNames[lead.city]||''))
 const where=(l,far=true)=>l.area+(far&&l.city&&l.area!==cityNames[l.city]?', '+cityNames[l.city]:'')
 return <div className="bx deskOutreach">
  <div className="outreach mapped">
   <div className="deskSide">
    <section className="panel mapPanel" aria-label="Lead map"><LeadMap {...{leads,log,picked,open,city,enter:go}}/></section>
    <section className="panel" aria-label="Leads">
     <div className="mapKey" role="group" aria-label="Show leads">{[['all','All',inCity.length],...stages.map(([id,t])=>[id,t,count(id)]),...(waiting?[['late','No reply in an hour',waiting]]:[])].map(([id,t,n])=><button type="button" key={id} aria-pressed={show===id} onClick={()=>{filter(id);more(60)}}>{stages.some(s=>s[0]===id)&&<i className={id}/>}{t} <b>{n.toLocaleString('en-IN')}</b></button>)}</div>
     <label className="leadFind"><Search/><input type="search" aria-label="Search leads" placeholder="Search a name, area or type" value={find} onChange={e=>{search(e.target.value);more(60)}}/><select aria-label="Type of lead" value={type} onChange={e=>{sort(e.target.value);more(60)}}><option value="">All types</option><option value="phone">Has a mobile number</option>{kinds.map(k=><option key={k}>{k}</option>)}</select></label>
     <div className="leadList leadScroll">{rows.slice(0,most).map(l=><button key={l.id} aria-pressed={l.id===picked} onClick={()=>open(l.id)}><span><strong>{l.name}</strong><small>{l.kind}, {where(l,city==='all')}{l.phone||l.noNumber?'':'. Visit'}</small></span><span className={'leadState is-'+stage(l)}><i/>{label(l)}</span></button>)}{rows.length>most&&<button type="button" className="moreLeads" onClick={()=>more(most+100)}>Show more ({(rows.length-most).toLocaleString('en-IN')} left)</button>}{!rows.length&&<div className="empty">No leads match.</div>}</div></section>
   </div>
   <div className="deskSide">
    <section className="panel leadDetail" ref={detail} aria-label={lead.name}><header><div><h2>{lead.name}</h2><p>{lead.kind}, {where(lead)}. {lead.why} {lead.source&&<a className="link" href={lead.source} target="_blank" rel="noreferrer">Source<ArrowUpRight/></a>}</p></div></header>
     {stage(lead)!=='new'&&log[lead.id]?.at&&start!==undefined&&<><OrderCheck lead={lead}/><DeskThread key={lead.id} lead={lead}/></>}
     {lead.phone?<>
      {lead.older&&<p className="lossNote"><TriangleAlert/>This number is from a 2019 directory. Call before you message.</p>}
      <div className="messageHead"><label htmlFor="lead-message">Message</label><Language value={lang} set={speak}/></div>
      <textarea id="lead-message" rows={7} maxLength={900} value={text} onChange={e=>edit({...edits,[key]:e.target.value})}/>
      <div className="actions"><a className="primary" href={'https://wa.me/'+lead.phone+'?text='+encodeURIComponent(text)} target="_blank" rel="noreferrer" onClick={()=>{if(stage(lead)==='new')set(lead.id,'sent')}}><MessageCircle/>Open in WhatsApp</a><a className="secondary" href={'tel:+'+lead.phone}><Phone/>+91 {lead.phone.slice(2,7)} {lead.phone.slice(7)}</a><CopyText key={key} text={text}/></div>
      <p className="chartNote">Press send in WhatsApp. Opening it marks this lead as contacted, so change it back if you didn’t send.</p></>
     :lead.noNumber?<p>Message them from the saved chat in WhatsApp. The number isn’t in your screenshots.</p>:<><p>We found no mobile number. Visit, or look for a number on Google Maps.</p><div className="actions"><a className="primary" href={near} target="_blank" rel="noreferrer"><MapPin/>Find on Google Maps</a>{lead.pin&&<a className="secondary" href={'https://www.google.com/maps/dir/?api=1&destination='+lead.at.join(',')} target="_blank" rel="noreferrer">Directions<ArrowUpRight/></a>}</div></>}
     <div className="stagePick" role="group" aria-label="Status">{stages.map(([id,t])=><button type="button" key={id} aria-pressed={stage(lead)===id} onClick={()=>set(lead.id,id)}><i className={id}/>{t}</button>)}</div>
     {lead.phone&&<div className="replyBox"><label htmlFor="lead-reply">Paste their reply</label><textarea id="lead-reply" rows={2} maxLength={600} value={reply} placeholder="Paste what they wrote" onChange={e=>paste(e.target.value)}/>
      {reply.trim()&&(guess?<div className="guess"><p><strong>{guess.stage==='no'?'Looks like a no':'Looks interested'}</strong>{answers[guess.reply][1]||'Add your pack and price on the dashboard first.'}</p><div className="actions"><button type="button" className="primary" onClick={()=>set(lead.id,guess.stage)}><Check/>Mark as {guess.stage==='no'?'not interested':'interested'}</button>{answers[guess.reply][1]&&<CopyText text={answers[guess.reply][1]} label="Copy answer"/>}</div></div>:<p className="chartNote">Not clear yet. Read it and choose a status above.</p>)}</div>}
     {stage(lead)!=='new'&&next&&<button type="button" className="secondary nextLead" onClick={()=>open(next.id)}>Next: {next.name}<ArrowRight/></button>}
    </section>
    <section className="panel" aria-label="Quick replies"><header><h2>Quick replies</h2></header>{loss&&<p className="lossNote"><TriangleAlert/>{loss}</p>}<ul className="quick">{answers.map(([when,say])=><li key={when}><div><strong>{when}</strong><p>{say||'Add your pack and price on the dashboard to get a reply here.'}</p></div>{say&&<CopyText text={say}/>}</li>)}</ul></section>
    <section className="panel" aria-label="Reach homes"><header><h2>Reach homes you don’t know</h2><Language value={lang} set={speak}/></header><p>Post this in apartment or neighbourhood groups that allow it. People who comment have chosen to hear from you.</p><blockquote>{homePost[lang]}</blockquote><CopyText key={lang} text={homePost[lang]} label="Copy post"/></section>
   </div>
  </div>
 </div>
}
