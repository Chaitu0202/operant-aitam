import {places,placeKinds} from './deskPlaces.js'
/* Fictional businesses with numbers that cannot be dialled. */
const kit='https://example.com/kit-centres'
const list=[
 ['kamalam','Kamalam Pooja Store','Kondapur','Pooja shop','Already sells sambrani cups, dhoop and loban. Open 9 AM to 9 PM.','910000010001','https://example.com/listing','We saw that you stock sambrani cups and dhoop.','మీ దగ్గర సాంబ్రాణి కప్పులు, ధూపం అమ్ముతారని చూశాం.'],
 ['meridian','Amrita Pooja Store','Ameerpet, Kukatpally, Secunderabad','Pooja shop','Three stores, wholesale and retail. Sells dhoop and agarbatti.','910000010002','https://example.com/listing','We saw that you sell dhoop and agarbatti across your three stores.','మీ మూడు స్టోర్లలో ధూపం, అగరబత్తి అమ్ముతారని చూశాం.'],
 ['collective','Bhoomi Organics','AS Rao Nagar, ECIL','Organic store','Runs the eco-friendly pooja kit with about 75 centres. One yes here can open many stores.','910000010003',kit,'Your eco-friendly Ganesh pooja kit reaches about 75 centres across Hyderabad, and we’d love to work with a few of them.','మీ పర్యావరణహిత గణేశ పూజా కిట్ హైదరాబాద్‌లో దాదాపు 75 సెంటర్లకు చేరుతోంది. వాటిలో కొన్నింటితో కలిసి పని చేయాలనుకుంటున్నాం.'],
 ['lead-03','Chandana Organics','Miyapur','Organic store','Collection centre for the eco-friendly pooja kit.','910000010004',kit,'We saw that you are a centre for the eco-friendly Ganesh pooja kit.','పర్యావరణహిత గణేశ పూజా కిట్‌కు మీరు సెంటర్ అని చూశాం.'],
 ['lead-04','Dhruva Natural Farms','Bachupally','Natural farm store','Collection centre for the eco-friendly pooja kit.','910000010005',kit,'We saw that you are a centre for the eco-friendly Ganesh pooja kit.','పర్యావరణహిత గణేశ పూజా కిట్‌కు మీరు సెంటర్ అని చూశాం.'],
 ['lead-05','Ekta Ayurveda','Nallagandla','Ayurveda centre','Collection centre for the eco-friendly pooja kit.','910000010006',kit,'We saw that you are a centre for the eco-friendly Ganesh pooja kit.','పర్యావరణహిత గణేశ పూజా కిట్‌కు మీరు సెంటర్ అని చూశాం.'],
 ['lead-06','Garuda Yoga','Serilingampally','Yoga centre','Collection centre for the eco-friendly pooja kit.','910000010007',kit,'We saw that you are a centre for the eco-friendly Ganesh pooja kit.','పర్యావరణహిత గణేశ పూజా కిట్‌కు మీరు సెంటర్ అని చూశాం.'],
 ['kphbstore','Harita Pooja Store','KPHB, Kukatpally','Pooja shop','Sells idols and pooja samagri. Takes enquiries on WhatsApp.','910000010008','https://example.com/listing','We came across your pooja store in KPHB.','KPHBలోని మీ పూజా స్టోర్ గురించి చూశాం.'],
 ['lead-08','Indira Pooja Services','Kukatpally','Pooja services','Books poojas and sells samagri kits, so cups could go in a kit.','910000010009','https://example.com/listing','We saw that you supply samagri kits with your poojas.','మీ పూజలతో పాటు సామగ్రి కిట్లు ఇస్తారని చూశాం.'],
 ['tulsi','Tulsi Online','Mangalhat, online','Online store','Online pooja store that takes messages on WhatsApp.','910000010010','https://example.com/listing','We came across your online pooja store.','మీ ఆన్‌లైన్ పూజా స్టోర్ చూశాం.'],
 ['lead-09','Jyoti Organics','Miyapur','Organic store','Sells desi cow products. The listing is old, so call first.','910000010011','https://example.com/listing','We saw that you sell desi cow and natural products.','మీరు దేశీ ఆవు ఉత్పత్తులు, సహజ ఉత్పత్తులు అమ్ముతారని చూశాం.'],
 ['weekendmarket','Kalpana Markets','Gated communities','Stall organiser','Runs weekend markets inside gated communities. A half stall was ₹5,000 on 25 Dec.','910000010012','https://example.com/listing','','']
]
export const cityNames={hyd:'Hyderabad',viz:'Visakhapatnam',vij:'Vijayawada'}
const messages=(id,name,en,te,city='hyd')=>['weekendmarket','stallbooker'].includes(id)?{
 en:'Namaste '+name+' team. We’re a new Hyderabad brand making cow dung sambrani cups for daily pooja. Which gated community markets do you have before Sankranti, and what does your smallest stall cost?',
 te:'నమస్తే. మేము రోజూ పూజ కోసం ఆవు పేడతో సాంబ్రాణి కప్పులు తయారు చేసే కొత్త హైదరాబాద్ బ్రాండ్. సంక్రాంతి లోపు గేటెడ్ కమ్యూనిటీల్లో మీ మార్కెట్లు ఎప్పుడు ఉన్నాయి? చిన్న స్టాల్‌కు ఎంత అవుతుంది?'}:{
 en:'Namaste '+name+' team. '+en+' We’re a new Hyderabad brand making cow dung sambrani cups for daily pooja. '+(city==='hyd'?'Could we bring you two sample cups this week? No order needed. Reply YES with a good time and we’ll bring them.':'Could we send you two sample cups? No order needed. Reply YES with your address and we’ll send them.'),
 te:'నమస్తే '+name+' గారు. '+te+' మేము రోజూ పూజ కోసం ఆవు పేడతో సాంబ్రాణి కప్పులు తయారు చేసే కొత్త హైదరాబాద్ బ్రాండ్. '+(city==='hyd'?'ఈ వారం మీకు రెండు శాంపిల్ కప్పులు ఇవ్వవచ్చా? ఆర్డర్ అవసరం లేదు. YES అని, వీలైన సమయం పంపండి. మేమే తీసుకొస్తాం.':'మీకు రెండు శాంపిల్ కప్పులు పంపవచ్చా? ఆర్డర్ అవసరం లేదు. YES అని, మీ అడ్రస్ పంపండి. మేము పంపిస్తాం.')}
