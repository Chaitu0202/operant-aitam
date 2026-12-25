import React,{useState,useEffect,useMemo,useRef} from 'react'
import {ArrowRight,ArrowUpRight,Check,ChevronRight,Globe,Mail,MapPin,MessageCircle,Monitor,Smartphone,Star,RotateCcw,TriangleAlert,Triangle,Search,Send,PhoneOff,LoaderCircle,GitBranch,Camera,BriefcaseBusiness} from 'lucide-react'
import logo from './studio-logo.svg?inline'
import {studioTeams,studioStaff,studioUser,leads,leadJob,firstResult,draftFor,history,coming,systems,who,studioFiles} from './studioData'
import './studio.css'

export {logo as studioLogo}
const store='operant-studio'
const clock=t=>new Date(t).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})

/* The sample workspace needs no account. It is saved only in this browser. */
export function savedStudio(){try{const v=JSON.parse(localStorage.getItem(store));return v?.records?studioUser(v):null}catch{return null}}
export function keep({records,goals,started,log,off,client,runs,cooperant}){try{localStorage.setItem(store,JSON.stringify({records,goals,started,log,off,client,runs,cooperant}))}catch{/* the demo still works without saving */}}
export const resetStudio=()=>keep(studioUser())
export const forgetStudio=()=>localStorage.removeItem(store)

