import React,{memo,useMemo,useState,useRef,useEffect} from 'react'
import {ArrowLeft,Minus,Plus,LocateFixed} from 'lucide-react'
import {cityMaps,states,place} from './cityMaps'
import {areas,cityNames,stageOf,stages} from './deskLeads'

const pickTowns=list=>Object.fromEntries(list.map(n=>[n,areas[n]]))
const towns={hyd:pickTowns(['Miyapur','Kukatpally','Kondapur','Gachibowli','Banjara Hills','Ameerpet','Secunderabad','Alwal','Kompally','ECIL','Uppal','Dilsukhnagar','LB Nagar','Mehdipatnam','Bachupally','Attapur','Malkajgiri','Begum Bazar']),
 viz:{Gajuwaka:[17.681,83.213],Gopalapatnam:[17.748,83.22],Simhachalam:[17.773,83.243],Pendurthi:[17.821,83.207],Madhurawada:[17.81,83.354],Rushikonda:[17.793,83.375],'MVP Colony':[17.742,83.336],'Dwaraka Nagar':[17.729,83.309],'One Town':[17.697,83.294],Kancharapalem:[17.737,83.27],Kurmannapalem:[17.687,83.169]},
 vij:{Bhavanipuram:[16.526,80.593],Gollapudi:[16.541,80.578],Tadepalle:[16.479,80.618],Patamata:[16.495,80.663],Kanuru:[16.497,80.691],Poranki:[16.479,80.715],Governorpeta:[16.511,80.628],'Satyanarayana Puram':[16.526,80.642],Ramavarappadu:[16.527,80.679],Undavalli:[16.495,80.586]}}
const Ground=memo(({map})=><><path className="lake" d={map.lakes}/><path className="minor" d={map.minor}/><path className="major" d={map.major}/></>)
/* Leads with a number, then those already contacted, are drawn on top. */
const Dots=memo(({map,leads,log,r,line})=>[...leads].sort((a,b)=>!!a.phone-!!b.phone||(stageOf(log,a)!=='new')-(stageOf(log,b)!=='new')).map(l=>{const [a,b]=place(map,...l.at);return <circle key={l.id} data-id={l.id} className={'leadDot '+stageOf(log,l)} cx={a.toFixed(1)} cy={b.toFixed(1)} r={l.phone?r:r*.7} strokeWidth={line}/>}))

function StateMap({leads,log,enter}){
 const [over,hover]=useState(null),[W,H]=states.size,tg=place(states,18.35,78.9),ap=place(states,15.1,78.6)
 const marks=useMemo(()=>Object.entries(cityMaps).map(([k,c])=>{const [L,R,B,T]=c.box,[x,y]=place(states,(B+T)/2,(L+R)/2);return {k,c,x,y,list:leads.filter(l=>l.city===k&&l.at)}}),[leads]),see=marks.find(m=>m.k===over)
 return <svg viewBox={`0 0 ${W} ${H}`} className="stateMap" role="group" aria-label="Outline of Andhra Pradesh and Telangana. Choose a city.">
  <path className="stateLine" d={states.tg}/><path className="stateLine" d={states.ap}/>
  <text className="stateName" x={tg[0]} y={tg[1]} textAnchor="middle">Telangana</text><text className="stateName" x={ap[0]} y={ap[1]} textAnchor="middle">Andhra Pradesh</text>
  {marks.map(({k,c,x,y,list})=><g key={k} className={'cityMark'+(over===k?' on':'')} role="button" tabIndex={0} aria-label={'Open '+c.name+', '+list.length+' leads'} onClick={()=>enter(k)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();enter(k)}}} onPointerEnter={e=>{if(e.pointerType==='mouse')hover(k)}} onPointerLeave={()=>hover(null)} onFocus={()=>hover(k)} onBlur={()=>hover(null)}>
   <circle className="ring" cx={x} cy={y} r={40}/><Dots map={states} leads={list} log={log} r={2.6} line={0}/>
   <text x={x} y={y-52} textAnchor="middle">{c.name}</text><text className="many" x={x} y={y+68} textAnchor="middle">{leads.filter(l=>l.city===k).length.toLocaleString('en-IN')} leads</text></g>)}
  {see&&<g className="peek" aria-hidden="true"><rect x={608} y={548} width={380} height={330} rx={14}/><svg x={618} y={558} width={360} height={310} viewBox={'0 0 '+see.c.size.join(' ')} preserveAspectRatio="xMidYMid slice"><Ground map={see.c}/><Dots map={see.c} leads={see.list} log={log} r={11} line={0}/></svg></g>}
 </svg>
}