const old='https://example.com/directory-2019',osm='https://www.openstreetmap.org/'
/* [id, name, area, kind, phone, source]. Numbers from `old` come from a 2019 directory. */
const more=[
 ['lead-11','Lahari Pooja Store','Begum Bazar','Pooja shop','910000010013','https://example.com/listing'],
 ['lead-12','Madhura Pooja Store','Kondapur','Pooja shop','910000010014','https://example.com/listing'],
 ['lead-13','Nandini Pooja Store','KPHB','Pooja shop','910000010015','https://example.com/listing'],
 ['lead-14','Omkara Pooja Store','Kukatpally','Pooja shop','910000010016','https://example.com/listing'],
 ['ganga','The Ganga Pooja Store','Begum Bazar','Pooja shop','910000010017',osm],
 ['lead-15','Pallavi Pooja Store','Kapra','Pooja shop','910000010018','https://example.com/listing'],
 ['lead-16','Rachana Goshala','Ramanthapur','Cow products','910000010019','https://example.com/listing'],
 ['lead-17','Sahaja Goshala','Kothapet','Cow products','910000010020','https://example.com/listing'],
 ['lead-18','Tarang Flowers','SR Nagar','Pooja flowers','910000010021','https://example.com/listing'],
 ['lead-19','Udaya Naturals','Miyapur','Kit centre','910000010022',kit],
 ['lead-20','Vasudha Hampers','Banjara Hills','Gift hampers','910000010023','https://example.com/listing'],
 ['lead-21','Yamini Hampers','Secunderabad','Gift hampers','910000010024','https://example.com/listing'],
 ['lead-22','Anvita Hampers','Uppal','Gift hampers','910000010025','https://example.com/listing'],
 ['lead-23','Bindu Ayurveda','KPHB','Ayurveda centre','910000010026','https://example.com/listing'],
 ['lead-24','Charita Goshala','Nizampet','Cow products','910000010027','https://example.com/listing'],
 ['stallbooker','Divya Markets','Gated communities','Stall organiser','910000010028','https://example.com/listing'],
 ['lead-26','Hamsa Goshala','Madinaguda','Cow products','910000010029',old],
 ['lead-27','Ishana Goshala','LB Nagar','Cow products','910000010030',old],
 ['lead-28','Kaveri Organics','Gachibowli','Organic store','910000010031',old],
 ['lead-29','Malhar Organics','Barkatpura','Organic store','910000010032',old],
 ['lead-30','Nirmala Organics','Banjara Hills','Organic store','910000010033',old],
 ['lead-31','Prerana Organics','Nagole','Organic store','910000010034',old],
 ['lead-32','Ruchira Organics','ECIL','Organic store','910000010035',old],
 ['lead-33','Sindhu Organics','RTC X Roads','Organic store','910000010036',old],
 ['lead-34','Tejas Organics','Secunderabad','Organic store','910000010037',old],
 ['lead-35','Usha Organics','Ranigunj','Organic store','910000010038',old],
 ['lead-36','Varuna Organics','Secunderabad','Organic store','910000010039',old],
 ['lead-37','Advaya Organics','Vanasthalipuram','Organic store','910000010040',old],
 ['lead-38','Bhargavi Organics','Vanasthalipuram','Organic store','910000010041',old],
 ['lead-39','Chitra Organics','Vanasthalipuram','Organic store','910000010042',old],
 ['lead-40','Darpan Organics','Kukatpally','Organic store','910000010043',old],
 ['lead-41','Gomati Organics','Santhosh Nagar','Organic store','910000010044',old],
 ['lead-42','Hemanta Organics','Mansoorabad','Organic store','910000010045',old],
 ['lead-43','Ira Organics','New Boiguda','Organic store','910000010046',old],
 ['lead-44','Kusuma Organics','Chikkadpally','Organic store','910000010047',old],
 ['lead-45','Lekha Organics','Alkapuri','Organic store','910000010048',old],
 ['lead-46','Mitra Organics','Kachiguda','Organic store','910000010049',old],
 ['lead-47','Navya Pooja Store','MVP Colony','Pooja shop','910000010050','https://example.com/listing','viz'],
 ['lead-48','Ojas Pooja Store','Dwaraka Nagar','Pooja shop','910000010051','https://example.com/listing','viz'],
 ['lead-49','Pavani Pooja Store','Akkayyapalem','Pooja shop','910000010052','https://example.com/listing','viz'],
 ['deepam','Deepam Pooja Samagri','Allipuram','Pooja shop','910000010053','https://example.com/listing','viz'],
 ['lead-50','Rasika Goshala','Rushikonda','Cow products','910000010054','https://example.com/listing','viz'],
 ['lead-51','Samyukta Organics','Pedda Waltair','Organic store','910000010055','https://example.com/listing','viz'],
 ['lead-52','Tapasya Organics','Seethammadhara','Organic store','910000010056',old,'viz'],
 ['lead-53','Urvi Organics','Bhavanipuram','Organic store','910000010057','https://example.com/listing','vij'],
 ['lead-54','Vihana Organics','Vijayawada','Organic store','910000010058',old,'vij']
]
/* No number listed. Visit them instead. */
const visit={'Kit centre':`Aroha Naturals|Bachupally
Brinda Naturals|KPHB
Chaya Naturals|Nizampet
Disha Naturals|Chintal
Gauri Naturals|Pragathi Nagar
Hridaya Naturals|Gajularamaram
Inchara Naturals|Moosapet
Keya Naturals|Manikonda
Lavanya Naturals|Kondapur
Medha Naturals|Kokapet
Nilima Naturals|Moti Nagar
Parijat Naturals|Somajiguda
Roopa Naturals|Yousufguda
Shreya Naturals|Attapur
Trupti Naturals|Manikonda
Vanya Naturals|Mansoorabad
Akanksha Naturals|Gachibowli
Bela Naturals|Banjara Hills
Chirag Naturals|Khajaguda
Deepti Naturals|RTC X Roads
Gagana Naturals|Amberpet
Harsha Naturals|Bagh Lingampally
Ila Naturals|Nacharam
Kirana Naturals|Uppal
Lipi Naturals|Habsiguda
Manasa Naturals|Boduppal
Netra Naturals|Nagole
Pooja Naturals|Karmanghat
Rekha Naturals|Meerpet
Smera Naturals|Champapet
Tanvi Naturals|Vanasthalipuram
Vibha Naturals|Dilsukhnagar
Asmita Naturals|Almasguda
Barkha Naturals|Chaitanyapuri
Chetana Naturals|Saidabad
Dhara Naturals|Moula Ali
Grishma Naturals|Malkajgiri
Hiral Naturals|Alwal
Isha Naturals|Kothapet
Kshama Naturals|Kompally
Lata Naturals|Kavadiguda
Mahi Naturals|East Marredpally`,
 'Pooja shop':`Nupur Pooja Store|Dilsukhnagar
Pranav Pooja Store|Vanasthalipuram|17.3305|78.5766
Riddhi Pooja Store|Vanasthalipuram|17.3302|78.5770
Suhani Pooja Store|Gudimalkapur|17.3865|78.4400`,
 'Ayurveda store':`Amrita Ayurveda Store|KPHB|17.4978|78.3913
Bhoomi Ayurveda Store|Mehdipatnam|17.3926|78.4420`}
/* Locality centres. Several leads in one place are spread around it so each dot can be tapped. */
export const areas={Kondapur:[17.459,78.373],Ameerpet:[17.438,78.448],ECIL:[17.473,78.57],Miyapur:[17.498,78.357],Bachupally:[17.541,78.364],Nallagandla:[17.477,78.306],Serilingampally:[17.484,78.322],KPHB:[17.492,78.392],Kukatpally:[17.493,78.405],Mangalhat:[17.379,78.46],'Begum Bazar':[17.3765,78.4664],Kapra:[17.485,78.561],Ramanthapur:[17.392,78.536],Kothapet:[17.368,78.545],Nizampet:[17.515,78.382],Gachibowli:[17.444,78.352],Madinaguda:[17.492,78.342],'LB Nagar':[17.35,78.551],Vanasthalipuram:[17.33,78.568],'Banjara Hills':[17.418,78.44],Uppal:[17.403,78.561],Secunderabad:[17.44,78.498],Chintal:[17.503,78.451],'Pragathi Nagar':[17.52,78.397],Moosapet:[17.469,78.421],'Moti Nagar':[17.451,78.422],Somajiguda:[17.426,78.459],Yousufguda:[17.439,78.428],Attapur:[17.367,78.431],Manikonda:[17.404,78.377],Kokapet:[17.395,78.337],'RTC X Roads':[17.406,78.497],Amberpet:[17.391,78.516],'Bagh Lingampally':[17.397,78.498],Nacharam:[17.428,78.553],Habsiguda:[17.415,78.543],Boduppal:[17.42,78.583],Nagole:[17.378,78.56],Karmanghat:[17.341,78.533],Mansoorabad:[17.354,78.565],Meerpet:[17.318,78.524],Dilsukhnagar:[17.369,78.526],Champapet:[17.345,78.517],Almasguda:[17.308,78.533],Chaitanyapuri:[17.373,78.536],Saidabad:[17.36,78.515],'Moula Ali':[17.441,78.551],Malkajgiri:[17.448,78.529],Alwal:[17.502,78.509],Kompally:[17.535,78.486],Kavadiguda:[17.423,78.492],'East Marredpally':[17.447,78.511],Gajularamaram:[17.527,78.42],Khajaguda:[17.417,78.366],Barkatpura:[17.391,78.497],'Santhosh Nagar':[17.349,78.509],Kachiguda:[17.389,78.5],Chikkadpally:[17.402,78.494],Alkapuri:[17.366,78.557],'New Boiguda':[17.425,78.502],Ranigunj:[17.433,78.487],'SR Nagar':[17.441,78.443],Mehdipatnam:[17.394,78.434],'MVP Colony':[17.742,83.336],'Dwaraka Nagar':[17.729,83.309],Akkayyapalem:[17.738,83.299],Allipuram:[17.719,83.295],Rushikonda:[17.793,83.385],'Pedda Waltair':[17.731,83.333],Seethammadhara:[17.743,83.306],Bhavanipuram:[16.526,80.593],Vijayawada:[16.511,80.628]}
const hooks={'Pooja shop':a=>['We came across your pooja store in '+a+'.',a+'లోని మీ పూజా స్టోర్ గురించి చూశాం.'],'Cow products':()=>['We saw that you work with desi cow products.','మీరు దేశీ ఆవు ఉత్పత్తులతో పని చేస్తారని చూశాం.'],'Organic store':a=>['We came across your natural products store in '+a+'.',a+'లోని మీ సహజ ఉత్పత్తుల స్టోర్ గురించి చూశాం.'],'Ayurveda centre':a=>['We came across your ayurveda centre in '+a+'.',a+'లోని మీ ఆయుర్వేద కేంద్రం గురించి చూశాం.'],'Gift hampers':()=>['We saw that you make gift hampers, and our cups could suit pooja return gifts.','మీరు గిఫ్ట్ హ్యాంపర్లు చేస్తారని చూశాం. పూజా రిటర్న్ గిఫ్ట్‌లకు మా కప్పులు బాగుంటాయి.'],'Pooja flowers':()=>['We saw that you deliver pooja flowers, and our cups could go with those orders.','మీరు పూజ పువ్వులు డెలివరీ చేస్తారని చూశాం. వాటితో పాటు మా కప్పులు కూడా ఇవ్వవచ్చు.'],'Kit centre':()=>['We saw that you are a centre for the eco-friendly Ganesh pooja kit.','పర్యావరణహిత గణేశ పూజా కిట్‌కు మీరు సెంటర్ అని చూశాం.'],'Stall organiser':()=>['',''],
 'Kirana store':a=>['We came across your store in '+a+'. Sambrani cups could sit next to your agarbatti.',a+'లోని మీ షాప్ గురించి చూశాం. మీ అగరబత్తి పక్కన సాంబ్రాణి కప్పులు పెట్టవచ్చు.'],Temple:()=>['We’d love to offer our cups for your daily dhoop.','మీ నిత్య ధూపం కోసం మా కప్పులు అందించాలనుకుంటున్నాం.'],'Flower shop':()=>['Your customers buy flowers for pooja, and our cups could go with them.','మీ దగ్గర పూజకు పువ్వులు కొనేవారికి మా కప్పులు కూడా ఉపయోగపడతాయి.'],'Khadi store':a=>['We came across your khadi store in '+a+'.',a+'లోని మీ ఖాదీ స్టోర్ గురించి చూశాం.']}
