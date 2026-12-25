import {useState,useEffect,useRef} from 'react'

async function call(path,data={}){
 const r=await fetch('/cofounder/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),signal:AbortSignal.timeout(45000)})
 const v=await r.json().catch(()=>({}))
 if(!r.ok)throw Object.assign(Error(v.error||'The AI connection isn’t available.'),{missing:!v.error})
 return v
}
/* state: checking, off, on, or restart when the running server is older than this page. */
export function useAI(enabled){
 const [view,show]=useState({state:'checking'}),[busy,wait]=useState(false),[error,fail]=useState(''),live=useRef(view);live.current=view
 const read=v=>show({state:v.connected?'on':'off',source:v.source,saved:v.saved})
 const check=()=>call('status').then(read).catch(e=>show({state:e.missing?'restart':'off'}))
 useEffect(()=>{if(enabled)check()},[enabled])
 async function change(path,data){
  wait(true);fail('')
  try{read(await call(path,data));return true}catch(e){fail(e.message);return false}finally{wait(false)}
 }
 return {...view,busy,error,check,ready:()=>live.current.state==='on',
  connect:data=>change('connect',data),disconnect:()=>change('disconnect'),
  async ask(data){try{const v=await call('ask',data);fail('');return v}catch(e){fail(e.message);throw e}}}
}
