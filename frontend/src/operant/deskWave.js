/* A sample outreach day. Every shop, number and message is fictional.
   Times are IST. `about` marks a time that is only roughly known. */
export const site='https://sambrani.example/'
export const at=t=>Date.parse('2026-12-25T'+t+':00+05:30')
const unknown='Area not known',visakha=[17.7215,83.3013]
/* [id, name, kind, area, number, sent, about, why] */
const rows=[
 ['lotus','Lotus Pooja Samagri','Online store','Visakhapatnam','910000010070','22:19','','Opening an online pooja store in Visakhapatnam.'],
 ['w-86','+91 00000 10059','WhatsApp contact',unknown,'910000010059','21:30'],
 ['w-52','+91 00000 10060','WhatsApp contact',unknown,'910000010060','21:30'],
 ['deepam','','','','','21:25','between 9:25 and 9:30 pm'],
 ['w-ganga','Ganga Pooja Store','Pooja shop','Hyderabad','910000010071','21:25','','May be the same shop as The Ganga Pooja Store in Begum Bazar.'],
 ['w-shanti','Om Shanti Store','Pooja shop',unknown,'910000010072','21:25'],
 ['w-65','+91 00000 10061','WhatsApp contact',unknown,'910000010061','21:14'],
 ['w-11','+91 00000 10062','WhatsApp contact',unknown,'910000010062','21:14'],
 ['w-62','+91 00000 10063','WhatsApp contact',unknown,'910000010063','21:13'],
 ['w-festival','Festival Corner','Festival supplies',unknown,'910000010073','21:12','between 9:12 and 9:13 pm'],
 ['w-shubham','Shubham Pooja Products','Pooja shop',unknown,'','21:12'],
 ['w-01','+91 00000 10064','WhatsApp contact',unknown,'910000010064','21:07'],
 ['w-17','+91 00000 10065','WhatsApp contact',unknown,'910000010065','21:07'],
 ['w-99','+91 00000 10066','WhatsApp contact',unknown,'910000010066','21:07'],
 ['w-67','+91 00000 10067','WhatsApp contact',unknown,'910000010067','21:06'],
 ['w-61','+91 00000 10068','WhatsApp contact',unknown,'910000010068','21:06'],
 ['w-49','+91 00000 10069','WhatsApp contact',unknown,'910000010069','21:06'],
 ['tulsi','','','','','22:29']
]
const shops={'Pooja shop':'Sells pooja items.','Festival supplies':'Sells festival supplies.'}
const opener={en:'Namaste. This is Suvarna Sambrani Cups. We messaged you on 25 December about our Sankranti offer. Would you like the details?',te:'నమస్తే. మేము సువర్ణ సాంబ్రాణి కప్పులు. డిసెంబర్ 25న మా సంక్రాంతి ఆఫర్ గురించి మెసేజ్ చేశాం. వివరాలు పంపమంటారా?'}
const confirm={en:'Namaste. Thank you for your order request. Please confirm that you need 50 packs of 30 cups, and send your delivery address in Visakhapatnam. We’ll then share the final amount and the payment QR.',te:'నమస్తే. మీ ఆర్డర్‌కు ధన్యవాదాలు. 30 కప్పుల ప్యాక్‌లు 50 కావాలని నిర్ధారించి, విశాఖపట్నంలోని మీ డెలివరీ అడ్రస్ పంపండి. తర్వాత మొత్తం ధర, పేమెంట్ QR పంపిస్తాం.'}
export const waveLeads=rows.filter(r=>r[1]).map(([id,name,kind,area,phone,,,why])=>({id,name,kind,area,city:id==='lotus'?'viz':id==='w-ganga'?'hyd':'',why:why||shops[kind]||'From your WhatsApp lead list.',...(phone?{phone,message:id==='lotus'?confirm:opener}:{noNumber:true}),...(id==='lotus'?{at:visakha}:{})}))
export const waveLog=Object.fromEntries(rows.map(([id,,,,,t])=>[id,id==='lotus'?{stage:'sample',at:at('22:34')}:{stage:'sent',at:at(t)}]))
export const waveIds=rows.map(r=>r[0])