hooks.Supermarket=hooks['Kirana store'];hooks['Gift shop']=hooks['Gift hampers'];hooks['Ayurveda store']=hooks['Organic store']
hooks['Gift shop']=a=>['We came across your gift shop in '+a+'. Our cups could suit pooja return gifts.',a+'లోని మీ గిఫ్ట్ షాప్ గురించి చూశాం. పూజా రిటర్న్ గిఫ్ట్‌లకు మా కప్పులు బాగుంటాయి.']
const whys={'Pooja shop':'Sells pooja items over the counter.','Cow products':'Already sells desi cow products.','Organic store':'Its customers look for natural products.','Ayurveda centre':'Its visitors prefer traditional products.','Gift hampers':'Could add cups to pooja return gifts.','Pooja flowers':'Delivers to homes that do daily pooja.','Kit centre':'Hands out the eco-friendly Ganesh pooja kit.','Stall organiser':'Sells stalls at Hyderabad flea markets and gated communities.','Ayurveda store':'Its customers prefer traditional products.','Kirana store':'Families buy daily pooja items here.',Supermarket:'Could stock cups in the pooja aisle.',Temple:'May use dhoop daily, and devotees nearby may buy cups.','Flower shop':'Its customers may buy flowers for pooja.','Gift shop':'Could add cups to pooja return gifts.','Khadi store':'Its customers like natural, Indian-made products.'}
const spot={kamalam:'Kondapur',meridian:'Ameerpet',collective:'ECIL',kphbstore:'KPHB',tulsi:'Mangalhat'}
const mapped=Object.entries(places).flatMap(([city,rows])=>rows.split('\n').map(r=>{const [k,name,area,lat,lon,mobile,osmId]=r.split('|'),kind=placeKinds[k],phone=mobile&&'91'+mobile
 return {id:osmId,city,name,area,kind,why:whys[kind],pin:true,at:[+lat,+lon],source:'https://www.openstreetmap.org/'+({n:'node',w:'way',r:'relation'})[osmId[0]]+'/'+osmId.slice(1),...(phone&&{phone,message:messages(osmId,name,...hooks[kind](area),city)})}}))
