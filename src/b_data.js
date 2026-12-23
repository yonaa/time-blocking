<script>
'use strict';
/* ================= helpers ================= */
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const TODAY='2026-12-12';
const D=s=>new Date(s+'T00:00:00Z'),ds=d=>d.toISOString().slice(0,10);
const addD=(s,n)=>{const d=D(s);d.setUTCDate(d.getUTCDate()+n);return ds(d)};
const dow=s=>D(s).getUTCDay(); // 0 Sun
const monOf=s=>addD(s,-((dow(s)+6)%7));
const diffD=(a,b)=>Math.round((D(b)-D(a))/864e5);
const isoWk=s=>{const d=D(s);d.setUTCDate(d.getUTCDate()+3-(d.getUTCDay()+6)%7);const y=new Date(Date.UTC(d.getUTCFullYear(),0,4));return 1+Math.round(((d-y)/864e5-3+(y.getUTCDay()+6)%7)/7)};
const MO=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'],MOL=['January','February','March','April','May','June','July','August','September','October','November','December'];
const DN=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'],DNL=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const fD=s=>`${DN[dow(s)]} ${+s.slice(8)} ${MO[+s.slice(5,7)-1]}`; // Tue 15 Dec
const fDs=s=>`${+s.slice(8)} ${MO[+s.slice(5,7)-1]}`;
const fT=m=>{const h=Math.floor(m/60),mm=m%60,ap=h>=12?'pm':'am',h12=(h+11)%12+1;return h12+(mm?':'+String(mm).padStart(2,'0'):'')+ap};
const fT2=m=>{const h=Math.floor(m/60),mm=m%60,h12=(h+11)%12+1;return h12+':'+String(mm).padStart(2,'0')+(h>=12?'pm':'am')}; // 9:30am
const hhmm=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
const pm=s=>{const[h,m]=s.split(':');return +h*60+ +m};
const fH=min=>{const h=min/60;return (Math.round(h*10)/10).toString().replace(/\.0$/,'')};
const fHM=min=>{const h=Math.floor(min/60),m=Math.round(min%60);return (h?h+'h':'')+(h&&m?' ':'')+(m||!h?m+'m':'')};
const nn=(n,w)=>`${n} ${w}${n===1?'':'s'}`;
const isWork=s=>dow(s)>0&&dow(s)<6&&!HOL[s];
const nextWork=s=>{let d=s;while(!isWork(d))d=addD(d,1);return d};
const nowMin=()=>{const n=new Date();return n.getHours()*60+n.getMinutes()};
const clone=o=>JSON.parse(JSON.stringify(o));
let rs=7;const rnd=()=>(rs=(rs*16807)%2147483647)/2147483647; // deterministic seed RNG
const HOL={'2026-12-24':'Cuti bersama Natal','2026-12-25':'Natal (Christmas Day)','2027-01-01':'Tahun Baru 2027'};
const HUES=['blue','teal','orange','green','brown','red','grey','indigo','pink','yellow','purple','mint','cyan'];
const G0=480,G1=1200,GL=G1-G0; // grid 8:00-20:00