const preview='నమస్కారం అండి! 🙏 మేము Sambrani…'
const chat=[
 ['22:19','us','నమస్కారం అండి! 🙏\n\nమేము Suvarna Sambrani Cups ని Retail & Wholesale ధరల్లో అందిస్తున్నాము.\n\nమీ బిజినెస్ కోసం ప్రత్యేకమైన ఆఫర్ ఉంది. మా పోస్టర్ ఒకసారి చూడండి అండి.\n\nమా products & offers గురించి మరిన్ని వివరాల కోసం ఈ website చూడండి:\n🌐 '+site+'\n\nఆసక్తి ఉంటే తప్పకుండా వివరాలు షేర్ చేస్తాము. 😊',true],
 ['22:34','them','Hi Its great connecting\nWe are creating a new Online Pooja Samagri Selling Platform at Vishakapatnam and about to named ad Lotus pooja samagri .\nHow much % You can give if we bought 100 packs of 99/- Boxes\nNeed quick repsonse!'],
 ['22:35','us','Hello Lotus Pooja Samagri! 😊\n\nWe’re glad you liked it! Just to clarify, the offer is actually 10% OFF. Thank you for your interest! 🙏'],
 ['22:35','them','Can we make it 20%'],
 ['22:36','us','Sorry, 15% wouldn’t be possible for us. The maximum discount we can offer is 10%. Hope you understand! 😊🙏'],
 ['22:37','them','How many days it takes to deliver Visakhapatnam?'],
 ['22:37','us','It takes 3-5 business days ,Anyhow we will treat in priorty basis'],
 ['22:38','them','Send me 50 samples in advance!\nWill order more later!\nPlease make it fast store opening soon!'],
 ['22:39','us','Thank you for ordering with us! 😊🙏\n\nWe’ll contact you within 24 hours to confirm your order and share the token advance details.\n\nThe token amount will be 30% (₹900).\n\nThank you for choosing Suvarna! 🌿'],
 ['22:40','them','Sure send me the Qr whenever you can and Send me as early as posible!'],
 ['22:41','us','Thank you for trusting us! 🙏😊\n\nWe assure you of an early delivery. Our finance team will reach out to you shortly regarding the token amount and payment details.\n\nThank you for choosing Suvarna! 🌿']
].map(([t,from,text,poster])=>({at:at(t),from,text,poster}))
/* Messages shown for a lead. Screenshots only show the first words, so those stay as a preview. */
export function threadOf(id){
 if(id==='lotus')return chat
 const r=rows.find(r=>r[0]===id);if(!r)return null
 const first={at:at(r[5]),from:'us',text:preview,poster:id!=='w-65',cut:true,when:r[6]}
 return id==='tulsi'?[{at:at('22:29'),from:'us',text:'Sorry for inconvenience',seen:true}]
  :id==='w-52'?[first,{at:first.at,from:'them',text:'Hi 😊 Thank you for messaging…',auto:true,cut:true}]:[first]
}
export const order={lead:'lotus',due:at('22:39')+86400000,rows:[['Asked about','100 packs of ₹99'],['Discount offered','10%, they asked for 20%'],['Wants first','50 samples'],['Token quoted','30%, ₹900'],['Payment','Waiting for your QR']],
 check:'Check the token first. ₹900 is 30% of ₹3,000, but 50 packs at 10% off come to ₹4,455.'}
