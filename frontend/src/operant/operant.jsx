import {useWork,live} from './Work'
import {Launch,Plan} from './Launch'
import {Approvals} from './Approvals'
import {useCooperant,ModeSwitch,Cooperant,doingNow} from './Cooperant'
import {useGotchi} from './useGotchi'
import {useVoice} from './useVoice'
import {useSpeaker} from './useSpeaker'
import {useCofounder} from './useCofounder'
import {useAI} from './useAI'
import {useRounds} from './useRounds'
import {health} from './rounds'
import {named} from './gotchiProtocol'
import {Team,Reports} from './People'
import Account from './Account'
import art from './office-concept.jpg?inline'
import {LogOut,Home,Building2,MessagesSquare,ChartNoAxesColumn,PanelLeft,Sun,Moon,Menu,TriangleAlert,ListChecks,ChevronDown,ChevronUp,MessageCircle,ClipboardCheck,Handshake,ArrowUp,CheckCheck as Done} from 'lucide-react'
import {insights} from './Staff'

const workspacePages=['Home','Team','Objectives','Approvals','Office','Chat','Issues','Tasks','Reports','Plan','Outreach','Integrations','Activity','Dashboard','Co-Operant']
const pageIcons=[Home,UsersRound,Target,ClipboardCheck,Building2,MessageCircle,TriangleAlert,ListChecks,ChartNoAxesColumn,CalendarDays,Send,Plug,History,LayoutGrid,Handshake]
const flags=[
 [4,'Four records failed to sync','Technology','Add missing company IDs and retry the CRM sync.'],
 [16,'Two leads need a territory','Technology','Review two unmatched leads and assign each to a sales region.'],
 [11,'Finance report is due','Finance & Ops','Collect the weekly spend summary from Finance.']
]

import {Staff,Command} from './Staff'
import {seat} from '../features/operant/scene/cabins'

