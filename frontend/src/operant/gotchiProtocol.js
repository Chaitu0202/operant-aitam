/* Text formats shared by the Gotchi link and voice control. No browser APIs that Node lacks, so it can be tested. */
export const operantApp='local.cooperant',faceApp='cheeko.go-botface'

const decode=s=>s==='-'?'':new TextDecoder().decode(Uint8Array.from(atob(s),c=>c.charCodeAt(0)))
/* The Gotchi's firmware takes start-up arguments as base64 text, each ending in a zero byte, 512 bytes at most. */
export function encodeArgs(values){
 const text=Object.entries(values).map(([k,v])=>'--'+k+'\0'+v+'\0').join('')
 return btoa(String.fromCharCode(...new TextEncoder().encode(text)))
}
/* Its built-in font is basic, so keep to plain characters. */
export const plain=(s,max=60)=>String(s).normalize('NFKD').replace(/[‘’]/g,"'").replace(/[“”]/g,'"').replace(/[–—·]/g,'-').replace(/[^\x20-\x7e]/g,'').replace(/\s+/g,' ').trim().slice(0,max)
export function parseReply(line){
 const m=/^MPX1 (\d+) (OK|ERROR) ?(.*)$/.exec(line.trim())
 return m&&{id:+m[1],ok:m[2]==='OK',body:m[3]}
}
export function parseStatus(body){
 const p=body.split(' ')
 return p[0]==='DEVICE_STATUS'?{firmware:decode(p[1]),board:decode(p[2]),app:p[5],front:p[6]==='foreground',wifi:p[16]==='1'}:null
}
export const parseApps=body=>body.split(' ').slice(6).map(x=>x.split(',')).filter(x=>x.length>3).map(x=>({id:x[0],name:decode(x[2]),version:x[6]||''}))
export function parseLog(body){
 const p=body.split(' ')
 if(p[0]!=='LOG_PAGE')return null
 return {session:p[1],next:p[2],more:p[4]==='1',app:p[5]==='1'?p[10]:null,text:p[5]==='1'?decode(p[11]||'-'):''}
}
/* Live signals to the Co-Operant app. The firmware only passes touches to a running app, so a signal is a
   touch with an ID no finger gets: down holds the kind and a number, each move holds two characters. */
export const faces=['sleep','idle','listen','think','speak','happy','work','smile','worry']
function signal(kind,amount=0,text=''){
 const op=(phase,x,y)=>({type:'touch',phase,id:913,x,y}),code=(s,i)=>(s.charCodeAt(i)||32)-32,ops=[op('down',kind*10+2,30+Math.min(80,amount)*2)]
 for(let i=0;i<text.length;i+=2)ops.push(op('move',code(text,i)*3,code(text,i+1)*2+20))
 return 'INPUT_SEQUENCE '+btoa(JSON.stringify([...ops,{...ops.at(-1),phase:'up'}]))
}
export const faceSignal=(face,waiting)=>signal(Math.max(0,faces.indexOf(face)),waiting)
export const lineSignals=text=>[...(text.match(/.{1,28}/g)||[' ']).map((part,i)=>signal(i?21:20,0,part)),signal(22)]
/* Its voice: touches made by gotchi-voice.cjs, each an ID and a position. Only "up" arrives complete and in order. */
export const voiceStart=[0x81800000,1],voiceStop=[0x81800000,0],voiceEnd=[0x81000000,0]
export function voiceSignals(touches){
 const out=[]
 for(let i=0;i<touches.length;i+=16)out.push('INPUT_SEQUENCE '+btoa(JSON.stringify(touches.slice(i,i+16).map(([id,at])=>({type:'touch',phase:'up',id,x:at%296,y:Math.floor(at/296)})))))
 return out
}
/* Version 0.3 of the Gotchi app is the first that can speak. */
export const canSpeak=apps=>{const [a,b]=(apps.find(a=>a.id===operantApp)?.version||'0.0').split('.').map(Number);return a>0||b>=3}
export const hasSpoken=text=>/(?:^|\s)OPERANT:said\s*$/.test(text.trim())
/* The Gotchi app writes one of these to its log when it is tapped. */
export const parseTap=text=>/(?:^|\s)OPERANT:(owner|cooperant|review|talk)\s*$/.exec(text.trim())?.[1]||null

/* Speech engines rarely spell Co-Operant right, so accept what they usually hear. */
const wake=/^.*?\b(?:co[- ]?(?:operants?|operand|operate|operator|founder)|cooperat(?:e|or|ion|ing)|cooperants?|operants?|operand)\b[\s,.:!-]*/i
export function spokenRequest(text){const m=wake.exec(text);return m?text.slice(m[0].length).trim():null}
export function understand(text){
 const t=text.trim().replace(/[.?!]+$/,'')
 if(!t)return {kind:'none'}
 if(/\b(?:switch|go|change|back)\b.*\bowner\b|^owner mode$/i.test(t))return {kind:'owner'}
 if(/\b(?:what|show|how many|anything)\b.*\b(?:waiting|approvals?|review)\b/i.test(t))return {kind:'review'}
 return {kind:'tasks',tasks:t.split(/\s*(?:;|,?\s*\band then\b|,\s*then\b|\balso\b)\s*/i).map(x=>x.trim()).filter(Boolean).slice(0,4)}
}
/* "Ask Growth to compare channels" names the employee; otherwise null and the caller picks by topic. */
export function named(text,employees){
 const low=text.toLowerCase(),e=employees.filter(e=>new RegExp('\\b'+e.name.toLowerCase().replace(/[^a-z0-9 ]/g,'.')+'\\b').test(low)).sort((a,b)=>b.name.length-a.name.length)[0]
 const m=e&&new RegExp('^(?:please )?(?:ask|tell|get|have)\\s+(?:the )?'+e.name.replace(/[^a-z0-9 ]/gi,'.')+'(?: agent| team)?\\s+(?:to )?(.+)$','i').exec(text)
 return e&&m?{e,text:m[1]}:null
}
