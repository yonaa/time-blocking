<script>
/* ================= mutations (each one is a Change with Undo) ================= */
const snapDB=()=>JSON.stringify({...DB,ui:undefined});
function restore(s){const ui=DB.ui;DB=JSON.parse(s);DB.ui=ui}
function logChange(type,blockId,text,actor='me'){DB.changes.push({id:DB.nid++,at:TODAY,actor,type,blockId,text})}
function withUndo(label,fn){const s=snapDB();const r=fn();if(r===false)return;save();render();toast(label,()=>{restore(s);save();render();toast('Undone')});return r}
const clampT=(s,len)=>{s=Math.round(s/15)*15;return Math.max(G0,Math.min(G1-len,s))};
function createBlock(o){const b={id:'bl'+(DB.nid++),title:o.title||'New block',kind:o.kind||'focus',date:o.date,start:o.start,end:o.end,hue:o.hue||'orange',taskId:o.taskId||null,seriesId:null,attendeeIds:o.attendeeIds||[],videoUrl:null,rsvp:'accepted',flexible:false,source:o.source||'manual',status:'planned',act:null};DB.blocks.push(b);logChange('add',b.id,'Created '+b.title,o.source==='assistant'?'assistant':'me');return b}
function moveBlock(id,date,start){const b=B(id);if(!b)return;const len=dur(b);start=clampT(start,len);b.date=date;b.start=start;b.end=start+len;logChange('move',id,`Moved ${b.title} to ${fD(date)} ${fT(start)}`);return b}
function resizeBlock(id,end){const b=B(id);if(!b)return;end=Math.round(end/15)*15;b.end=Math.min(G1,Math.max(b.start+15,end));logChange('resize',id,`Resized ${b.title} to ${dur(b)} min`);return b}
function deleteBlock(id){const i=DB.blocks.findIndex(b=>b.id===id);if(i<0)return;const[b]=DB.blocks.splice(i,1);logChange('delete',id,'Deleted '+b.title);if(st.sel===id)st.sel=null;return b}
function setStatus(id,s){const b=B(id);if(!b)return;b.status=s;if(s==='partial'&&b.act==null)b.act=Math.round(dur(b)/2/15)*15;if(s==='done')b.act=null}
function scheduleTask(tid,date,start){const t=T(tid);if(!t)return;const p=pjOf(t);const len=t.est||60;start=clampT(start,len);const b=createBlock({title:t.title,kind:len>=60?'focus':'task',date,start,end:start+len,hue:p?p.hue:'orange',taskId:t.id});if(t.status==='todo')t.status='scheduled';return b}
function busyOf(d,excl=new Set(),extra=[]){return [...dayBlocks(d).filter(b=>!excl.has(b.id)&&b.status!=='skipped').map(b=>[b.start,b.end]),...extra.filter(x=>x.date===d).map(x=>[x.start,x.end]),[S().lunchStart,S().lunchEnd]]}
function findFree(from,len,extra=[],excl=new Set(),avoid=null,days=14){for(let i=0,d=from;i<days;i++,d=addD(d,1)){if(!isWork(d)||dow(d)===avoid)continue;const bz=busyOf(d,excl,extra);
 for(let s=Math.max(S().workStart,d===TODAY?Math.ceil(nowMin()/15)*15:0);s+len<=S().workEnd;s+=15)if(!bz.some(([a,b])=>a<s+len&&b>s))return{date:d,start:s,end:s+len}}return null}
function schedNext(tid){const t=T(tid);if(!t)return;const f=findFree(st.page==='home'&&st.date>=TODAY?st.date:TODAY,t.est||60);if(!f)return toast('No free slot in the next two weeks');
 withUndo(`Scheduled ${t.title} · ${fD(f.date)} ${fT(f.start)}`,()=>{const b=scheduleTask(tid,f.date,f.start);st.focus=`[data-b="${b.id}"]`})}

/* ================= assistant (deterministic, demo) ================= */
const AI_DELAY=450;
function say(text,extra={}){DB.msgs.push({id:DB.nid++,role:'ai',text,...extra})}
function propose(p){for(const x of DB.props)if(x.status==='pending')x.status='discarded';p.id='pr'+(DB.nid++);p.status='pending';p.adds=p.adds||[];p.moves=p.moves||[];p.prep=p.prep||[];DB.props.push(p);return p}
const ghostB=(o)=>({id:'g'+(DB.nid++),title:o.title,kind:o.kind,date:o.date,start:o.start,end:o.end,hue:o.hue,taskId:o.taskId||null,seriesId:null,attendeeIds:[],videoUrl:null,rsvp:'accepted',flexible:false,source:'assistant',status:'planned',act:null,dealId:null,companyId:null,contactIds:[],where:null,...o,id:'g'+(DB.nid++)});
function dayWord(t){t=t.toLowerCase();if(/\btoday\b/.test(t))return TODAY;if(/tomorrow/.test(t))return addD(TODAY,1);if(/next week/.test(t))return addD(monOf(TODAY),7);
 const i=DNL.findIndex(n=>t.includes(n.toLowerCase()));if(i>=0){let d=addD(TODAY,1);while(dow(d)!==i)d=addD(d,1);return d}return null}
/* ===== AI meeting arranger: client prime time, travel-aware, prep → meeting → recap chain ===== */
const OFFICE={lat:-6.2297,lng:106.8295,name:'Kalandra office (Kuningan)'},PRIMEW=[[540,660],[840,960]];
const km=(a,b)=>{const R=6371,t=x=>x*Math.PI/180,dl=t(b.lat-a.lat),dg=t(b.lng-a.lng),h=Math.sin(dl/2)**2+Math.cos(t(a.lat))*Math.cos(t(b.lat))*Math.sin(dg/2)**2;return 2*R*Math.asin(Math.sqrt(h))};
// ponytail: straight-line km at ~18 km/h Jakarta traffic + 15 min parking/lobby; swap for a maps API in production
const travelMin=(a,b)=>Math.ceil((15+km(a,b)/18*60)/15)*15;
function arrParse(t){const l=t.toLowerCase(),sh=s=>s.replace(/\b(PT|Tbk|Group|Indonesia)\b\.?/g,'').trim().toLowerCase();
 let d=DEALS.find(x=>l.includes(x.name.toLowerCase())),k=CONTACTS.find(c=>l.includes(c.name.toLowerCase()))||CONTACTS.find(c=>new RegExp('\\b'+c.name.split(' ')[0].toLowerCase()+'\\b').test(l)&&(!d||c.co===d.co)),c=COMPANIES.find(x=>sh(x.name).length>3&&l.includes(sh(x.name)));
 if(!d&&(k||c)){const co=(k&&k.co)||c.id;d=DEALS.filter(x=>x.co===co&&x.stage<6).sort((a,b)=>(b.own===ME)-(a.own===ME))[0]}
 if(d){c=c||CO(d.co);k=k||CT(d.contact)}else if(k)c=CO(k.co);
 const onsite=/visit|on.?site|in person|kunjungan|their office|at the client/i.test(t),call=/\bcall\b/i.test(t)&&!onsite,len=call?30:onsite?60:45;
 const from=/next week/i.test(t)?addD(monOf(TODAY),7):nextWork(addD(TODAY,1)),to=/next week/i.test(t)?addD(monOf(TODAY),11):addD(from,9);
 return{d,k,c,onsite,len,from,to}}
function arrCandidates(q){const out=[],pre=30,rec=15;
 for(let d=q.from;d<=q.to;d=addD(d,1)){if(!isWork(d))continue;const bl=dayBlocks(d).filter(b=>b.status!=='skipped');
  for(const[a,z]of primeW())for(let s=a;s+q.len<=z;s+=15){
   const prevSite=bl.filter(b=>b.end<=s&&b.where==='On site'&&b.companyId).sort((x,y)=>y.end-x.end)[0],origin=q.onsite&&prevSite?CO(prevSite.companyId):OFFICE,tIn=q.onsite?travelMin(origin,q.c):0,tOut=q.onsite?travelMin(q.c,OFFICE):0;
   const w0=s-tIn-pre,w1=s+q.len+tOut+rec;if(w0<S().workStart||w1>S().workEnd)continue;if(jumatFree()&&dow(d)===5&&w1>690&&w0<780)continue; // keep Friday prayers free
   if(bl.some(b=>b.start<w1&&b.end>w0))continue;
   const near=bl.filter(b=>b.where==='On site'&&b.companyId&&km(CO(b.companyId),q.c)<6).length,score=diffD(q.from,d)*10-(near?25:0)+(s%60?2:0);
   out.push({d,s,tIn,tOut,origin:origin.name||origin.name,near,score});break}}
 return out.sort((a,b)=>a.score-b.score).filter((x,i,arr)=>arr.findIndex(y=>y.d===x.d)===i).slice(0,3)}
function arrangeMeeting(t){const q=arrParse(t);
 if(!q.c)return say('Who should I meet? Name a contact, company or deal, for example: <i>Arrange an on-site meeting with Rina Wulandari about Branch CRM next week</i>.');
 let opts=arrCandidates(q),ext='';if(!opts.length){const q2={...q,from:addD(q.to,1),to:addD(q.to,7)};opts=arrCandidates(q2);if(opts.length)ext=`Nothing fits between ${fD(q.from)} and ${fD(q.to)}, so I looked one week later. `}if(!opts.length)return say(`I couldn't find ${q.len} free minutes in client prime time (09–11, 14–16) between ${fD(q.from)} and ${fD(q.to)}${q.onsite?' with travel time':''}. Try next week, or mark internal meetings flexible.`);
 DB.arr={q:{...q,d:q.d&&q.d.id,k:q.k&&q.k.id,c:q.c.id},opts};
 say(`${ext}Here ${opts.length>1?'are':'is'} ${opts.length} option${opts.length>1?'s':''} for ${q.onsite?'an on-site meeting':'a '+(q.len===30?'call':'video meeting')} with <b>${e(q.k?q.k.name:q.c.name)}</b>${q.d?` about <b>${e(q.d.name)}</b> (${e(STAGES[q.d.stage])})`:''}, all inside client prime time${q.onsite?', with Jakarta travel time from your previous stop':''}:`,{arr:opts.map((o,i)=>({i,label:`${fD(o.d)} ${fT(o.s)}`,sub:q.onsite?`${o.tIn} min travel from ${o.origin}${o.near?' · near another visit that day':''}`:'prep 30 min before, recap after'}))})}