/* ================= linked data library ================= */
const PEOPLE=[
 ["ml","Megasari Lubis","Sales lead","tB","mint","megasari@kalandra.example"],
 ["ch","Citra Hidayat","BDV","tB","blue","citra.hidayat@kalandra.example"],
 ["dt","Dimas Tanjung","Senior BDV · sub-lead","tA","orange","dimas.tanjung@kalandra.example"],
 ["ck","Citra Kusuma","BDV","tB","green","citra.kusuma@kalandra.example"],
 ["ak","Alif Kusuma","BDV","tA","brown","alif.kusuma@kalandra.example"],
 ["gh","Galih Hidayat","BDV","tB","red","galih.hidayat@kalandra.example"],
 ["jn","Joko Nasution","BDV","tA","indigo","joko.nasution@kalandra.example"]
].map(([id,name,role,team,hue,email])=>({id,name,role,team,hue,initials:name.split(' ').map(w=>w[0]).join(''),email,me:id==='ml'}));
const ME='ml';
const TEAMS=[{id:'tB',name:'BDV · Megasari Lubis',short:'Megasari team',lead:'ml'},{id:'tA',name:'BDV · Dimas Tanjung (sub-lead)',short:'Dimas team',lead:'dt'}];
const pp=id=>PEOPLE.find(p=>p.id===id)||PEOPLE[0];
const team=id=>TEAMS.find(t=>t.id===id);
const membersOf=tid=>PEOPLE.filter(p=>p.team===tid);
// SalesCRM accounts and contacts (same records as the CRM prototype)
const COMPANIES=[{"id":"co1","name":"Kopi Nusantara Group","ind":"F&B","city":"Jakarta Selatan","address":"Jl. Gatot Subroto No. 10, Jakarta Selatan","lat":-6.2603,"lng":106.793},{"id":"co2","name":"PT Baja Prima","ind":"Manufacturing","city":"Surabaya","address":"Jl. Diponegoro No. 17, Surabaya","lat":-7.2415,"lng":112.7493},{"id":"co3","name":"Universitas Cendana","ind":"Education","city":"Bandung","address":"Jl. Ahmad Yani No. 24, Bandung","lat":-6.9267,"lng":107.6311},{"id":"co4","name":"Klinik Sehati","ind":"Healthcare","city":"Medan","address":"Jl. Pemuda No. 31, Medan","lat":3.6008,"lng":98.659},{"id":"co5","name":"Toko Rumah Kita","ind":"Retail","city":"Semarang","address":"Jl. Veteran No. 38, Semarang","lat":-6.9863,"lng":110.4183},{"id":"co6","name":"PT Mitra Agro","ind":"Agriculture","city":"Denpasar","address":"Jl. Merdeka No. 45, Denpasar","lat":-8.6753,"lng":115.229},{"id":"co7","name":"PT Lautan Biru","ind":"Logistics","city":"Makassar","address":"Jl. Gatot Subroto No. 52, Makassar","lat":-5.1377,"lng":119.4239},{"id":"co8","name":"PT Griya Asri","ind":"Property","city":"Tangerang","address":"Jl. Diponegoro No. 59, Tangerang","lat":-6.1935,"lng":106.6379},{"id":"co9","name":"CV Sumber Rejeki","ind":"Retail","city":"Jakarta Selatan","address":"Jl. Ahmad Yani No. 66, Jakarta Selatan","lat":-6.2619,"lng":106.7914},{"id":"co10","name":"PT Sentosa Retail","ind":"Retail","city":"Surabaya","address":"Jl. Pemuda No. 73, Surabaya","lat":-7.2431,"lng":112.7477},{"id":"co11","name":"PT Duta Finance","ind":"Finance","city":"Bandung","address":"Jl. Veteran No. 80, Bandung","lat":-6.9283,"lng":107.6295},{"id":"co12","name":"Yayasan Pelita","ind":"Non-profit","city":"Medan","address":"Jl. Merdeka No. 87, Medan","lat":3.5992,"lng":98.6574},{"id":"co13","name":"Hotel Nirwana","ind":"Hospitality","city":"Semarang","address":"Jl. Gatot Subroto No. 14, Semarang","lat":-6.9479,"lng":110.4167},{"id":"co14","name":"PT Karya Medika","ind":"Healthcare","city":"Denpasar","address":"Jl. Diponegoro No. 21, Denpasar","lat":-8.6769,"lng":115.2274},{"id":"co15","name":"PT Gemilang Sejahtera","ind":"Distribution","city":"Makassar","address":"Jl. Ahmad Yani No. 28, Makassar","lat":-5.1393,"lng":119.4223},{"id":"co16","name":"Koperasi Sinar Desa","ind":"Finance","city":"Tangerang","address":"Jl. Pemuda No. 35, Tangerang","lat":-6.1951,"lng":106.6363},{"id":"co17","name":"Bank Mandala","ind":"Banking","city":"Jakarta Selatan","address":"Jl. Jend. Sudirman Kav. 45, Jakarta Selatan 12930","lat":-6.2635,"lng":106.8298},{"id":"co18","name":"PT Sinar Logistik","ind":"Logistics","city":"Surabaya","address":"Jl. Merdeka No. 49, Surabaya","lat":-7.2447,"lng":112.7461},{"id":"co19","name":"PT Cahaya Telko","ind":"Telecom","city":"Bandung","address":"Jl. Gatot Subroto No. 56, Bandung","lat":-6.9299,"lng":107.6279},{"id":"co20","name":"RS Harapan","ind":"Healthcare","city":"Medan","address":"Jl. Diponegoro No. 63, Medan","lat":3.5976,"lng":98.6558},{"id":"co21","name":"PT Indah Kargo","ind":"Logistics","city":"Semarang","address":"Jl. Ahmad Yani No. 70, Semarang","lat":-6.9495,"lng":110.4151},{"id":"co22","name":"PT Arunika Energi","ind":"Energy","city":"Denpasar","address":"Jl. Pemuda No. 77, Denpasar","lat":-8.6785,"lng":115.2258},{"id":"co23","name":"PT Samudra Foods","ind":"F&B","city":"Makassar","address":"Jl. Veteran No. 84, Makassar","lat":-5.1409,"lng":119.4207},{"id":"co24","name":"PT Tirta Mas","ind":"Utilities","city":"Tangerang","address":"Jl. Merdeka No. 11, Tangerang","lat":-6.1967,"lng":106.6347},{"id":"co25","name":"PT Nusa Properti","ind":"Property","city":"Jakarta Selatan","address":"Jl. Gatot Subroto No. 18, Jakarta Selatan","lat":-6.2651,"lng":106.8282},{"id":"co26","name":"PT Prima Farma","ind":"Pharma","city":"Surabaya","address":"Jl. Diponegoro No. 25, Surabaya","lat":-7.2463,"lng":112.7445},{"id":"co27","name":"PT Bumi Tekstil","ind":"Manufacturing","city":"Bandung","address":"Jl. Ahmad Yani No. 32, Bandung","lat":-6.9315,"lng":107.6263},{"id":"co28","name":"PT Delta Print","ind":"Printing","city":"Medan","address":"Jl. Pemuda No. 39, Medan","lat":3.596,"lng":98.6542},{"id":"co29","name":"PT Wisata Kencana","ind":"Travel","city":"Semarang","address":"Jl. Veteran No. 46, Semarang","lat":-6.9511,"lng":110.4135},{"id":"co30","name":"Koperasi Maju","ind":"Finance","city":"Denpasar","address":"Jl. Merdeka No. 53, Denpasar","lat":-8.6801,"lng":115.2242},{"id":"co31","name":"PT Mega Swalayan","ind":"Retail","city":"Surabaya","address":"Jl. Ahmad Yani No. 22, Surabaya","lat":-7.2523,"lng":112.7385}];
const CONTACTS=[{"id":"ct1","name":"Hendra Wijaya","title":"Operations Director","co":"co1","email":"hendra.wijaya@kopinusantaragroup.co.id","phone":"+62 811-1000-1000"},{"id":"ct2","name":"Bambang Saputra","title":"Plant Manager","co":"co2","email":"bambang.saputra@bajaprima.co.id","phone":"+62 812-1373-8919"},{"id":"ct3","name":"Lestari Purba","title":"Head of Admissions","co":"co3","email":"lestari.purba@universitascendana.co.id","phone":"+62 813-1746-7838"},{"id":"ct4","name":"Ayu Pratiwi","title":"Clinic Manager","co":"co4","email":"ayu.pratiwi@kliniksehati.co.id","phone":"+62 814-2119-6757"},{"id":"ct5","name":"Fajar Nugroho","title":"Owner","co":"co5","email":"fajar.nugroho@tokorumahkita.co.id","phone":"+62 815-2492-5676"},{"id":"ct6","name":"Sri Handayani","title":"Supply Chain Lead","co":"co6","email":"sri.handayani@mitraagro.co.id","phone":"+62 816-2865-4595"},{"id":"ct7","name":"Yusuf Siregar","title":"Port Operations Manager","co":"co7","email":"yusuf.siregar@lautanbiru.co.id","phone":"+62 817-3238-3514"},{"id":"ct8","name":"Melati Rahayu","title":"Marketing Manager","co":"co8","email":"melati.rahayu@griyaasri.co.id","phone":"+62 818-3611-2433"},{"id":"ct9","name":"Agus Salim","title":"Owner","co":"co9","email":"agus.salim@sumberrejeki.co.id","phone":"+62 819-3984-1352"},{"id":"ct10","name":"Dewi Anggraini","title":"Head of Retail Ops","co":"co10","email":"dewi.anggraini@sentosaretail.co.id","phone":"+62 811-4357-9271"},{"id":"ct11","name":"Rizky Ramadhan","title":"Sales Director","co":"co11","email":"rizky.ramadhan@dutafinance.co.id","phone":"+62 812-4730-8190"},{"id":"ct12","name":"Maria Simanjuntak","title":"Program Director","co":"co12","email":"maria.simanjuntak@yayasanpelita.co.id","phone":"+62 813-5103-7109"},{"id":"ct13","name":"Putu Arsana","title":"General Manager","co":"co13","email":"putu.arsana@hotelnirwana.co.id","phone":"+62 814-5476-6028"},{"id":"ct14","name":"Indra Gunawan","title":"National Sales Manager","co":"co14","email":"indra.gunawan@karyamedika.co.id","phone":"+62 815-5849-4947"},{"id":"ct15","name":"Wulan Sari","title":"IT Manager","co":"co15","email":"wulan.sari@gemilangsejahtera.co.id","phone":"+62 816-6222-3866"},{"id":"ct16","name":"Slamet Riyadi","title":"Chairman","co":"co16","email":"slamet.riyadi@koperasisinardesa.co.id","phone":"+62 817-6595-2785"},{"id":"ct17","name":"Rina Wulandari","title":"Procurement Manager","co":"co17","email":"rina.wulandari@bankmandala.co.id","phone":"+62 811-8420-3317"},{"id":"ct18","name":"Teguh Prasetyo","title":"Fleet Director","co":"co18","email":"teguh.prasetyo@sinarlogistik.co.id","phone":"+62 819-7341-9623"},{"id":"ct19","name":"Nadia Putri","title":"Partnership Manager","co":"co19","email":"nadia.putri@cahayatelko.co.id","phone":"+62 811-7714-8542"},{"id":"ct20","name":"Benny Halim","title":"Medical Director","co":"co20","email":"benny.halim@rsharapan.co.id","phone":"+62 812-8087-7461"},{"id":"ct21","name":"Oktaviani Lim","title":"Customer Service Head","co":"co21","email":"oktaviani.lim@indahkargo.co.id","phone":"+62 813-8460-6380"},{"id":"ct22","name":"Hari Setiawan","title":"CFO","co":"co22","email":"hari.setiawan@arunikaenergi.co.id","phone":"+62 814-8833-5299"},{"id":"ct23","name":"Linda Kartika","title":"Commercial Director","co":"co23","email":"linda.kartika@samudrafoods.co.id","phone":"+62 815-9206-4218"},{"id":"ct24","name":"Rudi Hartono","title":"Customer Care Manager","co":"co24","email":"rudi.hartono@tirtamas.co.id","phone":"+62 816-9579-3137"},{"id":"ct25","name":"Siska Tanoto","title":"Property Manager","co":"co25","email":"siska.tanoto@nusaproperti.co.id","phone":"+62 817-9952-2056"},{"id":"ct26","name":"Gita Permata","title":"Logistics Manager","co":"co26","email":"gita.permata@primafarma.co.id","phone":"+62 818-1325-9975"},{"id":"ct27","name":"Johan Kurniawan","title":"COO","co":"co27","email":"johan.kurniawan@bumitekstil.co.id","phone":"+62 819-1698-8894"},{"id":"ct28","name":"Eka Susanti","title":"Sales Manager","co":"co28","email":"eka.susanti@deltaprint.co.id","phone":"+62 811-2071-7813"},{"id":"ct29","name":"Ketut Wirawan","title":"Director","co":"co29","email":"ketut.wirawan@wisatakencana.co.id","phone":"+62 812-2444-6732"},{"id":"ct30","name":"Sutrisno","title":"Chairman","co":"co30","email":"sutrisno@koperasimaju.co.id","phone":"+62 813-2817-5651"},{"id":"ct31","name":"Hesti Wibowo","title":"Marketing Director","co":"co31","email":"hesti.wibowo@megaswalayan.co.id","phone":"+62 813-5521-0418"},{"id":"ct32","name":"Andi Prakoso","title":"Head of IT","co":"co17","email":"andi.prakoso@bankmandala.co.id","phone":"+62 811-9031-2276"},{"id":"ct33","name":"Fitri Handoko","title":"Legal Counsel","co":"co22","email":"fitri.handoko@arunikaenergi.co.id","phone":"+62 812-7704-1932"},{"id":"ct34","name":"Wahyu Nugraha","title":"Finance Manager","co":"co18","email":"wahyu.nugraha@sinarlogistik.co.id","phone":"+62 817-2290-6651"},{"id":"ct35","name":"Bayu Firmansyah","title":"Head of Agronomy","co":"co6","email":"bayu.firmansyah@mitraagro.co.id","phone":"+62 813-6612-4470"},{"id":"ct36","name":"Yohanes Tambunan","title":"Chief Operating Officer","co":"co17","email":"yohanes.tambunan@bankmandala.co.id","phone":"+62 810-1200-3000"},{"id":"ct37","name":"Ratna Kusumo","title":"Head of Branch Network","co":"co17","email":"ratna.kusumo@bankmandala.co.id","phone":"+62 813-1931-3557"},{"id":"ct38","name":"Agung Wicaksono","title":"Maintenance Supervisor","co":"co2","email":"agung.wicaksono@bajaprima.co.id","phone":"+62 816-2662-4114"},{"id":"ct39","name":"Kevin Santoso","title":"CFO","co":"co10","email":"kevin.santoso@sentosaretail.co.id","phone":"+62 819-3393-4671"},{"id":"ct40","name":"Laras Ayuningtyas","title":"Data Analyst","co":"co10","email":"laras.ayuningtyas@sentosaretail.co.id","phone":"+62 812-4124-5228"},{"id":"ct41","name":"Bonifasius Manurung","title":"Head of IT","co":"co11","email":"bonifasius.manurung@dutafinance.co.id","phone":"+62 815-4855-5785"},{"id":"ct42","name":"Made Suarjana","title":"Project Director","co":"co22","email":"made.suarjana@arunikaenergi.co.id","phone":"+62 818-5586-6342"},{"id":"ct43","name":"Vivian Gunadi","title":"Finance Director","co":"co25","email":"vivian.gunadi@nusaproperti.co.id","phone":"+62 811-6317-6899"},{"id":"ct44","name":"Ilham Pratama","title":"Warehouse Lead","co":"co26","email":"ilham.pratama@primafarma.co.id","phone":"+62 814-7048-7456"},{"id":"ct45","name":"Taufik Hidayat","title":"Operations Manager","co":"co15","email":"taufik.hidayat@gemilangsejahtera.co.id","phone":"+62 817-7779-8013"},{"id":"ct46","name":"Bambang Saputra, S.T.","title":"Not set","co":"co2","email":"bambang.saputra@gmail.com","phone":"+62 812-1373-8919"}];
const DEALS=[{"id":0,"name":"Café POS + loyalty","co":"co1","contact":"ct1","own":"ml","val":210,"stage":0,"created":"2026-12-08","close":"2027-02-26","prio":2,"next":["Prepare demo environment","2026-12-11"]},{"id":1,"name":"Plant maintenance","co":"co2","contact":"ct2","own":"gh","val":240,"stage":0,"created":"2026-12-05","close":"2027-03-19","prio":2,"next":["Discovery call","2026-12-16"]},{"id":2,"name":"Student CRM","co":"co3","contact":"ct3","own":"ck","val":150,"stage":0,"created":"2026-12-03","close":"2027-04-16","prio":1,"next":["Send intro deck","2026-12-12"]},{"id":3,"name":"Patient reminders","co":"co4","contact":"ct4","own":"ak","val":95,"stage":0,"created":"2026-12-01","close":"2027-01-29","prio":1,"next":["Qualification call","2026-12-15"]},{"id":4,"name":"Online store","co":"co5","contact":"ct5","own":"jn","val":60,"stage":0,"created":"2026-11-28","close":"2027-01-22","prio":1,"next":["Confirm budget","2026-12-09"]},{"id":5,"name":"Distributor portal","co":"co6","contact":"ct6","own":"dt","val":180,"stage":1,"created":"2026-11-12","close":"2027-02-19","prio":2,"next":["Book first meeting","2026-12-12"]},{"id":6,"name":"Port scheduling","co":"co7","contact":"ct7","own":"ch","val":175,"stage":1,"created":"2026-11-10","close":"2027-03-12","prio":2,"next":["Send case study","2026-12-17"]},{"id":7,"name":"Sales gallery app","co":"co8","contact":"ct8","own":"gh","val":130,"stage":1,"created":"2026-11-06","close":"2027-02-12","prio":1,"next":["Qualification call","2026-12-11"]},{"id":8,"name":"Inventory sync","co":"co9","contact":"ct9","own":"jn","val":85,"stage":1,"created":"2026-11-03","close":"2027-01-29","prio":1,"next":["Check POS integration","2026-12-18"]},{"id":9,"name":"Store analytics","co":"co10","contact":"ct10","own":"ck","val":260,"stage":2,"created":"2026-10-20","close":"2027-02-26","prio":3,"next":["Schedule data workshop","2026-12-12"]},{"id":10,"name":"Loan pipeline","co":"co11","contact":"ct11","own":"ml","val":230,"stage":2,"created":"2026-10-16","close":"2027-03-05","prio":2,"next":["Send meeting notes","2026-12-10"]},{"id":11,"name":"Donor CRM","co":"co12","contact":"ct12","own":"ak","val":145,"stage":2,"created":"2026-10-09","close":"2027-01-29","prio":1,"next":["Share pricing for NGOs","2026-12-16"]},{"id":12,"name":"Booking CRM","co":"co13","contact":"ct13","own":"ch","val":140,"stage":2,"created":"2026-10-02","close":"2027-01-22","prio":2,"next":["Second meeting with GM","2026-12-19"]},{"id":13,"name":"Field sales app","co":"co14","contact":"ct14","own":"dt","val":190,"stage":3,"created":"2026-09-22","close":"2027-02-05","prio":2,"next":["Review solution map","2026-12-11"]},{"id":14,"name":"Warehouse dashboard","co":"co15","contact":"ct15","own":"gh","val":220,"stage":3,"created":"2026-09-17","close":"2027-01-29","prio":3,"next":["Workshop with IT","2026-12-15"]},{"id":15,"name":"Member portal","co":"co16","contact":"ct16","own":"jn","val":110,"stage":3,"created":"2026-06-02","close":"2027-02-12","prio":1,"next":["Send integration scope","2026-12-17"]},{"id":16,"name":"Branch CRM","co":"co17","contact":"ct17","own":"ml","val":380,"stage":4,"created":"2026-09-15","close":"2027-01-15","prio":3,"next":null},{"id":17,"name":"Fleet tracking","co":"co18","contact":"ct18","own":"gh","val":310,"stage":4,"created":"2026-04-14","close":"2027-01-22","prio":3,"next":["Send revised proposal","2026-12-08"]},{"id":18,"name":"Partner portal","co":"co19","contact":"ct19","own":"ck","val":270,"stage":4,"created":"2026-05-18","close":"2027-01-29","prio":2,"next":["Proposal walkthrough","2026-12-12"]},{"id":19,"name":"Referral tracking","co":"co20","contact":"ct20","own":"ak","val":240,"stage":4,"created":"2026-03-11","close":"2027-02-05","prio":2,"next":["Answer IT questionnaire","2026-12-16"]},{"id":20,"name":"Shipment alerts","co":"co21","contact":"ct21","own":"ch","val":180,"stage":4,"created":"2026-08-04","close":"2027-02-12","prio":1,"next":["Follow up on proposal","2026-12-18"]},{"id":21,"name":"ERP rollout","co":"co22","contact":"ct22","own":"dt","val":420,"stage":5,"created":"2026-07-14","close":"2026-12-19","prio":3,"next":["Contract review with legal","2026-12-12"]},{"id":22,"name":"Distributor CRM","co":"co23","contact":"ct23","own":"ck","val":250,"stage":5,"created":"2026-07-28","close":"2026-12-23","prio":2,"next":["Final pricing call","2026-12-11"]},{"id":23,"name":"Service desk","co":"co24","contact":"ct24","own":"ak","val":150,"stage":5,"created":"2026-08-06","close":"2026-12-30","prio":2,"next":["Send contract draft","2026-12-15"]},{"id":24,"name":"Tenant portal","co":"co25","contact":"ct25","own":"ml","val":320,"stage":6,"created":"2026-06-10","close":"2026-12-02","prio":3,"next":["Handover to delivery","2026-12-12"]},{"id":25,"name":"Inventory app","co":"co26","contact":"ct26","own":"ck","val":230,"stage":6,"created":"2026-07-01","close":"2026-12-08","prio":2,"next":["Kick-off meeting","2026-12-15"]},{"id":26,"name":"Order tracking","co":"co27","contact":"ct27","own":"dt","val":280,"stage":6,"created":"2026-05-20","close":"2026-11-21","prio":2,"next":["Invoice follow-up","2026-12-19"]},{"id":27,"name":"Quote builder","co":"co28","contact":"ct28","own":"gh","val":200,"stage":6,"created":"2026-06-02","close":"2026-11-04","prio":2,"next":["Training session","2026-12-17"]},{"id":28,"name":"Booking engine","co":"co29","contact":"ct29","own":"jn","val":190,"stage":6,"created":"2026-05-12","close":"2026-10-28","prio":1,"next":["Quarterly check-in","2027-01-14"]},{"id":29,"name":"Member app","co":"co30","contact":"ct30","own":"ch","val":160,"stage":6,"created":"2026-04-21","close":"2026-10-15","prio":1,"next":["Quarterly check-in","2027-01-08"]},{"id":30,"name":"Teller queue app","co":"co11","contact":"ct11","own":"ml","val":180,"stage":4,"created":"2026-08-20","close":"2026-11-14","prio":2,"next":null},{"id":31,"name":"Yard planning","co":"co7","contact":"ct7","own":"ch","val":120,"stage":3,"created":"2026-08-05","close":"2026-10-22","prio":1,"next":null},{"id":32,"name":"Loyalty app","co":"co31","contact":"ct31","own":"ck","val":210,"stage":5,"created":"2026-07-15","close":"2026-12-01","prio":2,"next":null},{"id":33,"name":"Lab results portal","co":"co4","contact":"ct4","own":"ak","val":70,"stage":2,"created":"2026-09-01","close":"2026-10-30","prio":1,"next":null},{"id":34,"name":"Field agronomist app","co":"co6","contact":"ct35","own":"ml","val":160,"stage":5,"created":"2026-07-20","close":"2026-12-16","prio":2,"next":null},{"id":35,"name":"Loan origination app","co":"co17","contact":"ct17","own":"ch","val":260,"stage":2,"created":"2026-10-21","close":"2027-03-26","prio":2,"next":["Requirements workshop with IT","2026-12-17"]},{"id":36,"name":"Branch staff HR","co":"co17","contact":"ct32","own":"dt","val":190,"stage":6,"created":"2026-01-12","close":"2026-05-29","prio":2,"next":["Quarterly service review","2027-01-14"]},{"id":37,"name":"Turbine asset register","co":"co22","contact":"ct33","own":"ak","val":240,"stage":6,"created":"2026-03-02","close":"2026-08-14","prio":2,"next":["Delivery steering meeting","2026-12-18"]},{"id":38,"name":"Field crew dispatch","co":"co22","contact":"ct22","own":"jn","val":175,"stage":3,"created":"2026-09-28","close":"2027-02-26","prio":2,"next":["Solution mapping follow-up","2026-12-15"]},{"id":39,"name":"Sales gallery CRM","co":"co25","contact":"ct25","own":"ck","val":150,"stage":1,"created":"2026-11-24","close":"2027-03-12","prio":1,"next":["Qualification call","2026-12-14"]},{"id":40,"name":"Collections dashboard","co":"co11","contact":"ct11","own":"ck","val":210,"stage":6,"created":"2026-02-10","close":"2026-07-30","prio":2,"next":["Renewal check-in","2027-01-20"]},{"id":41,"name":"Plantation payroll","co":"co6","contact":"ct6","own":"gh","val":170,"stage":6,"created":"2025-11-05","close":"2026-03-20","prio":1,"next":["Support renewal call","2027-01-07"]},{"id":42,"name":"Driver HR app","co":"co18","contact":"ct34","own":"ak","val":130,"stage":2,"created":"2026-10-27","close":"2027-03-05","prio":1,"next":["First meeting recap","2026-12-16"]},{"id":43,"name":"Warehouse WMS","co":"co18","contact":"ct18","own":"ml","val":290,"stage":6,"created":"2026-04-01","close":"2026-09-30","prio":2,"next":["UAT sign-off with Teguh","2026-12-19"]},{"id":44,"name":"Batch traceability","co":"co26","contact":"ct26","own":"jn","val":185,"stage":4,"created":"2026-08-26","close":"2027-01-29","prio":2,"next":["Proposal walkthrough","2026-12-17"]},{"id":45,"name":"Loom maintenance","co":"co27","contact":"ct27","own":"gh","val":220,"stage":2,"created":"2026-10-30","close":"2027-03-19","prio":2,"next":["Plant walk-through","2026-12-18"]},{"id":46,"name":"Doctor visit CRM","co":"co14","contact":"ct14","own":"ch","val":200,"stage":6,"created":"2026-01-20","close":"2026-06-25","prio":2,"next":["Quarterly service review","2027-01-12"]},{"id":47,"name":"POS rollout","co":"co10","contact":"ct10","own":"ml","val":240,"stage":6,"created":"2025-12-01","close":"2026-04-30","prio":2,"next":["Support renewal call","2027-01-21"]}];
const STAGES=["New","Lead Qualification","First Meet","Solutions Mapping","Proposal Sent","Negotiation","Closed – Won"];
const CO=id=>COMPANIES.find(c=>c.id===id),CT=id=>CONTACTS.find(c=>c.id===id),DL=id=>DEALS.find(d=>d.id===id);

