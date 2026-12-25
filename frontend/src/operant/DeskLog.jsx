import React,{useEffect,useRef,useState} from 'react'
import {ArrowRight,ArrowUpRight,Bot,Check,CheckCheck,GitBranch,MessageCircle,Search,Triangle,TriangleAlert} from 'lucide-react'
import {delivered,order,site,threadOf} from './deskWave'
import poster from './deskPoster.jpg?inline'

const zone={timeZone:'Asia/Kolkata'}
export const clock=t=>new Date(t).toLocaleTimeString('en-US',{...zone,hour:'numeric',minute:'2-digit'}).toLowerCase()
const day=t=>new Date(t).toLocaleDateString('en-GB',{...zone,weekday:'long',day:'numeric',month:'long'})

export function DeskThread({lead}){
 const list=threadOf(lead.id),box=useRef(null)
 useEffect(()=>{if(list?.length>2)box.current.scrollTop=box.current.scrollHeight},[])
 if(!list)return null
 return <div className="thread deskThread"><h3><MessageCircle/>WhatsApp, 25 December</h3><div ref={box} className="threadScroll" tabIndex={0} role="group" aria-label={'Messages with '+lead.name}>
  {list.map((m,i)=><div key={i} className={'bubble'+(m.from==='them'?' theirs':'')}>{m.poster&&<img src={poster} alt="Sankranti offer poster: 1 pack ₹99, 2 packs ₹179, 3 packs ₹249, 10% off wholesale"/>}{m.text}<small>{m.auto&&'Automatic reply, '}{m.when||clock(m.at)}{m.from==='us'&&<CheckCheck aria-label={m.seen?'Seen':'Delivered'}/>}</small></div>)}</div></div>
}
export function FirstOrder({open}){
 return <section className="sent briefFacts firstOrder" aria-label="First order"><header><h2>Lotus wants to order</h2></header><dl>{order.rows.map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
  <p>You promised to confirm by {clock(order.due)} on 26 December.</p><button className="secondary" onClick={()=>open(order.lead)}>Open the chat<ArrowRight/></button></section>
}
export function Delivered({staff}){
 return <section className="panel" aria-label="Delivered by your team"><header><h2>Delivered by your team</h2><a className="link" href={site} target="_blank" rel="noreferrer">Open the website<ArrowUpRight/></a></header>
  <div className="deliveredRow"><img src={poster} alt="Sankranti offer poster"/><ul>{delivered.map(d=><li key={d.id}><span><strong>{d.phase}</strong><small>{staff[d.idx].name}</small></span><small>{d.note}</small></li>)}</ul></div></section>
}
export function LogList({events,limit,pick,leads=[]}){
 const list=events.slice().reverse().slice(0,limit)
 return <ol className="feed deskFeed">{list.map((e,i)=>{const lead=pick&&leads.find(l=>l.id===e.lead);return <React.Fragment key={e.at+e.text}>{!limit&&(!i||day(e.at)!==day(list[i-1].at))&&<li className="logDay">{day(e.at)}</li>}<li><time dateTime={new Date(e.at).toISOString()}>{clock(e.at)}</time><div><strong>{e.agent}</strong><p>{e.text}</p>{lead&&<button className="link" onClick={()=>pick(lead.id)}>Open {lead.name}</button>}</div></li></React.Fragment>})}</ol>
}

/* One log: the outreach, finished drafts, your changes to leads, and Co-Operant. */
export function deskEvents({desk,staff,records,results,leadLog,coop}){
 const start=new Map(desk.waveLog?Object.entries(desk.waveLog):[]),names={sent:'contacted',sample:'interested',replied:'interested',no:'not interested',new:'not contacted'}
 const jobs=staff.flatMap(e=>(records[e.id]?.jobs||[]).map(j=>({e,j,r:results[e.id+':'+j.id]})))
 return [...desk.events,
  ...jobs.filter(({r})=>r?.finished&&r.status==='Ready for review').map(({e,j,r})=>({at:r.finished,agent:e.name,kind:'work',text:'Finished a draft: '+(j.phase||j.text)})),
  ...Object.entries(leadLog).filter(([id,v])=>start.get(id)?.at!==v.at).map(([id,v])=>({at:v.at,agent:'You',kind:'you',lead:id,text:'Marked '+(desk.leads.find(l=>l.id===id)?.name||'a lead')+' as '+names[v.stage]})),
  ...coop.filter(l=>['approved','held','assigned','mode'].includes(l.kind)).map(l=>({at:l.at,agent:l.kind==='mode'?'You':'Co-Operant',kind:'you',text:l.kind==='mode'?(l.to==='cooperant'?'Switched to Co-Operant mode':'Switched to Owner mode'):({approved:'Approved ',held:'Left for you: ',assigned:'Handed out: '})[l.kind]+l.task}))
 ].sort((a,b)=>a.at-b.at)
}
const kinds=[['all','All'],['message','Messages'],['reply','Replies'],['work','Team work'],['lead','Lead search'],['you','Decisions']]
export function DeskActivity({events,leads,pick}){
 const [kind,show]=useState('all'),[find,search]=useState(''),count=id=>id==='all'?events.length:events.filter(e=>e.kind===id).length,most=Math.max(1,...kinds.slice(1).map(([id])=>count(id)))
 const rows=events.filter(e=>(kind==='all'||e.kind===kind)&&(e.agent+' '+e.text).toLowerCase().includes(find.toLowerCase().trim()))
 return <div className="bx activity"><section className="panel" aria-label="Activity by type"><header><h2>By type</h2></header><div className="kinds">{kinds.map(([id,label])=><button key={id} aria-pressed={kind===id} onClick={()=>show(id)}><span>{label}</span><i><u style={{width:id==='all'?0:count(id)/most*100+'%'}}/></i><b>{count(id)}</b></button>)}</div></section>
  <section className="panel" aria-label="Activity log"><div className="tools"><label><Search/><input type="search" aria-label="Search the log" placeholder="Search the log" value={find} onChange={e=>search(e.target.value)}/></label></div>{rows.length?<LogList {...{events:rows,leads,pick}}/>:<div className="empty">Nothing matches.</div>}</section></div>
}
const icons={whatsapp:MessageCircle,meta:Bot,github:GitBranch,hosting:Triangle}
export function DeskIntegrations({systems,teams}){
 return <div className="bx"><div className="integrations">{systems.map(s=>{const Icon=icons[s.id];return <article className="panel" key={s.id}><header><span className="symbol"><Icon/></span><div><h2>{s.name}</h2><p>{s.account}</p></div><span className="link state on"><Check/>{s.state}</span></header>
  <ul>{s.facts.map(f=><li key={f}>{f}</li>)}</ul><p className="usedBy">Used by {s.teams.map(t=>teams[t]).join(', ')}</p>{s.url&&<footer><a className="link" href={s.url} target="_blank" rel="noreferrer">Open<ArrowUpRight/></a></footer>}</article>})}</div></div>
}
export const OrderCheck=({lead})=>lead.id===order.lead?<p className="lossNote"><TriangleAlert/>{order.check}</p>:null