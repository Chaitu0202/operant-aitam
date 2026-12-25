import React,{useState,useEffect,useRef} from 'react'
import {Check,Hand,Play,RefreshCw,RotateCcw,UserRound,Handshake,Send,Usb,Volume2,VolumeX,Sparkles,LoaderCircle,ChevronRight} from 'lucide-react'
import {nextStep} from './cooperantRules'
import './cooperant.css'

const clean=v=>({mode:v?.mode==='cooperant'?'cooperant':'owner',log:Array.isArray(v?.log)?v.log:[]})
const title=job=>job.phase||job.text
const entry=v=>({id:crypto.randomUUID(),at:Date.now(),...v})

/* Runs in the open workspace. Takes one step, waits, then looks again. */
export function useCooperant(saved,{engine,items,update}){
 const [state,set]=useState(()=>clean(saved))
 const {mode,log}=state,on=engine.enabled&&mode==='cooperant'
 const write=(...lines)=>set(s=>({...s,log:[...s.log,...lines.map(entry)].slice(-300)}))
 const setDone=(key,done)=>{
  const [id,...rest]=key.split(':'),job=rest.join(':')
  update(all=>({...all,[id]:{...all[id],jobs:all[id].jobs.map(j=>String(j.id)===job?{...j,done,by:done?'cooperant':undefined}:j)}}))
 }
 const step=on&&!engine.busy&&engine.available!==undefined?nextStep(items,log,engine.available):null
 const id=step?step.kind+step.key+(step.sig||''):''
 const latest=useRef(null);latest.current=step
 useEffect(()=>{
  if(!id)return
  const timer=setTimeout(()=>{
   const s=latest.current;if(!s)return
   write({kind:s.kind,why:s.why,key:s.key,sig:s.sig,who:s.e.name,task:title(s.job)})
   if(s.kind==='approved')setDone(s.key,true)
   if(s.kind==='started'||s.kind==='changes')engine.action('run',{employee:s.e.id,job:s.job.id})
  },2500)
  return ()=>clearTimeout(timer)
 },[id])
 return {state,mode,log,on,step,record:write,
  held:Object.fromEntries(log.filter(l=>l.kind==='held').map(l=>[l.key,l.why])),
  change(to){if(to!==mode)set(s=>({mode:to,log:[...s.log,entry({kind:'mode',to})].slice(-300)}))},
  reopen(l){setDone(l.key,false);write({kind:'returned',key:l.key,who:l.who,task:l.task})}}
}

const modes=[['owner','Owner',UserRound],['cooperant','Co-Operant',Handshake]]
export function ModeSwitch({coop,change}){
 return <div className="modeSwitch" role="group" aria-label="Who reviews finished drafts">{modes.map(([id,label,Icon])=><button key={id} aria-pressed={coop.mode===id} aria-label={label+' mode'} title={label+' mode'} onClick={()=>change(id)}><Icon/><span>{label}</span></button>)}</div>
}