function arrPick(i){const A=DB.arr;if(!A||!A.opts[i])return;const q=A.q,o=A.opts[i],c=CO(q.c),k=q.k&&CT(q.k),d=q.d!=null?DL(q.d):null,who=k?k.name:c.name,co=c.name.replace(/\b(PT|Tbk)\b\.?/g,'').trim();
 const base={dealId:q.d??null,companyId:c.id,contactIds:k?[k.id]:[],source:'assistant'},adds=[],prep=[];let cur=o.s-o.tIn-30;
 prep.push(ghostB({...base,title:`Prep: ${co} dossier (${who}${d?', '+STAGES[d.stage]:''})`,kind:'prep',date:o.d,start:cur,end:cur+30,hue:'grey'}));cur+=30;
 if(o.tIn){adds.push(ghostB({...base,title:`Travel to ${co} (~${o.tIn} min)`,kind:'task',date:o.d,start:cur,end:cur+o.tIn,hue:'grey'}));cur+=o.tIn}
 adds.push(ghostB({...base,title:`${q.onsite?'Visit':q.len===30?'Call':'Meeting'}: ${who} · ${co}`,kind:'meeting',date:o.d,start:o.s,end:o.s+q.len,hue:'green',attendeeIds:[ME],where:q.onsite?'On site':null,videoUrl:q.onsite?null:'meet.kalandra.example/'+co.toLowerCase().replace(/[^a-z0-9]+/g,'-'),rsvp:'accepted',flexible:false}));cur=o.s+q.len;
 if(o.tOut){adds.push(ghostB({...base,title:`Travel back to office (~${o.tOut} min)`,kind:'task',date:o.d,start:cur,end:cur+o.tOut,hue:'grey'}));cur+=o.tOut}
 prep.push(ghostB({...base,title:`Recap + log in CRM: ${co}`,kind:'prep',date:o.d,start:cur,end:cur+15,hue:'grey'}));
 const nt={id:'k'+(DB.nid++),projectId:null,rel:d&&pjOfDeal(d.id)?pjOfDeal(d.id).id:null,dealId:q.d??null,title:`Send follow-up to ${who} · ${co}`,assignees:[ME],start:null,end:null,est:15,priority:'P1',deadline:nextWork(addD(o.d,1)),status:'todo',order:1};
 const p=propose({prompt:'arrange',adds,prep,newTasks:[nt],arrange:true});DB.arr=null;
 say(`Booked as a draft: <b>${fD(o.d)} ${fT(o.s)}</b> with ${e(who)}. I added ${o.tIn?'travel both ways, ':''}a 30-minute prep with the deal dossier, a recap to log the meeting in the CRM, and a follow-up task due ${fD(nt.deadline)}. Confirm to send the invite.`,{pid:p.id});navTo(o.d,p)}
/* ===== reverse planning: book the remaining path backward from the close date ===== */
const PATH=[[3,'Draft proposal','focus',120,'blue'],[3,'Internal pricing approval','task',30,'yellow'],[4,'Proposal walkthrough with','meeting',60,'green'],[5,'Negotiation with','meeting',60,'green'],[5,'Legal review prep','task',60,'orange'],[5,'Contract signing with','meeting',30,'green']];
function slotOn(d,len,taken){const w=primeW();for(const[a,z]of [...w,[S().workStart,S().workEnd]])for(let s=a;s+len<=z;s+=15){if(s<S().lunchEnd&&s+len>S().lunchStart)continue;if(jumatFree()&&dow(d)===5&&s+len>690&&s<780)continue;
  if([...dayBlocks(d),...taken.filter(x=>x.date===d)].some(b=>b.status!=='skipped'&&b.start<s+len&&b.end>s))continue;return s}return null}
function reversePlan(t){const l=t.toLowerCase(),d=DEALS.find(x=>l.includes(x.name.toLowerCase()))||DEALS.find(x=>x.own===ME&&x.stage<6&&l.includes(CO(x.co).name.toLowerCase().split(' ')[0]));
 if(!d)return say('Which deal? For example: <i>Plan backward from the close date for Branch CRM</i>.');if(d.stage>=6)return say(`${e(d.name)} is already won.`);
 const c=CO(d.co),k=CT(d.contact),co=c.name.replace(/\b(PT|Tbk)\b\.?/g,'').trim(),steps=PATH.filter(x=>x[0]>=Math.max(3,d.stage)||(x[0]===3&&d.stage<3)).filter(x=>x[0]>=d.stage||d.stage<3);
 const adds=[],first=nextWork(addD(TODAY,1));let cursor=d.close,late=false;
 for(let i=steps.length-1;i>=0;i--){const[st0,name,kind,len,hue]=steps[i];let day=addD(cursor,-(i===steps.length-1?1:3)),s=null;
  for(let n=0;n<15;n++,day=addD(day,-1)){if(day<first)break;if(!isWork(day))continue;s=slotOn(day,len,adds);if(s!=null)break}
  if(s==null){late=true;day=null;for(let n=0,dd=first;n<20;n++,dd=addD(dd,1)){if(!isWork(dd))continue;const x=slotOn(dd,len,adds);if(x!=null&&!adds.some(a=>a.date>dd)){day=dd;s=x;break}}if(!day)continue}
  adds.unshift(ghostB({title:`${name}${kind==='meeting'?' '+(k?k.name.split(' ')[0]:co):''} · ${co}`,kind,date:day,start:s,end:s+len,hue,dealId:d.id,companyId:c.id,contactIds:k?[k.id]:[],where:kind==='meeting'&&/walkthrough|signing/i.test(name)?'On site':null,videoUrl:kind==='meeting'&&/Negotiation/.test(name)?'meet.kalandra.example/'+co.toLowerCase().replace(/[^a-z0-9]+/g,'-'):null,attendeeIds:kind==='meeting'?[ME]:[]}));cursor=day}
 adds.sort((a,b)=>a.date.localeCompare(b.date)||a.start-b.start);
 const last=adds[adds.length-1],slip=last&&last.date>d.close;
 const p=propose({prompt:'reverse',adds,reverse:true,dealId:d.id});
 say(`${slip||late?`<b>The path no longer fits.</b> Working backward from the close date ${fD(d.close)}, the remaining steps start before tomorrow, so I packed them from ${fD(first)}; the last step lands ${fD(last.date)}${slip?`, after the close date. Consider moving the close date in the CRM`:''}.`:`Working backward from the close date <b>${fD(d.close)}</b>, here is the remaining path for <b>${e(d.name)}</b> (${e(STAGES[d.stage])}):`}<ol style="margin:6px 0 0;padding-left:18px">${adds.map(b=>`<li>${fD(b.date)} ${fT(b.start)} · ${e(b.title.split(' · ')[0])}</li>`).join('')}</ol>`,{pid:p.id});if(adds[0])navTo(adds[0].date,p)}
function logRecap(b,how){if(!b||b.logged)return;b.logged=how||true;const id=blkDeal(b),d=id!=null&&DL(id),r=recapOf(b),who=CT(b.contactIds&&b.contactIds[0]||(d&&d.contact));
 DB.tasks.push({id:'k'+(DB.nid++),projectId:null,rel:d&&pjOfDeal(d.id)?pjOfDeal(d.id).id:null,dealId:id,title:`${r.next[0]}${who?' · '+who.name.split(' ')[0]:''}`,assignees:[ME],start:null,end:null,est:30,priority:'P1',deadline:nextWork(addD(TODAY,1)),status:'todo',order:2});
 logChange('log',b.id,`Logged recap of ${b.title} to the CRM`,how==='auto'?'assistant':'me')}
function setAutopilot(on){const s=S();s.autopilot=on;
 for(const b of DB.blocks){if(!isCRM(b)||b.date<TODAY)continue;if(on&&dur(b)>15){b.full=dur(b);b.end=b.start+15}else if(!on&&b.full){b.end=b.start+b.full;delete b.full}}
 if(on)for(const b of DB.blocks)if(b.kind==='meeting'&&bCat(b)==='client'&&isPast(b)&&!b.logged&&b.date>=addD(TODAY,-14))logRecap(b,'auto')}
function fitTask(title,day){let t=DB.tasks.find(x=>x.assignees.includes(ME)&&x.title.toLowerCase()===title.toLowerCase())||DB.tasks.find(x=>x.assignees.includes(ME)&&x.title.toLowerCase().includes(title.toLowerCase().slice(0,24)));
 const newT=t?null:{id:'k'+(DB.nid++),projectId:null,title:title.replace(/^\w/,c=>c.toUpperCase()),assignees:[ME],start:null,end:null,est:60,priority:'P2',deadline:null,status:'todo',order:50};const task=t||newT,len=task.est||60,prepL=15;
 let note='';if(!isWork(day))note=`${fD(day)} is ${HOL[day]?e(HOL[day]):'a weekend day'}, so I looked from ${fD(nextWork(day))}. `;
 let best=null;for(let i=0,d=nextWork(day);i<10&&!best;i++,d=addD(d,1)){if(!isWork(d))continue;
  for(let s=S().workStart;s+len+prepL<=S().workEnd;s+=15){const e2=s+len+prepL;if(s<S().lunchEnd&&e2>S().lunchStart)continue;if(d===TODAY&&s<nowMin())continue;
   const ov=dayBlocks(d).filter(b=>b.start<e2&&b.end>s&&b.status!=='skipped');if(ov.some(b=>!isFlex(b)))continue;if(!best||ov.length<best.ov.length)best={d,s,ov};if(!ov.length)break}
  if(best&&best.d!==nextWork(day))note+=`${fD(nextWork(day))} is fully booked with fixed blocks. `}
 if(!best)return say(`I couldn't find ${len} minutes in the next two weeks without moving fixed meetings. Mark more meetings flexible in <button class="lk" data-goset="flex">Settings</button> and ask again.`);
 const pj=pjOf(task),hue=pj?pj.hue:'orange';const prep=ghostB({title:'Prep: '+task.title,kind:'prep',date:best.d,start:best.s,end:best.s+prepL,hue:'grey'}),add=ghostB({title:task.title,kind:'focus',date:best.d,start:best.s+prepL,end:best.s+prepL+len,hue,taskId:task.id});
 const win=[{date:best.d,start:best.s,end:best.s+prepL+len}],excl=new Set(best.ov.map(b=>b.id)),moves=[];
 for(const b of best.ov){const se=SER(b.seriesId),to=findFree(best.d,dur(b),[...win,...moves.map(m=>({...m.to}))],excl,se?se.avoid:null);if(!to)return say(`I'd need to move ${e(b.title)}, but there is no free slot for it this fortnight.`);moves.push({id:b.id,from:{date:b.date,start:b.start,end:b.end},to})}
 const p=propose({prompt:title,adds:[add],moves,prep:[prep],newTask:newT});
 say(`${note}On it. I can make this time work${moves.length?'':' without moving anything'}: <b>${e(task.title)}</b> on <b>${fD(best.d)} ${fT(add.start)}</b>.`,{pid:p.id});
 navTo(best.d,p)}