/* Stands in for the drafting service: same shape, no network. */
export function useStudio(user,records){
 const on=!!user?.studio
 const [now,tick]=useState(Date.now),[runs,run]=useState(user?.runs||{}),[log,write]=useState(user?.log||[]),[off,switchOff]=useState(user?.off||[]),[client,setClient]=useState(user?.client||[])
 const before=useRef(null)
 const started=user?.started||0,t=(now-started)/1000
 const results={}
 let moving=t<10860,quick=t<170
 if(on)for(const e of studioStaff)for(const job of records[e.id]?.jobs||[]){
  const key=e.id+':'+job.id,first=firstResult(e.id,job),r=runs[key]
  if(r||!first&&job.id!=='std'&&!String(job.id).startsWith('launch-')){
   const since=(now-(r?.at||now))/1000,text=draftFor(e.id,job)
   const body=first?.text||text
   if(!r)results[key]={status:'Queued',text:'',started:now}
   else if(r.stopped)results[key]={status:'Stopped',text:'',started:r.at,finished:r.at}
   else results[key]=since<1.5?{status:'Preparing draft',text:'',started:r.at}:since<9?{status:'Writing',text:body.slice(0,Math.round(body.length*(since-1)/8)),started:r.at}:{status:'Ready for review',text:body,started:r.at,finished:r.at+9000}
   if(!r||!r.stopped&&since<10)moving=quick=true
  }else if(first){
   const left=first.at-t
   results[key]=left<=0?{status:'Ready for review',text:first.text,started,finished:first.ready||started+first.at*1000}:left<(first.span||50)?{status:'Writing',text:first.text.slice(0,Math.round(first.text.length*(1-left/(first.span||50)))),started}:{status:'Queued',text:'',started}
  }else if(!job.done)results[key]={status:'Assigned',text:'',started}
 }
 /* New tasks have no start time yet. Give them one as soon as they appear. */
 const fresh=on?Object.keys(results).filter(k=>results[k].status==='Queued'&&!runs[k]&&results[k].started===now&&now!==started):[]
 useEffect(()=>{if(fresh.length)run(r=>({...r,...Object.fromEntries(fresh.map(k=>[k,{at:Date.now()}]))}))},[fresh.join()])
 useEffect(()=>{if(!on||!moving)return;const id=setInterval(()=>tick(Date.now()),quick?1000:15000);return()=>clearInterval(id)},[on,moving,quick])
 const signature=JSON.stringify(Object.entries(results).map(([k,r])=>[k,r.status,r.text.length]))
 const stable=useMemo(()=>results,[signature])
 const note=(agent,kind,text,lead)=>write(l=>[...l,{at:Date.now(),agent,kind,text,lead}])
 useEffect(()=>{
  if(!on)return
  const done=new Map(studioStaff.flatMap(e=>(records[e.id]?.jobs||[]).map(j=>[e.id+':'+j.id,j.done&&{e,j}])))
  if(before.current)for(const [key,v] of done)if(v&&before.current.has(key)&&!before.current.get(key)){
   const lead=leads.find(l=>leadJob(l)===key)
   if(v.j.by==='cooperant')note('Co-Operant','cofounder','Approved “'+(v.j.phase||v.j.text)+'” from '+v.e.name)
   else note('You','you',lead?'Approved the message to '+lead.name:'Approved “'+(v.j.phase||v.j.text)+'” from '+v.e.name,lead?.id)
  }
  before.current=done
 },[records])
 useEffect(()=>{if(on)Object.assign(user,{runs,log,off,client}),keep({...user,records})},[runs,log,off,client,records])
 const events=on?[...history,...coming.filter(c=>c.at<=t).map(c=>({...c,at:started+c.at*1000,time:clock(started+c.at*1000)})),...log.map(l=>({...l,time:clock(l.at)}))].sort((a,b)=>a.at-b.at):[]
 const stage=l=>{
  if(l.client)return client.includes(l.id)?{id:'approved',label:'Approved'}:l.news?{id:'replied',label:'Scope requested'}:l.reply?{id:'replied',label:'Replied'}:{id:'waiting',label:l.seen?'Seen, no reply':'Awaiting reply'}
  if(l.noPhone)return {id:'hold',label:'Needs a contact'}
  const job=records['EMP-14']?.jobs.find(j=>'msg-'+l.id===j.id)
  if(job?.done)return {id:'approved',label:'Message approved'}
  const pct=l.ready?Math.min(100,Math.round(l.from+(100-l.from)*t/l.ready)):100
  return pct>=100?{id:'review',label:'Message ready'}:{id:'building',label:pct<45?'Designing':pct<85?'Building':'Checking',pct}
 }
 async function action(verb,{employee,job}={}){
  if(verb==='run'||verb==='stop')run(r=>({...r,[employee+':'+job]:{at:Date.now(),stopped:verb==='stop'}})),tick(Date.now())
 }
 return {on,events,stage,client,off,note,started,elapsed:t,due:l=>clock(started+l.ready*1000),
  engine:{files:on?studioFiles:{},enabled:on,simulated:true,available:true,results:stable,action,error:'',busy:false,active:moving},
  approveClient(l){setClient(c=>[...c,l.id]);note(l.name,'message','Website marked as approved',l.id)},
  toggle(id){const s=systems.find(s=>s.id===id),was=off.includes(id)!==(s.state!=='Connected');switchOff(o=>o.includes(id)?o.filter(x=>x!==id):[...o,id]);note('You','you',(was?'Connected ':'Disconnected ')+s.name)},
  connected:s=>off.includes(s.id)!==(s.state==='Connected')}
}

const icons={site:Globe,mail:Mail,github:GitBranch,whatsapp:MessageCircle,maps:MapPin,hosting:Triangle,instagram:Camera,linkedin:BriefcaseBusiness}
const Stage=({s})=><span className={'leadStage '+s.id}>{s.id==='approved'?<Check/>:s.id==='hold'?<PhoneOff/>:s.id==='building'?<LoaderCircle/>:s.id==='waiting'?<Send/>:<MessageCircle/>}{s.label}{s.pct!==undefined&&' '+s.pct+'%'}</span>
const DemoNote=({children})=><p className="demoNote">{children}</p>