function CityMap({city,leads,log,picked,open}){
 const map=cityMaps[city],[W,H]=map.size,[view,look]=useState({k:1,x:W/2,y:H/2}),[over,hover]=useState(null),box=useRef(null),drag=useRef(null)
 const hold=(k,x,y)=>{const w=W/k/2,h=H/k/2;return {k,x:Math.min(W-w,Math.max(w,x)),y:Math.min(H-h,Math.max(h,y))}}
 const shown=useMemo(()=>leads.filter(l=>l.city===city&&l.at),[leads,city]),chosen=shown.find(l=>l.id===picked),tip=shown.find(l=>l.id===over),{k,x,y}=view
 useEffect(()=>{if(chosen&&view.k>1){const p=place(map,...chosen.at);look(v=>hold(v.k,...p))}},[picked])
 const zoom=by=>{const p=chosen&&k===1?place(map,...chosen.at):[x,y];look(hold(Math.min(9,Math.max(1,k*by)),...p))}
 const r=(shown.length>400?7:9)/Math.pow(k,.7),id=e=>e.target.dataset?.id
 const spot=(l,c)=>{const [a,b]=place(map,...l.at);return <circle className={'leadDot '+stageOf(log,l)+' '+c} cx={a} cy={b} r={r*1.6} strokeWidth={3/Math.pow(k,.75)} pointerEvents="none"/>}
 return <><div className="mapView">
  <svg ref={box} viewBox={[x-W/k/2,y-H/k/2,W/k,H/k].join(' ')} role="img" aria-label={'Map of leads in '+map.name+'. The same leads are in the list below.'} className={k>1?'grab':''}
   onClick={e=>{if(id(e))open(id(e))}} onPointerOver={e=>hover(id(e)||null)} onPointerLeave={()=>hover(null)}
   onPointerDown={e=>{if(k>1&&!id(e)){drag.current={x:e.clientX,y:e.clientY,v:view};e.currentTarget.setPointerCapture(e.pointerId)}}}
   onPointerMove={e=>{const d=drag.current;if(!d)return;const s=W/d.v.k/box.current.clientWidth;look(hold(d.v.k,d.v.x-(e.clientX-d.x)*s,d.v.y-(e.clientY-d.y)*s))}}
   onPointerUp={()=>{drag.current=null}} onPointerCancel={()=>{drag.current=null}}>
   <Ground map={map}/><Dots map={map} leads={shown} log={log} r={r} line={1.4/Math.pow(k,.75)}/>
   {Object.entries(towns[city]).map(([n,at])=>{const [a,b]=place(map,...at);return <text key={n} className="town" x={a} y={b-13/Math.pow(k,.7)} fontSize={19/Math.pow(k,.8)} textAnchor="middle">{n}</text>})}
   {tip&&tip!==chosen&&spot(tip,'')}{chosen&&spot(chosen,'on')}
  </svg>
  <div className="mapZoom"><button type="button" aria-label="Zoom in" title="Zoom in" onClick={()=>zoom(1.8)}><Plus/></button><button type="button" aria-label="Zoom out" title="Zoom out" disabled={k===1} onClick={()=>zoom(1/1.8)}><Minus/></button><button type="button" aria-label={'Show all of '+map.name} title={'Show all of '+map.name} onClick={()=>look({k:1,x:W/2,y:H/2})}><LocateFixed/></button></div>
 </div>
 <p className="mapTip">{tip?<><b>{tip.name}</b> {tip.area}. {stages.find(s=>s[0]===stageOf(log,tip))[1]}.</>:'Tap a dot to open it. Small dots have no mobile number.'}<small>© OpenStreetMap contributors</small></p></>
}

export function LeadMap({leads,log,picked,open,city,enter}){
 return <div className="leadMap"><div className="cityTabs" role="group" aria-label="Map area"><button type="button" aria-pressed={city==='all'} onClick={()=>enter('all')}>{city!=='all'&&<ArrowLeft/>}Both states</button>{Object.entries(cityNames).map(([k,n])=><button type="button" key={k} aria-pressed={city===k} onClick={()=>enter(k)}>{n}</button>)}</div>
  {city==='all'?<><StateMap {...{leads,log,enter}}/><p className="mapTip">Choose a city to open its map.<small>© OpenStreetMap contributors</small></p></>:<CityMap key={city} {...{city,leads,log,picked,open}}/>}</div>
}