const PH=["Qualify need, budget and timeline","First meeting with the PIC","Map the solution and buying center","Send the proposal","Negotiate terms and legal review","Sign the contract and hand over"];
// open deals of the BDV team = timeline bars. [title, stage(done), 6 phases, weeks, week offset from W50, hue, team, owner, dealId, companyId, contactId, value Rp M]
const PJ=[
["Referral tracking · RS Harapan",4,6,48,-39,"purple","tA","ak",19,"co20","ct20",240],
["Fleet tracking · Sinar Logistik",4,6,41,-34,"purple","tB","gh",17,"co18","ct18",310],
["Partner portal · Cahaya Telko",4,6,37,-29,"purple","tB","ck",18,"co19","ct19",270],
["Member portal · Koperasi Sinar Desa",3,6,37,-27,"blue","tA","jn",15,"co16","ct16",110],
["ERP rollout · Arunika Energi",5,6,24,-21,"orange","tA","dt",21,"co22","ct22",420],
["Field agronomist app · Mitra Agro",5,6,22,-20,"orange","tB","ml",34,"co6","ct35",160],
["Distributor CRM · Samudra Foods",5,6,22,-19,"orange","tB","ck",22,"co23","ct23",250],
["Shipment alerts · Indah Kargo",4,6,28,-18,"purple","tB","ch",20,"co21","ct21",180],
["Service desk · Tirta Mas",5,6,22,-18,"orange","tA","ak",23,"co24","ct24",150],
["Batch traceability · Prima Farma",4,6,23,-15,"purple","tA","jn",44,"co26","ct26",185],
["Branch CRM · Bank Mandala",4,6,18,-12,"purple","tB","ml",16,"co17","ct17",380],
["Warehouse dashboard · Gemilang Sejahtera",3,6,20,-12,"blue","tB","gh",14,"co15","ct15",220],
["Field sales app · Karya Medika",3,6,20,-11,"blue","tA","dt",13,"co14","ct14",190],
["Field crew dispatch · Arunika Energi",3,6,22,-10,"blue","tA","jn",38,"co22","ct22",175],
["Booking CRM · Hotel Nirwana",2,6,17,-10,"teal","tB","ch",12,"co13","ct13",140],
["Donor CRM · Yayasan Pelita",2,6,17,-9,"teal","tA","ak",11,"co12","ct12",145],
["Loan pipeline · Duta Finance",2,6,21,-8,"teal","tB","ml",10,"co11","ct11",230],
["Store analytics · Sentosa Retail",2,6,19,-7,"teal","tB","ck",9,"co10","ct10",260],
["Loan origination app · Bank Mandala",2,6,23,-7,"teal","tB","ch",35,"co17","ct17",260],
["Driver HR app · Sinar Logistik",2,6,19,-6,"teal","tA","ak",42,"co18","ct34",130],
["Loom maintenance · Bumi Tekstil",2,6,21,-6,"teal","tB","gh",45,"co27","ct27",220],
["Inventory sync · CV Sumber Rejeki",1,6,13,-5,"cyan","tA","jn",8,"co9","ct9",85],
["Sales gallery app · Griya Asri",1,6,15,-5,"cyan","tB","gh",7,"co8","ct8",130],
["Port scheduling · Lautan Biru",1,6,18,-4,"cyan","tB","ch",6,"co7","ct7",175],
["Distributor portal · Mitra Agro",1,6,15,-4,"cyan","tA","dt",5,"co6","ct6",180],
["Sales gallery CRM · Nusa Properti",1,6,16,-2,"cyan","tB","ck",39,"co25","ct25",150],
["Online store · Toko Rumah Kita",0,6,9,-2,"grey","tA","jn",4,"co5","ct5",60],
["Patient reminders · Klinik Sehati",0,6,9,-1,"grey","tA","ak",3,"co4","ct4",95],
["Student CRM · Universitas Cendana",0,6,20,-1,"grey","tB","ck",2,"co3","ct3",150],
["Plant maintenance · Baja Prima",0,6,16,-1,"grey","tB","gh",1,"co2","ct2",240],
["Café POS + loyalty · Kopi Nusantara",0,6,12,0,"grey","tB","ml",0,"co1","ct1",210]];
const KW=[];
const SER0=[{"id":"s-daily","title":"BDV Daily Stand-up","kind":"team","cad":"weekly","days":[2,3,4,5],"at":540,"dur":30,"hue":"teal","flex":false,"att":"all"},
 {"id":"s-th","title":"Weekly Pipeline Review","kind":"team","cad":"weekly","days":[1],"at":570,"dur":60,"hue":"teal","flex":false,"att":"tB"},
 {"id":"s-sync","title":"Forecast Call with Sales Director","kind":"team","cad":"weekly","days":[4],"at":840,"dur":60,"hue":"teal","flex":true,"att":["ml","dt"],"avoid":null},
 {"id":"s-metrics","title":"Marketing to Sales Lead Handoff","kind":"team","cad":"weekly","days":[2],"at":600,"dur":30,"hue":"pink","flex":true,"att":["ml","ch","ck"],"avoid":null},
 {"id":"s-pipe","title":"Presales Sync","kind":"team","cad":"weekly","days":[2],"at":660,"dur":30,"hue":"grey","flex":true,"att":["ml","gh","dt"],"avoid":null},
 {"id":"s-upik","title":"Megasari / Citra H. 1:1","kind":"1:1","cad":"weekly","days":[5],"at":840,"dur":60,"hue":"cyan","flex":true,"att":["ml","ch"],"avoid":3},
 {"id":"s-galih","title":"Megasari / Galih 1:1","kind":"1:1","cad":"weekly","days":[3],"at":900,"dur":50,"hue":"cyan","flex":false,"att":["ml","gh"],"avoid":null},
 {"id":"s-bak","title":"Megasari / Dimas 1:1","kind":"1:1","cad":"monthly","days":[5],"nth":3,"at":900,"dur":45,"hue":"purple","flex":true,"att":["ml","dt"],"avoid":null}];