/* ---------- Dashboard ---------- */
const left=['maps','site','github'],right=['whatsapp','mail','instagram','hosting']
function Systems({studio,open}){
 const [pick,choose]=useState(null)
 const y=(i,n)=>(i+.5)/n*420
 const at={...Object.fromEntries(left.map((id,i)=>[id,[112,y(i,3)]])),...Object.fromEntries(right.map((id,i)=>[id,[788,y(i,4)]])),...Object.fromEntries(studioTeams.map((_,i)=>['t'+i,[450,y(i,6)]]))}
 const edges=systems.filter(s=>at[s.id]).flatMap(s=>s.teams.map(t=>({s,t,on:studio.connected(s)})))
 const lit=e=>!pick||pick===e.s.id||pick==='t'+e.t
 const near=id=>!pick||pick===id||edges.some(e=>lit(e)&&(e.s.id===id||'t'+e.t===id))
 const system=systems.find(s=>s.id===pick),team=pick?.[0]==='t'?+pick[1]:null
 const node=(id,label,sub,Icon,on)=><button key={id} className={'node'+(near(id)?'':' dim')+(on===false?' off':'')} style={{left:at[id][0]/9+'%',top:at[id][1]/4.2+'%'}} aria-pressed={pick===id} onClick={()=>choose(pick===id?null:id)}>{Icon&&<Icon/>}<span>{label}<small>{sub}</small></span></button>
 return <section className="panel systems" aria-label="Connected systems">
  <header><h2>Connected systems</h2><button className="link" onClick={()=>open(11)}>Manage<ArrowRight/></button></header>
  <div className="graphScroll"><div className="graph">
   <svg viewBox="0 0 900 420" preserveAspectRatio="none" aria-hidden="true">{edges.map(({s,t,on},i)=>{
    const [x1,y1]=at[s.id],[x2,y2]=at['t'+t],dir=x1<x2?1:-1,a=x1,b=x2,d=dir>0?`M${a} ${y1}C${a+170} ${y1} ${b-170} ${y2} ${b} ${y2}`:`M${b} ${y2}C${b+170} ${y2} ${a-170} ${y1} ${a} ${y1}`
    return <g key={i} className={(lit({s,t})?'':'dim ')+(on?'':'cut')}><path d={d}/>{on&&<path className="flow" style={{animationDelay:-i*.37+'s'}} d={d}/>}</g>})}</svg>
   {left.map(id=>{const s=systems.find(s=>s.id===id);return node(id,s.name,s.account,icons[id],studio.connected(s))})}
   {studioTeams.map((t,i)=>node('t'+i,t,'4 agents'))}
   {right.map(id=>{const s=systems.find(s=>s.id===id);return node(id,s.name,s.account,icons[id],studio.connected(s))})}
  </div></div>
  <div className="graphInfo" aria-live="polite">{system?<><strong>{system.name}</strong> {studio.connected(system)?system.facts.join('. ')+'.':'Disconnected. No agent can use it.'}{system.warn&&<em><TriangleAlert/>{system.warn}</em>}</>:team!==null?<><strong>{studioTeams[team]}</strong> {studioStaff.filter(e=>e.idx%6===team).map(e=>e.name).join(', ')}.</>:'Select a system or a team to see what it touches.'}</div>
 </section>
}
function Funnel({studio}){
 const stages=leads.filter(l=>!l.client).map(studio.stage),built=stages.filter(s=>['review','approved'].includes(s.id)).length
 const rows=[['Shown without a website',30],['Listings opened',11],['No website confirmed',8],['Sample site ready',built],['Message approved',stages.filter(s=>s.id==='approved').length]]
 return <section className="panel" aria-label="Lead funnel"><header><h2>From Maps to message</h2></header>
  <div className="funnel">{rows.map(([label,n])=><div key={label} title={label+': '+n}><span>{label}</span><div><i style={{width:n/30*100+'%'}}/></div><b>{n}</b></div>)}</div>
  <p className="chartNote">Sample leads from a fictional Hyderabad search.</p></section>
}
function Scatter({pick}){
 const [over,hover]=useState(null)
 const x=n=>50+(Math.log(n)-Math.log(30))/(Math.log(700)-Math.log(30))*470,y=r=>20+(5.05-r)/.75*210
 const place={s3:[0,24],forge:[0,-13],crumb:[0,-13],indigo:[0,24],marigold:[0,24],willow:[0,24],fire:[46,-10],wild:[-20,24]}
 const shown=leads.filter(l=>!l.client)
 return <section className="panel" aria-label="Leads by rating and number of reviews"><header><h2>Where the best leads are</h2></header>
  <svg className="scatter" viewBox="0 0 540 282" role="group">{[4.4,4.6,4.8,5].map(r=><g key={r}><line x1="50" x2="520" y1={y(r)} y2={y(r)}/><text x="38" y={y(r)+4} textAnchor="end">{r.toFixed(1)}</text></g>)}
   {[50,100,200,500].map(n=><text key={n} x={x(n)} y="258" textAnchor="middle">{n}</text>)}
   <text x="520" y="277" textAnchor="end">Google reviews</text><text x="6" y="12">Rating</text>
   {shown.map(l=>{const [dx,dy]=place[l.id];return <g key={l.id} className={'dot'+(over===l.id?' on':'')} role="button" tabIndex={0} aria-label={l.name+', rated '+l.rating.toFixed(1)+' from '+l.reviews+' reviews. Open lead'} onClick={()=>pick(l.id)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();pick(l.id)}}} onPointerEnter={()=>hover(l.id)} onPointerLeave={()=>hover(null)} onFocus={()=>hover(l.id)} onBlur={()=>hover(null)}>
    <circle className="hit" cx={x(l.reviews)} cy={y(l.rating)} r="18"/><circle cx={x(l.reviews)} cy={y(l.rating)} r="7"/><text x={x(l.reviews)+dx} y={y(l.rating)+dy} textAnchor="middle">{l.name.replace(/^The | Gym$| Zone$| Clothing$| de Boutique$/g,'').replace(' Fitness','')}</text></g>})}
  </svg><p className="chartNote">{over?(l=>l.name+', '+l.area+': '+l.rating.toFixed(1)+' from '+l.reviews+' reviews')(shown.find(l=>l.id===over)):'Further right means more reviews. Select a dot to open the lead.'}</p></section>
}
export function Feed({events,limit,pick}){
 const list=events.slice().reverse().slice(0,limit)
 return <ol className="feed">{list.map(e=>{const lead=leads.find(l=>l.id===e.lead);return <li key={e.at+e.time+e.text} className={e.kind}><time>{e.time}</time><div><strong>{e.agent}</strong><p>{e.text}</p>{lead&&pick&&<button className="link" onClick={()=>pick(lead.id)}>Open {lead.name}</button>}</div></li>})}</ol>
}
export function Dashboard({studio,open,pick,reset,reviews}){
 const stages=leads.map(studio.stage),count=id=>stages.filter(s=>s.id===id).length
 const sent=leads.filter(l=>l.client),open3=sent.filter(l=>studio.stage(l).id==='waiting').length
 return <div className="bx">
  <div className="bxHead"><img src={logo} alt=""/><div><h1>Studio North</h1><p>Web studio in Visakhapatnam. Websites from ₹2,999.</p></div><button className="secondary" onClick={reset}><RotateCcw/>Reset</button><button className="primary" onClick={()=>open(0)}>Watch the team<ArrowRight/></button></div>
  <div className="bxHalf first"><section className="sent" aria-label="Websites sent"><header><h2>Websites sent</h2><p>{open3?'Awaiting '+(open3===1?'one reply':open3===3?'all three replies':'two replies'):'All three replied'}</p></header>
   {sent.map(l=><button key={l.id} onClick={()=>pick(l.id)}><time>{l.sent}</time><span><strong>{l.name}</strong><small>{l.news?l.news[0].toUpperCase()+l.news.slice(1):l.reply||l.host}</small></span><Stage s={studio.stage(l)}/><ChevronRight/></button>)}</section>
   <Schedule {...{studio,pick}}/></div>
  <div className="tiles">
   <button onClick={()=>open(10)}><span>Leads with no website</span><b>8</b><small>Sample listings</small></button>
   <button onClick={()=>open(3)}><span>Waiting for you</span><b>{reviews}</b><small>Drafts and messages to approve</small></button>
   <button onClick={()=>open(10)}><span>Sample sites ready</span><b>{count('review')+count('approved')-studio.client.length}</b><small>{count('building')?count('building')+' more in the next 3 hours':'One on hold, no contact'}</small></button>
   <button onClick={()=>open(1)}><span>AI team</span><b>{studioStaff.length}</b><small>Agents in six teams</small></button>
  </div>
  <div className="bxGrid"><Systems {...{studio,open}}/>
   <section className="panel live" aria-label="Latest activity"><header><h2>Latest activity</h2><button className="link" onClick={()=>open(12)}>See all<ArrowRight/></button></header><Feed events={studio.events} limit={6} pick={pick}/></section></div>
  <div className="bxHalf"><Funnel studio={studio}/><Scatter pick={pick}/></div>
  <Presence open={open}/>
  <DemoNote>This is a sample business. Names, reviews and activity are fictional.</DemoNote>
 </div>
}
function Schedule({studio,pick}){
 const next=leads.filter(l=>l.ready),span=10800,now=Math.min(1,studio.elapsed/span)*100,left=next.filter(l=>studio.stage(l).id==='building').length
 return <section className="panel schedule" aria-label="Next three lead websites"><header><h2>Next three websites</h2><p>{left?'Designs and builds, next 3 hours':'All three are ready'}</p></header>
  <div className="slots">{next.map((l,i)=>{const s=studio.stage(l),done=s.id!=='building';return <button key={l.id} onClick={()=>pick(l.id)} title={l.name+': '+(done?s.label:s.label+' '+s.pct+'%, due '+studio.due(l))}>
   <span><strong>{l.name}</strong><small>{done?s.label:s.label+', '+s.pct+'%'}</small></span><div><i style={{width:l.ready/span*100+'%'}}><u style={{width:(s.pct??100)+'%'}}/></i>{now<100&&<em style={{left:now+'%'}}/>}</div><time>{studio.due(l)}</time></button>})}</div>
  <p className="chartNote">Bars end when each website is due. You approve every message before it goes out.</p></section>
}
function Presence({open}){
 const rows=[['Website','Live. The YouTube link is broken','fix'],['Google','5.0 from 2 reviews. Address differs from the website','fix'],['Instagram','3 followers, 2 posts','grow'],['LinkedIn','Page is live with a different logo','fix'],['GitHub','Active this month','good'],['YouTube','No channel at the linked address','fix']]
 const label={fix:['Fix',TriangleAlert],grow:['Grow',ArrowUpRight],good:['Good',Check]}
 return <section className="panel presence" aria-label="Studio North online presence"><header><h2>How Studio North looks online</h2><button className="link" onClick={()=>open('audit')}>Read the audit<ArrowRight/></button></header>
  <dl>{rows.map(([k,v,s])=>{const [t,Icon]=label[s];return <div key={k}><dt>{k}</dt><dd>{v}</dd><span className={'mark '+s}><Icon/>{t}</span></div>})}</dl></section>
}