export const delivered=[
 {id:'done-logo',idx:9,phase:'Suvarna logo',text:'Design the Suvarna wordmark for the website header.',note:'On the live website'},
 {id:'done-poster',idx:9,phase:'Sankranti offer poster',text:'Design the Sankranti offer poster with the three pack prices and the 10% wholesale offer.',note:'Sent on WhatsApp'},
 {id:'done-site',idx:4,phase:'Website design',text:'Design the Suvarna website: shop, story, wholesale and contact pages.',note:'Five pages'},
 {id:'done-deploy',idx:16,phase:'Website launch',text:'Build the Suvarna website and deploy it.',note:'Live since 10:17 pm, 25 Dec'}
]
const names=Object.fromEntries(rows.map(r=>[r[0],r[1]])),called={...names,deepam:'Deepam Pooja Samagri',tulsi:'Tulsi Online'}
const e=(t,agent,kind,text,lead)=>({at:at(t),agent,kind,text,lead})
export const waveEvents=[
 e('19:32','Customer Research','lead','Listed 1,592 shops and temples in Hyderabad, Visakhapatnam and Vijayawada'),
 e('19:44','Referrals','lead','Checked 345 public WhatsApp group links and shortlisted 20'),
 ...rows.filter(r=>!['lotus','tulsi'].includes(r[0])).reverse().map(r=>e(r[5],'Household Sales','message','Sent the Telugu message'+(r[0]==='w-65'?'':' and Sankranti poster')+' to '+called[r[0]]+(r[6]?', '+r[6]:''),r[0])),
 e('21:30','Customer Care','reply','Automatic reply from +91 00000 10060','w-52'),
 e('21:58','Website Design','work','Started the product images for the website'),
 e('22:03','Website Design','work','Finished the website images'),
 e('22:17','Website Development','work','Website live, with the Suvarna logo'),
 e('22:19','Household Sales','message','Sent the poster and website link to Lotus Pooja Samagri','lotus'),
 e('22:29','Customer Care','message','Wrote “Sorry for inconvenience” to Tulsi Online, who has seen it','tulsi'),
 e('22:34','Customer Care','reply','Lotus asked for a discount on 100 packs of ₹99','lotus'),
 e('22:35','Customer Care','message','Offered Lotus 10% off','lotus'),
 e('22:35','Customer Care','reply','Lotus asked for 20%','lotus'),
 e('22:36','Customer Care','message','Kept the discount at 10%','lotus'),
 e('22:37','Customer Care','message','Quoted 3 to 5 business days for delivery to Visakhapatnam','lotus'),
 e('22:38','Customer Care','reply','Lotus asked for 50 samples before a larger order','lotus'),
 e('22:39','Customer Care','message','Asked Lotus for a 30% token, ₹900','lotus'),
 e('22:40','Customer Care','reply','Lotus agreed and asked for the payment QR','lotus'),
 e('22:41','Customer Care','message','Told Lotus the payment details will follow','lotus')
]
export const systems=[
 {id:'whatsapp',name:'WhatsApp',account:'Sample number',state:'Connected',facts:['18 leads messaged on 25 Dec','Chats labelled Sambrani Leads'],teams:[1]},
 {id:'meta',name:'Meta Business Agent',account:'WhatsApp Business',state:'Active',facts:['For replies to customer messages'],teams:[1]},
 {id:'github',name:'GitHub',account:'sample-studio',state:'Connected',facts:['For website code'],teams:[4]},
 {id:'hosting',name:'Web hosting',account:'sample-studio',state:'Connected',facts:['sambrani.example is live'],teams:[4],url:site}
]
/* The outreach day opens for this account, and for any workspace whose company name contains “demo”. */
export const waveOwner='sample-owner'
/* Runs once. Anything the owner has already marked stays as it is. */
export function addWave(user){
 if(user.desk.wave)return
 const records={...user.records}
 for(const {idx,note,...job} of delivered){const id='EMP-'+String(idx+1).padStart(2,'0'),r=records[id]||{};records[id]={...r,jobs:[...(r.jobs||[]),{...job,done:true}]}}
 Object.assign(user,{records,desk:{...user.desk,wave:1,leads:{...waveLog,...user.desk.leads}}})
}