// Megasari's weeks 50 + 51 from her deals and logged CRM meetings. [date, start, minutes, title, kind f|m|t|v, hue, status?, actualMin?, links]
const W=[
["2026-12-10","10:30",30,"Procurement follow-up: legal review timeline · Bank Mandala","m","green",null,null,{"dealId":16,"companyId":"co17","contactIds":["ct17"],"rel":10}],
["2026-12-10","13:30",60,"Requirements workshop, part 2 · Duta Finance","m","green",null,null,{"dealId":10,"companyId":"co11","contactIds":["ct11"],"rel":16}],
["2026-12-10","16:00",45,"Handover to delivery: kick-off · Nusa Properti","v","green",null,null,{"dealId":24,"companyId":"co25","contactIds":["ct25"],"rel":-1}],
["2026-12-11","10:00",60,"Café POS demo · Kopi Nusantara","v","green",null,null,{"dealId":0,"companyId":"co1","contactIds":["ct1"],"rel":30}],
["2026-12-15","10:00",90,"Legal review with Rina, Andi and the legal team · Bank Mandala","v","green",null,null,{"dealId":16,"companyId":"co17","contactIds":["ct17"],"rel":10}],
["2026-12-07","08:00",30,"Qualification call: Hendra Wijaya","m","cyan",null,null,{"dealId":0,"companyId":"co1","contactIds":["ct1"],"rel":30}],
["2026-12-07","08:45",45,"Research account: Kopi Nusantara","f","blue",null,null,{"dealId":0,"companyId":"co1","contactIds":["ct1"],"rel":30}],
["2026-12-07","10:30",30,"Send meeting recap: Kopi Nusantara","t","grey",null,null,{"dealId":0,"companyId":"co1","contactIds":["ct1"],"rel":30}],
["2026-12-07","11:15",45,"Update stakeholder map: Kopi Nusantara","f","blue",null,null,{"dealId":0,"companyId":"co1","contactIds":["ct1"],"rel":30}],
["2026-12-07","13:00",30,"Competitor check: Café POS + loyalty","f","indigo",null,null,{"dealId":0,"companyId":"co1","contactIds":["ct1"],"rel":30}],
["2026-12-07","16:30",30,"Update CRM and log activities","t","grey",null,null,{}],
["2026-12-08","08:00",60,"First meeting at Duta Finance","v","green",null,null,{"dealId":10,"companyId":"co11","contactIds":["ct11"],"rel":16}],
["2026-12-08","13:00",60,"Prep: first-meeting deck for Duta Finance","f","blue",null,null,{"dealId":10,"companyId":"co11","contactIds":["ct11"],"rel":16}],
["2026-12-08","14:00",30,"Send meeting recap: Duta Finance","t","grey",null,null,{"dealId":10,"companyId":"co11","contactIds":["ct11"],"rel":16}],
["2026-12-08","14:45",45,"Update stakeholder map: Duta Finance","f","blue",null,null,{"dealId":10,"companyId":"co11","contactIds":["ct11"],"rel":16}],
["2026-12-08","15:30",30,"Competitor check: Loan pipeline","f","indigo",null,null,{"dealId":10,"companyId":"co11","contactIds":["ct11"],"rel":16}],
["2026-12-08","16:30",30,"Update CRM and log activities","t","grey",null,null,{}],
["2026-12-09","08:00",30,"Proposal follow-up: Rina Wulandari","m","cyan",null,null,{"dealId":16,"companyId":"co17","contactIds":["ct17"],"rel":10}],
["2026-12-09","09:30",60,"Negotiation: Mitra Agro","v","green",null,null,{"dealId":34,"companyId":"co6","contactIds":["ct35"],"rel":5}],
["2026-12-09","10:30",45,"Legal review prep: Field agronomist app","t","orange",null,null,{"dealId":34,"companyId":"co6","contactIds":["ct35"],"rel":5}],
["2026-12-09","11:30",30,"Discount approval: Mitra Agro","t","yellow",null,null,{"dealId":34,"companyId":"co6","contactIds":["ct35"],"rel":5}],
["2026-12-09","13:00",30,"Send meeting recap: Mitra Agro","t","grey",null,null,{"dealId":34,"companyId":"co6","contactIds":["ct35"],"rel":5}],
["2026-12-09","16:30",30,"Update CRM and log activities","t","grey",null,null,{}],
["2026-12-10","08:00",45,"Update stakeholder map: Mitra Agro","f","blue",null,null,{"dealId":34,"companyId":"co6","contactIds":["ct35"],"rel":5}],
["2026-12-10","09:30",30,"Competitor check: Field agronomist app","f","indigo",null,null,{"dealId":34,"companyId":"co6","contactIds":["ct35"],"rel":5}],
["2026-12-10","11:00",60,"Internal: Q1 territory planning","m","teal",null,null,{"attendeeIds":["ml","dt","ch","gh"]}],
["2026-12-10","13:00",30,"Admin: expense claims","t","grey",null,null,{}],
["2026-12-10","15:00",45,"Internal: product update from presales","m","teal",null,null,{"attendeeIds":["ml","gh","ck"]}],
["2026-12-11","08:00",30,"Internal: pricing committee prep","m","teal",null,null,{"attendeeIds":["ml","dt"]}],
["2026-12-11","15:00",90,"Focus: Q1 2027 account plan","f","purple","skipped",0,{}],
["2026-12-11","16:30",30,"Update CRM and log activities","t","grey",null,null,{}],
["2026-12-14","08:00",45,"Review team forecast before Thursday call","t","yellow",null,null,{}],
["2026-12-14","09:00",30,"Coach Citra K. on proposal structure","m","brown",null,null,{"attendeeIds":["ml","ck"]}],
["2026-12-14","10:30",30,"Qualification call: Hendra Wijaya","m","cyan",null,null,{"dealId":0,"companyId":"co1","contactIds":["ct1"],"rel":30}],
["2026-12-14","11:15",45,"Research account: Kopi Nusantara","f","blue",null,null,{"dealId":0,"companyId":"co1","contactIds":["ct1"],"rel":30}],
["2026-12-14","13:00",30,"Send meeting recap: Kopi Nusantara","t","grey",null,null,{"dealId":0,"companyId":"co1","contactIds":["ct1"],"rel":30}],
["2026-12-14","16:30",30,"Update CRM and log activities","t","grey",null,null,{}],
["2026-12-15","08:00",45,"Update stakeholder map: Kopi Nusantara","f","blue",null,null,{"dealId":0,"companyId":"co1","contactIds":["ct1"],"rel":30}],
["2026-12-15","09:30",30,"Competitor check: Café POS + loyalty","f","indigo",null,null,{"dealId":0,"companyId":"co1","contactIds":["ct1"],"rel":30}],
["2026-12-15","13:00",60,"First meeting at Duta Finance","v","green",null,null,{"dealId":10,"companyId":"co11","contactIds":["ct11"],"rel":16}],
["2026-12-15","14:15",60,"Prep: first-meeting deck for Duta Finance","f","blue",null,null,{"dealId":10,"companyId":"co11","contactIds":["ct11"],"rel":16}],
["2026-12-15","15:15",30,"Send meeting recap: Duta Finance","t","grey",null,null,{"dealId":10,"companyId":"co11","contactIds":["ct11"],"rel":16}],
["2026-12-15","16:30",30,"Update CRM and log activities","t","grey",null,null,{}],
["2026-12-16","08:00",45,"Update stakeholder map: Duta Finance","f","blue",null,null,{"dealId":10,"companyId":"co11","contactIds":["ct11"],"rel":16}],
["2026-12-16","09:30",30,"Competitor check: Loan pipeline","f","indigo",null,null,{"dealId":10,"companyId":"co11","contactIds":["ct11"],"rel":16}],
["2026-12-16","10:00",30,"Proposal follow-up: Rina Wulandari","m","cyan",null,null,{"dealId":16,"companyId":"co17","contactIds":["ct17"],"rel":10}],
["2026-12-16","10:45",60,"Negotiation: Mitra Agro","v","green",null,null,{"dealId":34,"companyId":"co6","contactIds":["ct35"],"rel":5}],
["2026-12-16","13:00",45,"Legal review prep: Field agronomist app","t","orange",null,null,{"dealId":34,"companyId":"co6","contactIds":["ct35"],"rel":5}],
["2026-12-16","16:30",30,"Update CRM and log activities","t","grey",null,null,{}],
["2026-12-17","08:00",30,"Discount approval: Mitra Agro","t","yellow",null,null,{"dealId":34,"companyId":"co6","contactIds":["ct35"],"rel":5}],
["2026-12-17","09:30",30,"Send meeting recap: Mitra Agro","t","grey",null,null,{"dealId":34,"companyId":"co6","contactIds":["ct35"],"rel":5}],
["2026-12-17","10:00",45,"Update stakeholder map: Mitra Agro","f","blue",null,null,{"dealId":34,"companyId":"co6","contactIds":["ct35"],"rel":5}],
["2026-12-17","11:00",30,"Competitor check: Field agronomist app","f","indigo",null,null,{"dealId":34,"companyId":"co6","contactIds":["ct35"],"rel":5}],
["2026-12-17","13:00",60,"Internal: Q1 territory planning","m","teal",null,null,{"attendeeIds":["ml","dt","ch","gh"]}],
["2026-12-17","16:30",30,"Update CRM and log activities","t","grey",null,null,{}],
["2026-12-18","08:00",30,"Admin: expense claims","t","grey",null,null,{}],
["2026-12-18","09:30",45,"Internal: product update from presales","m","teal",null,null,{"attendeeIds":["ml","gh","ck"]}],
["2026-12-18","10:15",30,"Internal: pricing committee prep","m","teal",null,null,{"attendeeIds":["ml","dt"]}],
["2026-12-18","16:30",30,"Update CRM and log activities","t","grey",null,null,{}],
["2026-12-12","10:00",60,"Weekly review: Week 50","f","mint",null,null,{}],
["2026-12-17","14:00",90,"Site visit: Bank Mandala","v","green",null,null,{"dealId":16,"companyId":"co17","contactIds":["ct17"],"rel":10}]];
// filler pool for generated weeks [title, kind, hue, minutes, links]
const POOL=[["Follow-up call: Hendra Wijaya","m","cyan",30,{"dealId":0,"companyId":"co1","contactIds":["ct1"],"rel":30}],["Account work: Kopi Nusantara","f","blue",60,{"dealId":0,"companyId":"co1","contactIds":["ct1"],"rel":30}],["Follow-up call: Rizky Ramadhan","m","cyan",30,{"dealId":10,"companyId":"co11","contactIds":["ct11"],"rel":16}],["Account work: Duta Finance","f","blue",60,{"dealId":10,"companyId":"co11","contactIds":["ct11"],"rel":16}],["Follow-up call: Rina Wulandari","m","cyan",30,{"dealId":16,"companyId":"co17","contactIds":["ct17"],"rel":10}],["Account work: Bank Mandala","f","blue",60,{"dealId":16,"companyId":"co17","contactIds":["ct17"],"rel":10}],["Follow-up call: Siska Tanoto","m","cyan",30,{"dealId":24,"companyId":"co25","contactIds":["ct25"],"rel":-1}],["Account work: Nusa Properti","f","blue",60,{"dealId":24,"companyId":"co25","contactIds":["ct25"],"rel":-1}],["Follow-up call: Bayu Firmansyah","m","cyan",30,{"dealId":34,"companyId":"co6","contactIds":["ct35"],"rel":5}],["Account work: Mitra Agro","f","blue",60,{"dealId":34,"companyId":"co6","contactIds":["ct35"],"rel":5}],["Follow-up call: Teguh Prasetyo","m","cyan",30,{"dealId":43,"companyId":"co18","contactIds":["ct18"],"rel":-1}],["Account work: Sinar Logistik","f","blue",60,{"dealId":43,"companyId":"co18","contactIds":["ct18"],"rel":-1}],["Follow-up call: Dewi Anggraini","m","cyan",30,{"dealId":47,"companyId":"co10","contactIds":["ct10"],"rel":-1}],["Account work: Sentosa Retail","f","blue",60,{"dealId":47,"companyId":"co10","contactIds":["ct10"],"rel":-1}],["Focus: proposal templates refresh","f","purple",90,{}],["Prospecting: new F&B accounts","f","blue",60,{}],["Update CRM and log activities","t","grey",30,{}]];
// backlog [title, minutes, priority, deadline, project index, dealId]
const BACKLOG=[["Prepare demo environment · Kopi Nusantara",45,"P2","2026-12-15",30,0],["Send meeting notes · Duta Finance",45,"P2","2026-12-15",16,10],["Approve discount request from Galih",30,"P1","2026-12-15",null,null],["Review Dimas team forecast",45,"P1","2026-12-16",null,null],["Prepare Q1 2027 quota split",60,"P2","2026-12-22",null,null],["Read BGV Marketing campaign leads report",30,"P3","2026-12-18",null,null]];
function seed(){
 rs=7;const db={blocks:[],tasks:[],projects:[],series:clone(SER0),changes:[],notices:[],msgs:[],props:[],review:{},nid:1,
  settings:{workStart:480,workEnd:1020,lunchStart:720,lunchEnd:780,tz:'Asia/Jakarta (WIB)',focusTarget:20,meetingCap:15,fragMax:2,slotMin:15,notifyEmail:true,notifyDigest:true,notifyChanges:false}};
 const W50=monOf(TODAY),tid=()=>'k'+(db.nid++);
 // projects + tasks (done/total match the design)
 PJ.forEach(([title,done,total,weeks,off,hue,tm,owner,dealId,companyId,contactId,val],i)=>{
  const start=addD(W50,off*7),days=weeks*7-3,id='p'+i,mem=membersOf(tm).filter(p=>p.id!==ME),ids=[];
  for(let j=0;j<total;j++){const s=addD(start,Math.floor(j*days/total)),en=addD(start,Math.min(days,Math.floor((j+1.6)*days/total)));
   const t={id:id+'t'+j,projectId:id,title:PH[j]+' · '+title.split(' · ').pop(),assignees:[owner],dealId,start:s,end:en,est:60*(1+(j%3)),priority:'P'+(1+j%3),deadline:en,status:j<done?'done':j===done?'doing':'todo',order:j};db.tasks.push(t);ids.push(t.id)}
  db.projects.push({id,title,teamId:tm,ownerId:owner,hue,start,weeks,status:'active',taskIds:ids,dealId,companyId,contactId,val})});
 // my backlog
 BACKLOG.forEach(([title,est,pr,dl,pj,dealId],i)=>db.tasks.push({id:'b'+i,projectId:null,rel:pj==null||pj<0?null:'p'+pj,dealId,title,assignees:[ME],start:null,end:null,est,priority:pr,deadline:dl,status:'todo',order:i}));
 const taskFor=(title,lk={})=>{const t0=title.replace(/^Focus: |^Prep: /,'');let t=db.tasks.find(x=>x.title===t0&&x.assignees[0]===ME&&x.mine);
  if(!t){const k=KW.find(([r])=>r.test(title));t={id:tid(),projectId:null,rel:lk.rel>=0&&lk.rel!=null?'p'+lk.rel:k?'p'+k[1]:null,dealId:lk.dealId??null,title:t0,assignees:[ME],start:null,end:null,est:60,priority:'P2',deadline:null,status:'scheduled',order:99,mine:1};db.tasks.push(t)}return t.id};
 const pick=n=>{const o=PEOPLE.filter(p=>p.id!==ME).map(p=>p.id);const r=[];while(r.length<n){const x=o[Math.floor(rnd()*o.length)];if(!r.includes(x))r.push(x)}return r};
 const mk=(date,start,dur,title,k,hue,extra={})=>{const kind={f:'focus',m:'meeting',v:'meeting',t:'task',p:'prep'}[k]||k;const lk=extra.links||{};delete extra.links;const b={id:'bl'+(db.nid++),title,kind,date,start,end:start+dur,hue,taskId:null,seriesId:null,attendeeIds:[],videoUrl:null,rsvp:'accepted',flexible:false,source:'manual',status:'planned',act:null,dealId:lk.dealId??null,companyId:lk.companyId||null,contactIds:lk.contactIds||[],where:k==='v'?'On site':null,...extra};if(lk.attendeeIds)b.attendeeIds=lk.attendeeIds;
  if(kind==='meeting'){if(!b.attendeeIds.length)b.attendeeIds=[ME,...pick(2+Math.floor(rnd()*3))];b.videoUrl=k==='v'?null:'meet.kalandra.example/'+title.toLowerCase().replace(/[^a-z0-9]+/g,'-').slice(0,28)}else if(kind!=='prep')b.taskId=taskFor(title,lk);
  db.blocks.push(b);return b};
 W.forEach(([d,s,dur,t,k,h,stt,act,links])=>{const b=mk(d,pm(s),dur,t,k,h,{links});if(stt){b.status=stt;b.act=act??0}});
 // generated weeks: W49 + W52..W02 fillers
 const gen=[];for(let d=addD(W50,-7);d<W50;d=addD(d,1))gen.push(d);for(let d=addD(W50,14);d<addD(W50,35);d=addD(d,1))gen.push(d);
 // series instances for W49..W02
 for(let d=addD(W50,-7);d<addD(W50,35);d=addD(d,1)){if(!isWork(d))continue;
  for(const s of db.series){if(!s.days.includes(dow(d)))continue;if(s.cad==='monthly'&&Math.ceil(+d.slice(8)/7)!==s.nth)continue;
   const att=s.att==='all'?PEOPLE.map(p=>p.id):s.att==='tB'?membersOf('tB').map(p=>p.id):s.att;mk(d,s.at,s.dur,s.title,'m',s.hue,{seriesId:s.id,attendeeIds:att,flexible:s.flex})}}
 for(const d of gen){if(!isWork(d))continue;const light=d>TODAY;let cur=480,n=0;
  while(cur<1020&&n<(light?3:6)){if(cur>=720&&cur<780){cur=780;continue}const[t,k,h,dur,links]=POOL[Math.floor(rnd()*POOL.length)];const en=cur+dur;
   const busy=db.blocks.some(b=>b.date===d&&b.start<en&&b.end>cur)||(cur<780&&en>720);if(busy||en>1020){cur+=30;continue}
   mk(d,cur,dur,t,k,h,{links});n++;cur=en+(light?90:(rnd()<.3?15:0))}}
 // past blocks get an actual status
 for(const b of db.blocks){if(b.date<TODAY&&b.status==='planned'){const r=rnd(),fut=b.taskId&&db.blocks.some(x=>x.taskId===b.taskId&&x.date>=TODAY);b.status=b.kind==='meeting'||fut||r<.82?'done':r<.92?'partial':'skipped';if(b.status==='partial')b.act=Math.round((b.end-b.start)/2/15)*15}}
 for(const t of db.tasks)delete t.mine;
 // assistant history seeded per person per day (team analytics); live changes add to it
 db.msgs=[{id:1,role:'ai',text:'Good morning, Megasari. Which deals do you want to move forward today?'}];
 return db}