/* ---------- Outreach ---------- */
const spots=[['Serilingampally',78.3355,17.4738],['Madhapur',78.3908,17.4504],['Banjara Hills',78.4386,17.4169],['Secunderabad',78.5036,17.4409]]
function AreaMap({area,setArea}){
 const px=lng=>40+(lng-78.32)/.2*520,py=lat=>20+(17.485-lat)/.085*170
 return <svg className="areaMap" viewBox="0 0 600 210" role="group" aria-label="Leads by area of Hyderabad">
  <path className="road" d={`M0 ${py(17.462)}C120 ${py(17.47)} 200 ${py(17.446)} 300 ${py(17.438)}S470 ${py(17.437)} 600 ${py(17.43)}M${px(78.39)} 0C${px(78.392)} 90 ${px(78.42)} 130 ${px(78.45)} 210M${px(78.5)} 0C${px(78.498)} 80 ${px(78.48)} 140 ${px(78.485)} 210`}/>
  <ellipse className="water" cx={px(78.474)} cy={py(17.424)} rx="25" ry="33"/><text className="place" x={px(78.474)} y={py(17.424)+50} textAnchor="middle">Hussain Sagar</text>
  {spots.map(([name,lng,lat])=>{const n=leads.filter(l=>l.area===name).length,x=px(lng),y=py(lat),on=area===name;return <g key={name} className={'pin'+(on?' on':'')} role="button" tabIndex={0} aria-pressed={on} aria-label={name+', '+n+(n===1?' business':' businesses')} onClick={()=>setArea(on?null:name)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();setArea(on?null:name)}}}><circle cx={x} cy={y} r={14+n*2}/><text className="n" x={x} y={y+5} textAnchor="middle">{n}</text><text x={x} y={y+34+n*2} textAnchor="middle">{name}</text></g>})}
 </svg>
}
const site={
 gym:{line:'Train where the regulars rate it',cta:'Ask about membership',menu:['Timings','Membership','Visit'],cards:[['Strength','Free weights and machines'],['Cardio','Treadmills, bikes and rowers'],['Coaching','One-to-one sessions']]},
 bakery:{line:'Fresh cakes, ordered in one message',cta:'Order on WhatsApp',menu:['Cakes','Orders','Visit'],cards:[['Celebration cakes','Choose a size and flavour'],['Daily bakes','Bread, puffs and cookies'],['Pick up','Message ahead and collect']]},
 boutique:{line:'Made for you, fitted by hand',cta:'Book an appointment',menu:['Collections','Fittings','Visit'],cards:[['Occasion wear','Outfits for the big days'],['Everyday','Light pieces for the week'],['Custom fitting','Bring a design or an idea']]}
}
const Art=({type})=><svg viewBox="0 0 200 160" className="siteArt" aria-hidden="true">{type==='gym'?<><rect x="28" y="74" width="144" height="12" rx="6"/><rect x="36" y="38" width="20" height="84" rx="7"/><rect x="144" y="38" width="20" height="84" rx="7"/><rect x="60" y="50" width="14" height="60" rx="5"/><rect x="126" y="50" width="14" height="60" rx="5"/></>:type==='bakery'?<><path d="M40 78h120v50a8 8 0 0 1-8 8H48a8 8 0 0 1-8-8z"/><path className="soft" d="M34 70a12 12 0 0 1 12-12h108a12 12 0 0 1 12 12v12c0 12-16 12-16 0 0 18-20 18-20 0 0 11-18 11-18 0 0 18-20 18-20 0 0 11-18 11-18 0 0 16-20 16-20 0 0 11-20 11-20 0z"/><rect x="97" y="30" width="6" height="28" rx="3"/><path d="M100 12c8 9 5 16 0 16s-8-7 0-16z"/></>:<><path d="M84 20c4 12 28 12 32 0l18 10-10 30 34 84c-34 14-82 14-116 0l34-84-10-30z"/><path className="soft" d="M76 60h48l4 10H72z"/></>}</svg>
function Sample({lead,phone}){
 const [tab,go]=useState(0),[tapped,tap]=useState(false),s=site[lead.type]
 return <div className={'browser '+(phone?'phone':'')}><div className="address"><i/><i/><i/><span>{lead.id}.sample</span></div>
  <div className={'sample '+lead.type} data-shade={leads.indexOf(lead)%3}><nav><b>{lead.name}</b>{s.menu.map((m,i)=><button key={m} aria-pressed={tab===i} onClick={()=>go(i)}>{m}</button>)}</nav>
   <div className="sampleHero"><div><h3>{s.line}</h3><p>{lead.kind} in {lead.area}, Hyderabad</p><button onClick={()=>tap(true)}>{tapped?'Opens WhatsApp when live':s.cta}</button><span className="stars"><Star/>{lead.rating.toFixed(1)} from {lead.reviews} Google reviews</span></div><Art type={lead.type}/></div>
   <div className="sampleCards">{tab===2?<div className="wide"><strong>Visit us in {lead.area}</strong><p>Address and opening hours are added once the owner confirms them.</p></div>:tab===1?<div className="wide"><strong>{s.menu[1]}</strong><p>Prices and details are added once the owner confirms them.</p></div>:s.cards.map(([h,p])=><div key={h}><strong>{h}</strong><p>{p}</p></div>)}</div>
   <footer>Concept by Studio North. Sample text, not published.</footer></div></div>
}
export function Outreach({studio,picked,pick,approve}){
 const [area,setArea]=useState(null),[phone,flip]=useState(false)
 const list=leads.filter(l=>!area||l.area===area),lead=leads.find(l=>l.id===picked)||leads[0],s=studio.stage(lead)
 const detail=useRef(null)
 const select=id=>{pick(id);if(innerWidth<1000)setTimeout(()=>detail.current?.scrollIntoView({block:'start'}),50)}
 return <div className="bx outreach"><div className="leadSide">
  <section className="panel"><AreaMap {...{area,setArea}}/><p className="chartNote">{area?<>Showing {area}. <button className="link" onClick={()=>setArea(null)}>Show all</button></>:'Hyderabad leads by area. Aster Interiors and Meridian Travels are in Visakhapatnam.'}</p></section>
  <section className="panel leadList" aria-label="Businesses">{list.map(l=><button key={l.id} aria-pressed={l===lead} onClick={()=>select(l.id)}><span><strong>{l.name}</strong><small>{l.kind}, {l.area}</small></span>{l.client?<span className="rate"><small>Sent {l.sent}</small></span>:<span className="rate"><Star/>{l.rating.toFixed(1)} <small>({l.reviews})</small></span>}<Stage s={studio.stage(l)}/></button>)}</section></div>
  <section className="panel leadDetail" ref={detail} aria-label={lead.name}>
   <header><div><h2>{lead.name}</h2><p>{lead.kind}, {lead.area}. {lead.client?'Website sent on WhatsApp at '+lead.sent+'.':'No website on its Google listing.'}</p></div><Stage s={s}/></header>
   <div className="viewBar"><strong>{lead.client?'Live website':'Sample website'}</strong><span role="group" aria-label="Preview size"><button aria-pressed={!phone} aria-label="Desktop" title="Desktop" onClick={()=>flip(false)}><Monitor/></button><button aria-pressed={phone} aria-label="Phone" title="Phone" onClick={()=>flip(true)}><Smartphone/></button></span></div>
   {lead.client?<div className={'browser '+(phone?'phone':'')}><div className="address"><i/><i/><i/><span>{lead.host}</span></div><div className="empty" style={{padding:48,justifyContent:"center"}}>The client’s website opens here once it is published.</div></div>
   :s.id==='building'?<div className="building" role="status"><Sample {...{lead,phone}}/><div><LoaderCircle/><strong>{s.label}, {s.pct}%</strong><span>Due at {studio.due(lead)}</span><progress max="100" value={s.pct}/></div></div>:<Sample key={lead.id} {...{lead,phone}}/>}
   <div className="thread"><h3><MessageCircle/>WhatsApp</h3>
    <div className="bubble">{lead.message}<small>{lead.client?<>{lead.sent} <Check/>{lead.seen&&'Seen'}</>:s.id==='approved'?'Approved, not sent yet':s.id==='hold'?'On hold':'Draft'}</small></div>
    {lead.reply&&<div className="bubble theirs">{lead.reply}<small>{lead.replied}</small></div>}{lead.client&&s.id==='approved'&&<p>Marked as approved by you.</p>}
    {lead.client?s.id==='approved'?<p>Next, the {who('Proposals & Pricing').name} agent sends the digital services offer.</p>:<div className="threadFoot"><p>{lead.next||lead.reply?lead.next||'Next: arrange a call. Website approval is still open.':lead.seen?lead.name+' has seen the message but not replied.':'Awaiting a reply from '+lead.name+'.'}</p><button className="secondary" onClick={()=>studio.approveClient(lead)}>Mark as approved</button></div>
    :s.id==='review'?<div className="threadFoot"><p>Nothing goes out until you approve it.</p><button className="primary" onClick={()=>approve(lead)}><Check/>Approve message</button></div>
    :s.id==='hold'?<p>The listing has no phone number. Visit the shop or find another contact first.</p>:s.id==='building'?<p>Scheduled for {studio.due(lead)}. You approve it before it goes out.</p>:<p>Approved and ready to send.</p>}</div>
  </section></div>
}