const all=[...list.map(([id,name,area,kind,why,phone,source,en,te])=>({id,name,area,kind,why,phone,source,message:messages(id,name,en,te)})),
 ...more.map(([id,name,area,kind,phone,source,city])=>({id,city,name,area,kind,why:whys[kind],phone,source,older:source===old,message:messages(id,name,...hooks[kind](area),city)})),
 ...Object.entries(visit).flatMap(([kind,rows])=>rows.split('\n').map(r=>{const [name,area,lat,lon]=r.split('|');return {id:'v-'+(name+'-'+area).toLowerCase().replace(/[^a-z]+/g,'-'),name,area,kind,why:whys[kind],source:kind==='Kit centre'?kit:lat?osm:'https://example.com/shops',at:lat&&[+lat,+lon]}})),...mapped].map(l=>({...l,city:l.city||'hyd'})).sort((a,b)=>!!b.phone-!!a.phone)
const used={}
export const deskLeads=all.map(l=>{
 const area=spot[l.id]||l.area,at=l.at||areas[area];if(!at)return l
 const n=l.at?0:used[area]=(used[area]??-1)+1,turn=n*2.4,away=n?.0028*Math.sqrt(n)+.0012:0
 return {...l,at:[at[0]+away*Math.sin(turn),at[1]+away*Math.cos(turn)]}})
