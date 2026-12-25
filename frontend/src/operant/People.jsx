import React from 'react'
import {ArrowRight,ChevronRight} from 'lucide-react'
import {insights} from './Staff'

const count=(n,word)=>n+' '+word+(n===1?'':'s')

/* Team: one card per department, so people are found by the work they do. */
export function Team({people,teams,icons,records,choose,visit,status,launched}){
 return <div className="teamGrid">{teams.map((team,i)=>{
  const Icon=icons[i],members=people.filter(e=>e.department===team)
  return !members.length?null:<section className="teamCard" key={team} aria-label={team}>
   <header><span className={'symbol tone'+i}><Icon/></span><h2>{team}</h2><button className="link" aria-label={'Visit '+team+' in the office'} onClick={()=>visit(i)}>Visit<ArrowRight/></button></header>
   {members.map(e=>{
    const job=records[e.id]?.jobs?.find(j=>!j.done),now=status(e)
    return <button className="member" key={e.id} onClick={()=>choose(e,'Analysis')}>
     <span><strong>{e.name}</strong><small>{job?.text||(launched?'Free to take on a task':e.currentTask)}</small></span>{now&&<b className={now==='Ready for review'?'state ready':'state'}>{now}</b>}<ChevronRight/>
    </button>})}
  </section>})}</div>
}

/* Reports: the figure leads, the explanation follows. */
export function Reports({people,records,choose,launched}){
 if(!people.length)return null
 return <section className="directory reports">{people.map(e=>{
  const jobs=records[e.id]?.jobs||[],done=jobs.filter(j=>j.done).length,[value,metric,note]=insights[e.idx]||[]
  return <button className="report" key={e.id} onClick={()=>choose(e,'Analysis')}>
   <span className="reportWho"><strong>{e.name}</strong><small>{e.department}</small></span>
   {launched?<><b>{jobs.length?done+'/'+jobs.length:'–'}</b><span>{!jobs.length?'No tasks yet':done===jobs.length?'All tasks complete':count(jobs.length-done,'task')+' still open'}</span></>
   :<><b>{value}<small>{metric}</small></b><span>{note}</span></>}<ChevronRight/>
  </button>})}</section>
}