// per-person daily stats for people without a calendar in this demo (deterministic)
const STATS={};(function(){let r=99;const R=()=>(r=(r*48271)%2147483647)/2147483647;
 for(const p of PEOPLE){STATS[p.id]={};for(let d='2026-09-28';d<='2027-01-10';d=addD(d,1)){if(!isWork(d)){continue}
  STATS[p.id][d]={assists:Math.floor(R()*5),conf:R()<.35?1+Math.floor(R()*2):0,focus:1+Math.floor(R()*8)/2,meet:1+Math.floor(R()*6)/2,oo:R()<.4?.5+Math.floor(R()*3)/2:0}}}})();

/* ================= state ================= */
const KEY='tb-proto-v3-bdv';
let DB;try{DB=JSON.parse(localStorage.getItem(KEY))}catch(x){DB=null}if(!DB||!DB.blocks)DB=seed();
const st={page:'home',date:TODAY,wk:monOf(nextWork(addD(TODAY,1))),cal:'week',tlp:'',sel:null,edit:false,rtab:'alloc',per:'this',scope:'me',aday:null,alog:'',sec:'flex',mday:0,exp:{},
 asst:!!(DB.ui&&DB.ui.asst),dark:!(DB.ui&&DB.ui.dark===false),allocP:'this',busy:false,timer:null,focus:'',signed:true,askTask:null,trend:false,ldone:{}};