export const homePost={
 en:'What do you use for daily pooja: agarbatti, dhoop or sambrani cups? We’re a new Hyderabad brand making cow dung sambrani cups and want honest opinions. Comment SAMPLE and your area, and we’ll message the first 10 people about a free 2-cup sample.',
 te:'రోజూ పూజకి మీరు ఏం వాడతారు: అగరబత్తి, ధూపం, లేక సాంబ్రాణి కప్పులా? మేము ఆవు పేడతో సాంబ్రాణి కప్పులు తయారు చేస్తున్న కొత్త హైదరాబాద్ బ్రాండ్. మీ అభిప్రాయం కావాలి. SAMPLE అని, మీ ఏరియా పేరు కామెంట్ చేయండి. మొదటి 10 మందికి 2 కప్పుల ఉచిత శాంపిల్ గురించి మెసేజ్ చేస్తాం.'}
export const replies=facts=>[
 ['They ask the price',facts.pack?'Our starter pack is '+facts.pack+'. For shops, tell us how many packs you’d like to try and we’ll share a trade price.':null],
 ['They ask if it’s organic',facts.proof&&!/^(no|none|not)\b/i.test(facts.proof)?'Here’s what we have: '+facts.proof+'. We can send you a copy of the certificate.':'The cup is made from cow dung. We don’t have an organic certificate yet, so we don’t claim it. We can share the full ingredient list.'],
 ['They say yes to a sample','Thank you! What’s a good time tomorrow, and who should we ask for at the store?'],
 ['They say not now','No problem, thank you for replying. May we check with you once before Sankranti?']]
export const stages=[['new','Not contacted'],['sent','Contacted'],['sample','Interested'],['no','Not interested']]
export const stageOf=(log,l)=>{const s=log[l.id]?.stage||'new';return s==='replied'?'sample':s}
export const waitLimit=3600000
/* Sorts a pasted reply. Returns null when it isn't clear, so the owner decides. */
export function readReply(text){
 const s=' '+text.toLowerCase().replace(/[’']/g,'').replace(/[.,!?;:\n]/g,' ')+' '
 if(/not interested|no thanks|no thank you|dont need|do not need|dont want|not required|no need|stop messaging|వద్దు|అవసరం లేదు|ఆసక్తి లేదు/.test(s)||/^\s*(no|nope)\s*$/.test(s))return {stage:'no',reply:3}
 if(/ price| rate|cost|how much|mrp|margin|ధర|ఎంత|రేటు/.test(s))return {stage:'sample',reply:0}
 if(/organic|certificate|ingredient|chemical|సర్టిఫికెట్/.test(s))return {stage:'sample',reply:1}
 if(/ yes | ok | okay | sure | send | bring | come | interested | sample |అవును|సరే|పంపండి|తీసుకురండి|రండి/.test(s))return {stage:'sample',reply:2}
 return null
}