const when=t=>{const d=new Date(t),today=d.toDateString()===new Date().toDateString();return d.toLocaleString('en-GB',{...(today?{}:{day:'numeric',month:'short'}),hour:'2-digit',minute:'2-digit'})}
const lines={
 approved:[Check,l=>'Approved “'+l.task+'” from '+l.who],
 held:[Hand,l=>'Left “'+l.task+'” for you'],
 changes:[RefreshCw,l=>'Sent “'+l.task+'” back to '+l.who],
 assigned:[Send,l=>'Gave “'+l.task+'” to '+l.who],
 started:[Play,l=>'Started “'+l.task+'” with '+l.who],
 returned:[RotateCcw,l=>'You reopened “'+l.task+'”'],
 mode:[Handshake,l=>l.to==='cooperant'?'You switched to Co-Operant mode':'You switched to Owner mode']
}
const filters=[['all','Everything'],['approved','Approved'],['held','Left for you'],['assigned','Handed out'],['started','Started']]
export const doingNow=coop=>!coop.on?'You review every draft.':coop.step?({approved:'Reviewing',held:'Reviewing',changes:'Reviewing',started:'About to start'})[coop.step.kind]+' “'+title(coop.step.job)+'”':'Watching for the next draft.'
function Gotchi({gotchi,on}){
 const {state,device,apps,custom,error,away}=gotchi
 const app=apps?.find(a=>a.id===device?.app)?.name
 const text={on:away?'Connected, but another screen is open on it.':custom?'Connected. Tap its face to talk.':'Connected. '+(app?app+' is on its screen.':'Its home screen is showing.'),connecting:'Connecting…',error,off:on?'Not connected. Plug it into USB 5V/IN, then connect.':'Connects by USB when you switch to Co-Operant.',unsupported:'Open Operant in Chrome or Edge to connect it.'}[state]
 return <div className={'coopLink '+state}><Usb/><div><strong>Gotchi</strong><p role="status">{text}</p></div>{away?<button className="secondary" onClick={gotchi.show}>Show Co-Operant</button>:state==='on'?<button className="link" onClick={gotchi.disconnect}>Disconnect</button>:['off','error'].includes(state)&&<button className="secondary" onClick={gotchi.connect}>Connect</button>}</div>
}
function Voices({speaker,gotchi}){
 const {voices,voice,quiet}=speaker
 return <div className={'coopLink '+(quiet?'':'on')}>{quiet?<VolumeX/>:<Volume2/>}<div><strong>Voice</strong>{gotchi.speaks&&!gotchi.away?<p>{quiet?'Muted. Replies appear as text on the Gotchi.':'Speaks through the Gotchi.'}</p>:voices.length?<select aria-label="Co-Operant’s voice" value={voice?.name} onChange={e=>{const v=voices.find(v=>v.name===e.target.value);speaker.pick(v.name)}}>{voices.map(v=><option key={v.name} value={v.name}>{v.name.replace(/^Microsoft /,'').replace(/ - .*$/,'')} ({v.localService?'on this device':'online'})</option>)}</select>:<p>This browser has no voices. Replies appear as text on the Gotchi.</p>}</div>{(voices.length>0||gotchi.speaks)&&<button className={quiet?'secondary':'link'} onClick={speaker.toggle}>{quiet?'Speak aloud':'Mute'}</button>}</div>
}
function Countdown({to}){
 const [now,tick]=useState(Date.now)
 useEffect(()=>{const id=setInterval(()=>tick(Date.now()),1000);return ()=>clearInterval(id)},[])
 const left=Math.ceil((to-now)/1000)
 return <span>{left>0?'Next check-in in '+left+' s':'Checking in now'}</span>
}
/* The 3D office, with Co-Operant in it, and what it and the team say to each other. */
function Floor({coop,change,office,rounds,wellbeing}){
 const list=useRef(null),{talk,visit,next}=rounds
 useEffect(()=>{const el=list.current;if(el)el.scrollTop=el.scrollHeight},[talk.length])
 return <section className="coopFloor" aria-label="Co-Operant and the team">
  <div className="coopOffice">{office}</div>
  <div className="coopTeam">
   <header className={'is-'+wellbeing.mood}><h2>{wellbeing.word}</h2><p>{wellbeing.why.join('. ')}.</p></header>
   {coop.on?<><div className="coopTurns" ref={list} role="log" aria-label="Co-Operant and the team talking" tabIndex={0}>{talk.length?talk.map(t=><p key={t.id} className={t.from}><strong>{t.who}</strong>{t.text}</p>):<p className="coopEmptyTalk">{visit?'On the way to '+visit.name+'.':'Starting the first check-in.'}</p>}</div>
   <footer><Countdown to={next}/><button className="link" onClick={rounds.checkIn}>Check in now</button></footer></>
   :<div className="coopOff"><p>You review every draft. Switch to Co-Operant and it joins the team in the office, checks on them every minute and reviews safe internal drafts.</p><button className="primary" onClick={()=>change('cooperant')}>Switch to Co-Operant</button></div>}
  </div>
 </section>
}
function AI({ai,open,toggle}){
 const {state,source,error}=ai
 const text={checking:'Checking…',off:'Not connected. Co-Operant answers common questions only.',on:error||'Connected to Google Gemini with '+(source==='own'?'its own key.':'Operant’s saved key.'),restart:'Restart the Operant server once to finish this update.'}[state]
 return <div className={'coopLink '+(state==='on'?error?'error':'on':'')}><Sparkles/><div><strong>AI</strong><p role="status">{text}</p></div>{state==='restart'?<button className="secondary" onClick={ai.check}>Check again</button>:state!=='checking'&&<button className={state==='on'?'link':'secondary'} aria-expanded={open} onClick={toggle}>{state==='on'?'Manage':'Connect'}</button>}</div>
}
function AISetup({ai,close}){
 const [key,type]=useState(''),{state,saved,busy,error}=ai
 const use=async data=>{if(await ai.connect(data)){type('');close()}}
 return <section className="coopSetup" aria-label="AI connection"><div><h2>{state==='on'?'AI connection':'Connect to Google Gemini'}</h2>
  <p>Co-Operant can then discuss anything, with your workspace in mind. It still can’t approve, send, publish or spend.</p>
  <p>Each open question sends your words, the recent conversation, and your leads, goals, draft titles and decisions to Google. Draft texts and phone numbers aren’t included. Words said just after a reply are sent too. Google may charge your account.</p></div>
  <div className="coopKeys">{state==='on'?<button className="secondary" disabled={busy} onClick={async()=>{if(await ai.disconnect())close()}}>Disconnect the AI</button>:<>{saved&&<button className="primary" disabled={busy} onClick={()=>use({shared:true})}>Use Operant’s saved key</button>}
  <form onSubmit={e=>{e.preventDefault();use({key})}}><label htmlFor="coopKey">{saved?'Or enter a different Gemini API key':'Gemini API key'}</label><input id="coopKey" type="password" autoComplete="off" spellCheck={false} value={key} onChange={e=>type(e.target.value)}/><button className={saved?'secondary':'primary'} disabled={busy||!key.trim()}>{busy?'Checking…':'Connect'}</button></form></>}
  <small>The key is saved in a file on this computer, not in the browser.</small>{error&&<p className="coopError" role="alert">{error}</p>}</div></section>
}
export function Cooperant({ai,office,rounds,wellbeing,speaker,coop,change,gotchi,working,openJob,records,waiting,openApprovals}){
 const [show,pick]=useState('all'),[setup,setUp]=useState(false)
 const rows=coop.log.filter(l=>show==='all'||l.kind===show).reverse()
 const job=key=>{const [id,...rest]=key.split(':');return records[id]?.jobs?.find(j=>String(j.id)===rest.join(':'))}
 const latest=id=>coop.log.findLast(l=>l.key===id&&l.kind==='approved')
 return <div className="cooperant">
  <Floor {...{coop,change,office,rounds,wellbeing}}/>
  <div className="coopLinks"><Gotchi gotchi={gotchi} on={coop.on}/><Voices speaker={speaker} gotchi={gotchi}/><AI ai={ai} open={setup} toggle={()=>setUp(!setup)}/></div>
  {setup&&ai.state!=='restart'&&<AISetup ai={ai} close={()=>setUp(false)}/>}
  {working.length>0&&<section className="coopWork" aria-label="Working now"><h2>Working now</h2>{working.map(({e,job,result})=><button key={e.id+job.id} onClick={()=>openJob(e,job)}><LoaderCircle/><span><strong>{e.name}</strong><small>{title(job)}</small></span><em>{result.status==='Writing'?result.text.trim().split(/\s+/).length+' words so far':'Starting'}</em><ChevronRight/></button>)}</section>}
  <div className="coopGrid">
   <section className="coopLog" aria-label="Decisions"><header><h2>Decisions</h2><select aria-label="Filter decisions" value={show} onChange={e=>pick(e.target.value)}>{filters.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></header>
    {rows.length?<ol>{rows.map(l=>{const [Icon,text]=lines[l.kind];return <li key={l.id} className={l.kind}><Icon/><div><strong>{text(l)}</strong>{l.why&&<p>{l.why}</p>}</div><time>{when(l.at)}</time>{l.kind==='approved'&&latest(l.key)===l&&job(l.key)?.done&&job(l.key).by==='cooperant'&&<button className="link" aria-label={'Reopen '+l.task} onClick={()=>coop.reopen(l)}>Reopen</button>}</li>})}</ol>
    :<p className="coopEmpty">{coop.log.length?'Nothing of this kind yet.':'No decisions yet. Switch to Co-Operant and each one appears here with its reason.'}</p>}
   </section>
   <aside className="coopRules" aria-label="Limits"><h2>What it can do</h2><ul><li>Hand your requests to the right employee</li><li>Start the next internal task</li><li>Approve finished internal drafts</li><li>Send a draft back once if it’s too short</li></ul>
    <h2>What stays with you</h2><ul><li>Messages, emails and calls</li><li>Anything public</li><li>Money, prices and offers</li><li>Drafts that need a fact from you</li></ul>
    {waiting>0&&<button className="secondary" onClick={openApprovals}>{waiting===1?'Review 1 draft':'Review '+waiting+' drafts'}</button>}
    <small>Co-Operant’s approvals follow fixed rules, even with the AI connected. It works only while Operant is open. While the mic is on, your browser may send what it hears to its speech service to turn it into text. Voices marked online also receive the words they read aloud.</small></aside>
  </div></div>
}
