import seed from '../../../backend/app/seed/employees.json'
import {seat} from '../features/operant/scene/cabins'
import scope from './sampleScope'

/* Demo workspace for Studio North.
   Every business, person, conversation and number here is fictional. */

export const studioTeams=['Strategy & Clients','Leads & Outreach','SEO & Local','Content & Social','Web & Automation','Ads & Reporting']
export const studioCaptions=['Accounts and proposals','Maps research and messages','Search and Google profile','Copy, design and video','Websites and workflows','Campaigns and numbers']

/* Listed by desk row, so position in the list decides the department. */
const people=[
 ['Account Director','Arrange a call with Northline and follow up the other two','Three websites sent on WhatsApp, one reply so far\n\n03:17 Northline Architects: northline.example. Replied: Will connect soon!\n03:21 Aster Interiors: aster.example. Seen, no reply yet\n03:23 Meridian Travels: meridian.example\n\nWaiting for: approval of each website and a decision on digital services.\nNext step: arrange a call with Northline. Follow up the other two once if there is no reply by Monday.'],
 ['Maps Lead Scout','Find Hyderabad businesses with good reviews and no website',''],
 ['SEO Audit','Check studionorth.example for problems that cost trust','What I found on studionorth.example\n\n1. The YouTube link opens a “not available” page. Remove it or create the channel.\n2. Three different logos are in use: the website, Instagram and LinkedIn. Pick one.\n3. The website gives Dwaraka Nagar and Rushikonda, 530001. Google Maps gives Sontyam, 530059. Use the same address in both.\n4. The website says “Established 2026” and “150+ deployed platforms”. Add named projects or lower the number.\n5. The logo file’s blue gradient is written in a way browsers ignore, so most of the mark shows black.\n\nStart with the YouTube link and the address. Both are quick.'],
 ['Copywriter','Write the first Instagram post about ₹2,999 websites','Caption\n\nYour customers check Google before they call.\nIf your listing has no website, they see a name, a number and a guess.\n\nWe build a mobile-first site with a WhatsApp button from ₹2,999. It takes 3 to 5 days and the code is yours.\n\nSend us “SITE” and we’ll show you a sample for your business.\n\nImage: a Maps listing on the left and a finished site on the right.'],
 ['Website Builder','Design and build the next three lead websites','Sample websites\n\nEach one uses the business name, category, area and Google rating. Everything else is sample text until the owner confirms it.\n\nReady: Forge Fitness, Crumb House, Indigo Clothing, Marigold Boutique, Pulse Fitness Zone, The Daybreak Gym, The Summit Fitness Gym.\nOn hold: Willow Boutique, because its listing has no phone number.'],
 ['Google Ads','Plan a small search test for “website under 3000”','Search test\n\nCampaign: website under 3000, Hyderabad and Visakhapatnam.\nAd groups: gyms, boutiques, bakeries.\nLanding page: one page per category with a matching sample site.\nLimit: agree a daily budget before anything goes live.'],
 ['Client Onboarding','Prepare the welcome checklist for new website clients','Welcome checklist\n\n1. Business name, logo and opening hours\n2. Five photos the client owns\n3. WhatsApp number for enquiries\n4. Domain name, or help choosing one\n5. One person who approves the final site'],
 ['Lead Qualifier','Score leads by reviews, rating and contact details','How I ordered the leads\n\nFirst: a phone number on the listing. Then the number of reviews. Then the rating.\n\nTop three: Crumb House with 494 reviews, Pulse Fitness Zone with 194 and Forge Fitness with 166.\nOn hold: Willow Boutique has no phone number listed.'],
 ['Google Profile','Improve Studio North’s own Google listing','Studio North on Google\n\nNow: rated 5.0 from 2 reviews, listed as a website designer. The cover photo is a street view image.\n\nTo do: add a logo and cover, list the three services with prices, and ask recent clients for a review.'],
 ['Graphic Design','Design a before-and-after template for posts','Template\n\nLeft half: a Maps listing with an empty website field.\nRight half: the sample site on a phone.\nFooter: Studio North logo and “From ₹2,999”.\nSizes: 1080 × 1350 for posts, 1080 × 1920 for stories.'],
 ['Web Developer','Fix the logo file and YouTube link on studionorth.example','Changes\n\n1. In favicon.svg, change stopColor to stop-color so the gradient shows.\n2. Remove the YouTube link until the channel exists.\n3. Match the address in the page data to the Google listing.'],
 ['Meta Ads','Prepare a local awareness ad for gym owners','Ad draft\n\nHeadline: Your gym has the reviews. Now give it a website.\nText: Class timings, fees and a WhatsApp button on one page. From ₹2,999, ready in 3 to 5 days.\nAudience: gym owners in Madhapur and Kondapur.\nBudget: needs your decision.'],
 ['Proposals & Pricing','Write a one-page digital services offer for Northline','Offer for Northline Architects\n\n1. Google profile: match the website, add project photos and ask clients for reviews. ₹999.\n2. Search: one page for each project type, such as convention centres and campuses. Price to agree.\n3. Social: two project stories a week from existing photos. Price to agree.'],
 ['WhatsApp Outreach','Send approved messages, one business at a time',''],
 ['Keyword Research','List searches a local business owner would type','Search list\n\nwebsite under 3000\nwebsite for gym in Hyderabad\nboutique website design Hyderabad\nbakery website with WhatsApp order\n\nThese are ideas to test. Check search volumes before choosing pages.'],
 ['Reels & Video','Script a 20-second reel showing a sample site','Reel, 20 seconds\n\n0–3s: “This bakery has 494 Google reviews.”\n3–7s: scroll the listing. “But no website.”\n7–15s: the sample site on a phone.\n15–20s: “We made this in a day. Want yours?”\n\nAsk the bakery before using its name.'],
 ['Speed & Quality','Check every sample site on a phone before it’s shown','Checklist for each sample\n\nReadable at 360 px wide\nWhatsApp button always in reach\nNo sideways scrolling\nName, area and rating match the listing\nMarked as a concept, not published'],
 ['Analytics','Report replies and approvals at the end of the month',''],
 ['Brand Strategy','Choose one Studio North logo for every profile','One logo\n\nThe website, Instagram and LinkedIn each show a different mark. Use the Instagram version everywhere, because it reads clearly with the name.\n\nThen update the website header, the LinkedIn picture and the Google listing.'],
 ['Email Outreach','Draft a follow-up email from hello@studionorth.example','Subject: Your website is ready to review\n\nHello,\n\nFollowing our WhatsApp message, the website is here: northline.example\n\nPlease tell us if it’s approved, or what you’d like changed.\n\nStudio North\nhello@studionorth.example'],
 ['Reviews & Reputation','Ask happy clients for a Google review','Message to clients\n\nThank you for working with us. If you’re happy with the result, would you leave a short Google review? It helps other small businesses find us.\n\nGoal: 10 reviews. Today: 2.'],
 ['Social Calendar','Plan two weeks of Instagram posts','Two weeks\n\nMon: before and after\nWed: one website tip\nFri: a client story, with permission\n\nToday the account has 2 posts and 3 followers, so consistency matters more than volume.'],
 ['Automation','Move new leads from Maps into the outreach list','Workflow\n\n1. Scout adds a business.\n2. Qualifier opens the listing and checks for a website.\n3. Website Builder makes a sample.\n4. Outreach writes a message.\n5. You approve it.\n\nNothing passes step 5 without you.'],
 ['Budget & Invoices','Price the open leads at current Studio North rates','Open leads\n\n8 businesses at ₹2,999 each comes to ₹23,992 if every one buys a website.\nEach Google profile adds ₹999.\n\nThis is a ceiling, not a forecast.']
]
const drafts=people.map(p=>p[2])
export const studioStaff=people.map(([name,task],i)=>({...seed[i%seed.length],id:'EMP-'+String(i+1).padStart(2,'0'),name,designation:name,department:studioTeams[i%6],currentTask:task,currentActivity:task,...seat(i),idx:i,status:'working'}))
export const who=name=>studioStaff.find(e=>e.name===name)