/* ---------- Integrations ---------- */
export function Integrations({studio}){
 const [test,run]=useState({})
 const check=id=>{run(t=>({...t,[id]:'busy'}));setTimeout(()=>run(t=>({...t,[id]:'ok'})),1100)}
 return <div className="bx"><div className="integrations">{systems.map(s=>{const Icon=icons[s.id],on=studio.connected(s);return <article className="panel" key={s.id}>
  <header><span className="symbol"><Icon/></span><div><h2>{s.name}</h2><p>{s.account}</p></div><span className={'link state '+(on?'on':'')}>{on&&<Check/>}{on?'Connected':'Not connected'}</span></header>
  <ul>{s.facts.map(f=><li key={f}>{f}</li>)}{s.warn&&<li className="warn"><TriangleAlert/>{s.warn}</li>}</ul>
  <p className="usedBy">Used by {s.teams.map(t=>studioTeams[t]).join(', ')}</p>
  <footer>{s.url&&<a className="link" href={s.url} target="_blank" rel="noreferrer">Open<ArrowUpRight/></a>}<button className={on?'secondary':'primary'} onClick={()=>studio.toggle(s.id)}>{on?'Disconnect':'Connect'}</button></footer>
 </article>})}</div><DemoNote>Operant holds no passwords or tokens for these accounts, and it can’t send messages from them yet.</DemoNote></div>
}

