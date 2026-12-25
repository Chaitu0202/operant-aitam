import React,{useState,useEffect,useRef} from 'react'
import {Usb,X} from 'lucide-react'
export function Pet(){
 const [open,toggle]=useState(false),[status,set]=useState('Disconnected'),[busy,wait]=useState(false)
 const current=useRef(null)
 async function close(){
   const p=current.current
   current.current=null
   if(p)await p.close().catch(()=>{})
   set('Disconnected')
 }
 useEffect(()=>{const lost=e=>{if(e.target===current.current)close()};navigator.serial?.addEventListener('disconnect',lost);return ()=>navigator.serial?.removeEventListener('disconnect',lost)},[])
 async function connect(){
   wait(true)
   let p,reader,writer,timer
   try{
     p=await navigator.serial.requestPort({filters:[{usbVendorId:0x303a}]})
     await p.open({baudRate:115200})
     reader=p.readable.getReader()
     writer=p.writable.getWriter()
     const id=Date.now()%1000000+1
     await writer.write(new TextEncoder().encode('MPX1 '+id+' HELLO\n'))
     writer.releaseLock();writer=null
     timer=setTimeout(()=>reader?.cancel().catch(()=>{}),4500)
     const decoder=new TextDecoder()
     let buffer=''
     for(;;){
       const {done,value}=await reader.read()
       if(done)break
       buffer=(buffer+decoder.decode(value,{stream:true})).slice(-4096)
       if(buffer.includes('MPX1 '+id+' OK HELLO 1 ')){
         current.current=p;set('USB connected · MPX1 verified');return
       }
     }
     set('No compatible reply. Check the setup screen and USB port.')
   }catch(e){set(e.name==='NotFoundError'?'No device selected':'Could not open USB. Close other serial tools and retry.')}
   finally{clearTimeout(timer);writer?.releaseLock();reader?.releaseLock();if(p&&current.current!==p)await p.close().catch(()=>{});wait(false)}
 }
 return <><button className="petButton" aria-label="CGotchi eyes" onClick={()=>toggle(true)}><span className="eyes"><em/><em/></span>CGotchi</button>
 {open&&<div className="shade" onClick={()=>toggle(false)}><div className="panel petPanel" role="dialog" aria-label="CGotchi" onClick={e=>e.stopPropagation()}>
 <button className="close" aria-label="Close" onClick={()=>toggle(false)}><X/></button><h2>CGotchi</h2>
 <div className="eyeScreen"><span className="eyes"><em/><em/></span></div>
 <h3>Quiet eyes</h3><p>Dashboard preview only. No audio, microphone or alerts.</p>
 <p><strong>{busy?'Checking USB…':status}</strong></p>
 {navigator.serial?<button disabled={busy} className="cta" onClick={current.current?close:connect}><Usb size={16}/>{current.current?'Disconnect':'Connect via USB'}</button>:<p>For USB, open this dashboard in desktop Chrome or Edge.</p>}
 <p>Use the USB 5V/IN port with a data cable. This check only verifies the connection. It won’t install an app or change the device display.</p>
 </div></div>}</>
}