import React,{useState} from 'react'
import {createRoot} from 'react-dom/client'
import {OfficeView} from '../features/operant/OfficeView'
import seed from '../../../backend/app/seed/employees.json'
import {Layers,Plus,ArrowUpRight,Target,Check,Users,LayoutDashboard,BriefcaseBusiness,TrendingUp,Megaphone,Palette,Code2,Wallet,ChevronRight,X,Maximize2,Minimize2,Clock3, ArrowRight, ArrowUpRight as Open, Search, CircleCheck, Inbox, UsersRound, CircleDot, CalendarDays, Minus, CheckCheck} from 'lucide-react'
import '../index.css'
import './operant.css'
import './workspace.css'
import OperantLanding from './OperantLanding'
import './theme.css'
import {Dashboard,Outreach,Integrations,Activity,useStudio,savedStudio,forgetStudio,resetStudio,studioLogo,keep as keepStudio} from './Studio'
import {studioUser,studioTeams,studioStaff,studioCaptions,leadJob,who,leads as studioLeads} from './studioData'
import {openDesk,deskStaff,confirmed} from './deskData'
import {ClientDesk} from './ClientDesk'
import {DeskOutreach} from './DeskOutreach'
import {DeskActivity,DeskIntegrations,deskEvents} from './DeskLog'
import {nameCabins} from '../features/operant/scene/cabins'
import {LayoutGrid,Send,Plug,History} from 'lucide-react'
const baseTeams=['Marketing','Sales','Growth','Creative','Technology','Finance & Ops']
const icons=[Megaphone,BriefcaseBusiness,TrendingUp,Palette,Code2,Wallet]
const roles=['Campaigns','Sales','Growth','Creative','Engineering','Finance','Content','Accounts','SEO','Design','Product','Operations','Brand','Sales Analysis','Market Research','Video','Automation','Budgeting']
const tasks=['Plan the launch campaign','Qualify inbound leads','Compare acquisition channels','Review campaign assets','Connect the CRM','Review campaign spend','Draft the launch email','Schedule product demos','Audit search rankings','Prepare landing page graphics','Improve signup flow','Coordinate weekly reports','Review brand messaging','Update pipeline forecast','Map target accounts','Edit the product demo','Automate lead routing','Reconcile acquisition costs']
const baseEmployees=seed.map((e,i)=>({...e,name:roles[i],department:baseTeams[i%6],designation:roles[i],currentTask:tasks[i],currentActivity:tasks[i],...seat(i),idx:i,status:'working'}))
const state={employees:baseEmployees,findings:[],remediations:[],repositories:[]}
const tabs=['Overview','Workforce','Objectives','Approvals']
const requests=['Approve ₹25,000 for launch ads','Publish the new landing page']
const initial=[{title:'Acquire 100 new paying clients',period:'6 months',n:38,total:100,team:1}]
const navIcons=[LayoutDashboard,UsersRound,Target,Inbox]
const today=new Date().toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long'})
function Logo(){return <span aria-hidden="true" className="ivoryMark" style={{backgroundImage:"url("+art+")"}}/>}
const baseExamples=['Plan a product launch','Review incoming leads','Prepare a budget']
function Modal({label,close,beside,children}){
 const ref=React.useRef(null)
 React.useLayoutEffect(()=>{
  const opener=document.activeElement,el=ref.current
  beside?el.show():el.showModal()
  return ()=>{el.close();const back=opener?.isConnected&&opener!==document.body?opener:document.querySelector('.workspace main');back?.focus({preventScroll:true})}
 },[])
 React.useEffect(()=>{
  if(!beside)return
  const key=e=>{if(e.key==='Escape'&&!e.target.closest?.('.command'))close()}
  window.addEventListener('keydown',key);return ()=>window.removeEventListener('keydown',key)
 })
 return <dialog className={beside?'beside':undefined} ref={ref} aria-label={label} onCancel={close} onClick={e=>{if(e.target===e.currentTarget)close()}}>{children}</dialog>
}
function AccountMenu({name,initials,detail,action,leave}){
 const [open,toggle]=useState(false),box=React.useRef(null),trigger=React.useRef(null)
 React.useEffect(()=>{
  if(!open)return
  const outside=e=>{if(!box.current?.contains(e.target))toggle(false)}
  const key=e=>{if(e.key==='Escape'){toggle(false);trigger.current?.focus()}}
  document.addEventListener('pointerdown',outside);window.addEventListener('keydown',key)
  return ()=>{document.removeEventListener('pointerdown',outside);window.removeEventListener('keydown',key)}
 },[open])
 return <div className="accountBox" ref={box}>
  {open&&<section className="accountMenu" aria-label="Account"><strong>{name}</strong><small>{detail}</small><button onClick={leave}><LogOut/>{action}</button></section>}
  <button ref={trigger} className="account" aria-label={'Account: '+name} aria-expanded={open} onClick={()=>toggle(!open)}><span className="avatar">{initials}</span><div>{name}<small>{detail}</small></div><ChevronUp/></button>
 </div>
}
function App({user,leave,entry}){
 const [desk]=useState(()=>openDesk(user)),[facts,learn]=useState(user?.desk?.facts||{}),[leadLog,logLead]=useState(user?.desk?.leads||{})
 const demo=!!user?.studio,led=demo||!!desk,[deskTeam]=useState(()=>desk&&deskStaff(desk,baseEmployees)),employees=demo?studioStaff:deskTeam||baseEmployees,teams=demo?studioTeams:desk?.teams||baseTeams,examples=demo?['Write an Instagram post for gyms','Find salons with no website','Check the website on a phone']:desk?.examples||baseExamples
 const own=!!user&&(!user.preview||demo)
 useState(()=>nameCabins(demo?studioTeams:desk?.teams,demo?studioCaptions:desk?.captions))
 const [tour,guide]=useState(null),[notice,notify]=useState('')
 function start(text,owner){
 const idx=owner!==undefined?owner:pickOwner(text)
 if(own&&coop.on&&owner===undefined)return cofounder.hear(text)
 if(own)return choose(employees[idx],'Tasks',text)
 visit(idx);guide({text,idx,step:1})
 }
 function pickOwner(said){
 const text=said.replace(/^find out:\s*/i,''),known=desk?.route.find(([words])=>words.test(text))
 if(known)return known[1]
 return demo?/salon|lead|maps|find/i.test(text)?1:/whatsapp|message/i.test(text)?13:/email/i.test(text)?19:/reel|video/i.test(text)?15:/post|write|caption/i.test(text)?3:/price|budget|cost|invoice/i.test(text)?23:/phone|speed|check/i.test(text)?16:/seo|search/i.test(text)?2:/site|page/i.test(text)?10:0:/budget|cost|finance/i.test(text)?5:/lead|sales|customer/i.test(text)?1:/code|sync|crm/i.test(text)?4:/design|artwork/i.test(text)?3:/growth|seo/i.test(text)?2:0
 }
 /* Co-Operant hands each request to an employee. The draft then follows the same rules as any other. */
 function delegate(tasks){
 const given=tasks.map(t=>{const n=named(t,employees),words=(n?.text||t).slice(0,350),e=n?.e||employees[pickOwner(t)],id=crypto.randomUUID();return {e,id,key:e.id+':'+id,text:words[0].toUpperCase()+words.slice(1)}})
 update(all=>given.reduce((r,{e,id,text})=>({...r,[e.id]:{...r[e.id],jobs:[{id,text,due:'',done:false},...(r[e.id]?.jobs||[])]}}),all))
 coop.record(...given.map(({e,text})=>({kind:'assigned',who:e.name,task:text})))
 return given
 }
 function advance(){
 const {idx,text,step}=tour,e=employees[idx],prev=records[e.id]||{},jobs=prev.jobs||[]
 if(step===1){
 const id=Date.now()
 update({...records,[e.id]:{...prev,jobs:[{id,text,done:false,due:''},...jobs]}})
 roomTo({id:'war-room',time:id});guide({...tour,id,step:2})
 }else if(step===2){
 update({...records,[e.id]:{...prev,jobs:jobs.map(j=>j.id===tour.id?{...j,done:true}:j)}})
 guide({...tour,step:3})
 }else jump(7)
 }

 const [page,go]=useState(led?13:0),[lead,pickLead]=useState('northline'),[dept,filter]=useState(-1),[goals,set]=useState(user?.goals||initial),[decisions,decide]=useState(user?.decisions||{}),[modal,show]=useState(null),[full,expand]=useState(false),[query,search]=useState(''),[focus,locate]=useState(null)
 const [mode,gather]=useState(user?.preview&&!demo?'room':'auto')
 const [angle,setAngle]=useState('overview');const [records,update]=useState(()=>Object.fromEntries(Object.entries(user?.records||{}).map(([key,r])=>[key,{...r,jobs:(r.jobs||[]).map(j=>({...j,id:j.id??crypto.randomUUID()}))}]))),[room,roomTo]=useState(null)
 const studio=useStudio(user,records)
 const service=useWork(!!user&&!user.preview,async (path,body)=>{await writes;return api(path,body)}),engine=demo?studio.engine:service
 const openItems=(user?.launch?.items||[]).map((x,i)=>['launch-'+i,employees[x.idx]]).map(([id,e])=>({e,job:records[e.id]?.jobs?.find(j=>j.id===id)}))
  .concat(employees.flatMap(e=>(records[e.id]?.jobs||[]).filter(j=>!String(j.id).startsWith('launch-')).map(job=>({e,job}))))
  .filter(x=>x.job&&!x.job.done).map(x=>({...x,result:engine.results[x.e.id+':'+x.job.id]}))
 const coop=useCooperant(user?.cooperant,{engine,items:openItems,update})
 const workResult=e=>{
 const js=records[e.id]?.jobs||[]
 const outputs=js.filter(j=>!j.done).map(j=>engine.results[e.id+':'+j.id]).filter(Boolean)
 return outputs.find(r=>!r.finished&&r.status!=='Queued')||outputs[0]
 }
 const workStatus=e=>workResult(e)?.status
 const visit=i=>{guide(null);if(page!==0&&page!==4)navigate(demo?0:4);show(null);locate(null);roomTo({id:'cabin'+i,time:Date.now()});window.scrollTo(0,0);document.querySelector('main')?.scrollTo(0,0)}
 const choose=(person,mode,draft,jobId)=>{if(page===0||page===4)locate({employeeId:person.id,nonce:Date.now()});show({jobId,person,mode:jobId!==undefined?'Work':own&&(!mode||mode==='Analysis'||mode==='Tasks'&&!draft)?'Work':mode,draft})}
 const pending=requests.filter((_,i)=>!decisions[i]).length
 const navigate=i=>{guide(null);menuSet(false);if(page!==0)setAngle('overview');setAngle('overview');roomTo(null);filter(-1);search('');locate(null);expand(false);show(null);go(i);window.scrollTo(0,0);document.querySelector('main')?.scrollTo(0,0)}
 React.useEffect(()=>{
   const key=e=>{if(e.key==='Escape'&&!modal){expand(false);menuSet(false)}}
   window.addEventListener('keydown',key)
   document.body.style.overflow=full||modal?'hidden':''
   return ()=>window.removeEventListener('keydown',key)
 },[full,modal])
 const goal=(g,i)=><article className="goal" key={i}>
   <div className="between"><div><h2>{g.title}</h2><div className="muted">{teams[g.team]}, {g.period}</div></div><strong className="goalFigure">{Math.round(100*g.n/g.total)}%</strong></div>
   <div role="progressbar" aria-label={g.title} aria-valuenow={g.n} aria-valuemax={g.total} className="track"><div style={{width:100*g.n/g.total+'%'}}/></div>
   <div className="goalFoot"><span>{g.n} of {g.total} {i||user?.launch?(user?.launch&&!i?'tasks complete':'milestones complete'):'paying clients'}</span>
   {!i&&user?.launch?<button className="link" onClick={()=>jump(9)}>Open the plan <ChevronRight/></button>:<div className="stepper"><button disabled={!g.n} onClick={()=>adjust(i,-1)} aria-label={'Remove one from '+g.title}><Minus/></button><button disabled={g.n===g.total} onClick={()=>adjust(i,1)}><Plus/> {i?'Add milestone':'Add client'}</button></div>}</div>
 </article>
 function adjust(i,by){set(goals.map((g,j)=>i===j?{...g,n:g.n+by}:g))}
 const approvals=<article className="approvals">
   <div className="between"><h2>{page===0?'Needs review':'Sample requests'} <span className="count">{pending}</span></h2>{!page&&<button className="link" onClick={()=>navigate(3)}>View all <ArrowRight/></button>}</div>
   {!pending&&!page&&<div className="empty"><CircleCheck/> All requests reviewed</div>}
   {requests.map((r,i)=>{const Icon=i?Palette:Megaphone;return page===0&&decisions[i]?null:<button className="request" key={r} onClick={()=>show({i})}>
     <span className={'symbol tone'+(i?3:0)}><Icon/></span><span>{r}<small>{i?'Creative':'Marketing'} <span className="dotSep">·</span> {i?'Publishing':'Budget'}</small></span>
     {decisions[i]&&<span className="decision">{decisions[i]}</span>}<ChevronRight/></button>})}
 </article>
 const people=employees.filter(e=>(dept<0||e.department===teams[dept])&&[e.name,e.designation,e.currentTask].join(' ').toLowerCase().includes(query.toLowerCase().trim()))
 const [menu,menuSet]=useState(false),[night,light]=useState(false),[collapsed,fold]=useState(!!user?.launch&&!led&&innerWidth>800),[minimized,minimize]=useState(innerWidth<650),[resolved,resolve]=useState(user?.resolved||{}),[taskFilter,taskView]=useState('Open')
 React.useEffect(()=>{
 if(demo)Object.assign(user,{records,goals,cooperant:coop.state}),keepStudio({...user})
 if(!user||user.preview)return
 writes=writes.then(()=>api('save',{...user,records,goals,decisions,resolved,cooperant:coop.state,...(desk?{desk:{...user.desk,facts,leads:leadLog},brief:{...user.brief,baseline:confirmed(desk,facts)}}:{})})).then(v=>{Object.assign(user,v);notify('');engine.action()}).catch(e=>notify(e.message))
 },[records,goals,decisions,resolved,coop.state,facts,leadLog])
 React.useEffect(()=>()=>{document.body.style.overflow=''},[])
 React.useEffect(()=>{
   if(entry==='guide')start(examples[0])
   if(entry==='approvals')jump(3)
   if(entry==='war'){
     roomTo({id:'war-room',time:Date.now()})
     update({[employees[0].id]:{jobs:[{id:1,text:examples[0],done:false}]}})
     guide({idx:0,step:2,text:examples[0],id:1})
   }
   if(entry?.startsWith('cabin'))visit(Number(entry.slice(5)))
 },[])
 const inOffice=page===0||page===4
 const issues=flags.filter((_,i)=>!resolved[i]).length
 const jobs=employees.flatMap(e=>(records[e.id]?.jobs||[]).map((j,k)=>({...j,k,e}))).sort((a,b)=>Number(a.done)-Number(b.done))
 const queued=!!user
 const withResult=jobs.filter(j=>!j.done).map(job=>({e:job.e,job,result:engine.results[job.e.id+':'+job.id]}))
 const reviews=withResult.filter(d=>d.result?.status==='Ready for review').sort((a,b)=>(a.result.finished||0)-(b.result.finished||0))
 const draftingCount=withResult.filter(d=>live(d.result)).length
 const squad=user?.launch?.items.map(({idx,title},i)=>{
   const e=employees[idx],job=records[e.id]?.jobs.find(j=>j.id==='launch-'+i)
   return {e,job,title}
 })||[]
 const completed=squad.filter(m=>m.job?.done).length
 const nextMember=squad.find(m=>!m.job?.done)
 const nowWriting=withResult.filter(d=>['Writing','Preparing draft'].includes(d.result?.status))
 const [dictated,dictate]=useState('')
 const mouth=React.useRef(null),speaker=useSpeaker(mouth)
 const voice=useVoice({always:coop.on,hush:speaker.speaking,onRequest:(...said)=>cofounder.hear(...said),onDictate:dictate})
 const places={approvals:3,outreach:led?10:7,tasks:7,office:0,team:1,dashboard:led?13:0,activity:demo||desk?.events?12:8,objectives:2}
 const ai=useAI(own)
 const context=()=>({hour:new Date().getHours(),company:user?.company||'your business',offer:user?.brief?.idea,leads:demo?studioLeads.map(l=>({...l,stage:studio.stage(l)})):[],reviews,working:nowWriting,employees,goals,log:coop.log,items:withResult,held:coop.held,problem:engine.error,pick:t=>employees[pickOwner(t)]})
 const cofounder=useCofounder({ai,coop,speaker,voice,assign:delegate,context,
  perform:d=>{if(d.mode)changeMode(d.mode);else if(d.lead){pickLead(d.lead);jump(10)}else jump(places[d.page])}})
 const wellbeing=health(context())
 const rounds=useRounds({on:coop.on,log:coop.log,walking:[0,4,14].includes(page),context,report:t=>cofounder.update(t)})
 /* Between conversations, its expression follows the health of the business. */
 const face=['idle','work'].includes(cofounder.face)&&wellbeing.mood!=='calm'?wellbeing.mood:cofounder.face
 const gotchi=useGotchi({wanted:coop.on,status:{face,waiting:reviews.length,brand:demo?'studio':'',name:user?.company,
  line:({sleep:'You review every draft.',listen:voice.heard||'I’m listening.',think:'One moment.',speak:speaker.saying})[cofounder.face]||(rounds.visit?.from?'Talking with '+rounds.visit.name+'.':rounds.note||doingNow(coop))},
  onTap:t=>t==='review'?jump(3):t==='talk'?cofounder.talk():changeMode(t)})
 mouth.current=gotchi
 const changeMode=to=>{if(to===coop.mode)return;coop.change(to);if(to==='cooperant'){gotchi.connect();jump(14);cofounder.greet()}}
 /* The Gotchi shows the words. The page shows them only when no Gotchi can. */
 const onGotchi=coop.on&&gotchi.state==='on'&&gotchi.custom&&!gotchi.away
 const told=onGotchi||!coop.on?'':cofounder.face==='speak'?speaker.saying:cofounder.face==='think'?'Thinking…':voice.turn&&!voice.heard?'Listening…':''
 const microphone={...voice,heard:onGotchi?'':voice.heard,press:()=>coop.on&&speaker.speaking?cofounder.talk():voice.press()}
 const activeWork=e=>['Writing','Preparing draft'].includes(workStatus(e))
 /* In auto, finished drafts bring their author to the War Room; approving sends them back. */
 const inRoom=e=>mode==='room'?squad.some(m=>m.e.id===e.id):mode==='auto'&&workStatus(e)==='Ready for review'
 const meeting=employees.some(inRoom)
 const guided=tour?.step===2?employees[tour.idx].id:null
 const officeState=React.useMemo(()=>!user?.launch?{...state,employees:employees.map(e=>({...e,status:e.id===guided||inRoom(e)?'collaborating':'working'}))}:{...state,employees:employees.map(e=>{
   const job=records[e.id]?.jobs.find(j=>!j.done)
   return {...e,status:inRoom(e)?'collaborating':workStatus(e)==='Ready for review'?'awaiting_approval':activeWork(e)?'working':job?'online':'idle',activityLabel:workStatus(e),currentTask:job?.text||'Available',currentActivity:job?.text||'Available'}
 }),business:{company:user.company,goal:user.first,channel:user.launch.channel,completed,rows:squad.map(({e,title,job})=>[title,e.name,job?.done?'Complete':engine.results[e.id+':'+job?.id]?.status||'Assigned'])}},[records,mode,guided,user,engine.results])
 const crewAll=employees.filter(e=>records[e.id]?.jobs?.some(j=>!j.done)&&!squad.some(m=>m.e.id===e.id)).map(e=>({e,job:records[e.id].jobs.find(j=>!j.done)})).concat(squad)
 const crew=led?crewAll.filter((m,i,all)=>all.findIndex(x=>x.e.id===m.e.id)===i&&(['Ready for review','Writing','Preparing draft','Queued'].includes(workStatus(m.e))||squad.some(s=>s.e.id===m.e.id))).slice(0,5):crewAll
 
 const markers=crew.filter(m=>!m.job?.done||workResult(m.e)).map(m=>({id:m.e.id,active:engine.enabled?activeWork(m.e):m===nextMember,note:({'Ready for review':'draft ready',Writing:'writing','Preparing draft':'starting',Queued:'up next',Failed:'needs a retry'})[workStatus(m.e)]}))
 if(coop.on){
  const met=rounds.visit,person=met&&markers.find(m=>m.id===met.id)
  if(person)person.active=true
  else if(met)markers.push({id:met.id,active:true})
  markers.push({id:'CO-OPERANT',active:true})
 }
 const floor=()=><OfficeView angleChanged={cameraChanged} roomRequest={room} state={officeState} working={(user?.launch||engine.enabled)&&!angle?.startsWith('cabin')?markers:undefined} guide={coop.on?rounds.visit||{}:null} guideArrived={rounds.arrived} followGuide={page===14} darkTheme={night} selectedEmployeeId={focus?.employeeId||null} focusRequest={focus} onSelectEmployee={id=>choose(employees.find(e=>e.id===id))}/>
 function cameraChanged(id){
  setAngle(id)
 }
 function huddle(){
   gather(meeting?'desks':'room');locate(null);roomTo({id:meeting?'overview':'war-room',time:Date.now()})
 }
 const deskLog=desk?.events&&deskEvents({desk,staff:employees,records,results:engine.results,leadLog,coop:coop.log})
 const openJobs=jobs.filter(j=>!j.done).length
 const beside=!!modal?.person&&(page===0||page===4)&&innerWidth>=1200
 const jump=i=>{menuSet(false);navigate(i);if(i===0||i===4){roomTo({id:'overview',time:Date.now()});minimize(innerWidth<650)}}
 const hour=new Date().getHours()
 const navButton=(i,count)=>{const Icon=pageIcons[i];const name=led&&!i?'Office':workspacePages[i];return <button key={i} title={name} aria-label={name+(count?', '+count:'')} aria-current={page===i?'page':undefined} onClick={()=>jump(i)}><Icon/><span>{name}</span>{!!count&&<b>{count}</b>}</button>}
 const drafting=j=>!j.done&&live(engine.results[j.e.id+':'+j.id])
 const toggleJob=({e,k})=>update({...records,[e.id]:{...records[e.id],jobs:records[e.id].jobs.map((j,i)=>i===k?{...j,done:!j.done,by:undefined}:j)}})
 const staffList=people.slice().sort((a,b)=>Number(!!records[b.id]?.jobs?.length)-Number(!!records[a.id]?.jobs?.length)).sort((a,b)=>page===5?(records[b.id]?.chats?.length||0)-(records[a.id]?.chats?.length||0):0)
 return <div className={'workspace'+(collapsed?' narrow':'')+(menu?' drawer':'')+(night?' nocturne':'')+(inOffice?' immersive':'')+(full?' focusMode':'')+(beside?' besidePanel':'')}>
 {menu&&<button className="scrim" aria-label="Dismiss navigation" onClick={()=>menuSet(false)}/>}
 <aside className="rail">
  <div className="lockup"><button className="brand" title="Home" aria-label="Operant home" onClick={()=>jump(led?13:0)}><Logo/><span>Operant</span></button><button className="mobileOnly" aria-label="Close menu" onClick={()=>menuSet(false)}><X/></button></div>
  <div className="railScroll">
   <nav aria-label="Workspace">{user?.launch&&!led&&navButton(9)}{(led?[13,0,1,5,9]:[0,4,1,5]).map(i=>navButton(i))}</nav>
   <h4>Operations</h4>
   <nav aria-label="Operations">{!user?.launch&&navButton(6,issues)}{led&&navButton(10,desk?desk.leads.filter(l=>l.phone&&(!leadLog[l.id]||leadLog[l.id].stage==='new')).length:0)}{navButton(3,queued?reviews.length:pending)}{engine.enabled&&navButton(14)}{navButton(7,openJobs)}{navButton(2)}{(demo?[12,11]:desk?.events?[12,11,8]:[8]).map(i=>navButton(i))}</nav>
   <h4>Departments</h4>
   <nav aria-label="Visit cabins">{teams.map((t,i)=>{const Icon=icons[i];return <button key={t} title={t} aria-label={t} aria-pressed={inOffice&&angle==='cabin'+i} onClick={()=>{menuSet(false);visit(i)}}><Icon/><span>{t}</span></button>})}</nav>
  </div>
  <AccountMenu name={user?.company||'Sample office'} initials={user?user.company.slice(0,2).toUpperCase():'SO'} detail={demo?'Your workspace':user&&!user.preview?'Your workspace':user?'Sample plan':'Guest visit'} action={own?'Sign out':'Leave'} leave={leave}/>
 </aside>
 <div className="desk">
 <header className="toolbar">
  <button className="icon desktopOnly" title="Toggle sidebar" aria-label="Toggle sidebar" onClick={()=>fold(!collapsed)}><PanelLeft/></button>
  <button className="icon mobileOnly" aria-label="Open menu" onClick={()=>menuSet(true)}><Menu/></button>
  <strong className="officeName">{demo&&<img src={studioLogo} alt=""/>}{user?.company||'Sample office'}</strong>{notice&&<small role="alert">{notice}</small>}
  {engine.enabled&&<ModeSwitch coop={coop} change={changeMode}/>}
  <button className="talk" onClick={()=>jump(5)}><MessageCircle/>Chat</button>
  <button className="newGoal" onClick={()=>show({new:true})}><Plus/>New objective</button>
  <button className="icon" title={night?'Day mode':'Night mode'} aria-label={night?'Day mode':'Night mode'} onClick={()=>light(!night)}>{night?<Sun/>:<Moon/>}</button>
 </header>
 <main tabIndex={-1} className={inOffice?'floor':'pages wrap'} key={inOffice?'office':page}>
 {!inOffice&&page!==13&&<div className="between title"><div><h1>{workspacePages[page]}</h1><div className="muted">{['',employees.length+' AI employees in 6 departments. Open a profile to assign work.','Update these as results come in.',queued?(reviews.length?reviews.length+(reviews.length===1?' draft':' drafts')+' ready for review':'Nothing is waiting for you'):pending?pending+(pending===1?' request needs':' requests need')+' a decision':'Every request has a decision','','Ask about a task, results or next steps. Replies are simulated.',issues?issues+' open · Sample data':'Nothing open',openJobs?openJobs+(openJobs===1?' open task':' open tasks'):'No open tasks',user?.launch?'Finished and open tasks for each employee':'Last 7 days · Sample data','One task a week, each with an owner.',desk?'Shops and temples to message or visit, with the messages written for you.':'Websites sent, replies awaited and the leads up next.','What your agents can use.','Everything your agents and you have done.','','Works beside your team and checks in with them every minute.'][page]}</div></div></div>}
 {page===13&&desk?<ClientDesk {...{desk,user,facts,learn,records,leadLog}} events={deskLog} pick={id=>{pickLead(id);jump(10)}} toSend={desk.leads.filter(l=>l.phone&&(!leadLog[l.id]||leadLog[l.id].stage==='new')).length} reviews={reviews.length} done={completed} total={squad.length} staff={employees} results={engine.results} open={jump} openJob={(e,job)=>choose(e,'Work',undefined,job.id)}/>:page===13?<Dashboard studio={studio} reviews={reviews.length} pick={id=>{pickLead(id);jump(10)}} open={i=>i==='audit'?choose(who('SEO Audit'),'Work',undefined,'std'):jump(i)} reset={()=>{resetStudio();location.reload()}}/>:page===10&&desk?<DeskOutreach leads={desk.leads} log={leadLog} save={logLead} facts={facts} start={desk.events&&(desk.leads.some(l=>l.id===lead)?lead:'lotus')}/>:page===10?<Outreach studio={studio} picked={lead} pick={pickLead} approve={l=>{const [id,job]=leadJob(l).split(':');toggleJob({e:{id},k:records[id].jobs.findIndex(j=>j.id===job)})}}/>:page===11&&desk?.events?<DeskIntegrations systems={desk.systems} teams={teams}/>:page===12&&deskLog?<DeskActivity events={deskLog} leads={desk.leads} pick={id=>{pickLead(id);jump(10)}}/>:page===11?<Integrations studio={studio}/>:page===12?<Activity studio={studio} pick={id=>{pickLead(id);jump(10)}}/>:page===14?<Cooperant office={floor()} rounds={rounds} wellbeing={wellbeing} ai={ai} speaker={speaker} change={changeMode} gotchi={gotchi} working={nowWriting} openJob={(e,job)=>choose(e,'Work',undefined,job.id)} coop={coop} records={records} waiting={reviews.length} openApprovals={()=>jump(3)}/>:page===9?<Plan {...{engine,user,employees,records,choose,toggleJob}}/>:inOffice?<section className={full?'office expanded':'office'}>
  {floor()}
  {page===0&&!tour&&!full&&angle==='overview'&&<div className={'brief'+(minimized?' mini':'')}>
    <button className="briefTitle" aria-expanded={!minimized} onClick={()=>minimize(!minimized)}><span>Good {hour<12?'morning':hour<17?'afternoon':'evening'}</span>{minimized?<ChevronDown/>:<ChevronUp/>}</button>
    {!minimized&&user?.launch&&<div className="kickoff"><h3>{user.first}</h3><p>{desk?"":"For "}{user.brief.buyer}</p>
 <button className="briefGoal" onClick={()=>jump(9)}><span>30-day plan <b>{completed} of {squad.length}</b></span><progress value={completed} max={squad.length}/></button>
 {reviews.length>0&&<button className="briefRow" onClick={()=>jump(3)}>Ready for review<b>{reviews.length}</b><ChevronRight/></button>}
 <button className="upNext" onClick={()=>nextMember?choose(nextMember.e,'Tasks'):jump(8)}>{nextMember?'Up next: '+nextMember.e.name:'Plan complete. See the report'}<ChevronRight/></button></div>}
    {!minimized&&!user?.launch&&<><p>{issues+pending? (issues+pending)+' '+(issues+pending===1?'item needs':'items need')+' your attention.':'You’re all caught up.'}</p>
    {[[3,'Approvals',pending],[6,'Issues',issues],[7,'Open tasks',openJobs]].map(([i,t,v])=><button key={i} className="briefRow" onClick={()=>jump(i)}>{t}<b>{v}</b><ChevronRight/></button>)}
    <button className="briefGoal" onClick={()=>jump(2)}><span>Paying clients <b>{goals[0].n} of 100</b></span><progress value={goals[0].n} max="100"/></button></>}
  </div>}
  <button className="zoom" aria-label={full?'Exit full screen':'Expand office'} title={full?'Exit full screen':'Expand office'} onClick={()=>expand(!full)}>{full?<Minimize2/>:<Maximize2/>}</button>
  {tour?<div className="walkCard" key={tour.step}><button aria-label="Dismiss guide" onClick={()=>guide(null)}><X/></button><small>Guided demo, step {tour.step} of 3</small><h3>{tour.text}</h3>
 <p>{tour.step===1?employees[tour.idx].name+' in '+teams[tour.idx]+' will take this one.':tour.step===3?'It’s marked complete in Tasks. Nothing was sent or published.':examples.includes(tour.text)&&[0,1,5].includes(tour.idx)?({0:'Suggestion: start with a 20-person beta and collect feedback before the public launch.',1:'4 of the 12 sample leads asked for a demo. Follow up with those four first.',5:'Suggested split of ₹50,000: ₹30,000 for ads, ₹15,000 for creative and ₹5,000 in reserve.'})[tour.idx]:'Suggested first step: agree the scope and deadline.'}</p>
 <button className="solid" onClick={()=>{if(tour.step===3)taskView('Completed');advance()}}>{['','Assign and go to the War Room','Approve this result','See it in Tasks'][tour.step]}<ArrowRight/></button></div>:user?.launch?<div className="crewDock">
 {crew.map(({e,job})=><button data-busy={activeWork(e)} className="crewMate" onClick={()=>choose(e,'Tasks')} title={e.name+' · '+job?.text} key={e.id}><b>{job?.done?<Check/>:e.name.slice(0,1)}</b><span>{e.name}<small>{workStatus(e)==='Writing'?'Writing now':workStatus(e)||(job?.done?'Completed':'Assigned')}</small></span></button>)}
 <button className="meetToggle" onClick={huddle}>{meeting?'Back to desks':'Gather in War Room'}</button></div>:<button className="floorNote" onClick={()=>start(user?.first||examples[0])}><i/>Guided demo <span>·</span> {user?.first||examples[0]} <ArrowRight/></button>}
 </section>:page===6?<section className="directory">
 {flags.map(([idx,name,team,draft],i)=><div className="issueRow" key={i}>
 <span className={'symbol '+(resolved[i]?'tone2':'tone1')}>{resolved[i]?<CircleCheck/>:<TriangleAlert/>}</span>
 <div><strong>{name}</strong><small>{team} · {employees[idx].name}</small><p>{draft}</p></div>
 <button className="secondary" onClick={()=>choose(employees[idx],'Tasks',records[employees[idx].id]?.jobs?.some(j=>j.text===draft)?'':draft)}>{records[employees[idx].id]?.jobs?.some(j=>j.text===draft)?'See task':'Assign fix'}</button>
 <button className="link" onClick={()=>resolve({...resolved,[i]:!resolved[i]})}>{resolved[i]?'Reopen':'Mark resolved'}</button></div>)}
 </section>:page===7?<><div className="tools"><select aria-label="Filter tasks" value={taskFilter} onChange={e=>taskView(e.target.value)}>{['Open','Completed','All'].map(a=><option key={a}>{a}</option>)}</select><button className="primary" onClick={()=>jump(1)}><Plus/>Assign a task</button></div>
 <section className="directory">{jobs.filter(j=>taskFilter==='All'||(taskFilter==='Completed')===j.done).map(j=><div className="issueRow" key={j.e.id+j.k}><button className="icon taskCheck" aria-label={(j.done?'Reopen: ':'Complete: ')+j.text} disabled={drafting(j)} title={drafting(j)?'Stop the draft before completing this task':undefined} onClick={()=>toggleJob(j)}>{j.done?<CircleCheck/>:<CircleDot/>}</button><div>{j.text}<small>{j.e.name} · {j.done?'Completed':engine.results[j.e.id+':'+j.id]?.status||'Assigned'}{j.due?' · Due '+new Date(j.due+'T00:00').toLocaleDateString('en-GB',{day:'numeric',month:'short'}):''}</small></div><button className="link" onClick={()=>choose(j.e,'Tasks',undefined,j.id)}>Open<ChevronRight/></button></div>)}
 {!jobs.some(j=>taskFilter==='All'||(taskFilter==='Completed')===j.done)&&<div className="empty">{taskFilter==='Completed'?'No completed tasks yet.':'No tasks yet. Choose an employee to assign the first one.'}</div>}</section></>:page===1||page===5||page===8?<>

   <div className="tools"><label><Search/><input type="search" placeholder="Search by name or task" value={query} onChange={e=>search(e.target.value)}/></label>
   <select aria-label="Department" value={dept} onChange={e=>filter(+e.target.value)}><option value={-1}>All departments</option>{teams.map((t,i)=><option key={t} value={i}>{t}</option>)}</select></div>
   {page===1?<Team {...{people,teams,icons,records,choose,visit}} status={workStatus} launched={!!user?.launch}/>:page===8?<Reports {...{people:staffList,records,choose}} launched={!!user?.launch}/>:<section className="directory">{staffList.map(e=><button className="person" key={e.id} onClick={()=>choose(e,'Chat')}>
    <span className={'symbol tone'+teams.indexOf(e.department)}>{e.name.slice(0,2)}</span><span>{e.name}<small>{e.department}</small></span>
    <span className="teamName">{e.department}</span><span className="work">{records[e.id]?.chats?.at(-1)?.reply||'No messages yet'}</span><ChevronRight/>
   </button>)}</section>}{!people.length&&<div className="empty">No one matches. Try another name, or choose all departments.</div>}</>:page===2?<section className="goals">{goals.map((g,i)=>goal(!i&&user?.launch?{...g,n:completed}:g,i))}<button className="addGoal" onClick={()=>show({new:true})}><Plus/>Add another objective</button></section>:queued?<Approvals held={coop.on?coop.held:{}} engine={engine} reviews={reviews} drafting={draftingCount} review={(e,job)=>choose(e,'Work',undefined,job.id)} openTasks={()=>jump(7)}/>:approvals}
 </main></div>
 <Command voice={own?microphone:null} told={told} dictated={dictated} clearDictated={()=>dictate('')} handsOff={coop.on} signed={engine.enabled} start={start} examples={examples} employees={employees} teams={teams} visit={visit} choose={choose}/>
 {modal&&<Modal key={beside?'beside':'modal'} beside={beside} label={modal.new?'New objective':modal.person?modal.person.name:requests[modal.i]} close={()=>{show(null);locate(null)}}>
 <div className="sheet"><button className="close" aria-label="Close" onClick={()=>{show(null);locate(null)}}><X/></button>
 {modal.new?<form onSubmit={e=>{
  e.preventDefault();const d=new FormData(e.target)
  set([...goals,{title:d.get('title').trim(),period:d.get('period').trim(),team:+d.get('team'),n:0,total:+d.get('total')}]);navigate(2)
 }}><h2>New objective</h2><label>Objective<input required pattern=".*\S.*" maxLength={120} name="title" placeholder="Launch the new product"/></label>
 <label>Department<select name="team">{teams.map((t,i)=><option value={i} key={t}>{t}</option>)}</select></label>
 <div className="formGrid"><label>Time to finish<input name="period" maxLength={30} pattern=".*\S.*" required defaultValue="3 months"/></label><label>Number of milestones<input type="number" min="1" max="10000" required name="total" defaultValue="5"/></label></div>
 <button className="primary">Add objective</button></form>:modal.person?<Staff key={modal.person.id+modal.mode+(modal.jobId??'')+(modal.draft??'')} jobId={modal.jobId} engine={engine} personalized={!!user?.launch} e={modal.person} mode={modal.mode} draft={modal.draft} record={records[modal.person.id]} save={r=>update({...records,[modal.person.id]:r})} locate={()=>{navigate(0);locate({employeeId:modal.person.id,nonce:Date.now()})}}/>:<> <small>Sample request from {modal.i?'Creative':'Marketing'}</small><h2>{requests[modal.i]}</h2><p>{modal.i?'Creative wants to publish the landing page for the client campaign.':'Marketing wants ₹25,000 for two weeks of paid ads to win new clients.'}</p>
 <div className="actions">{['Approved','Declined'].map((v,i)=><button key={v} className={i?'secondary':'primary'} disabled={decisions[modal.i]===v} onClick={()=>{decide({...decisions,[modal.i]:v});show(null)}}>{decisions[modal.i]===v?v:i?'Decline':'Approve'}</button>)}</div></>}
 <small>{demo?'Saved only in this browser.':user&&!user.preview?'Saved to your account on this computer.':'Sample data. Changes disappear when you reload.'}</small>
 </div></Modal>}
 </div>
}
/* Accounts and drafting come from services/operant, on the same address as this page. */
const localApp=true
let writes=Promise.resolve()
async function api(action,data={}){
 const r=await fetch('/account/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
 const v=await r.json()
 if(!r.ok)throw Error(v.error||'Please retry.')
 return v
}
function Portal(){
 const [sample,setSample]=useState({preview:true})
 const [example,setExample]=useState({preview:true,step:5,brief:{company:'Studio North',kind:'New startup',idea:'an online clothing store',buyer:'Shoppers in Hyderabad',goal:'Find first customers',channel:'Direct outreach'}})
 const [entry,setEntry]=useState(null)
 const enter=k=>{setEntry(k);go('demo')}
 const [user,sign]=useState(savedStudio),[busy,wait]=useState(localApp),[error,warn]=useState(''),[route,setRoute]=useState(location.hash.slice(1))
 const go=k=>{location.hash=k}
 React.useEffect(()=>{
 const change=()=>{
 const next=location.hash.slice(1);setRoute(next);warn('');
 if(!['operant-top','operant-departments','operant-workflow','operant-control'].includes(next))window.scrollTo(0,0)
 }
 addEventListener('hashchange',change)
 if(savedStudio())wait(false);else if(localApp)api('me').then(sign).catch(()=>warn('The account service isn’t responding. Refresh to try again.')).finally(()=>wait(false))
 return ()=>removeEventListener('hashchange',change)
 },[])
 async function leave(){
 if(user?.studio){forgetStudio();sign(null);go('home');if(localApp)api('me').then(sign).catch(()=>{});return}
 try{if(route!=='demo'){await writes;await api('logout');sign(null)}go('home')}catch{alert('You’re still signed in because the server didn’t respond. Try again.')}
 }
 if(busy&&!user&&route==='workspace')return <div className="gate">Opening your workspace…</div>
 if(route==='review')return example.company?<App user={example} leave={()=>go('home')}/>:<Launch key="review" profile={example} save={setExample} brand={<button className="brand" onClick={()=>go('home')}><Logo/>Operant</button>} employees={baseEmployees} exit={()=>go('home')}/>
 if(route==='start')return sample.company?<App user={sample} leave={()=>{setSample({preview:true});go('home')}}/>:<Launch key="start" profile={sample} save={setSample} brand={<button className="brand" onClick={()=>go('home')}><Logo/>Operant</button>} employees={baseEmployees} exit={()=>{setSample({preview:true});go('home')}}/>
 if(route==='demo'||(route==='workspace'&&user?.company))return <App entry={route==='demo'?entry:null} key={route} user={route==='demo'?null:user} leave={leave}/>
 const mode=route==='workspace'?(user?'setup':'login'):route
 const auth=go,tryDemo=()=>{const u=savedStudio()||studioUser();keepStudio(u);sign(u);go('workspace')}
 async function submit(ev){
 ev.preventDefault();const d=Object.fromEntries(new FormData(ev.currentTarget));wait(true);warn('')
 try{
 const u=(mode==='setup'?await api('save',{...user,company:d.company.trim(),first:d.first}):await api(mode,d))
 forgetStudio();sign(u);go('workspace')
 }catch(err){warn(err.message)}finally{wait(false)}
 }
 const brand=<button className="brand" onClick={()=>go('home')}><Logo/>Operant</button>
 const open=()=>auth(user?'workspace':'signup')
 if(mode==='setup'&&!user)return <div className="gate"><button onClick={()=>auth('login')}>Log in to finish setting up</button></div>
 if(mode==='setup')return <Launch profile={user} employees={baseEmployees} brand={brand} exit={leave} save={async data=>sign(await api('save',data))}/>
 if(['login','signup'].includes(mode))return <Account key={mode} {...{mode,brand,auth,leave,submit,error,busy}}/>
 return <OperantLanding Logo={Logo} user={user} onOpen={open} onLogin={()=>auth('login')} onLogout={leave} enter={enter} onDemo={()=>enter(null)} onSample={()=>go('start')} onTry={tryDemo}/>
}
createRoot(document.getElementById('root')).render(<Portal/>)