export const leads=[
 {id:'northline',name:'Northline Architects',kind:'Architecture firm',type:'architect',area:'Serilingampally',rating:4.7,reviews:22,client:true,sent:'03:17',reply:'Will connect soon!',replied:'03:50',host:'northline.example',
  message:'Hello Northline team, this is Studio North.\n\nYour new website is ready to review: northline.example\n\nIt shows ten projects, your services and a two-step quote form. We can also help with your Google profile, search and social media.\n\nCould you approve it, or tell us what to change?'},
 {id:'aster',name:'Aster Interiors',kind:'Interior design studio',type:'interiors',area:'Visakhapatnam',client:true,sent:'03:21',seen:true,host:'aster.example',
  message:'Hello Aster Interiors team, this is Studio North.\n\nWe’ve designed a website for you: aster.example\n\nIt has a project gallery, your services and a consultation button. We can also help with your Google profile, search and social media.\n\nCould you approve it, or tell us what to change?'},
 {id:'meridian',name:'Meridian Travels',kind:'Travel company',type:'travel',area:'Visakhapatnam',client:true,sent:'03:23',host:'meridian.example',
  message:'Hello Meridian Travels team, this is Studio North.\n\nWe’ve designed a website for you: meridian.example\n\nIt has a trip quote form, pages for Araku and Lambasingi, and a WhatsApp button. We can also help with your Google profile, search and social media.\n\nCould you approve it, or tell us what to change?'},
 {id:'forge',name:'Forge Fitness',kind:'Gym',type:'gym',area:'Madhapur',rating:4.9,reviews:166,ready:0},
 {id:'crumb',name:'Crumb House',kind:'Bakery',type:'bakery',area:'Secunderabad',rating:4.4,reviews:494,ready:0},
 {id:'indigo',name:'Indigo Clothing',kind:'Designer clothing',type:'boutique',area:'Banjara Hills',rating:5,reviews:57,ready:0},
 {id:'marigold',name:'Marigold Boutique',kind:'Boutique',type:'boutique',area:'Banjara Hills',rating:4.6,reviews:82,ready:0},
 {id:'s3',name:'Pulse Fitness Zone',kind:'Fitness centre',type:'gym',area:'Madhapur',rating:4.5,reviews:194,ready:3600,from:58},
 {id:'fire',name:'The Daybreak Gym',kind:'Gym',type:'gym',area:'Madhapur',rating:4.8,reviews:91,ready:7200,from:27},
 {id:'wild',name:'The Summit Fitness Gym',kind:'Gym',type:'gym',area:'Madhapur',rating:4.8,reviews:64,ready:10800,from:6},
 {id:'willow',name:'Willow Boutique',kind:'Women’s clothing',type:'boutique',area:'Banjara Hills',rating:4.5,reviews:45,noPhone:true}
].map(l=>({...l,message:l.message||'Hello '+l.name+' team, this is Studio North, a web studio in Visakhapatnam.\n\nYou’re rated '+l.rating.toFixed(1)+' from '+l.reviews+' Google reviews, but your listing has no website.\n\nWe made a one-page sample for you, with your '+({gym:'timings, membership enquiries',bakery:'cakes, order enquiries',boutique:'collections, appointments'})[l.type]+' and a WhatsApp button.\n\nWould you like to see it? Websites start at ₹2,999.'}))