function save(){DB.ui={asst:st.asst,dark:st.dark};try{localStorage.setItem(KEY,JSON.stringify(DB))}catch(x){}}
const B=id=>DB.blocks.find(b=>b.id===id),T=id=>DB.tasks.find(t=>t.id===id),PRJ=id=>DB.projects.find(p=>p.id===id),SER=id=>DB.series.find(s=>s.id===id);
const S=()=>DB.settings;
const primeW=()=>{const s=S();return s.primeOn===false?[[s.workStart,s.lunchStart],[s.lunchEnd,s.workEnd]]:(s.prime||[[540,660],[840,960]])};
const jumatFree=()=>S().jumat!==false;
const dayBlocks=d=>DB.blocks.filter(b=>b.date===d).sort((a,b)=>a.start-b.start||a.end-b.end);
const dur=b=>b.end-b.start;
const isPast=b=>b.date<TODAY||(b.date===TODAY&&b.end<=nowMin());
const isFlex=b=>b.seriesId?!!(SER(b.seriesId)||{}).flex:!!b.flexible;

/* ================= derived metrics (one function each, used by Home, Analytics, Assistant) ================= */
const PERIODS={this:['This week',()=>[monOf(TODAY),addD(monOf(TODAY),6)]],last:['Last week',()=>[addD(monOf(TODAY),-7),addD(monOf(TODAY),-1)]],next:['Next week',()=>[addD(monOf(TODAY),7),addD(monOf(TODAY),13)]],four:['Last 4 weeks',()=>[addD(monOf(TODAY),-21),addD(monOf(TODAY),6)]],month:['This month',()=>['2026-12-01','2026-12-31']]};
const rangeOf=k=>st.custom&&k==='custom'?st.custom:PERIODS[k][1]();
const perLabel=k=>{const[a,b]=rangeOf(k);return (k==='custom'?'Custom':PERIODS[k][0])+` (${fDs(a)} – ${fDs(b)})`};
const inR=(d,[a,b])=>d>=a&&d<=b;
const sumMin=(r,f)=>DB.blocks.filter(b=>inR(b.date,r)&&f(b)).reduce((s,b)=>s+dur(b),0);
const focusHrs=r=>sumMin(r,b=>b.kind==='focus'||b.kind==='task')/60;
const meetingHrs=r=>sumMin(r,b=>b.kind==='meeting')/60;
function fragmentedHrs(r){let tot=0;for(let d=r[0];d<=r[1];d=addD(d,1)){if(!isWork(d))continue;const bl=dayBlocks(d).filter(b=>b.status!=='skipped');if(!bl.length)continue;
 const iv=[...bl.map(b=>[b.start,b.end]),[S().lunchStart,S().lunchEnd]].sort((a,b)=>a[0]-b[0]);let cur=Math.max(S().workStart,iv[0][0]);
 for(const[s,en]of iv){if(s>cur){const g=Math.min(s,S().workEnd)-cur;if(g>0&&g<30)tot+=g}cur=Math.max(cur,en)}}return tot/60}
