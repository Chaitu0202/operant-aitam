export const departments=['Marketing','Sales','Growth','Creative','Technology','Finance & Ops']
export const cabins=departments.map((name,i)=>({
 name, side:i%2===0?1:-1, z:(Math.floor(i/2)-1)*7.8,
 color:['#405774','#886b42','#356155','#754962','#384b64','#5b6150'][i],
 caption:['Campaigns and content','Client acquisition','Search and research','Design and production','Product engineering','Planning and controls'][i]
}))
const standard=cabins.map(({name,caption})=>({name,caption}))
/** Signs are painted when the office is built, so name the rooms before opening it. */
export function nameCabins(names?:string[],captions?:string[]){
 cabins.forEach((c,i)=>{c.name=names?.[i]??standard[i].name;c.caption=captions?.[i]??standard[i].caption})
}
export function seat(i:number){
 const {side,z}=cabins[i%6]
 // A fourth person sits nearer the door, beside the walkway.
 if(i>=18)return {deskPosition:[side*9.5,0,z-2.35],deskRotation:side*Math.PI/2}
 const row=Math.floor(i/6)-1
 return {deskPosition:[side*(row===0?12.85:11.65),0,z+2.27*row],deskRotation:side*Math.PI/2+row*side*.35}
}