const outreach='EMP-14',builder='EMP-05'
export const leadJob=l=>outreach+':msg-'+l.id
export function firstRecords(){
 const rec=Object.fromEntries(studioStaff.map(e=>[e.id,{jobs:[{id:'std',text:e.currentTask,done:false}]}]))
 const launch={[who('Maps Lead Scout').id]:[0,true],[builder]:[1],[outreach]:[2],[who('Analytics').id]:[3]}
 for(const [id,[n,done]] of Object.entries(launch))rec[id].jobs=[{id:'launch-'+n,text:rec[id].jobs[0].text,phase:studioLaunch.items[n].title,done:!!done}]
 rec[outreach].jobs.unshift(...leads.filter(l=>'ready' in l).map(l=>({id:'msg-'+l.id,phase:'Message to '+l.name,text:'Invite '+l.name+' to see its sample website.',done:false})))
 return rec
}
export const studioLaunch={channel:'Google Maps research, then WhatsApp',items:[
 {idx:1,title:'Week 1 · Find leads'},{idx:4,title:'Week 2 · Build samples'},{idx:13,title:'Week 3 · Outreach'},{idx:17,title:'Week 4 · Results'}]}
/* Work added after a workspace was saved still has to reach it. */
function withScope(records){
 if(!scope)return records
 const id=who(scope.agent).id,r=records[id]||{},jobs=(r.jobs||[]).filter(j=>j.id===scope.id||!String(j.id).startsWith('scope-'+scope.client))
 return jobs.some(j=>j.id===scope.id)?records:{...records,[id]:{...r,jobs:[{id:scope.id,phase:scope.title,text:scope.task,done:false},...jobs]}}
}
export const studioFiles=scope?{[scope.id]:{draft:scope.draft,final:scope.final,name:scope.title}}:{}
export const studioUser=saved=>({studio:true,preview:true,name:'Studio North',company:'Studio North',first:'Win five Hyderabad clients',brief:{idea:'Websites from ₹2,999, apps and Google profiles',buyer:'well-reviewed local businesses with no website',goal:'Win five Hyderabad clients'},launch:studioLaunch,records:firstRecords(),
 goals:[{title:'Win five Hyderabad clients',period:'30 days',n:0,total:4,team:1},{title:'Reach 10 Google reviews',period:'60 days',n:2,total:10,team:2},{title:'Use one logo on every profile',period:'2 weeks',n:0,total:3,team:0}],started:Date.now(),log:[],off:[],...saved,records:withScope(saved?.records||firstRecords()),client:Array.isArray(saved?.client)?saved.client:[]})