function lanes(bl){ // side-by-side layout for overlaps
 const out=new Map();let cl=[],end=-1;const flush=()=>{const cols=[];for(const b of cl){let c=cols.findIndex(e=>e<=b.start);if(c<0){c=cols.length;cols.push(0)}cols[c]=b.end;out.set(b.id,{c})}for(const b of cl)out.get(b.id).n=cols.length;cl=[]};
 for(const b of [...bl].sort((a,b)=>a.start-b.start)){if(b.start>=end&&cl.length)flush();cl.push(b);end=Math.max(end,b.end);if(cl.length===1)end=b.end}if(cl.length)flush();return out}
function conflicts(d){const bl=dayBlocks(d).filter(b=>b.status!=='skipped'),r=[];for(let i=0;i<bl.length;i++)for(let j=i+1;j<bl.length;j++)if(bl[j].start<bl[i].end&&bl[i].start<bl[j].end)r.push([bl[i],bl[j]]);return r}
const conflictsIn=r=>{let o=[];for(let d=r[0];d<=r[1];d=addD(d,1))o=o.concat(conflicts(d));return o};
const conflictWith=b=>conflicts(b.date).filter(p=>p.includes(b)).map(p=>p[0]===b?p[1]:p[0]);
const pjOf=t=>t&&PRJ(t.projectId||t.rel);
const tasksOf=p=>DB.tasks.filter(t=>t.projectId===p.id);
function projectProgress(p){const ts=tasksOf(p),dn=ts.filter(t=>t.status==='done').length;return{done:dn,total:ts.length,pct:ts.length?Math.round(dn/ts.length*100):0}}
function health(p){const{pct}=projectProgress(p),el=Math.max(0,Math.min(1,diffD(p.start,TODAY)/(p.weeks*7)))*100;if(pct>=100)return['Done','good','var(--up)'];if(pct>=el-10)return['On track','good','var(--up)'];if(pct>=el-25)return['At risk','okc','var(--warn)'];return['Behind','bad','var(--danger)']}
const projEnd=p=>addD(p.start,p.weeks*7-3);
function personLoad(pid,wkMon){const r=[wkMon,addD(wkMon,4)],cap=(S().workEnd-S().workStart-(S().lunchEnd-S().lunchStart))/60*5;
 if(pid===ME)return{h:(sumMin(r,()=>true))/60,cap};let h=0;for(let d=r[0];d<=r[1];d=addD(d,1)){const x=STATS[pid][d];if(x)h+=x.focus+x.meet}return{h,cap}}