/* ---------- Activity ---------- */
const kinds=[['all','All'],['lead','Leads'],['demo','Samples'],['message','Messages'],['site','Websites'],['you','Your actions'],['cofounder','Co-Operant']]
export function Activity({studio,pick}){
 const [kind,show]=useState('all'),[find,search]=useState('')
 const count=id=>id==='all'?studio.events.length:studio.events.filter(e=>e.kind===id).length
 const rows=studio.events.filter(e=>(kind==='all'||e.kind===kind)&&(e.agent+' '+e.text).toLowerCase().includes(find.toLowerCase().trim()))
 const most=Math.max(...kinds.slice(1).map(([id])=>count(id)))
 return <div className="bx activity"><section className="panel" aria-label="Activity by type"><header><h2>By type</h2></header><div className="kinds">{kinds.map(([id,label])=><button key={id} aria-pressed={kind===id} onClick={()=>show(id)}><span>{label}</span><i><u style={{width:id==='all'?0:count(id)/most*100+'%'}}/></i><b>{count(id)}</b></button>)}</div></section>
  <section className="panel"><div className="tools"><label><Search/><input type="search" aria-label="Search the log" placeholder="Search the log" value={find} onChange={e=>search(e.target.value)}/></label></div>{rows.length?<Feed events={rows} pick={pick}/>:<div className="empty">Nothing here yet.</div>}</section></div>
}