const scoutText='Eight businesses with no website on their Google listing\n\n'+leads.filter(l=>!l.client).map(l=>l.name+', '+l.area+': '+l.rating.toFixed(1)+' from '+l.reviews+' reviews').join('\n')+'\n\nRemoved after opening their listings: one gym, one boutique and one bakery. All three have a website.'
/* What each job shows before anyone touches it. `at` is seconds after the workspace opens. */
export function firstResult(id,job){
 if(id===outreach&&String(job.id).startsWith('msg-')){const l=leads.find(l=>'msg-'+l.id===job.id);return {at:l.ready,text:l.message}}
 if(scope&&job.id===scope.id)return {at:0,ready:scope.at,text:scope.text}
 if(job.id==='launch-0')return {at:0,text:scoutText}
 if(id===builder&&job.id==='launch-1')return {at:10805,span:14000,text:drafts[4]}
 if(job.id==='std'&&['SEO Audit','Copywriter'].some(n=>who(n).id===id))return {at:0,text:drafts[+id.slice(4)-1]}
 return null
}
export const draftFor=(id,job)=>(job.id==='std'&&drafts[+id.slice(4)-1])||'Outline\n\nTask: '+job.text+'\n\n1. Agree what a good result looks like.\n2. Collect the facts we already have about the client.\n3. Prepare a first version.\n4. Check it with you before anyone else sees it.\n\nThis is a starting outline to build on.'

