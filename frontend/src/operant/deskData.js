/* Workspaces shaped around one client's brief. The first time a matching account opens, its team,
   brief, goals and tasks are set up once. Finished drafts and anything the owner added are kept. */

import {deskLeads} from './deskLeads.js'
import {addWave,waveEvents,waveLeads,waveLog,waveOwner,systems} from './deskWave.js'

const sambrani={
 leads:deskLeads,
 id:'sambrani',
 match:/sambrani/i,
 tagline:'Cow dung sambrani cups for daily pooja at home, in Hyderabad.',
 brief:{idea:'Sambrani cups made from cow dung, for daily pooja at home',buyer:'Households in Hyderabad that do pooja at home'},
 teams:['Brand & Festivals','Sales & Customers','Research & Reach','Design & Creative','Website & Product','Costs & Supply'],
 captions:['Claims, content and occasions','Orders, follow-up and results','Interviews, referrals and search','Logo, label and video','Website, burn tests and orders','Price, batches and delivery'],
 /* Same order as the standard roles, because the drafting service picks its specialist by position. */
 staff:[
  ['Festival Campaigns','Plan a small Sankranti offer'],['Household Sales','Reach the first 20 homes'],['Referrals','Plan a refer-a-neighbour offer'],
  ['Offer & Copy','Write the one-page pitch'],['Website Design','Improve the order page'],['Pricing','Settle one starter price'],
  ['Pooja Content','Write burning and care tips'],['Customer Care','Write the WhatsApp order script'],['Google & Marketplaces','List what a marketplace listing needs'],
  ['Logo & Packaging Design','Write the label for a 12-cup box'],['Product Testing','Set up the burn test'],['Production & Delivery','Plan the first batch'],
  ['Brand & Claims','Check every claim before it’s printed'],['Sales Tracking','Set up a simple order log'],['Customer Research','Prepare the first interviews'],
  ['Product Video','Script a 20-second lighting video'],['Website Development','Keep the website running on the web host'],['Budget','List the costs of a first batch']],
 examples:['Write a reply to a price question','Plan a tasting stall at an apartment','Check the wording on our label'],
 route:[[/price|cost|margin/i,5],[/claim|organic|wording/i,12],[/label|pack|box|logo|poster/i,9],[/deploy|hosting|website/i,16],[/burn|smoke|test/i,10],[/batch|stock|deliver/i,11],[/interview|research|survey/i,14],[/whatsapp|reply|order|complain/i,7],[/festival|sankranti|ugadi/i,0],[/video|reel/i,15],[/home|customer|sell|stall|apartment/i,1]],
 plan:[
  'Decide who to interview first among Hyderabad households that do pooja at home. Draft five questions about what they use today.',
  'Write a one-page pitch for cow dung sambrani cups. Propose a small paid starter pack with one clear outcome.',
  'Shortlist 20 prospects and draft a personal invitation. Ask for a 15-minute call.',
  'Make 10 offers and aim for 2 paying customers. Review the results before doing more.'],
 goals:[{title:'Win 2 paying customers',period:'30 days',n:0,total:2,team:1},{title:'Interview 10 households',period:'2 weeks',n:0,total:10,team:2},{title:'Pass 10 burn tests',period:'2 weeks',n:0,total:10,team:4}],
 jobs:[
  ['price',5,'One starter price','Compare a 12-cup pack at ₹99, ₹129 and ₹149. A similar cow dung pack sells at ₹99 on BigBasket. Show the margin as a formula and use our cost per cup if it is in the brief. Recommend one price to replace two earlier ideas: a ₹299 kit and a ₹99 pack of 6.'],
  ['claims',12,'Claims to prove','Review these claims: organic, natural, chemical-free, purifies the air. For each, say what proof we would need and suggest plain wording we can use without it. Make no health claims. List what a lawyer should confirm.'],
  ['homes',1,'Outreach to homes','Rework our outreach for households, not shops. Suggest ways to meet 20 homes through apartment groups, temple volunteers and people we know. Draft one short WhatsApp invitation in English and one in Telugu. Leave the price blank.'],
  ['label',9,'Label for a 12-cup box','Write the label text for a 12-cup box: product name, net quantity, MRP including taxes, maker’s name and address, month and year of packing, customer care contact, how to burn it safely and a ventilation warning. Leave a marked blank for every missing fact.'],
  ['burn',10,'Burn test sheet','Write a test sheet for 10 cups: time to light, burn time, smoke, scent, ash, and whether the cup cracks or tips over. Suggest a pass mark for each and leave space to record results. Do not invent results.'],
  ['batch',11,'First batch of 50 packs','Make a checklist for a first batch of 50 packs, from mixing and drying to packing and delivery in Hyderabad. Mark each step that needs a number from the founder.'],
  ['order',7,'WhatsApp order script','Write a WhatsApp order script: greeting, pack and price, delivery area, payment, confirmation, and a check-in after 7 days that asks how the cups burned. Leave the price blank.'],
  ['festival',0,'Sankranti offer','Plan a small offer for Sankranti in mid-January for Hyderabad homes. Use direct outreach only, with no paid ads and no health claims. Give a day-by-day list and say what must be ready before we start.']
 ].map(([id,idx,phase,text])=>({id:'desk-'+id,idx,phase,text})),
 facts:[
  ['cost','Cost to make one cup','₹3.50'],
  ['pack','Pack size and price you have in mind','12 cups for ₹129'],
  ['stock','Packs ready now, and how many you can make a week','20 ready, 50 a week'],
  ['area','Where you can deliver first','Kukatpally and Miyapur'],
  ['recipe','What’s in each cup','Cow dung, sambrani resin, ghee'],
  ['proof','Proof you have for “organic”','A certificate, a test report, or none yet']],
 findings:[
  ['Two prices are in play','One draft offers a ₹299 kit, another a ₹99 pack of 6. Similar cups sell at about ₹99 for 12, so pick one price before anyone hears an offer.','price'],
  ['The outreach drifted to shops','Your brief names people at home. The first shortlist is mostly shops and studios, who buy at wholesale prices you haven’t set.','homes'],
  ['“Organic” needs proof','India’s 2024 rules on environmental claims ask for evidence behind words like organic and natural. The pitch also promises cleaner air, which smoke can’t support.','claims'],
  ['Hyderabad is too wide to start','Choose two or three neighbourhoods you can deliver to yourself. Repeat orders matter more than reach this month.','batch'],
  ['Sankranti falls in mid-January','It’s a natural first occasion, but only if a tested batch and a label are ready by early January.','festival']],
 prices:{title:'Price per cup',rows:[['IndiaMART, lowest found',2.9],['BigBasket, 12 for ₹99',8.3],['Gomya, 12 for ₹120',10],['Our draft, 6 for ₹99',16.5],['Our draft, ₹299 kit',24.9]],
  note:'Listings seen on 25 Dec 2026. The ₹299 kit also includes a stand and an oil.'}
}
const clients=[sambrani]
const ran={...sambrani,leads:[...waveLeads,...deskLeads],events:waveEvents,waveLog,systems}