const actMin=b=>b.status==='done'?(b.act??dur(b)):b.status==='partial'?(b.act??Math.round(dur(b)/2)):b.status==='skipped'?0:(isPast(b)?dur(b):0);
function pva(r){const bl=DB.blocks.filter(b=>inR(b.date,r)&&isPast(b));return{plan:bl.reduce((s,b)=>s+dur(b),0),act:bl.reduce((s,b)=>s+actMin(b),0),n:bl.length}}
function statusWord(kind,v){const s=S();if(kind==='focus')return v>=s.focusTarget?['Great','good']:v>=s.focusTarget*.75?['Ok','okc']:['Low','bad'];
 if(kind==='meet')return v<=s.meetingCap?['Great','good']:v<=s.meetingCap*1.2?['Ok','okc']:['Over','bad'];return v<=s.fragMax?['Great','good']:v<=s.fragMax*2?['Ok','okc']:['Over','bad']}
const nextFocus=()=>DB.blocks.filter(b=>b.kind==='focus'&&(b.date>TODAY||(b.date===TODAY&&b.start>=nowMin()))).sort((a,b)=>a.date.localeCompare(b.date)||a.start-b.start)[0];
const oneOnOneMin=wk=>sumMin([wk,addD(wk,6)],b=>b.seriesId&&(SER(b.seriesId)||{}).kind==='1:1');
const unscheduled=()=>DB.tasks.filter(t=>t.assignees.includes(ME)&&t.status==='todo'&&!DB.blocks.some(b=>b.taskId===t.id&&b.date>=TODAY)).sort((a,b)=>a.priority.localeCompare(b.priority)||String(a.deadline).localeCompare(String(b.deadline)));
function personStats(pid,r){let o={assists:0,conf:0,focus:0,meet:0,oo:0};
 const cal=pid===ME&&DB.blocks.some(b=>inR(b.date,r)); // my calendar exists from week 49; earlier weeks use the seeded history
 if(cal){o.focus=focusHrs(r);o.meet=meetingHrs(r);o.oo=sumMin(r,b=>b.seriesId&&(SER(b.seriesId)||{}).kind==='1:1')/60}
 for(let d=r[0];d<=r[1];d=addD(d,1)){const x=STATS[pid][d];if(!x)continue;o.assists+=x.assists;o.conf+=x.conf;if(!cal){o.focus+=x.focus;o.meet+=x.meet;o.oo+=x.oo}}
 if(pid===ME)for(const c of DB.changes)if(c.actor==='assistant'&&inR(c.at,r)){o.assists++;if(c.type==='resolve')o.conf++}
 return o}
const scopeIds=()=>st.scope==='me'?[ME]:st.scope==='team'?membersOf('tB').map(p=>p.id):PEOPLE.map(p=>p.id);
const scopeStats=r=>scopeIds().map(id=>personStats(id,r)).reduce((a,o)=>{for(const k in o)a[k]+=o[k];return a},{assists:0,conf:0,focus:0,meet:0,oo:0});
</script>