/* Kinds: lead, demo, message, site, you */
export const history=[
 ['02:38','Maps Lead Scout','lead','Read Google Maps results for gyms, boutiques and bakeries in Hyderabad'],
 ['02:44','Lead Qualifier','lead','Shortlisted 30 listings that showed no website button'],
 ['02:49','Lead Qualifier','lead','Opened 11 listings one by one. Three had a website and were removed'],
 ['02:51','Lead Qualifier','lead','Confirmed eight leads with no website listed'],
 ['02:53','Website Builder','demo','Finished the sample site for Forge Fitness','forge'],
 ['02:56','Website Builder','demo','Finished the sample site for Crumb House','crumb'],
 ['02:58','SEO Audit','site','Found a broken YouTube link on studionorth.example'],
 ['03:01','Website Builder','demo','Finished samples for Indigo Clothing and Marigold Boutique','indigo'],
 ['03:06','WhatsApp Outreach','message','Prepared four messages for you to approve','forge'],
 ['03:11','Speed & Quality','site','Checked the Northline website on phone and desktop','northline'],
 ['03:14','Website Builder','demo','Started the website for Pulse Fitness Zone','s3'],
 ['03:17','WhatsApp Outreach','message','Sent the website to Northline Architects. Awaiting reply','northline'],
 ['03:19','Speed & Quality','site','Checked the Aster Interiors and Meridian Travels websites','aster'],
 ['03:21','WhatsApp Outreach','message','Sent the website to Aster Interiors. Awaiting reply','aster'],
 ['03:23','WhatsApp Outreach','message','Sent the website to Meridian Travels. Awaiting reply','meridian'],
 ['03:24','Automation','demo','Scheduled the next three lead websites for the next three hours','s3'],
 ['03:50','Northline Architects','message','Replied on WhatsApp: Will connect soon!','northline',1798150800000],
 ['09:29','WhatsApp Outreach','message','Aster Interiors has seen the message. No reply yet','aster',1798171191323]
].map(([time,agent,kind,text,lead,at=0])=>({time,agent,kind,text,lead,at}))
if(scope){
 const t=new Date(scope.at+19800000).toISOString().slice(11,16)
 history.push({time:t,agent:scope.agent,kind:'message',text:scope.event,lead:scope.client,at:scope.at})
 Object.assign(leads.find(l=>l.id===scope.client),{next:scope.next,news:scope.news})
 drafts[0]=drafts[0].replace('Replied: Will connect soon!','They '+scope.news+'.').replace('arrange a call with Northline.','send Northline the scope of work once you approve it.')
}
export const coming=[
 [8,'Website Builder','demo','Added the Google rating to the Pulse Fitness Zone website','s3'],
 [18,'Lead Qualifier','lead','Put Willow Boutique on hold. Its listing has no phone number','willow'],
 [32,'Copywriter','demo','Wrote the headline for The Daybreak Gym','fire'],
 [50,'Web Developer','site','Prepared the logo fix for studionorth.example'],
 [75,'Graphic Design','demo','Chose colours for The Summit Fitness Gym','wild'],
 [110,'Speed & Quality','demo','Checked the Pulse Fitness Zone layout at 360 px','s3'],
 [3600,'Website Builder','demo','Finished the website for Pulse Fitness Zone','s3'],
 [3602,'WhatsApp Outreach','message','Prepared the message to Pulse Fitness Zone for your approval','s3'],
 [7200,'Website Builder','demo','Finished the website for The Daybreak Gym','fire'],
 [7202,'WhatsApp Outreach','message','Prepared the message to The Daybreak Gym for your approval','fire'],
 [10800,'Website Builder','demo','Finished the website for The Summit Fitness Gym','wild'],
 [10802,'WhatsApp Outreach','message','Prepared the message to The Summit Fitness Gym for your approval','wild']
].map(([at,agent,kind,text,lead])=>({at,agent,kind,text,lead}))

export const systems=[
 {id:'site',name:'Website',account:'studionorth.example',state:'Connected',teams:[2,4,5],facts:['Live, with prices from ₹2,999','Sitemap and search data in place'],warn:'The YouTube link is broken'},
 {id:'mail',name:'Business email',account:'hello@studionorth.example',state:'Connected',teams:[0,1],facts:['Used for follow-ups and invoices','Every message needs your approval']},
 {id:'github',name:'GitHub',account:'studio-north',state:'Connected',teams:[4],facts:['Website code and samples'],warn:'The website links to an old account'},
 {id:'whatsapp',name:'WhatsApp',account:'Sample number',state:'Connected',teams:[0,1],facts:['Three messages sent, one reply','New messages wait for approval']},
 {id:'maps',name:'Google Maps',account:'Hyderabad search',state:'Connected',teams:[1,2],facts:['Eight confirmed leads','Studio North listing: 5.0 from 2 reviews'],warn:'The listing address differs from the website'},
 {id:'hosting',name:'Web hosting',account:'3 client websites',state:'Connected',teams:[4],facts:['Northline, Aster Interiors and Meridian Travels are live','Samples stay private until approved']},
 {id:'instagram',name:'Instagram',account:'@studionorth',state:'Connected',teams:[3],facts:['3 followers, 2 posts']},
 {id:'linkedin',name:'LinkedIn',account:'Studio North',state:'Not connected',teams:[3],facts:['Company page exists'],warn:'Uses a different logo'}
]
