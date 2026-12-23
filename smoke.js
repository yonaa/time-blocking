// Smoke test for the Time Blocking prototype: node smoke.js [path]
const {JSDOM,VirtualConsole}=require(process.env.JSDOM_PATH || 'jsdom'),fs=require('fs');
const SRC=fs.readFileSync(process.argv[2]||__dirname+'/demo/index.html','utf8');
const html=SRC.replace('function render(){','window.rcT=s=>eval(s);function render(){'); // test-only hook into app scope
const errs=[];
function boot(pre){const vc=new VirtualConsole();vc.on('error',m=>errs.push('console.error: '+m));vc.on('jsdomError',m=>errs.push('jsdomError: '+(m.stack||m)));
 return new JSDOM(html,{url:'http://localhost/',runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc,beforeParse(w){w.innerWidth=1440;w.matchMedia=()=>({matches:false,addEventListener(){}});w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=function(){};
  if(pre)w.localStorage.setItem('tb-proto-v3-bdv',pre);w.addEventListener('error',ev=>errs.push('window error: '+(ev.error&&ev.error.stack||ev.message)))}})}
const dom=boot(),w=dom.window,d=w.document,$=s=>d.querySelector(s),$$=s=>[...d.querySelectorAll(s)];
const wait=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0,n=0;const ok=(c,m)=>{n++;if(!c){fails++;console.log('FAIL',m)}else console.log('ok  ',m)};
const click=el=>{if(!el)throw new Error('missing element');el.click()};
const key=(k,o={},el=d.activeElement||d.body)=>el.dispatchEvent(new w.KeyboardEvent('keydown',{key:k,bubbles:true,...o}));
const E=s=>w.rcT(s);
const send=async t=>{$('#askQ').value=t;$('#askF').dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));await wait(600)};
const go=async p=>{click($(`#side [data-page="${p}"]`));await wait(450)};
(async()=>{
 await wait(300);
 // ---- Home
 ok(/12 Dec/.test($('#hdr').textContent)&&/Saturday/.test($('#hdr').textContent)&&/Week 50/.test($('#hdr').textContent),'Home header derived from date: '+$('#hdr h1').textContent.trim());
 ok($$('.dcol').length===1&&$$('.blk[data-b]').length===1,'Home day grid renders Saturday with the weekly review block');
 ok(!!$('[data-review]'),'Weekly review banner on Saturday');
 ok($$('.hl').length===12&&/8 AM/.test($('.hl').textContent),'12 hour labels from 8 AM');
 ok(!$('#rp').hidden&&/Time Allocation/.test($('#rp').textContent)&&$$('#rp .met').length===3,'Right panel: Time Allocation with 3 metrics');
 ok($$('#rp .met .dq').length===3,'Allocation bars have dotted target markers');
 ok($$('#rp svg.chart a').length===5,'Allocation line chart M–F with linked points');
 click($('[data-review]'));ok(!$('#drawer').hidden&&/Planned vs actual/.test($('#dwB').textContent)&&/Carry over/.test($('#dwB').textContent),'Weekly review drawer: planned vs actual + carry-over');
 const un=$$('#carryF input[name=c]').length;ok(un>=1,'review lists unfinished items: '+un);
 const bl0=E('unscheduled().length');$('#carryF').dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));await wait(20);
 ok(E('unscheduled().length')>bl0,'carry-over adds items to the backlog ('+bl0+' -> '+E('unscheduled().length')+')');
 click($('#toast #undoBtn'));ok(E('unscheduled().length')===bl0,'carry-over undo');
 key('Escape');ok($('#drawer').hidden,'Esc closes drawer');
 // Mon 14 = design day
 E("st.date='2026-12-14';render()");
 ok($$('.blk[data-b]').length===E("dayBlocks('2026-12-14').length")&&$$('.blk[data-b]').length>=6,'Mon 14 shows the full BDV day: '+$$('.blk[data-b]').length);
 ok($('.blk[data-b]').getAttribute('aria-label').startsWith(E("dayBlocks('2026-12-14')[0].title")),'first block = earliest block of the day');
 {const fid=E("(dayBlocks('2026-12-14').find(b=>b.kind!=='meeting'&&T(b.taskId)&&T(b.taskId).rel)||{}).id");click($(`.blk[data-b="${fid}"]`));ok(new RegExp(E(`B('${fid}').title`).slice(0,20).replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).test($('#rp').textContent)&&!!$('.grid.selm'),'click block: event detail in right panel, others dimmed');}
 ok(!!$('#rp [data-timer]')&&!!$('#rp [data-flex]'),'focus/task detail: Start focus timer + Flexible switch');
 ok(!!$('#rp [data-task]')&&!!$('#rp [data-project]'),'detail links to task and project');
 key('Escape',{},d.body);ok(!E('st.sel'),'Esc deselects');
 const mid=E("dayBlocks('2026-12-14').find(b=>b.kind==='meeting'&&b.videoUrl&&b.attendeeIds.length>=3).id");const meet=$(`.blk[data-b="${mid}"]`);click(meet);
 ok(/Join/.test($('#rp').textContent)&&$$('#rp .att').length>=3&&/Accepted/.test($('#rp').textContent),'meeting detail: video link + Join, attendees, Accepted');
 ok(!$('#rp a.btn[style*="background"]'),'Join is an outline button');
 click($('#rp [data-person]'));ok(!$('#drawer').hidden&&$('#dwT').textContent==='Person','attendee name opens person drawer');
 click($('#dwB [data-project]')||$('#dwB [data-task]'));ok(!$('#drawer').hidden&&!$('[data-dwback]').hidden,'drawer chains to project/task with Back');
 click($('[data-dwback]'));ok($('#dwT').textContent==='Person','drawer Back works');
 click($('[data-dwclose]'));E('st.sel=null;render()');
 // focus timer
 click($('.blk[data-b="'+E("dayBlocks('2026-12-14').find(b=>b.kind!=='meeting'&&b.end-b.start>=45).id")+'"]'));click($('#rp [data-timer]'));
 ok(!!E('st.timer')&&!!$('#tpill .tpill')&&!!$('#rp [data-tleft]'),'focus timer runs in block detail and sidebar pill');
 click($('#rp [data-tpause]'));ok(E('st.timer.paused'),'timer pause');
 click($('#rp [data-tstop]'));ok(!E('st.timer')&&E("B(st.sel).status")==='partial','timer stop logs actual time');
 E('st.sel=null;render()');
 // ---- direct manipulation via state functions
 const nb=E("(()=>{const b=createBlock({date:'2026-12-21',start:607,end:667});return b.id})()");
 ok(E(`B('${nb}').start`)===607&&E(`dur(B('${nb}'))`)===60,'createBlock');
 E(`moveBlock('${nb}','2026-12-22',607)`);ok(E(`B('${nb}').date`)==='2026-12-22'&&E(`B('${nb}').start`)===600&&E(`B('${nb}').end`)===660,'moveBlock snaps to 15 min and keeps duration');
 E(`resizeBlock('${nb}',700)`);ok(E(`B('${nb}').end`)===705,'resizeBlock snaps end to 15 min');
 E(`resizeBlock('${nb}',590)`);ok(E(`dur(B('${nb}'))`)===15,'resize keeps 15-min minimum');
 E(`withUndo('x',()=>deleteBlock('${nb}'))`);ok(!E(`B('${nb}')`)&&!!$('#toast #undoBtn'),'delete shows Undo toast');click($('#toast #undoBtn'));ok(!!E(`B('${nb}')`),'Undo restores deleted block');
 E(`st.date='2026-12-22';render()`);const el=$(`[data-b="${nb}"]`);el.focus();key('ArrowDown',{},el);ok(E(`B('${nb}').start`)===615,'keyboard ArrowDown moves 15 min');
 key('ArrowDown',{shiftKey:true},$(`[data-b="${nb}"]`));ok(E(`dur(B('${nb}'))`)===30,'Shift+ArrowDown resizes');
 key('Delete',{},$(`[data-b="${nb}"]`));ok(!E(`B('${nb}')`),'Delete key deletes');
 const t0=E('unscheduled()[0].id');E(`scheduleTask('${t0}','2026-12-22',780)`);ok(E(`DB.blocks.some(b=>b.taskId==='${t0}'&&b.date==='2026-12-22'&&b.start===780)`),'backlog task scheduled onto grid');
 // pointer drag on grid (layout-free jsdom: rects are 0, so this checks wiring, not geometry)
 // ---- conflicts
 ok(E("conflicts('2026-12-17').length")===1,'conflict detection: Thu 17 forecast call vs client site visit');
 await go('cal');ok($$('.dcol').length===5&&/Week 51/.test($('#hdr').textContent),'Calendar week view: 5 days, week 51');
 ok($$('.cf').length===E("new Set(conflictsIn([st.wk,addD(st.wk,4)]).flat().map(b=>b.id)).size")&&$$('.cf').length>=2,'conflict badge on every overlapping block');
 ok(!!$('.ghd [data-day]')&&!!$('#view [data-resolve]'),'day headers + Resolve button');
 click($('.ghd [data-day="2026-12-16"]'));await wait(20);ok(E('st.page')==='home'&&E('st.date')==='2026-12-16','week day header opens Home for that date');
 await go('cal');
 // ---- assistant: fit a task (design flow 2)
 click($('#nav [data-asst]'));ok(!$('#asst').hidden&&/Nothing will change on your calendar/.test($('#asst').textContent),'assistant panel opens with disclaimer');
 const TK=E('BACKLOG[0][0]');await send('I need to work on this task: '+TK);ok(/When would you like/.test($('#msgs').textContent),'assistant asks when');
 await send('Tomorrow');let p=E('pend()');
 ok(p&&p.adds.length===1&&p.prep.length<=1&&p.moves.every(m=>E(`B('${m.id}').flexible`)),'proposal: 1 new block, only flexible meetings move ('+(p&&p.moves.length)+' moves)');
 ok(p.adds[0].date>='2026-12-14'&&p.adds[0].date<='2026-12-18'&&p.adds[0].start>=480,'new block lands on a work day next week');
 ok(p.moves.every(m=>m.to.start>=480&&m.to.start<1020),'moves stay inside working hours');
 ok($$('[data-gk]').length>=1+p.moves.length&&!!$('.grid.dimm'),'ghost previews + moved-from outlines on the grid, others dimmed');
 ok(!!$('#msgs .pc'),'proposal card shown');
 const MV=p.moves[0]||null,metricsId=MV&&MV.id,mS=MV&&E(`B('${MV.id}').start`),mD=MV&&E(`B('${MV.id}').date`);click($(`#msgs [data-discard="${p.id}"]`));ok(!E('pend()')&&(!MV||E(`B('${MV.id}').start`)===mS),'Discard: nothing changes');
 await send('I need to work on '+TK+' tomorrow');p=E('pend()');ok(!!p,'proposal again (single message with day)');const AD=p.adds[0];
 click($(`#msgs [data-confirm="${p.id}"]`));
 ok((!MV||E(`B('${metricsId}').date`)===p.moves[0].to.date)&&E(`DB.blocks.some(b=>b.title===${JSON.stringify(TK)}&&b.date==='${AD.date}')`),'Confirm applies all changes');
 ok(/changes? applied/.test($('#toast').textContent)&&!!$('#toast #undoBtn'),'toast "N changes applied · Undo"');
 click($('#toast #undoBtn'));ok((!MV||E(`B('${metricsId}').start`)===mS)&&!E(`DB.blocks.some(b=>b.title===${JSON.stringify(TK)}&&b.date==='${AD.date}')`),'Undo reverts the confirmed proposal');
 p=E('pend()');click($(`#msgs [data-confirm="${p.id}"]`));ok(E(`DB.blocks.some(b=>b.title===${JSON.stringify(TK)})`),'re-confirm after undo');
 // resolve conflicts
 await send('Resolve conflicts');p=E('pend()');ok(p&&p.moves.length>=1&&p.moves.every(m=>E(`B('${m.id}').flexible`)),'resolve proposes moving only flexible meetings: '+(p&&p.moves.map(m=>E(`B('${m.id}').title`)).join()));
 click($(`#msgs [data-confirm="${p.id}"]`));ok(E("conflicts('2026-12-17').length")===0&&E("DB.changes.some(c=>c.type==='resolve')"),'conflict resolved and logged');
 // plan my day
 E("st.page='home';st.date='2026-12-28';render()");await send('Plan my day');p=E('pend()');ok(p&&p.adds.length>=2,'plan day proposes blocks from the backlog: '+(p&&p.adds.length));
 const nB=E('DB.blocks.length');click($(`#msgs [data-confirm="${p.id}"]`));ok(E('DB.blocks.length')===nB+p.adds.length,'plan confirmed');
 await send('Review threat feed (30m), Write IR memo, Call vendor');p=E('pend()');ok(p&&p.adds.length===3&&p.adds[0].end-p.adds[0].start===30,'plan from a typed task list with estimates');
 click($(`#msgs [data-discard="${p.id}"]`));
 // holidays respected
 ok(!E("DB.blocks.some(b=>HOL[b.date])"),'no blocks on holidays');
 // ---- timeline + project (design flow 3)
 await go('cal');click($('[data-view="tl"]'));const NB=E('DB.projects.length');ok(!!$('.tlg')&&$$('.bar[data-tb]').length===NB&&NB>=20,'Timeline: one bar per open deal ('+NB+')');
 ok(/WEEK 50/.test($('.tlg').textContent),'ISO week columns');
 await send('Create a plan for expanding the Kopi Nusantara Group account to all outlets, which involves the Megasari team, with a timeline of 8 weeks');
 p=E('pend()');ok(p&&p.draft&&p.draft.phases.length===4&&p.draft.weeks===8,'project draft: 8 weeks, 4 phases');
 ok($$('.bar.gh').length===4,'draft phases previewed as ghost bars');
 ok(/Kopi Nusantara Group Account to All Outlets/i.test($('#msgs').textContent),'parsed project title');
 click($(`#msgs [data-confirm="${p.id}"]`));ok(E('DB.projects.length')===NB+1&&E("DB.projects[0].weeks")===8,'Confirm creates the project');
 ok(!!$('#msgs [data-notify]'),'explicit Notify button');click($('#msgs [data-notify]'));await wait(650);
 ok(E('DB.notices.length')===1&&/Notification sent/.test($('#toast').textContent),'Notify → toast "Notification sent"');
 const pid=E('DB.projects[0].id');ok(E('st.tlp')===pid&&$$('.bar[data-tb^="task:"]').length===4,'timeline shows the new project tasks');
 const tk=E(`tasksOf(PRJ('${pid}'))[0]`),tk0=tk.start;E(`withUndo('s',()=>shiftBar('task','${tk.id}',1))`);ok(E(`T('${tk.id}').start`)===E(`addD('${tk0}',7)`),'drag timeline bar = shift one week');
 E(`withUndo('r',()=>resizeBar('task','${tk.id}',1))`);ok(E(`Math.round((diffD(T('${tk.id}').start,T('${tk.id}').end)+3)/7)`)===4,'resize timeline bar by a week');
 click($('#asst [data-asst]'));ok($('#asst').hidden,'assistant closes');
 // assistant error state
 click($('#nav [data-asst]'));E('st.offline=true');await send('Plan my day');ok(!!$('#msgs [data-retry]'),'assistant error state with Try again');E('st.offline=false');click($('#msgs [data-retry]'));await wait(600);ok(!$('#msgs [data-retry]'),'retry clears error');
 const pp2=E('pend()');if(pp2)click($(`#msgs [data-discard="${pp2.id}"]`));click($('#asst [data-asst]'));
 // ---- Analytics
 await go('an');ok($$('.kpi').length===4&&$$('.prow').length>=8,'Analytics: 4 KPIs + project rows');
 ok(!/XX\/XX/.test($('#view').textContent)&&$$('.bars button').length===5,'assist bars per weekday with real labels');
 const k1=$$('.kpi .v')[1].textContent;click($('[data-scope="org"]'));ok($$('.kpi .v')[1].textContent!==k1&&$$('.prow').length===E('DB.projects.length'),'scope Org changes KPIs and lists all projects');
 click($('.bars button'));ok(!!E('st.aday')&&!!$('#alog .fchip'),'chart bar filters the log');
 click($('.prow [data-exp]'));ok($$('.pcard').length>=2&&/Deadline|Overdue|All done/.test($('.pgrid').textContent),'expand project row: per-person cards');
 click($('[data-csv]'));ok(E('st.lastCsv').includes(E('DB.projects[1].title')),'Download builds CSV');
 click($('[data-kpi="conf"]'));ok(E("st.alog")==='conf','Conflicts KPI filters the log');
 // dropdowns
 for(const b of $$('[data-dd]')){click(b);const m=b.nextElementSibling;ok(!m.hidden&&!!b.querySelector('svg')&&!!m.querySelector('[data-close]')&&m.querySelectorAll('.item').length>=2,'dropdown works: '+b.id);click(m.querySelector('[data-close]'));}
 click($('#dd-per'));click($('[data-per="last"]'));ok(E('st.per')==='last'&&/Last week/.test($('#dd-per').textContent),'period dropdown selects');
 // ---- Settings
 await go('set');ok(/Flexible meetings/.test($('#view').textContent)&&/2h 35m/.test($('#view').textContent),'Settings: Flexible meetings, 1:1 total derived 2h 35m');
 ok(!/Clockwise/.test(d.body.textContent)&&!/Name#|First Last Name|videolink\.url|Tatiana/.test(d.body.innerHTML),'no placeholder copy');
 ok($('[data-sflexall]').getAttribute('aria-checked')==='mixed','Mark all one-on-ones shows mixed state');
 click($('[data-sflexall]'));ok(E("DB.series.filter(s=>s.kind==='1:1').every(s=>s.flex)")&&$('[data-sflexall]').getAttribute('aria-checked')==='true','Mark all sets every 1:1 flexible');
 ok(/No biweekly one-on-ones/.test($('#view').textContent),'biweekly empty state');
 for(const s of ['hours','goals','notif','look']){click($(`[data-sec="${s}"]`));ok($('#view h2.h40'),'settings section renders: '+s)}
 click($('[data-sec="goals"]'));$('#goalsF [name=focusTarget]').value='25';$('#goalsF').dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));ok(E('S().focusTarget')===25,'goals saved (feed Time Allocation markers)');
 click($('[data-sec="look"]'));click($('[data-theme="light"]'));ok(d.body.className==='light','light theme');click($('[data-theme="dark"]'));ok(d.body.className==='','dark theme');
 // ---- Cmd+K
 key('k',{ctrlKey:true});ok(!$('#cmdk').hidden,'Cmd+K opens search');$('#cmdQ').value='Dimas';$('#cmdQ').dispatchEvent(new w.Event('input',{bubbles:true}));ok($$('#cmdL .cmo').length>=1,'search finds people');
 key('Enter',{},$('#cmdQ'));ok(!$('#drawer').hidden&&/Dimas Tanjung/.test($('#dwB').textContent),'Enter opens person');click($('[data-dwclose]'));
 // ---- persistence
 const saved=w.localStorage.getItem('tb-proto-v3-bdv');ok(saved&&/Kopi Nusantara Group Account/i.test(saved),'state saved to localStorage');
 const dom2=boot(saved);await wait(300);ok(dom2.window.rcT('DB.projects.length')===NB+1&&(!MV||dom2.window.rcT("B('"+metricsId+"').date")===E(`B('${metricsId}').date`)),'reload restores state '+dom2.window.rcT('DB.projects.length')+'/'+NB+' '+(MV&&dom2.window.rcT("B('"+metricsId+"').date"))+'/'+(MV&&E(`B('${metricsId}').date`)));dom2.window.close();
 // ---- mobile
 w.innerWidth=390;w.dispatchEvent(new w.Event('resize'));await go('home');
 ok(!!$('#rp details[data-mo="alloc"]')&&!!$('#rp details[data-mo="tasks"]'),'mobile: allocation + backlog as collapsible cards');
 ok($$('#tab button').length===5,'mobile bottom tabs: Today, Calendar, Assistant, Analytics, More');
 E("st.date='2026-12-14';render()");click($('.blk[data-b]'));ok(!$('#drawer').hidden&&$('#dwT').textContent==='Event','mobile: block opens as bottom sheet');click($('[data-dwclose]'));
 click($('#tab [data-page="cal"]'));await wait(20);E("st.cal='week';render()");ok(!!$('.strip')&&$$('.strip button').length===5&&$$('.dcol.mon').length===1,'mobile week: day strip + one day column');
 click($$('.strip button')[2]);ok(E('st.mday')===2&&$('.dcol.mon').dataset.d==='2026-12-16','day strip switches day');
 click($('#tab [data-more]'));ok(!$('#sheet').hidden&&/Settings/.test($('#shB').textContent),'More sheet');click($('#shB [data-shclose]'));
 click($('#tab [data-asst]'));ok(!$('#asst').hidden,'mobile assistant opens');click($('#asst [data-asst]'));
 w.innerWidth=1440;w.dispatchEvent(new w.Event('resize'));
 // ---- style rules
 const small=[...SRC.matchAll(/font(?:-size)?:[^;}"]*?\b(\d+(?:\.\d+)?)px/g)].map(m=>+m[1]).filter(v=>v<12);ok(!small.length,'no text below 12px in CSS'+(small.length?': '+small:''));
 ok(!/\.btn[^{]*\{[^}]*background:var\(--accent\)/.test(SRC),'no filled primary buttons');
 ok(!/conic-gradient/.test(SRC)&&!$$('svg.chart circle,svg[role=img] circle').some(c=>+c.getAttribute('r')>8),'no circular charts (only line/bar/bullet)');
 // logout / sign in
 await go('home');click($('[data-logout]'));ok(!$('#signin').hidden&&$('#app').hidden,'log out shows sign-in');$('#form').dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));ok(!$('#app').hidden,'sign in returns to app');



 // ---- AI meeting arranger (client prime time, travel, prep/recap chain)
 E("DB.props.forEach(p=>{if(p.status==='pending')p.status='discarded'});st.asst=true;render()");
 await send('Arrange an on-site visit with Rina Wulandari about Branch CRM next week');
 {const o=E('DB.arr&&DB.arr.opts');ok(o&&o.length>=1&&o.length<=3,'arranger offers up to 3 options: '+(o&&o.length));
  ok(o.every(x=>(x.s>=540&&x.s+60<=660)||(x.s>=840&&x.s+60<=960)),'all options inside client prime time');
  ok(o.every(x=>x.d>='2026-12-14'&&x.d<='2026-12-25'&&x.tIn>=15&&x.tOut>=15),'next week (or the week after when full), with travel both ways');
  ok($$('#msgs [data-arrpick]').length===o.length,'option buttons rendered');
  click($('#msgs [data-arrpick="0"]'));await wait(50);const p=E('pend()');
  ok(p&&p.arrange&&p.prep.length===2&&p.adds.length===3,'pick builds chain: prep, travel, visit, travel back, recap');
  const v=p.adds.find(b=>b.kind==='meeting');ok(v&&v.where==='On site'&&v.dealId!=null&&v.contactIds.length===1&&!v.videoUrl,'visit linked to deal + contact, on site');
  const ch=[...p.prep,...p.adds].sort((a,b)=>a.start-b.start);ok(ch.every((b,i)=>!i||b.start===ch[i-1].end),'chain is back-to-back');
  click($(`#msgs [data-confirm="${p.id}"]`));await wait(20);ok(E(`DB.blocks.some(b=>b.where==='On site'&&b.date==='${v.date}'&&b.start===${v.start})`)&&E("DB.tasks.some(t=>/^Send follow-up to Rina/.test(t.title))"),'confirm adds blocks + follow-up task');
  click($('#toast #undoBtn'));await wait(20);ok(!E(`DB.blocks.some(b=>b.where==='On site'&&b.date==='${v.date}'&&b.start===${v.start}&&b.source==='assistant')`),'undo removes the chain');}
 await send('Arrange a call with Hendra Wijaya');ok(E('DB.arr&&DB.arr.q.len')===30&&E('DB.arr.opts.every(o=>o.tIn===0)'),'call: 30 min, no travel');
 await send('Arrange a meeting');ok(/Who should I meet/.test($('#msgs').textContent),'asks who when no contact given');
 E("DB.arr=null;DB.props.forEach(p=>{if(p.status==='pending')p.status='discarded'});st.asst=false;render()");

 // ---- reverse planning + prime-time settings
 E("DB.props.forEach(p=>{if(p.status==='pending')p.status='discarded'});st.asst=true;render()");
 await send('Plan backward from the close date for Branch CRM');
 {const p=E('pend()');ok(p&&p.reverse&&p.adds.length>=3,'reverse plan proposes the remaining path: '+(p&&p.adds.length));
  ok(p.adds.every((b,i)=>!i||b.date>=p.adds[i-1].date)&&p.adds[p.adds.length-1].date<=E('DL(pend().dealId).close'),'steps in order and before the close date');
  ok(p.adds.every(b=>b.dealId===p.dealId&&b.date>='2026-12-14'),'steps linked to the deal, none in the past');
  click($(`#msgs [data-discard="${p.id}"]`));}
 E("st.page='set';st.sec='hours';render()");ok(!!$('#hoursF [name=pon]')&&!!$('#hoursF [name=jum]'),'Working hours: prime time + Friday prayer settings');
 $('#hoursF [name=pa0]').value='08:00';$('#hoursF [name=pa1]').value='09:00';$('#hoursF').dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));await wait(20);
 ok(E('primeW()[0][0]')===480&&E('primeW()[0][1]')===540,'prime time saved');
 await send('Arrange a call with Hendra Wijaya');ok(E('DB.arr.opts.every(o=>(o.s>=480&&o.s+30<=540)||(o.s>=840&&o.s+30<=960))'),'arranger follows the new prime time');
 E("S().prime=[[540,660],[840,960]];S().jumat=true;DB.arr=null;st.asst=false;render()");

 // ---- admin autopilot + meeting recap
 {const mid=E("(DB.blocks.find(b=>b.kind==='meeting'&&bCat(b)==='client'&&isPast(b)&&!b.logged)||{}).id");ok(!!mid,'past client meeting exists');
  E(`st.page='home';st.date=B('${mid}').date;st.sel='${mid}';render()`);ok(/Meeting recap/.test($('#rp').textContent)&&!!$('#rp [data-logrecap]'),'recap card with Log to CRM');
  const n0=E('DB.tasks.length');click($('#rp [data-logrecap]'));await wait(20);ok(E(`B('${mid}').logged`)&&E('DB.tasks.length')===n0+1,'logging recap creates follow-up task');click($('#toast #undoBtn'));await wait(20);ok(!E(`B('${mid}').logged`),'undo recap log');}
 E("st.page='set';st.sec='hours';render()");ok(!!$('#hoursF [name=auto]'),'admin autopilot setting');
 {const c0=E("DB.blocks.filter(b=>isCRM(b)&&b.date>=TODAY).reduce((a,b)=>a+dur(b),0)");$('#hoursF [name=auto]').checked=true;$('#hoursF').dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));await wait(20);
  const c1=E("DB.blocks.filter(b=>isCRM(b)&&b.date>=TODAY).reduce((a,b)=>a+dur(b),0)");ok(E('S().autopilot')&&c1<c0,'autopilot shrinks future CRM blocks '+c0+' -> '+c1);
  ok(E("DB.blocks.some(b=>b.logged==='auto')"),'autopilot logs recent client meetings');click($('#toast #undoBtn'));await wait(20);ok(!E('S().autopilot'),'undo autopilot');}

 // ---- adaptive edit form
 {const mid=E("(DB.blocks.find(b=>b.kind==='meeting'&&b.dealId!=null&&b.date>=TODAY&&!/^Travel/.test(b.title))||{}).id");
  E(`st.page='home';st.date=B('${mid}').date;st.sel='${mid}';st.edit=true;render()`);
  ok(!!$('#editF [name=kind][value=meeting]:checked')&&!$('#editF [data-k=meeting]').hidden&&$('#editF [data-k=focus]').hidden&&$('#editF [data-k=task]').hidden,'meeting form shows meeting fields only');
  ok($$('#editF [name=ct]').length>=1&&$$('#editF [name=pp]').length>=5,'client attendees + colleagues listed');
  const r=$('#editF [name=kind][value=focus]');r.checked=true;r.dispatchEvent(new w.Event('change',{bubbles:true}));ok($('#editF [data-k=meeting]').hidden&&!$('#editF [data-k=focus]').hidden,'switching type swaps sections');
  const m=$('#editF [name=kind][value=meeting]');m.checked=true;m.dispatchEvent(new w.Event('change',{bubbles:true}));
  const v=$('#editF [name=fmt][value=video]');v.checked=true;v.dispatchEvent(new w.Event('change',{bubbles:true}));ok(!$('#editF [data-f=video]').hidden&&$('#editF [data-f=onsite]').hidden,'format swaps location/link');
  for(const c of $$('#editF [name=ct]'))c.checked=false;$('#editF [name=ct]').checked=true;$('#editF [name=agenda]').value='Pricing review';
  $('#editF').dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));await wait(20);
  ok(E(`B('${mid}').videoUrl`)&&!E(`B('${mid}').where`)&&E(`B('${mid}').agenda`)==='Pricing review'&&E(`B('${mid}').contactIds.length`)===1&&typeof E(`B('${mid}').contactIds[0]`)==='string','meeting fields saved');
  click($('#toast #undoBtn'));await wait(20);}
 {const pid=E("(DB.blocks.find(b=>b.kind==='prep')||{}).id");if(pid){E(`st.date=B('${pid}').date;st.sel='${pid}';st.edit=true;render()`);ok(!$('#editF [name=kind][type=radio]')&&/created by the assistant/.test($('#editF').textContent),'prep is read-only (no type switch)')}}
 E("st.edit=false;st.sel=null;render()");
 // ---- selling effectiveness (BDV analytics)
 E("st.scope='me';st.per='this';st.asst=false;DB.props.forEach(p=>{if(p.status==='pending')p.status='discarded'})");await go('an');
 ok(!!$('#eff')&&/Selling time/.test($('#eff').textContent)&&/\d+%/.test($('#eff .effk .v').textContent),'Analytics: selling time % shown');
 ok($$('#eff .stk i').length>=4&&!$('#eff circle'),'time split as stacked bar, no circles');
 ok($$('#eff .tvr .tvb').length===E("DEALS.filter(d=>d.own===ME&&d.stage<6).length"),'time vs value row per open deal');
 ok(/Teller queue app/.test($('#eff').textContent)&&!!$('#eff [data-effask*="follow-up"]'),'stalled deal flagged with Schedule follow-up');
 ok($$('#eff .recs li').length>=2,'recommendations listed');
 {const b=$('#eff [data-effask^="Find time"]');click(b);await wait(700);ok(!$('#asst').hidden&&!!E('pend()'),'Find time opens assistant with a proposal');E("DB.props.forEach(p=>{if(p.status==='pending')p.status='discarded'});st.asst=false;render()");}
 await go('an');click($('[data-scope="org"]'));await wait(20);ok(!$('#eff'),'effectiveness is personal (hidden in Org scope)');ok(!!$('#teff')&&$$('#teff .tvr.tm').length===E('scopeIds().length'),'Org scope: team selling time per person');
 click($('[data-scope="team"]'));await wait(20);ok($$('#teff .tvr.tm').length===E("membersOf('tB').length"),'Team scope: my team only');
 ok($$('#teff [data-nudge]').length>=1,'big deals without next step listed');click($('#teff [data-nudge]'));await wait(20);ok(/Asked .* to plan time/.test($('#toast').textContent)&&E("DB.changes.some(c=>c.type==='nudge')"),'Nudge owner logs + toasts');click($('[data-scope="me"]'));
 // ---- round 2: unified view switch + month view
 await go('home');ok($$('[data-view]').length===4,'Home header has Day/Week/Month/Timeline switch');
 click($('[data-view="month"]'));await wait(450);ok(!!$('.mg')&&$$('.mg .md').length===42,'Month: 6-week grid');
 ok($('#title').textContent.includes('Dec'),'Month title Dec');
 ok($$('.md.hol').length>=2&&/Natal/.test($('.mg').textContent),'Month: holidays marked');
 ok($$('.mg .mc[data-b]').length>0,'Month: block chips');
 ok($$('.mmore').length>0,'Month: +N more present');
 {const m=$('.mmore');click(m);await wait(20);ok(!m.nextElementSibling.hidden,'+N more popover opens');click(m.nextElementSibling.querySelector('[data-close]'));}
 ok($$('.mld i').length>0&&!$('.mg circle'),'Month: load bars, no circles');
 {const c=$('.mg .mc[data-b]'),id=c.dataset.b;click(c);await wait(50);ok(!$('#drawer').hidden,'Month chip opens event detail');E('closeDrawer(true)');
  const b0=E(`JSON.stringify(B('${id}'))`),b=JSON.parse(b0);let d=E(`addD('${b.date}',1)`);E(`moveToDay('${id}','${d}')`);await wait(20);const b1=JSON.parse(E(`JSON.stringify(B('${id}'))`));ok(b1.date===d&&b1.start===b.start,'Month drag to day keeps time');click($("#undoBtn"));await wait(20);ok(JSON.parse(E(`JSON.stringify(B("${id}"))`)).date===b.date,"Month move undo");}
 click($('[data-mnav="1"]'));await wait(20);ok($('#title').textContent.includes('Jan'),'Month next -> Jan');click($('[data-mnav="0"]'));await wait(20);
 {const dd=$('.mdn[data-mopen="2026-12-15"]');click(dd);await wait(450);ok(E("st.page")==='home'&&E("st.date")==='2026-12-15','Click day number opens Day view');}
 click($('[data-view="week"]'));await wait(450);ok(E("st.page")==='cal'&&E("st.cal")==='week'&&E("st.wk")==='2026-12-14'&&E("st.mday")===1,'Day -> Week keeps date');
 click($('[data-view="day"]'));await wait(450);ok(E("st.date")==='2026-12-15','Week -> Day keeps date');
 w.document.dispatchEvent(new w.KeyboardEvent('keydown',{key:'m',bubbles:true}));await wait(450);ok(E("st.cal")==='month'&&E("st.page")==='cal','Shortcut M');
 w.document.dispatchEvent(new w.KeyboardEvent('keydown',{key:'w',bubbles:true}));await wait(450);ok(E("st.cal")==='week','Shortcut W');
 w.document.dispatchEvent(new w.KeyboardEvent('keydown',{key:'t',bubbles:true}));await wait(450);ok(E("st.cal")==='tl','Shortcut T');
 w.document.dispatchEvent(new w.KeyboardEvent('keydown',{key:'d',bubbles:true}));await wait(450);ok(E("st.page")==='home','Shortcut D');
 // tablet 3-day week
 w.innerWidth=900;E("st.page='cal';st.cal='week';st.wk='2026-12-14';st.w3=0;render()");
 ok(E("wkDates().length")===3,'Tablet week shows 3 days');click($('[data-wnav="1"]'));await wait(20);ok(E("wkDates()[0]")==='2026-12-16','Tablet next steps to Wed');
 click($('[data-wnav="1"]'));await wait(20);ok(E("wkDates()[0]")==='2026-12-21','Tablet next rolls to next Mon');click($('[data-wnav="-1"]'));await wait(20);ok(E("wkDates()[0]")==='2026-12-16','Tablet prev back to Wed');
 w.innerWidth=1440;E("render()");
 // spacing: compact with a mouse, comfort on touch and phones, choice is kept
 {const cp=()=>d.body.classList.contains('compact'),mm=f=>{w.matchMedia=q=>({matches:f(q)})};ok(!cp(),'Comfort when no mouse is reported');
  mm(q=>/fine/.test(q));E("render()");ok(cp(),'Compact by default with a mouse');w.innerWidth=390;E("render()");ok(!cp(),'Phone stays on Comfort');w.innerWidth=1440;
  mm(()=>true);E("render()");ok(!cp(),'Touch laptop starts on Comfort');E("st.page='set';st.sec='look';render()");click($('[data-dens="compact"]'));await wait(20);ok(cp()&&$('[data-dens="compact"]').getAttribute('aria-pressed')==='true','Compact can be chosen');
  click($('[data-dens="comfort"]'));await wait(20);ok(!cp()&&JSON.parse(w.localStorage.getItem('tb-proto-v3-bdv')).settings?.dens==='comfort','Comfort is saved');}
 // csv via downloads capability
 {E("DLNS={save:o=>{window.__got=o;return Promise.resolve()}};st.page='an';render()");click($('[data-csv]'));await wait(20);const got=E('window.__got');ok(got&&got.filename.endsWith('.csv')&&/Metric/.test(got.data),'CSV uses downloads capability');E('DLNS=null');}
 ok(/class="row wrap dealact"/.test(E("evHTML(DB.blocks.find(b=>blkDeal(b)&&b.status!=='done'))")),'Deal buttons in the event panel wrap on a phone');
 console.log(errs.length?'ERRORS:\n'+errs.join('\n'):'no errors');console.log(`${n-fails}/${n} checks`);console.log(fails||errs.length?(fails+' FAILED'):'ALL PASSED');process.exit(fails||errs.length?1:0);
})().catch(x=>{console.log('THROW',x.stack);console.log(errs.join('\n'));process.exit(1)});