function navTo(d,p){if(st.page==='cal'&&st.cal==='month'){st.mo=d.slice(0,8)+'01';st.msel=d}else if(st.page==='cal'&&st.cal==='week'){st.wk=monOf(d);st.mday=Math.max(0,Math.min(4,diffD(st.wk,d)))}else{st.page='home';st.date=d}st.sel=null}
function planDay(list){let d=st.page==='home'&&isWork(st.date)&&st.date>=TODAY?st.date:null,note='';
 const items=list?list.map(t=>({id:null,title:t.replace(/\s*\((\d+)\s*m(in)?\)/i,''),est:+((t.match(/\((\d+)\s*m/i)||[])[1]||60),projectId:null})):unscheduled().slice(0,6);
 const need=Math.max(120,items.reduce((s,t)=>s+(t.est||60),0)+60);
 const free=x=>{let s=0;const bz=busyOf(x);for(let m=S().workStart;m<S().workEnd;m+=15)if(!bz.some(([a,b])=>a<m+15&&b>m))s+=15;return s};
 if(!d||free(d)<need){const from=d||nextWork(TODAY);let x=from;for(let i=0;i<20&&free(x)<need;i++)x=nextWork(addD(x,1));if(d)note=`${fD(d)} has little room left, so I used ${fD(x)}. `;else if(st.date===TODAY&&!isWork(TODAY))note=`Today is ${DNL[dow(TODAY)]}. ${fD(from)}${x!==from?' to '+fD(addD(x,-1)):''} ${x!==from?'are':'is'} already full, so the first day with room is ${fD(x)}. `;d=x}
 const adds=[],newTasks=[];let miss=0;for(const t of items){const f=findFree(d,t.est||60,adds,new Set(),null,1);if(!f){miss++;continue}let tid=t.id;if(!tid){tid='k'+(DB.nid++);newTasks.push({id:tid,projectId:null,title:t.title,assignees:[ME],start:null,end:null,est:t.est,priority:'P2',deadline:d,status:'todo',order:60})}
  const pj=pjOf(t);adds.push(ghostB({title:t.title,kind:(t.est||60)>=60?'focus':'task',date:d,start:f.start,end:f.end,hue:pj?pj.hue:HUES[adds.length%HUES.length],taskId:tid}))}
 if(!adds.length)return say(`${note}I couldn't fit any of those tasks into ${fD(d)}.`);
 const p=propose({prompt:'plan',adds,newTasks});say(`${note}Here's a plan for <b>${fD(d)}</b>: ${nn(adds.length,'block')} from ${list?'your list':'your backlog, highest priority first'}.${miss?` ${miss} didn't fit.`:''}`,{pid:p.id});navTo(d,p)}
function resolveIn(r){const cf=conflictsIn(r);if(!cf.length)return say('No conflicts in this range. Nothing to resolve.');
 const moves=[],excl=new Set(),stuck=[];for(const[a,b]of cf){const m=[a,b].find(x=>isFlex(x)&&!excl.has(x.id));if(!m){if(!excl.has(a.id)&&!excl.has(b.id))stuck.push(a.title+' and '+b.title);continue}
  excl.add(m.id);const se=SER(m.seriesId),to=findFree(m.date,dur(m),moves.map(x=>x.to),excl,se?se.avoid:null);if(to)moves.push({id:m.id,from:{date:m.date,start:m.start,end:m.end},to})}
 if(!moves.length)return say(`These overlap but neither side is flexible: ${e(stuck.join('; '))}. Mark one flexible in <button class="lk" data-goset="flex">Settings</button>.`);
 const p=propose({prompt:'resolve',moves,resolve:true});say(`I can clear ${nn(moves.length,'conflict')} by moving flexible meetings:`,{pid:p.id})}
function projDraft(text){const wk=+((text.match(/(\d+)\s*weeks?/i)||[])[1]||8),tm=/dimas|team a/i.test(text)?'tA':'tB';
 let title=((text.match(/for\s+(.+?)(,|\s+which|\s+with|$)/i)||[])[1]||'New project').replace(/^(developing|develop|creating|create|building|build|making|make|expanding|expand)\s+(a\s+|an\s+|the\s+)?/i,'');title=title.replace(/\b\w/g,c=>c.toUpperCase()).replace(/\b(For|And|Of|The|A|An|To|In)\b/g,w=>w.toLowerCase()).replace(/^\w/,c=>c.toUpperCase());
 const mem=membersOf(tm).filter(p=>p.id!==ME).map(p=>p.id),start=addD(monOf(TODAY),7),n=4,w=Math.max(2,Math.round(wk*3/8)),step=Math.max(1,Math.floor((wk-w)/(n-1)));
 const T4=['Map stakeholders and the buying center','Run discovery workshops with the PIC','Build the solution proposal and pricing','Negotiate, legal review and sign-off'];
 const phases=T4.map((t,i)=>{const off=Math.min(i*step,wk-w),wks=i===n-1?wk-off:w;return{title:t,off,weeks:wks,assignees:i===n-1?mem:[mem[i]]}});
 const hol=Object.keys(HOL).filter(d=>d>=start&&d<=addD(start,wk*7)).map(d=>HOL[d].replace(' (Christmas Day)','')).join(', ');
 const p=propose({prompt:text,draft:{title,teamId:tm,weeks:wk,start,hue:'purple',phases,hol}});
 say(`Sure thing! Here's a ${wk}-week plan for ${e(team(tm).short)} with ${n} overlapping phases. It's shown on the timeline.`,{pid:p.id});st.page='cal';st.cal='tl';st.tlp=''}
function notifyLast(){const p=[...DB.props].reverse().find(x=>x.draft&&x.status==='confirmed');if(!p)return say('There is no confirmed project to notify people about yet.');if(p.notified)return say('I already notified them.');
 const pr=PRJ(p.projectId),ids=[...new Set(tasksOf(pr).flatMap(t=>t.assignees))];p.notified=true;DB.notices.push({id:DB.nid++,to:ids,projectId:pr.id,text:`${pr.title}: ${nn(ids.length,'assignee')} told about their tasks and deadlines`,at:TODAY});
 say(`Consider it done! I've sent ${nn(ids.length,'person')} their tasks and deadlines for <button class="lk" data-project="${pr.id}">${e(pr.title)}</button>.`);setTimeout(()=>toast('Notification sent'),0)}
function confirmProp(id){const p=DB.props.find(x=>x.id===id);if(!p||p.status!=='pending')return;
 withUndo(p.draft?'Project created':`${nn(p.adds.length+p.moves.length,'change')} applied${p.prep.length?' (plus prep time)':''}`,()=>{
  for(const t of [...(p.newTasks||[]),...(p.newTask?[p.newTask]:[])])if(!T(t.id))DB.tasks.push(clone(t));
  for(const b of [...p.adds,...p.prep]){DB.blocks.push({...clone(b),id:'bl'+(DB.nid++)});logChange('add',b.id,`Added ${b.title} on ${fD(b.date)} ${fT(b.start)}`,'assistant');const t=T(b.taskId);if(t&&t.status==='todo')t.status='scheduled'}
  for(const m of p.moves){const b=B(m.id);if(!b)continue;Object.assign(b,m.to);logChange(p.resolve?'resolve':'move',b.id,`${p.resolve?'Resolved a conflict by moving':'Moved'} ${b.title} to ${fD(m.to.date)} ${fT(m.to.start)}`,'assistant')}
  if(p.draft){const d=p.draft,pid='p'+(DB.nid++);const ids=d.phases.map((ph,i)=>{const t={id:pid+'t'+i,projectId:pid,title:ph.title,assignees:ph.assignees,start:addD(d.start,ph.off*7),end:addD(d.start,(ph.off+ph.weeks)*7-3),est:240,priority:'P2',deadline:addD(d.start,(ph.off+ph.weeks)*7-3),status:'todo',order:i};DB.tasks.push(t);return t.id});
   DB.projects.unshift({id:pid,title:d.title,teamId:d.teamId,ownerId:ME,hue:d.hue,start:d.start,weeks:d.weeks,status:'active',taskIds:ids});p.projectId=pid;st.tlp=pid;logChange('confirm',null,'Created project '+d.title,'assistant')}
  p.status='confirmed';
  if(p.draft)say('Would you like me to notify them about their tasks and deadlines?',{ask:'notify'});else say('Done. Your calendar is updated.')})}
function discardProp(id){const p=DB.props.find(x=>x.id===id);if(!p||p.status!=='pending')return;p.status='discarded';say('Discarded. Nothing changed on your calendar.');save();render()}
function reply(text){const t=text.trim(),l=t.toLowerCase();
 if(st.offline||(typeof navigator!=='undefined'&&navigator.onLine===false))return DB.msgs.push({id:DB.nid++,role:'ai',kind:'err',text:"Couldn't reach the assistant. Check your connection and try again.",retry:t});
 if(/\b(arrange|set up|book|organi[sz]e)\b.*\b(meeting|visit|call|demo)\b|\bmeet with\b|\bvisit\b/i.test(t)){st.askTask=null;return arrangeMeeting(t)}
 if(/plan .*(back|close)|reverse.?plan|back.?plan|path to close/i.test(t)){st.askTask=null;return reversePlan(t)}
 if(st.askTask){const d=dayWord(l);if(d){const x=st.askTask;st.askTask=null;return fitTask(x,d)}}
 if(/^(yes|ya|sure|ok|please)|notify/.test(l)&&DB.props.some(x=>x.draft&&x.status==='confirmed'&&!x.notified))return notifyLast();
 if(/create (a |an )?(task|project|plan|account plan)|plan a project|break .* into|project for/.test(l))return projDraft(t);
 if(/resolve|conflict/.test(l)){const r=st.page==='cal'?[st.wk,addD(st.wk,4)]:[monOf(st.date),addD(monOf(st.date),6)];if(!conflictsIn(r).length){const n=[addD(monOf(TODAY),7),addD(monOf(TODAY),11)];if(conflictsIn(n).length){if(st.page==='cal')st.wk=n[0];else st.date=n[0];return resolveIn(n)}}return resolveIn(r)}
 const wm=t.match(/(?:work on|working on|find time for|schedule|fit in|fit)\s*(?:this task:?\s*)?(.+)/i);
 if(wm){let title=wm[1].replace(/\s+(today|tomorrow|next week|on \w+day|\w+day)\.?$/i,'').replace(/[.?!]$/,'').trim();const d=dayWord(wm[1]);if(!d){st.askTask=title;return say('I can make this time work. When would you like to do it?')}return fitTask(title,d)}
 if(/plan (my |this |the )?(day|today)|tasks? for today|plan today/.test(l))return planDay(null);
 const parts=t.split(/\n|;|,(?![^(]*\))/).map(x=>x.trim()).filter(Boolean);if(parts.length>=2)return planDay(parts);
 if(/^(hi|hello|hey|halo|good (morning|afternoon))/.test(l))return say('Hello, how can I help you?');
 say('I can plan your day from your backlog or a list of tasks, fit a task into your week, resolve conflicts, or break a project into tasks for your team. Try one of the suggestions below.')}
function send(text){if(!text.trim()||st.busy)return;DB.msgs.push({id:DB.nid++,role:'me',text});st.busy=true;save();render();scrollMsgs();
 setTimeout(()=>{st.busy=false;try{reply(text)}catch(x){DB.msgs.push({id:DB.nid++,role:'ai',kind:'err',text:"Couldn't reach the assistant. Try again.",retry:text})}save();render();scrollMsgs()},AI_DELAY)}
const scrollMsgs=()=>{const m=$('#msgs');if(m)m.scrollTop=m.scrollHeight};

/* ================= render ================= */
const NAV=[['home','Home','home'],['cal','Calendar','cal'],['an','Analytics','chart']];
const seen=new Set(['home']);
const anchor=()=>st.page==='home'?st.date:st.cal==='week'?addD(st.wk,isTab()?(st.w3||0):st.mday||0):st.cal==='month'?(st.msel||st.mo||st.date):st.date;
function setView(v){const a=anchor();st.focus=`[data-view="${v}"]`;closeAll();
 if(v==='day'){st.date=a;st.sel=null;return st.page==='home'?render():go('home')}
 st.cal=v;if(v==='week'){const w=isWork(a)?a:nextWork(a);st.wk=monOf(w);st.mday=Math.max(0,Math.min(4,diffD(st.wk,w)));st.w3=diffD(st.wk,w)>2?2:0}
 if(v==='month'){st.mo=a.slice(0,8)+'01';st.msel=a}
 if(v==='tl')st.date=a;
 return st.page==='cal'?render():go('cal')}
const mqOk=q=>!!(window.matchMedia&&matchMedia(q).matches);
// Compact is the default with a mouse; a touch screen starts on Comfort until the user picks Compact
const wantCompact=()=>S().dens?S().dens==='compact':!mqOk('(any-pointer:coarse)');
const compactOn=()=>wantCompact()&&mqOk('(pointer:fine)')&&!isM();
function render(){
 document.body.className=(st.dark?'':'light')+(S().vivid?' vivid':'')+(compactOn()?' compact':'');
 $('#signin').hidden=st.signed;$('#app').hidden=!st.signed;if(!st.signed)return;
 $('#nav').innerHTML=NAV.map(([k,l,ic])=>`<button class="nv ${st.page===k&&!(st.asst&&st.asstNav)?'on':''}" data-page="${k}" aria-label="${l}" ${st.page===k?'aria-current="page"':''}>${svg(ic,22)}<span class="tip">${l}</span></button>`).join('')+`<button class="nv ${st.asst?'on':''}" data-asst aria-label="Assistant" aria-pressed="${st.asst}">${svg('spark',22)}<span class="tip">Assistant</span></button>`;
 $('#nav2').innerHTML=`<button class="nv ${st.page==='set'?'on':''}" data-page="set" aria-label="Settings" ${st.page==='set'?'aria-current="page"':''}>${svg('sliders',22)}<span class="tip">Settings</span></button><button class="nv" data-themetoggle aria-label="Switch to ${st.dark?'light':'dark'} theme">${svg(st.dark?'moon':'sun',22)}<span class="tip">${st.dark?'Light':'Dark'} theme</span></button><button class="nv" data-logout aria-label="Log out">${svg('out',22)}<span class="tip">Log out</span></button>`;
 $('#tab').innerHTML=[['home','Today','home'],['cal','Calendar','cal']].map(([k,l,ic])=>`<button class="${st.page===k&&!st.asst?'on':''}" data-page="${k}" ${st.page===k?'aria-current="page"':''}>${svg(ic,22)}${l}</button>`).join('')+`<button class="${st.asst?'on':''}" data-asst aria-pressed="${st.asst}">${svg('spark',22)}Assistant</button><button class="${st.page==='an'&&!st.asst?'on':''}" data-page="an">${svg('chart',22)}Analytics</button><button class="${st.page==='set'?'on':''}" data-more aria-haspopup="dialog">${svg('more',22)}More</button>`;
 $('#tpill').innerHTML=st.timer?`<button class="tpill" data-goto="${st.timer.id}" aria-label="Focus timer ${mmss(tLeft())}, open block"><span data-tleft>${mmss(tLeft())}</span><span style="font:700 12px 'Libre Franklin'">${st.timer.paused?'Paused':'Focus'}</span></button>`:'';
 $('#hdr').innerHTML=hdrHTML();
 const tlw0=$('[data-tlw]'),tls=tlw0?tlw0.scrollLeft:null;
 $('#view').innerHTML=st.loading?skel():({home:vHome,cal:vCal,an:vAnalytics,set:vSettings})[st.page]();
 const rp=$('#rp');rp.hidden=st.page!=='home';if(!rp.hidden)rp.innerHTML=isM()?mobileRP():rpHTML();
 const a=$('#asst'),q=$('#askQ'),qv=q?q.value:'',qf=q&&document.activeElement===q;a.hidden=!st.asst;if(st.asst){a.innerHTML=asstHTML();const q2=$('#askQ');q2.value=qv;if(qf)q2.focus()}
 if(dw.cur&&!$('#drawer').hidden)fillDrawer();
 const tlw=$('[data-tlw]');if(tlw)tlw.scrollLeft=tls!=null?tls:Math.max(0,(wIdx(TODAY)-1)*140);
 stickBar();
 if(st.focus){const f=$(st.focus);if(f)f.focus({preventScroll:false});st.focus=''}
}
function mobileRP(){const r=rangeOf(st.allocP);return `<details class="card" data-mo="alloc" ${st.mo&&st.mo.alloc?'open':''}><summary class="head" style="cursor:pointer;min-height:44px;list-style:none"><b class="strong">Allocation</b><span class="s muted">Focus ${fH(focusHrs(r)*60)}h · Meetings ${fH(meetingHrs(r)*60)}h ${svg('chev',16)}</span></summary>${allocHTML()}</details>
 <details class="card" data-mo="tasks" ${st.mo&&st.mo.tasks?'open':''}><summary class="head" style="cursor:pointer;min-height:44px;list-style:none"><b class="strong">Backlog · ${unscheduled().length}</b>${svg('chev',16)}</summary>${tasksHTML()}</details>${st.sel&&B(st.sel)?'':''}`}
const skel=()=>`<div class="sk" style="height:44px;width:40%"></div><div class="sk" style="height:520px"></div>`;
function go(p){closeAll();closeDrawer(true);st.page=p;st.sel=null;st.edit=false;if(isM()&&st.asst)st.asst=false;scrollTo(0,0);
 if(!seen.has(p)){seen.add(p);st.loading=true;render();setTimeout(()=>{st.loading=false;render()},300)}else render();$('#title')&&$('#title').focus({preventScroll:true})}
function stickBar(){const h=$('#hdr'),t=$('.tbar'),r=document.documentElement.style;r.setProperty('--hh',(h?h.offsetHeight:0)+'px');r.setProperty('--tbh',(t&&!isM()?t.offsetHeight-20:0)+'px')}
addEventListener('scroll',()=>{const t=$('.tbar');if(t)t.classList.toggle('stuck',t.getBoundingClientRect().top<=($('#hdr').offsetHeight+1))},{passive:true});
let lastW=innerWidth;addEventListener('resize',()=>{if((lastW<=720)!==(innerWidth<=720)){lastW=innerWidth;render()}else stickBar()});

/* ================= overlays ================= */
function toast(m,undo){const t=$('#toast');t.textContent=m;toast.undo=undo||null;if(undo){const b=document.createElement('button');b.className='lk';b.id='undoBtn';b.textContent='Undo';t.append(b)}const c=document.createElement('button');c.className='ghost';c.dataset.tclose='';c.setAttribute('aria-label','Dismiss');c.innerHTML=svg('x',16);t.append(c);t.hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>{t.hidden=true;toast.undo=null},undo?6000:3200)}
const closeAll=()=>{for(const m of $$('.pop'))m.hidden=true;for(const b of $$('[data-dd][aria-expanded]'))b.setAttribute('aria-expanded','false')};
const toggle=(menu,btn)=>{const open=menu.hidden;closeAll();menu.hidden=!open;btn.setAttribute('aria-expanded',open);if(open){fitPop(menu,btn);(menu.querySelector('.item.on')||menu.querySelector('.item'))?.focus()}};
function fitPop(m,b){m.pinned=0;if(m.dataset.css!==undefined)m.style.cssText=m.dataset.css;else m.dataset.css=m.style.cssText;
 let a=m.parentElement,c=null;while(a&&a!==document.body){const o=getComputedStyle(a);if(o.overflowX!=='visible'||o.overflowY!=='visible'){c=a;break}a=a.parentElement}
 const r=m.getBoundingClientRect(),ar=c?c.getBoundingClientRect():{left:0,top:0,right:innerWidth,bottom:innerHeight};if(!r.width)return;
 if(r.left>=Math.max(8,ar.left)&&r.top>=ar.top&&r.right<=Math.min(innerWidth-8,ar.right)&&r.bottom<=Math.min(innerHeight-8,ar.bottom))return;
 const br=b.getBoundingClientRect(),w=m.offsetWidth,h=m.offsetHeight,dn=br.bottom+4;
 Object.assign(m.style,{position:'fixed',right:'auto',bottom:'auto',zIndex:60,left:Math.max(8,Math.min(br.left,innerWidth-w-8))+'px',top:(dn+h<=innerHeight-8?dn:Math.max(8,br.top-h-4))+'px'});m.pinned=Date.now()}
addEventListener('scroll',x=>{if(x.target.closest&&x.target.closest('.pop'))return;if($$('.pop').some(m=>m.pinned&&!m.hidden&&Date.now()-m.pinned>400))closeAll()},true);
const dw={cur:null,stack:[],ret:null};
function openDrawer(type,id,push=true){const el=$('#drawer');if(push&&!el.hidden&&dw.cur)dw.stack.push(dw.cur);else if(el.hidden){dw.stack=[];dw.ret=document.activeElement}closeAll();dw.cur={type,id};st.edit=false;if(type==='block')st.sel=id;fillDrawer();el.hidden=false;el.querySelector('[data-dwclose]').focus()}
function fillDrawer(){const[t,h]=dwHTML(dw.cur.type,dw.cur.id);$('#dwT').textContent=t;$('#dwB').innerHTML=h;$('[data-dwback]').hidden=!dw.stack.length}
function closeDrawer(noFocus){const el=$('#drawer');if(el.hidden)return;el.hidden=true;if(dw.cur&&dw.cur.type==='block'&&st.page!=='home'||isM())st.sel=null;dw.cur=null;dw.stack=[];st.edit=false;const r=dw.ret;dw.ret=null;if(!noFocus&&r&&document.contains(r))r.focus();render()}
const lk={on:false,y:0};
function syncLock(){const open=!$('#drawer').hidden||!$('#modal').hidden||!$('#sheet').hidden||!$('#cmdk').hidden||(isM()&&st.asst),b=document.body.style;
 if(open&&!lk.on){lk.on=true;lk.y=window.scrollY||0;Object.assign(b,{position:'fixed',top:-lk.y+'px',left:'0',right:'0',width:'100%'})}
 else if(!open&&lk.on){lk.on=false;Object.assign(b,{position:'',top:'',left:'',right:'',width:''});window.scrollTo(0,lk.y)}}
new MutationObserver(syncLock).observe(document.body,{attributes:true,attributeFilter:['hidden'],subtree:true});
function openSheet(h){$('#shB').innerHTML=h;$('#sheet').hidden=false;($('#shB input,#shB button'))?.focus()}
const closeSheet=()=>{$('#sheet').hidden=true};
function newSheet(d,s){openSheet(`<h2 style="margin:0" class="strong">New block · ${fD(d)}</h2><form id="newF" style="display:flex;flex-direction:column;gap:12px"><input type="hidden" name="date" value="${d}"><label class="field">Title<input name="title" value="New block" required></label><div class="row"><label class="field grow">Start<input type="time" name="start" step="900" value="${hhmm(s)}"></label><label class="field grow">End<input type="time" name="end" step="900" value="${hhmm(Math.min(G1,s+60))}"></label></div><div class="row" style="justify-content:flex-end"><button type="button" class="btn q" data-shclose>Cancel</button><button class="btn">Add block</button></div></form>`)}
function moreSheet(){openSheet(`<h2 style="margin:0 0 4px" class="strong">More</h2><button class="item" data-page="set">${svg('sliders')}Settings</button><button class="item" data-cmdk>${svg('search')}Search</button><button class="item" data-themetoggle>${svg(st.dark?'sun':'moon')}${st.dark?'Light':'Dark'} theme</button><button class="item" data-logout>${svg('out')}Log out</button><button class="btn q" data-shclose>Close</button>`)}

/* Cmd+K */
let cmdItems=[],cmdOn=0;
function cmdOpen(){$('#cmdk').hidden=false;$('#cmdQ').value='';cmdFill();$('#cmdQ').focus()}
const cmdClose=()=>{$('#cmdk').hidden=true};
function cmdFill(){const q=$('#cmdQ').value.trim().toLowerCase(),m=s=>!q||s.toLowerCase().includes(q);const seenT=new Set();
 cmdItems=[...PEOPLE.filter(p=>m(p.name)||m(p.role)).map(p=>({t:'person',id:p.id,n:p.name,s:p.role+' · '+team(p.team).short,ic:'users'})),...DB.projects.filter(p=>m(p.title)).map(p=>({t:'project',id:p.id,n:p.title,s:projectProgress(p).pct+'% · '+team(p.teamId).short,ic:'list'})),
  ...DB.tasks.filter(t=>m(t.title)&&t.assignees.includes(ME)).map(t=>({t:'task',id:t.id,n:t.title,s:'Task · '+t.status,ic:'check'})),...DB.blocks.filter(b=>b.date>=TODAY&&m(b.title)&&!seenT.has(b.title)&&seenT.add(b.title)).sort((a,b)=>a.date.localeCompare(b.date)).map(b=>({t:'block',id:b.id,n:b.title,s:fD(b.date)+' '+fT(b.start),ic:'cal'}))].slice(0,40);cmdOn=0;cmdDraw()}
function cmdDraw(){$('#cmdL').innerHTML=cmdItems.length?cmdItems.map((x,i)=>`<button class="item cmo ${i===cmdOn?'on':''}" role="option" aria-selected="${i===cmdOn}" data-cmd="${i}">${svg(x.ic)}<span class="grow"><span class="strong">${e(x.n)}</span><span class="s muted">${e(x.s)}</span></span></button>`).join(''):'<p class="muted" style="padding:12px">No matches.</p>'}
function cmdGo(i){const x=cmdItems[i];if(!x)return;cmdClose();if(x.t==='block')return gotoBlock(x.id);openDrawer(x.t,x.id)}
function gotoBlock(id){const b=B(id);if(!b)return;closeDrawer(true);st.page='home';st.date=b.date;seen.add('home');st.edit=false;if(isM()){render();openDrawer('block',id)}else{st.sel=id;st.focus=`[data-b="${id}"]`;render()}}

/* focus timer */
function startTimer(id){const b=B(id);st.timer={id,left:dur(b)*60,since:Date.now(),paused:false,started:Date.now()};render();toast('Focus timer started · '+dur(b)+' min')}
function stopTimer(auto){const t=st.timer;if(!t)return;const b=B(t.id),used=Math.round((dur(b)*60-tLeft())/60);st.timer=null;if(b){b.act=Math.max(0,used);b.status=used>=dur(b)-1?'done':'partial';logChange('focus',b.id,`Logged ${used} min of focus on ${b.title}`)}save();render();toast(auto?'Focus block finished':'Logged '+used+' min of focus')}
setInterval(()=>{if(!st.timer||st.timer.paused)return;const l=tLeft();for(const x of $$('[data-tleft]'))x.textContent=mmss(l);if(l<=0)stopTimer(true)},1000);

/* ================= events ================= */
let dragEnd=0;
document.addEventListener('click',x=>{
 if(Date.now()-dragEnd<300){x.preventDefault();return}
 const t=x.target.closest('button,a,[data-b],[data-tb]');
 if(x.target.closest('input,select,textarea,label.swl'))return;
 if(!t){if(x.target.id==='drawer')return closeDrawer();if(x.target.id==='modal')return $('#modal').hidden=true;if(x.target.id==='sheet')return closeSheet();if(x.target.id==='cmdk')return cmdClose();if(!x.target.closest('.pop'))closeAll();
  if(st.sel&&x.target.closest('[data-grid]')&&st.page==='home'){st.sel=null;st.edit=false;render()}return}
 const D=t.dataset,attrs=[...t.attributes];
 if(t.closest('#toast')){if(t.id==='undoBtn'&&toast.undo){const u=toast.undo;toast.undo=null;$('#toast').hidden=true;return u()}$('#toast').hidden=true;return}
 if(t.closest('#sheet')&&(D.page||D.cmdk!==undefined||D.themetoggle!==undefined||D.logout!==undefined))closeSheet();
 if(D.shclose!==undefined)return closeSheet();
 if(D.page){x.preventDefault();return go(D.page)}
 if(D.asst!==undefined){st.asst=!st.asst;st.asstNav=st.asst;save();render();if(st.asst){$('#askQ').focus();scrollMsgs()}return}
 if(D.themetoggle!==undefined){st.dark=!st.dark;save();return render()}
 if(D.colorby){S().colorBy=D.colorby;save();return render()}
 if(D.dens){S().dens=D.dens;save();st.focus='[data-dens="'+D.dens+'"]';return render()}
 if(D.vivid!==undefined){S().vivid=D.vivid==='1';save();return render()}
 if(D.theme){st.dark=D.theme==='dark';save();return render()}
 if(D.logout!==undefined){st.signed=false;closeDrawer(true);render();return $('#email').focus()}
 if(D.more!==undefined)return moreSheet();
 if(D.cmdk!==undefined)return cmdOpen();
 if(D.cmdclose!==undefined)return cmdClose();
 if(D.cmd)return cmdGo(+D.cmd);
 if(D.dd!==undefined)return toggle(t.nextElementSibling,t);
 if(D.close!==undefined)return closeAll();
 if(D.allocp){st.allocP=D.allocp;closeAll();st.focus='#dd-alloc';return render()}
 if(D.per){st.per=D.per;st.aday=null;closeAll();st.focus='#dd-per';return render()}
 if(D.tlp!==undefined){st.tlp=D.tlp;closeAll();st.focus='#dd-tlp';return render()}
 const avA=attrs.find(a=>a.name.startsWith('data-avoid-'));if(avA){const s=SER(avA.name.slice(11));const prev=s.avoid;closeAll();return withUndo(`${s.title}: ${avA.value==='none'?'no day avoided':'avoids '+DNL[+avA.value]+'s'}`,()=>{s.avoid=avA.value==='none'?null:+avA.value})}
 if(D.scope){st.scope=D.scope;st.focus=`[data-scope="${D.scope}"]`;return render()}
 if(D.cal){st.cal=D.cal;st.focus=`[data-cal="${D.cal}"]`;return render()}
 if(D.logrecap){return withUndo('Recap logged to the CRM · follow-up task added',()=>logRecap(B(D.logrecap)))}
 if(D.nudge!==undefined){const d=DL(+D.nudge);if(!d)return;logChange('nudge',null,`Asked ${pp(d.own).name} to plan the next step for ${d.name}`,'assistant');save();return toast(`Asked ${pp(d.own).name.split(' ')[0]} to plan time for ${d.name}`)}
 if(D.arrpick!==undefined){arrPick(+D.arrpick);save();render();return}
 if(D.effask){st.asst=true;render();return send(D.effask)}
 if(D.view)return setView(D.view);
 if(D.mnav!==undefined){const m=st.mo||TODAY.slice(0,8)+'01';st.mo=D.mnav==='0'?TODAY.slice(0,8)+'01':(D.mnav==='1'?addD(m,32):addD(m,-1)).slice(0,8)+'01';st.msel=D.mnav==='0'?TODAY:st.mo;st.focus=`[data-mnav="${D.mnav}"]`;return render()}
 if(D.mopen){if(isM()&&st.msel!==D.mopen&&!x.target.closest('.mlist')){st.msel=D.mopen;st.focus=`[data-mopen="${D.mopen}"]`;return render()}st.date=D.mopen;st.sel=null;st.focus='[data-view="day"]';return go('home')}
 if(D.dnav!==undefined){st.date=D.dnav==='0'?TODAY:addD(st.date,+D.dnav);st.sel=null;st.focus=`[data-dnav="${D.dnav}"]`;return render()}
 if(D.wnav!==undefined){if(isTab()&&D.wnav!=='0'){const o=(st.w3||0)+2*D.wnav;if(o<0){st.wk=addD(st.wk,-7);st.w3=2}else if(o>2){st.wk=addD(st.wk,7);st.w3=0}else st.w3=o}else{st.wk=D.wnav==='0'?monOf(nextWork(TODAY)):addD(st.wk,7*D.wnav);st.w3=0}st.focus=`[data-wnav="${D.wnav}"]`;return render()}
 if(D.weekgo){closeDrawer(true);st.wk=D.weekgo;st.cal='week';return go('cal')}
 if(D.day){closeDrawer(true);st.date=D.day;st.sel=null;return go('home')}
 if(D.chartday!==undefined){x.preventDefault();const d=D.chartday;if(st.page==='an'){st.wk=d;st.cal='week';return go('cal')}st.date=d;st.sel=null;return go('home')}
 if(D.mday){st.mday=+D.mday;st.focus=`[data-mday="${D.mday}"]`;return render()}
 if(D.b){if(isM()||st.page!=='home')return openDrawer('block',D.b);st.sel=st.sel===D.b?null:D.b;st.edit=false;st.focus=`[data-b="${D.b}"]`;return render()}
 if(D.goto)return gotoBlock(D.goto);
 if(D.desel!==undefined){st.sel=null;st.edit=false;return render()}
 if(D.person)return openDrawer('person',D.person);
 if(D.project)return openDrawer('project',D.project);
 if(D.task)return openDrawer('task',D.task);
 if(D.people)return openDrawer('people',D.people);
 if(D.review!==undefined)return openDrawer('review','w');
 if(D.tlopen){closeDrawer(true);st.tlp=D.tlopen;st.cal='tl';return go('cal')}
 if(D.anproj){closeDrawer(true);st.exp[D.anproj]=true;st.scope='org';go('an');return}
 if(D.goset){closeDrawer(true);st.sec=D.goset;if(isM())st.asst=false;return go('set')}
 if(D.met){st.scope='me';st.per=st.allocP==='next'?'this':st.allocP==='month'?'month':st.allocP;return go('an')}
 if(D.kpi){if(D.kpi==='focus'){st.cal='week';st.wk=monOf(rangeOf(st.per)[0]);return go('cal')}if(D.kpi==='users')return openDrawer('people',scopeIds().join(','));st.alog=D.kpi==='conf'?'conf':'';render();const l=$('#alog');l&&l.scrollIntoView({behavior:'smooth'});return}
 if(D.aday!==undefined){st.aday=D.aday||null;st.focus=D.aday?`[data-aday="${D.aday}"]`:'#alog';return render()}
 if(D.alog!==undefined){st.alog='';return render()}
 if(D.alogall!==undefined){st.alogAll=true;return render()}
 if(D.exp){st.exp[D.exp]=!st.exp[D.exp];st.focus=`[data-exp="${D.exp}"]`;return render()}
 if(D.sec){st.sec=D.sec;st.focus=`[data-sec="${D.sec}"]`;return render()}
 if(D.sflex){const s=SER(D.sflex);st.focus=`[data-sflex="${s.id}"]`;return withUndo(`${s.title} is ${s.flex?'no longer':'now'} flexible`,()=>{s.flex=!s.flex;for(const b of DB.blocks)if(b.seriesId===s.id)b.flexible=s.flex})}
 if(D.sflexall!==undefined){const oo=DB.series.filter(s=>s.kind==='1:1'),v=!oo.every(s=>s.flex);st.focus='[data-sflexall]';return withUndo(`All one-on-ones ${v?'flexible':'fixed'}`,()=>{for(const s of oo)s.flex=v})}
 if(D.flex){const b=B(D.flex),se=SER(b.seriesId);return withUndo(`${se?se.title:b.title} is ${isFlex(b)?'no longer':'now'} flexible`,()=>{if(se)se.flex=!se.flex;else b.flexible=!b.flexible})}
 if(D.nset){S()[D.nset]=!S()[D.nset];save();st.focus=`[data-nset="${D.nset}"]`;return render()}
 if(D.reset!==undefined){DB=seed();Object.assign(st,{sel:null,timer:null,askTask:null});save();render();return toast('Demo data reset')}
 if(D.csv!==undefined)return csv();
 if(D.edit!==undefined){if(D.edit&&!st.sel)st.sel=D.edit;st.edit=!!D.edit;render();if(st.edit)$('#editF input')?.focus();return}
 if(D.hue){for(const h of $$('#editF [data-hue]'))h.setAttribute('aria-pressed',h===t);return}
 if(D.del){const b=B(D.del);if(!$('#drawer').hidden)closeDrawer(true);return withUndo(`Deleted ${b.title}`,()=>{deleteBlock(b.id)})}
 if(D.act){const[id,s]=D.act.split(':');return withUndo(`Marked ${s}`,()=>setStatus(id,s))}
 if(D.timer)return startTimer(D.timer);
 if(D.tpause!==undefined){const tm=st.timer;if(tm.paused){tm.since=Date.now();tm.paused=false}else{tm.left=tLeft();tm.paused=true}return render()}
 if(D.tstop!==undefined)return stopTimer();
 if(D.resolve){st.asst=true;return send('Resolve conflicts')}
 if(D.ask){if(!st.asst)st.asst=true;return send('Plan my day')}
 if(D.chip){if(D.chip.startsWith('d:'))return send(D.chip.slice(2));const k=st.page==='cal'?(st.cal==='tl'?'tl':'cal'):'home',c=(DEMO[k]||[]).concat(DEMO.home).find(z=>z[0]===D.chip);return send(c?c[1]:D.chip)}
 if(D.confirm){confirmProp(D.confirm);scrollMsgs();return}
 if(D.discard)return discardProp(D.discard);
 if(D.notify!==undefined)return send('Yes, please notify them');
 if(D.nonotify!==undefined){const p=[...DB.props].reverse().find(z=>z.draft&&z.status==='confirmed');if(p)p.notified='no';say('Okay, I won\'t notify anyone.');save();return render()}
 if(D.peek!==undefined){st.asst=false;return render()}
 if(D.retry!==undefined){DB.msgs=DB.msgs.filter(m=>m.kind!=='err');st.offline=false;DB.msgs.pop();return send(D.retry)}
 if(D.flash){const[k,id]=D.flash.split(':');const el=k==='b'?($(`[data-gk="mv-${id}"]`)||$(`[data-b="${id}"]`)):$(`[data-gk="${id}"]`);if(!el){const p=pend(),g=p&&[...p.adds,...p.prep].find(z=>z.id===id),mv=p&&p.moves.find(m=>m.id===id),d=g?g.date:mv?mv.to.date:null;if(d){navTo(d);render();return $(`[data-gk="${id}"],[data-gk="mv-${id}"]`)?.scrollIntoView({block:'center'})}return}el.scrollIntoView({block:'center',behavior:'smooth'});el.classList.remove('flash');void el.offsetWidth;el.classList.add('flash');return}
 if(D.sched){closeDrawer(true);return schedNext(D.sched)}
 if(D.rtab){st.rtab=D.rtab;st.focus=`[data-rtab="${D.rtab}"]`;return render()}
 if(D.trend!==undefined){st.trend=true;return render()}
 if(D.dwclose!==undefined)return closeDrawer();
 if(D.dwback!==undefined){dw.cur=dw.stack.pop();fillDrawer();return $('[data-dwclose]').focus()}
 if(D.tb){const[k,id]=D.tb.split(':');return openDrawer(k,id)}
});
// ask notify via button inside message (rendered as data-notify)
document.addEventListener('change',x=>{const t=x.target,D=t.dataset;
 if(t.closest&&t.closest('#editF')){if(t.name==='kind')for(const s of $$('#editF .kf'))s.hidden=s.dataset.k!==t.value;if(t.name==='fmt')for(const s of $$('#editF [data-f]'))s.hidden=s.dataset.f!==t.value}
 if(D.done){const b=B(D.done);return withUndo(t.checked?`${b.title} done`:'Marked not done',()=>setStatus(b.id,t.checked?'done':'planned'))}
 if(D.tdone){const k=T(D.tdone);return withUndo(t.checked?`${k.title} done`:`${k.title} reopened`,()=>{k.status=t.checked?'done':'todo'})}
 if(t.id==='dpick'&&t.value){st.date=t.value;st.sel=null;return render()}});
document.addEventListener('toggle',x=>{const d=x.target;if(d.dataset&&d.dataset.mo){st.mo=st.mo||{};st.mo[d.dataset.mo]=d.open}},true);
document.addEventListener('input',x=>{if(x.target.id==='cmdQ')cmdFill()});
document.addEventListener('submit',x=>{const f=x.target;x.preventDefault();const F=new FormData(f);
 if(f.id==='form'){st.signed=true;render();return $('#title')?.focus()}
 if(f.id==='askF'){const q=$('#askQ'),v=q.value;q.value='';return send(v)}
 if(f.id==='editF'){const b=B(f.dataset.id),s=pm(F.get('start')),en=pm(F.get('end')),h=($('#editF [data-hue][aria-pressed=true]')||{}).dataset;
  if(en<=s){$('#editErr').textContent='End must be after start.';return}if(s<G0||en>G1){$('#editErr').textContent='Pick a time between 8:00 and 20:00.';return}
  st.edit=false;return withUndo('Block updated',()=>{const kd=F.get('kind'),dv=F.get('deal');Object.assign(b,{title:F.get('title').trim()||b.title,date:F.get('date'),start:s,end:en,kind:kd,hue:h?h.hue:b.hue,dealId:dv===''||dv==null?null:+dv});if(b.dealId!=null){const dd=DL(b.dealId);if(dd)b.companyId=dd.co}
  if(kd==='meeting'){const fm=F.get('fmt');b.where=fm==='onsite'?(F.get('where')||'On site'):null;b.videoUrl=fm==='video'?(F.get('video')||null):null;b.contactIds=F.getAll('ct');b.attendeeIds=F.getAll('pp');if(!b.attendeeIds.includes(ME))b.attendeeIds.unshift(ME);b.flexible=F.get('flex')==='on';b.agenda=F.get('agenda')||'';
   const cc=CO(b.companyId);if(fm==='onsite'&&F.get('travel')==='on'&&cc&&cc.lat&&!DB.blocks.some(x=>x.date===b.date&&/^Travel (to|back)/.test(x.title)&&x.companyId===b.companyId)){const tm=travelMin(OFFICE,cc),co=cc.name.replace(/\b(PT|Tbk)\b\.?/g,'').trim();
    for(const[t0,t1,tt]of[[b.start-tm,b.start,`Travel to ${co} (~${tm} min)`],[b.end,b.end+tm,`Travel back from ${co} (~${tm} min)`]])if(t0>=G0&&t1<=G1){const x=createBlock({date:b.date,start:t0,end:t1,title:tt,kind:'task',hue:'grey'});x.companyId=b.companyId;x.dealId=b.dealId}}}
  if(kd==='focus'){b.goal=F.get('goal')||'';b.protect=F.get('protect')==='on'}
  if(kd==='task'){b.taskId=F.get('task')||null;b.status=F.get('done')==='on'?'done':(b.status==='done'?'planned':b.status)}logChange('edit',b.id,'Edited '+b.title);if(st.page==='home'&&!isM())st.date=b.date})}
 if(f.id==='newF'){const s=pm(F.get('start')),en=pm(F.get('end'));if(en<=s)return;closeSheet();return withUndo('Block added',()=>{const b=createBlock({date:F.get('date'),start:s,end:en,title:F.get('title')});st.focus=`[data-b="${b.id}"]`})}
 if(f.id==='hoursF'){const s=S();return withUndo('Working hours saved',()=>{s.workStart=pm(F.get('ws'));s.workEnd=pm(F.get('we'));s.lunchStart=pm(F.get('ls'));s.lunchEnd=pm(F.get('le'));s.primeOn=F.get('pon')==='on';if(s.primeOn)s.prime=[[pm(F.get('pa0')),pm(F.get('pa1'))],[pm(F.get('pb0')),pm(F.get('pb1'))]];s.jumat=F.get('jum')==='on';if((F.get('auto')==='on')!==!!s.autopilot)setAutopilot(F.get('auto')==='on')})}
 if(f.id==='goalsF'||f.id==='goals2F'){const s=S();return withUndo(f.id==='goals2F'?'Goals saved · review done':'Goals saved',()=>{for(const k of ['focusTarget','meetingCap','fragMax'])if(F.get(k)!=null)s[k]=+F.get(k);if(f.id==='goals2F')DB.review[isoWk(monOf(TODAY))]=true})}
 if(f.id==='carryF'){const ids=F.getAll('c');if(!ids.length)return;return withUndo(`${nn(ids.length,'task')} added to the backlog`,()=>{for(const id of ids){const b=B(id),t=T(b.taskId);if(t){t.status='todo';t.deadline=addD(monOf(TODAY),11);t.est=Math.max(30,dur(b)-actMin(b))}b.carried=true}st.rtab='tasks'})}
 if(f.id==='custF'){const a=F.get('a'),b=F.get('b');if(!a||!b||b<a)return;st.custom=[a,b];st.per='custom';closeAll();return render()}});
document.addEventListener('keydown',x=>{const k=x.key,t=x.target;
 if((x.metaKey||x.ctrlKey)&&k.toLowerCase()==='k'){x.preventDefault();return $('#cmdk').hidden?cmdOpen():cmdClose()}
 if(!$('#cmdk').hidden){if(k==='ArrowDown'||k==='ArrowUp'){x.preventDefault();cmdOn=Math.max(0,Math.min(cmdItems.length-1,cmdOn+(k==='ArrowDown'?1:-1)));cmdDraw();return}if(k==='Enter'&&t.id==='cmdQ'){x.preventDefault();return cmdGo(cmdOn)}}
 if(k==='Escape'){if(drag){cancelDrag();return}if(!$('#cmdk').hidden)return cmdClose();if(!$('#sheet').hidden)return closeSheet();if(!$('#modal').hidden)return $('#modal').hidden=true;if($$('.pop').some(p=>!p.hidden)){const b=$$('[data-dd][aria-expanded=true]')[0];closeAll();return b&&b.focus()}if(!$('#drawer').hidden)return closeDrawer();if(st.edit){st.edit=false;return render()}if(st.sel){const id=st.sel;st.sel=null;st.focus=`[data-b="${id}"]`;return render()}if(st.asst&&isM()){st.asst=false;return render()}return}
 if(k==='Tab'){const ov=['#cmdk','#sheet','#modal','#drawer'].map(s=>$(s)).find(o=>!o.hidden);if(ov){const f=[...ov.querySelectorAll('button,a[href],input,select,textarea,[tabindex="0"]')].filter(z=>!z.hidden&&!z.closest('[hidden]'));if(!f.length)return;const a=f[0],z=f[f.length-1];if(x.shiftKey&&document.activeElement===a){x.preventDefault();z.focus()}else if(!x.shiftKey&&document.activeElement===z){x.preventDefault();a.focus()}}return}
 if(!x.metaKey&&!x.ctrlKey&&!x.altKey&&!(t.closest&&t.closest('input,textarea,select,[contenteditable]'))&&$('#cmdk').hidden&&$('#modal').hidden){const v={d:'day',w:'week',m:'month',t:'tl'}[k.toLowerCase()];if(v&&k.length===1){x.preventDefault();return setView(v)}}
 const bl=t.closest&&t.closest('.blk[data-b]');
 if(bl&&!t.closest('input')){const b=B(bl.dataset.b);if(!b)return;
  if(k==='Enter'||k===' '){x.preventDefault();return bl.click()}
  if(k==='ArrowUp'||k==='ArrowDown'){x.preventDefault();const dm=k==='ArrowUp'?-15:15;st.focus=`[data-b="${b.id}"]`;return x.shiftKey?withUndo(`${b.title}: ${dur(b)+dm} min`,()=>resizeBlock(b.id,b.end+dm)):withUndo(`Moved to ${fT(clampT(b.start+dm,dur(b)))}`,()=>moveBlock(b.id,b.date,b.start+dm))}
  if((k==='ArrowLeft'||k==='ArrowRight')&&st.page==='cal'){x.preventDefault();let d=addD(b.date,k==='ArrowLeft'?-1:1);while(dow(d)===0||dow(d)===6)d=addD(d,k==='ArrowLeft'?-1:1);st.focus=`[data-b="${b.id}"]`;if(d<st.wk||d>addD(st.wk,4))st.wk=monOf(d);return withUndo(`Moved to ${fD(d)}`,()=>moveBlock(b.id,d,b.start))}
  if(k==='Delete'||k==='Backspace'){x.preventDefault();return withUndo(`Deleted ${b.title}`,()=>{deleteBlock(b.id)})}}
 const br=t.closest&&t.closest('.bar[data-tb]');
 if(br){const[kind,id]=br.dataset.tb.split(':');if(k==='Enter'||k===' '){x.preventDefault();return br.click()}
  if(k==='ArrowLeft'||k==='ArrowRight'){x.preventDefault();const dlt=k==='ArrowLeft'?-1:1;st.focus=`[data-tb="${br.dataset.tb}"]`;return x.shiftKey?withUndo('Duration changed',()=>resizeBar(kind,id,dlt)):withUndo('Moved by a week',()=>shiftBar(kind,id,dlt))}}
});
function shiftBar(kind,id,w){const n=w*7;if(kind==='project'){const p=PRJ(id);p.start=addD(p.start,n);for(const t of tasksOf(p)){if(t.start)t.start=addD(t.start,n);if(t.end){t.end=addD(t.end,n);t.deadline=t.end}}}else{const t=T(id);t.start=addD(t.start,n);t.end=addD(t.end,n);t.deadline=t.end}logChange('move',null,'Shifted '+(kind==='project'?PRJ(id).title:T(id).title)+' by '+nn(w,'week'))}
function resizeBar(kind,id,w){if(kind==='project'){const p=PRJ(id);p.weeks=Math.max(1,p.weeks+w)}else{const t=T(id),wk=Math.max(1,Math.round((diffD(t.start,t.end)+3)/7)+w);t.end=addD(t.start,wk*7-3);t.deadline=t.end}}
// artifact viewer blocks plain downloads; use the declared `downloads` capability when served
let DLNS=null;try{window.claude&&window.claude.use&&window.claude.use('downloads').then(n=>{DLNS=n},()=>{})}catch(z){}
function moveToDay(id,d,raw){const b=B(id);if(b){if(b.date===d)return;st.msel=d;return withUndo(`Moved ${b.title} to ${fD(d)}`,()=>moveBlock(b.id,d,b.start))}
 const tk=T(raw);if(tk){st.msel=d;withUndo(`Scheduled ${tk.title} · ${fD(d)}`,()=>scheduleTask(tk.id,d,S().workStart+60))}}
function csv(){const r=rangeOf(st.per),a=scopeStats(r),rows=[['Metric','Value'],['Period',perLabel(st.per)],['Scope',st.scope],['Users',scopeIds().length],['Schedule assists',a.assists],['Focus time hours',fH(a.focus*60)],['Conflicts resolved',a.conf],[],['Project','Team','Weeks','Done','Total','Percent','Health'],...DB.projects.map(p=>{const x=projectProgress(p);return[p.title,team(p.teamId).short,p.weeks,x.done,x.total,x.pct,health(p)[0]]})];
 const s=rows.map(r=>r.map(c=>`"${String(c??'').replace(/"/g,'""')}"`).join(',')).join('\n');st.lastCsv=s;
 const fn=`time-blocking-analytics-${r[0]}.csv`,dl=DLNS;if(dl){Promise.resolve(dl.save({filename:fn,data:s})).then(()=>toast('Analytics CSV downloaded'),()=>toast('Download was blocked'));return}
 try{const u=URL.createObjectURL(new Blob([s],{type:'text/csv'})),a2=document.createElement('a');a2.href=u;a2.download=fn;document.body.append(a2);a2.click();a2.remove();setTimeout(()=>URL.revokeObjectURL(u),1000)}catch(z){}toast('Analytics CSV downloaded')}

/* ================= drag: create / move / resize blocks, shift timeline bars ================= */
let drag=null;
const colAt=(cx)=>$$('.dcol').find(c=>{const r=c.getBoundingClientRect();return r.width&&cx>=r.left-5&&cx<=r.right+5&&getComputedStyle(c).display!=='none'});
const minAt=(col,cy)=>{const r=col.getBoundingClientRect();return G0+(cy-r.top)/r.height*GL};
document.addEventListener('pointerdown',x=>{if(x.button!==0||drag)return;const t=x.target;
 const bar=t.closest('.bar[data-tb]');if(bar){drag={kind:'bar',el:bar,rz:!!t.closest('[data-trz]'),x0:x.clientX,y0:x.clientY,on:false,tb:bar.dataset.tb,L:bar.offsetLeft,W:bar.offsetWidth,touch:x.pointerType==='touch',t0:Date.now()};return}
 const bl=t.closest('.blk[data-b]');if(bl&&!t.closest('input,label')){const col=bl.closest('.dcol'),b=B(bl.dataset.b);drag={kind:t.closest('[data-rz]')?'rz':'mv',el:bl,id:b.id,col,x0:x.clientX,y0:x.clientY,on:false,touch:x.pointerType==='touch',t0:Date.now(),grab:minAt(col,x.clientY)-b.start};return}
 const col=t.closest('.dcol');if(col&&!t.closest('.blk,.dayempty')){drag={kind:'new',col,x0:x.clientX,y0:x.clientY,on:false,touch:x.pointerType==='touch',t0:Date.now(),m0:minAt(col,x.clientY)}}});
document.addEventListener('touchmove',x=>{if(drag&&drag.on)x.preventDefault()},{passive:false});
document.addEventListener('pointermove',x=>{if(!drag)return;const dx=x.clientX-drag.x0,dy=x.clientY-drag.y0;
 if(!drag.on){if(Math.abs(dx)+Math.abs(dy)<5)return;if(drag.touch&&Date.now()-drag.t0<300){drag=null;return} // touch: long-press 300ms lifts, otherwise it is a scroll
  drag.on=true;if(drag.el)drag.el.classList.add('drag');if(drag.kind==='new'){drag.nb=document.createElement('div');drag.nb.className='newb';drag.col.append(drag.nb)}}
 if(drag.kind==='bar'){const w=Math.round(dx/140);drag.dw=w;if(drag.rz)drag.el.style.width=Math.max(132,drag.W+w*140)+'px';else drag.el.style.left=(drag.L+w*140)+'px';return}
 const col=drag.kind==='mv'?(colAt(x.clientX)||drag.col):drag.col,m=minAt(col,x.clientY);
 if(drag.kind==='mv'){const b=B(drag.id),len=dur(b),s=clampT(m-drag.grab,len);if(col!==drag.el.parentElement){col.append(drag.el);drag.el.style.setProperty('--l',0);drag.el.style.setProperty('--w',1)}drag.el.style.top=`calc(${(s-G0)/GL*100}% + 2px)`;drag.to={date:col.dataset.d,start:s};drag.el.querySelector('.bm span').textContent=fT(s)}
 else if(drag.kind==='rz'){const b=B(drag.id),en=Math.max(b.start+15,Math.min(G1,Math.round(m/15)*15));drag.el.style.height=`calc(${(en-b.start)/GL*100}% - 5px)`;drag.to=en;drag.el.querySelector('.bm span').textContent=(en-b.start)+' min'}
 else{const a=Math.round(Math.min(drag.m0,m)/15)*15,b2=Math.max(a+15,Math.round(Math.max(drag.m0,m)/15)*15);drag.rng=[Math.max(G0,a),Math.min(G1,b2)];Object.assign(drag.nb.style,{top:(drag.rng[0]-G0)/GL*100+'%',height:(drag.rng[1]-drag.rng[0])/GL*100+'%'});drag.nb.textContent=`${fT(drag.rng[0])} – ${fT(drag.rng[1])}`}});
function cancelDrag(){if(drag&&drag.nb)drag.nb.remove();drag=null;render()}
document.addEventListener('pointerup',x=>{const d=drag;drag=null;if(!d)return;
 if(!d.on){if(d.kind==='new'&&d.touch&&isWork(d.col.dataset.d))newSheet(d.col.dataset.d,Math.floor(d.m0/15)*15);return}
 dragEnd=Date.now();
 if(d.kind==='bar'){const[k,id]=d.tb.split(':');if(!d.dw)return render();return withUndo(d.rz?'Duration changed':`Shifted by ${nn(Math.abs(d.dw),'week')}`,()=>d.rz?resizeBar(k,id,d.dw):shiftBar(k,id,d.dw))}
 if(d.kind==='mv'){if(!d.to)return render();const b=B(d.id);if(d.to.date===b.date&&d.to.start===b.start)return render();return withUndo(`Moved ${b.title} to ${fD(d.to.date)} ${fT(d.to.start)}`,()=>{moveBlock(d.id,d.to.date,d.to.start);st.focus=`[data-b="${d.id}"]`})}
 if(d.kind==='rz'){if(d.to==null)return render();const b=B(d.id);return withUndo(`${b.title}: ${d.to-b.start} min`,()=>resizeBlock(d.id,d.to))}
 if(d.kind==='new'&&d.rng){d.nb.remove();return withUndo(`New block ${fT(d.rng[0])} – ${fT(d.rng[1])}`,()=>{const b=createBlock({date:d.col.dataset.d,start:d.rng[0],end:d.rng[1]});if(st.page==='home'&&!isM()){st.sel=b.id;st.edit=true}st.focus='#editF input'})}});
document.addEventListener('pointercancel',()=>{if(drag&&drag.on)cancelDrag();else drag=null});
// backlog task -> grid (HTML5 drag and drop)
document.addEventListener('dragstart',x=>{const mc=x.target.closest&&x.target.closest('[data-mchip]');if(mc){x.dataTransfer.setData('text/plain','mc:'+mc.dataset.mchip);x.dataTransfer.effectAllowed='move';return}const r=x.target.closest&&x.target.closest('[data-dragtask]');if(!r)return;x.dataTransfer.setData('text/plain',r.dataset.dragtask);x.dataTransfer.effectAllowed='move'});
document.addEventListener('dragover',x=>{const md=x.target.closest&&x.target.closest('[data-mdrop]');if(md){x.preventDefault();for(const o of $$('.md.dov'))if(o!==md)o.classList.toggle('dov',false);md.classList.add('dov');return}const c=x.target.closest&&x.target.closest('.dcol');if(!c)return;x.preventDefault();for(const o of $$('.dcol.dov'))if(o!==c)o.classList.remove('dov');c.classList.add('dov')});
document.addEventListener('dragleave',x=>{const c=x.target.closest&&x.target.closest('.dcol');if(c&&!c.contains(x.relatedTarget))c.classList.remove('dov')});
document.addEventListener('drop',x=>{const md=x.target.closest&&x.target.closest('[data-mdrop]');if(md){x.preventDefault();md.classList.toggle('dov',false);const v=x.dataTransfer.getData('text/plain');return moveToDay(v.startsWith('mc:')?v.slice(3):'',md.dataset.mdrop,v)}const c=x.target.closest&&x.target.closest('.dcol');if(!c)return;x.preventDefault();c.classList.remove('dov');const id=x.dataTransfer.getData('text/plain'),tk=T(id);if(!tk)return;const s=Math.floor(minAt(c,x.clientY)/15)*15;
 withUndo(`Scheduled ${tk.title} · ${fT(clampT(s,tk.est||60))}`,()=>{const b=scheduleTask(id,c.dataset.d,s);st.focus=`[data-b="${b.id}"]`})});
// swipe between days in the phone week view
let sw0=null;document.addEventListener('touchstart',x=>{if(x.target.closest('[data-swipe]')&&!drag)sw0=[x.touches[0].clientX,x.touches[0].clientY]},{passive:true});
document.addEventListener('touchend',x=>{if(!sw0||!isM())return;const c=x.changedTouches[0],dx=c.clientX-sw0[0],dy=c.clientY-sw0[1];sw0=null;if(Math.abs(dx)>60&&Math.abs(dy)<40&&!drag){st.mday=Math.max(0,Math.min(4,st.mday+(dx<0?1:-1)));render()}},{passive:true});

/* ================= init ================= */
$('[data-dwclose]').innerHTML=svg('x');$('[data-dwback]').innerHTML=svg('back');$('[data-cmdclose]').innerHTML=svg('x');$('#cmdI').innerHTML=svg('search');
addEventListener('offline',()=>{toast("You're offline. Changes stay on this device.")});
st.mday=Math.max(0,Math.min(4,diffD(st.wk,nextWork(TODAY))));
render();
if(st.date===TODAY){const nm=nowMin();if(nm>13*60)setTimeout(()=>{const n=$('.now');n&&n.scrollIntoView({block:'center'})},50)}
</script>
</body>
</html>