const find=user=>user?.desk?.id?clients.find(c=>c.id===user.desk.id):clients.find(c=>c.match.test((user?.company||'')+' '+(user?.brief?.idea||'')))
const code=i=>'EMP-'+String(i+1).padStart(2,'0')
export function openDesk(user){
 if(!user||user.preview||!user.launch||!user.records)return null
 const c=find(user);if(!c)return null
 if(!user.desk){
  const records={...user.records}
  for(const [id,r] of Object.entries(records))records[id]={...r,jobs:(r.jobs||[]).map(j=>{const n=/^launch-(\d)$/.exec(j.id)?.[1];return n&&c.plan[n]?{...j,text:c.plan[n]}:j})}
  for(const {idx,...job} of c.jobs){const id=code(idx),r=records[id]||{};records[id]={...r,jobs:[...(r.jobs||[]),{...job,done:false}]}}
  Object.assign(user,{records,desk:{id:c.id,facts:{},written:{idea:user.brief.idea,buyer:user.brief.buyer}},brief:{...user.brief,...c.brief},
   launch:{...user.launch,items:user.launch.items.map((x,i)=>({...x,text:c.plan[i]||x.text}))},goals:[...(user.goals||[]),...c.goals]})
 }
 if(c!==sambrani||user.id!==waveOwner&&!/\bdemo\b/i.test(user.company||''))return c
 addWave(user);return ran
}
/* Reads “30 cups for ₹99” and a cost per cup, and says so when a pack sells below what it costs to make. */
export function lossWarning(facts){
 const cost=parseFloat(String(facts.cost||'').replace(/[^\d.]/g,'')),pack=String(facts.pack||'').match(/(\d+)\s*cups?\D*(\d+(?:\.\d+)?)/i)
 if(!cost||!pack)return null
 const make=Math.round(cost*pack[1]*100)/100,price=+pack[2]
 return make<price?null:'At ₹'+cost+' a cup, '+pack[1]+' cups cost ₹'+make+' to make and sell for ₹'+price+'. '+(make===price?'You make nothing':'You lose ₹'+Math.round((make-price)*100)/100+' on every pack')+' before packing and delivery.'
}
export const deskStaff=(c,base)=>base.map((e,i)=>({...e,name:c.staff[i][0],designation:c.staff[i][0],department:c.teams[i%6],currentTask:c.staff[i][1],currentActivity:c.staff[i][1]}))
/* What the owner has confirmed goes into the brief, so every new draft uses it. */
export const confirmed=(c,facts)=>c.facts.filter(([k])=>facts[k]?.trim()).map(([k,label])=>label+': '+facts[k].trim()).join('. ')||null
