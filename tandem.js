'use strict';
/* KING_TANDEM v1 (Dec 11 2026): King + Aimee's shared app (working name TANDEM) at home.meyerlabs.dev.
   home.meyerlabs.dev loads the budget app's own files (base href = budget.meyerlabs.dev), so the money pages ARE the budget app,
   and this file adds Calendar + Schedule on top. Same data store (budget2 items), same home code.
   New kinds: 'event' {title,date,allday,start,end,who:'Us'|'Josh'|'Aimee',note}
              'shift' {who,date,type:'open'|'mid'|'close'|'off'|'other',start,end,set,note}  (each person enters their own) */
// KING_TANDEMNAV (Dec 11, King picked option A): opens to Home; the bar has 5 spots: Home, Calendar, Schedule, Money, More.
// The budget pages live under Money as a row of tabs along the top; Settings (and Notes + Reminders later) live under More.
const MONEY=PAGES.filter(p=>p!=='settings');
PAGES.length=0; PAGES.push('main','calendar','schedule','home','more');
Object.assign(PAGELAB,{main:'Home',calendar:'Calendar',schedule:'Schedule',home:'Money',more:'More'});
const MONEYLAB={home:'Overview',accounts:'Accounts',bills:'Bills',history:'History',goals:'Goals',subscriptions:'Subscriptions',invest:'Invest',mine:'Mine'};
const IC_EXTRA={main:'home',calendar:'l:calendar',schedule:'l:users',more:'l:ellipsis'};
const secOf=p=>PAGES.includes(p)?p:MONEY.includes(p)?'home':'more';
const PCOL={Josh:'#2E5BBA',Aimee:'#B8577E',Us:'var(--ink)'};
const SHT={open:{l:'Opening',s:'Open',c:'#2E5BBA',a:'08:00',b:'16:00'},mid:{l:'Mid',s:'Mid',c:'#A7ABB1',a:'10:00',b:'18:00'},close:{l:'Closing',s:'Close',c:'#D24B3A',a:'13:00',b:'21:00'},other:{l:'Work',s:'Work',c:'#4A4F57',a:'09:00',b:'17:00'},off:{l:'Off',s:'Off',c:null}};
const PEOPLE=['Josh','Aimee'];
const other=w=>w==='Josh'?'Aimee':'Josh';
// ---------- time helpers
const t2m=t=>{ if(!t) return null; const [h,m]=String(t).split(':').map(Number); return h*60+(m||0); };
function fmtT(t){ const m=t2m(t); if(m==null) return ''; let h=Math.floor(m/60)%24, mm=m%60; const ap=h>=12?'p':'a'; h=h%12||12; return h+(mm?':'+String(mm).padStart(2,'0'):'')+ap; }
function hrs(s){ if(!s||s.type==='off') return 0; const a=t2m(s.start), b=t2m(s.end); if(a==null||b==null) return 0; let d=b-a; if(d<=0) d+=1440; return d/60; }
const hfmt=h=>(Math.round(h*4)/4).toString().replace(/\.0+$/,'')+'h';
// ---------- data
function shiftOf(who,d){ let best=null; list('shift').forEach(s=>{ if(s.data.who===who&&s.data.date===d&&(!best||s.updated_at>best.updated_at)) best=s; }); return best; }
function eventsOn(d){ return list('event').filter(e=>e.data.date===d||(e.data.end_date&&e.data.date<=d&&e.data.end_date>=d)).sort((a,b)=>{ const x=a.data.allday?'':a.data.start||'', y=b.data.allday?'':b.data.start||''; return x<y?-1:x>y?1:0; }); }
function weekHours(who,ws){ let h=0; for(let i=0;i<7;i++){ const s=shiftOf(who,addDays(ws,i)); if(s) h+=hrs(s.data); } return h; }
function lastOfType(who,type){ let best=null; list('shift').forEach(s=>{ if(s.data.who===who&&s.data.type===type&&s.data.start&&(!best||s.data.date>best.data.date)) best=s; }); return best; }
// ---------- pieces
const dot=(c,sz)=>'<i class="tdot" style="width:'+(sz||8)+'px;height:'+(sz||8)+'px;background:'+(c||'transparent')+(c?'':';box-shadow:inset 0 0 0 1.5px var(--mut)')+'"></i>';
function shiftLabel(s){ const t=SHT[s.type]||SHT.other; if(s.type==='off') return 'Off'; return t.s+' '+fmtT(s.start)+'–'+fmtT(s.end); }
function shiftRow(s){ const d=s.data, t=SHT[d.type]||SHT.other; return '<button class="row" style="width:100%;text-align:left" data-shift="'+esc(d.who)+'|'+d.date+'"><span class="tile">'+dot(t.c||null,10)+'</span><span class="rt"><b>'+esc(d.who)+' · '+(d.type==='off'?'Off':t.l+' shift')+'</b><small>'+(d.type==='off'?'Not working':fmtT(d.start)+' – '+fmtT(d.end)+' · '+hfmt(hrs(d)))+(d.set?' · Set':'')+(d.note?' · '+esc(d.note):'')+'</small></span>'+(d.set?'<span class="tchk">'+icon('l:check','sm')+'</span>':'')+'</button>'; }
function eventRow(e){ const d=e.data; const when=d.allday||!d.start?'All day':fmtT(d.start)+(d.end?' – '+fmtT(d.end):''); return '<button class="row" style="width:100%;text-align:left" data-ev="'+e.id+'"><span class="tile tini" style="color:'+(PCOL[d.who]||PCOL.Us)+'">'+(d.who==='Us'?icon('l:users','sm'):esc((d.who||'?')[0]))+'</span><span class="rt"><b>'+esc(d.title||'Plan')+'</b><small>'+when+' · '+(d.who==='Us'?'Both of us':esc(d.who))+(d.note?' · '+esc(d.note):'')+'</small></span></button>'; }
function dayList(d){ const sh=PEOPLE.map(w=>shiftOf(w,d)).filter(Boolean); const ev=eventsOn(d); if(!sh.length&&!ev.length) return '<div class="empty">Nothing planned.</div>'; return ev.map(eventRow).join('')+sh.map(shiftRow).join(''); }
function bindDay(root){ $$('[data-ev]',root).forEach(b=>b.onclick=()=>planForm(get(b.dataset.ev))); $$('[data-shift]',root).forEach(b=>b.onclick=()=>{ const [w,d]=b.dataset.shift.split('|'); shiftTap(w,d); }); }
// ---------- Calendar
VIEWS.calendar={html(){ const t=today(); const sel=S.cday||t; const mo=S.cmonth||t.slice(0,7); const [y,m]=mo.split('-').map(Number); const first=new Date(y,m-1,1); const days=new Date(y,m,0).getDate();
  let g='<div class="cal tcal">'+'SMTWTFS'.split('').map(x=>'<span class="dh">'+x+'</span>').join('')+Array.from({length:first.getDay()},()=>'<span></span>').join('');
  for(let i=1;i<=days;i++){ const d=dstr(new Date(y,m-1,i)); const ev=eventsOn(d); const who=new Set(ev.map(e=>e.data.who)); const dots=['Us','Josh','Aimee'].filter(w=>who.has(w)).map(w=>'<i style="background:'+PCOL[w]+'"></i>'); const work=PEOPLE.filter(w=>{ const s=shiftOf(w,d); return s&&s.data.type!=='off'; }).map(w=>'<i class="tw" style="background:'+PCOL[w]+'"></i>');
    g+='<button data-cd="'+d+'" class="'+(d===t?'td':'')+(d===sel?' sel':'')+'" aria-label="'+niceFull(d)+'"><span>'+i+'</span><span class="tds">'+dots.join('')+'</span><span class="tds">'+work.join('')+'</span></button>'; }
  g+='</div>';
  const head='<div class="tmh"><button class="tnav" data-cm="-1" aria-label="Last month">'+icon('l:chevron-left')+'</button><b>'+MON[m-1]+' '+y+'</b><button class="tnav" data-cm="1" aria-label="Next month">'+icon('l:chevron-right')+'</button></div>';
  const next=[]; for(let i=1;i<=7;i++){ const d=addDays(sel,i); eventsOn(d).forEach(e=>{ if(e.data.date===d) next.push([d,e]); }); }
  const legend='<div class="tleg"><span>'+dot(PCOL.Josh)+'Josh</span><span>'+dot(PCOL.Aimee)+'Aimee</span><span>'+dot('var(--ink)')+'Both</span><span><i class="tdash"></i>Working</span></div>';
  return '<div class="ptitle">Calendar</div><div class="psub">Our plans and work, together</div><div class="card">'+head+g+legend+'</div>'+
    '<div class="sec"><span>'+(sel===t?'Today':niceFull(sel))+'</span><button class="tlink" id="cadd">'+icon('l:plus','sm')+'Add plan</button></div><div class="card" id="cday">'+dayList(sel)+'</div>'+
    (next.length?'<div class="sec"><span>Coming up</span></div><div class="card">'+next.map(([d,e])=>eventRow(e).replace('<small>','<small>'+esc(nice(d))+' · ')).join('')+'</div>':''); },
 after(v){ $$('[data-cd]',v).forEach(b=>b.onclick=()=>{ if(S.cday===b.dataset.cd&&b.dataset.cd){ planForm(null,b.dataset.cd); return; } S.cday=b.dataset.cd; haptic(); render(true); });
  $$('[data-cm]',v).forEach(b=>b.onclick=()=>{ const mo=S.cmonth||today().slice(0,7); const [y,m]=mo.split('-').map(Number); const d=new Date(y,m-1+Number(b.dataset.cm),1); S.cmonth=dstr(d).slice(0,7); sfx('snap',.2); render(true); });
  $('#cadd').onclick=()=>planForm(null,S.cday||today()); bindDay(v); } };
// ---------- Schedule (Aimee's Notes style: one line per day, dot = opening/closing, check = set, weekly hours)
VIEWS.schedule={html(){ const t=today(); const ws=S.sweek||sunday(t); const me=S.me, them=other(me); const cols=[me,them];
  const tot='<div class="card tsum">'+cols.map(w=>'<div><small>'+(w===me?'You':esc(w))+'</small><b class="num">'+hfmt(weekHours(w,ws))+'</b></div>').join('')+'</div>';
  const head='<div class="tmh"><button class="tnav" data-sw="-7" aria-label="Last week">'+icon('l:chevron-left')+'</button><b>'+MON[pd(ws).getMonth()]+' '+pd(ws).getDate()+' – '+MON[pd(addDays(ws,6)).getMonth()]+' '+pd(addDays(ws,6)).getDate()+'</b><button class="tnav" data-sw="7" aria-label="Next week">'+icon('l:chevron-right')+'</button></div>';
  let rows='<div class="tsg"><span></span>'+cols.map(w=>'<span class="tsh">'+(w===me?'You':esc(w))+'</span>').join('')+'</div>';
  for(let i=0;i<7;i++){ const d=addDays(ws,i); rows+='<div class="tsg tsr'+(d===t?' td':'')+'"><span class="tsd"><small>'+DOW[pd(d).getDay()]+'</small><b>'+pd(d).getDate()+'</b></span>'+cols.map(w=>{ const s=shiftOf(w,d); if(!s) return '<button class="tsc empty'+(w===me?' mine':'')+'" data-sc="'+w+'|'+d+'">'+(w===me?icon('l:plus','sm'):'<span class="mut">—</span>')+'</button>'; const x=s.data, ty=SHT[x.type]||SHT.other; return '<button class="tsc'+(x.type==='off'?' off':'')+'" data-sc="'+w+'|'+d+'">'+dot(ty.c)+'<span class="tst">'+(x.type==='off'?'Off':'<b>'+fmtT(x.start)+'–'+fmtT(x.end)+'</b><small>'+ty.s+' · '+hfmt(hrs(x))+'</small>')+'</span>'+(x.set?'<span class="tchk">'+icon('l:check','sm')+'</span>':'')+'</button>'; }).join('')+'</div>'; }
  const mine=[0,1,2,3,4,5,6].some(i=>shiftOf(me,addDays(ws,i))); const prevHas=[0,1,2,3,4,5,6].some(i=>shiftOf(me,addDays(ws,i-7)));
  return '<div class="ptitle">Schedule</div><div class="psub">Each of you enters your own shifts</div>'+tot+'<div class="card">'+head+rows+'</div>'+
    '<div class="tleg" style="margin:10px 4px 0">'+['open','mid','close','other'].map(k=>'<span>'+dot(SHT[k].c)+SHT[k].l+'</span>').join('')+'<span><span class="tchk">'+icon('l:check','sm')+'</span>Set</span></div>'+
    (ws!==sunday(t)?'<button class="btn ghost wide" id="sthis" style="margin-top:14px">Back to this week</button>':'')+
    (!mine&&prevHas?'<button class="btn ghost wide" id="scopy" style="margin-top:10px">'+icon('l:repeat','sm')+' Copy my shifts from last week</button>':''); },
 after(v){ $$('[data-sw]',v).forEach(b=>b.onclick=()=>{ S.sweek=addDays(S.sweek||sunday(today()),Number(b.dataset.sw)); sfx('snap',.2); render(true); });
  $$('[data-sc]',v).forEach(b=>b.onclick=()=>{ const [w,d]=b.dataset.sc.split('|'); shiftTap(w,d); });
  const st=$('#sthis'); if(st) st.onclick=()=>{ S.sweek=null; render(true); };
  const sc=$('#scopy'); if(sc) sc.onclick=()=>{ const ws=S.sweek||sunday(today()); let n=0; for(let i=0;i<7;i++){ const s=shiftOf(S.me,addDays(ws,i-7)); if(s){ make('shift',Object.assign({},s.data,{date:addDays(ws,i),set:false})); n++; } } saved(n+' shift'+(n===1?'':'s')+' copied. Tap one to change it.'); }; } };

// ---------- Home (the main page): today for both of you, money at a glance, what's coming
VIEWS.main={html(){ const t=today(); const AV=availNow(); const m=availMath(); const base=AV+Math.max(0,m.spent); const pl=base>0?AV/base:0; const AN=attnItems().length;
  const wk=scheduled(t,addDays(t,7)).filter(x=>!(x.k==='bill'&&x.paid)).slice(0,5);
  const up=[]; for(let i=1;i<=14&&up.length<4;i++){ const d=addDays(t,i); eventsOn(d).forEach(e=>{ if(e.data.date===d&&up.length<4) up.push([d,e]); }); }
  const work=PEOPLE.map(w=>{ const s=shiftOf(w,t); return '<div><small>'+(w===S.me?'You':esc(w))+'</small><b>'+(!s?'<span class="mut">Not set</span>':s.data.type==='off'?'Off':fmtT(s.data.start)+'\u2013'+fmtT(s.data.end))+'</b>'+(s&&s.data.type!=='off'?'<span class="mut">'+(SHT[s.data.type]||SHT.other).l+'</span>':'')+'</div>'; }).join('');
  const plans=eventsOn(t);
  return '<div class="ptitle" style="display:flex;align-items:center">'+greet()+'<button class="bellb" id="hbell" aria-label="To-do">'+icon('l:bell')+(AN?'<i>'+AN+'</i>':'')+'</button></div><div class="psub">'+niceFull(t)+'</div>'+
    '<div id="attnBox">'+attnHTML()+'</div>'+
    '<div class="sec"><span>Today</span><button class="tlink" data-gopg="calendar">Calendar'+icon('l:chevron-right','sm')+'</button></div>'+
    '<div class="card"><div class="tsum tw2" data-gopg="schedule" role="button">'+work+'</div>'+(plans.length?plans.map(eventRow).join(''):'<div class="empty" style="padding:14px 6px 6px">No plans today.</div>')+'</div>'+
    '<div class="sec"><span>Money</span><button class="tlink" data-gopg="home">Budget'+icon('l:chevron-right','sm')+'</button></div>'+
    '<button class="card tmoney" data-gopg="home"><span class="tring" id="mring">'+ringSVG(64,7)+'</span><span><small>Available</small><b class="num">'+fmt(AV,{whole:true})+'</b><small>'+fmt(Math.max(0,m.spent),{whole:true})+' spent since '+nice(m.start)+'</small></span></button>'+
    (wk.length?'<div class="card" style="margin-top:10px">'+wk.map(c=>'<button class="row" style="width:100%;text-align:left" data-gopg="bills"><span class="tile">'+icon(c.ic)+'</span><span class="rt"><b>'+esc(c.name)+'</b><small>'+nice(c.d)+' \u00b7 '+esc(c.sub)+'</small></span>'+(c.amt!=null?'<span class="amt num">'+fmt(c.amt)+'</span>':'')+'</button>').join('')+'</div>':'')+
    '<div class="sec"><span>Coming up</span><button class="tlink" id="hadd">'+icon('l:plus','sm')+'Add plan</button></div>'+
    '<div class="card">'+(up.length?up.map(([d,e])=>eventRow(e).replace('<small>','<small>'+esc(nice(d))+' \u00b7 ')).join(''):'<div class="empty">Nothing planned in the next two weeks.</div>')+'</div>'; },
 after(v){ bindAttn(v); const hb=$('#hbell'); if(hb) hb.onclick=todoSheet; $$('[data-gopg]',v).forEach(b=>b.onclick=()=>go(b.dataset.gopg)); $('#hadd').onclick=()=>planForm(null,today()); bindDay(v);
  const r=$('#mring'); if(r){ const AV=availNow(), m=availMath(), base=AV+Math.max(0,m.spent); setRing(r,base>0?AV/base:0); } } };
// ---------- More: settings now, Notes + Reminders next
VIEWS.more={html(){ const R=[['settings','settings','Settings','Paydays, the plan, categories, sounds, look',1],['notes','l:sticky-note','Notes','Coming next',0],['reminders','l:bell','Reminders','Coming next, with notifications',0]];
  return '<div class="ptitle">More</div><div class="psub">Everything else</div><div class="card">'+R.map(([k,ic,l,sub,on])=>'<button class="row" style="width:100%;text-align:left'+(on?'':';opacity:.55')+'" '+(on?'data-gopg="'+k+'"':'disabled')+'><span class="tile">'+icon(ic)+'</span><span class="rt"><b>'+l+'</b><small>'+sub+'</small></span>'+(on?icon('l:chevron-right','sm'):'')+'</button>').join('')+'</div>'; },
 after(v){ $$('[data-gopg]',v).forEach(b=>b.onclick=()=>go(b.dataset.gopg)); } };
// ---------- forms
function shiftTap(w,d){ if(w!==S.me){ const s=shiftOf(w,d); if(!s){ toast(esc(w)+' adds '+(w==='Aimee'?'her':'his')+' own shifts.'); return; } openSheet('<h2>'+esc(w)+'’s shift</h2><p class="mut" style="margin:-6px 0 12px">'+niceFull(d)+'</p><div class="card">'+shiftRow(s)+'</div><p class="mut" style="font-size:13px;margin:12px 2px 0">Only '+esc(w)+' can change '+(w==='Aimee'?'her':'his')+' shifts.</p>'); return; } shiftForm(d); }
function shiftForm(d){ const ex=shiftOf(S.me,d); const x=ex?Object.assign({},ex.data):{type:'',start:'',end:'',set:false,note:''};
  const body=()=>'<h2>'+(ex?'Your shift':'Add your shift')+'</h2><p class="mut" style="margin:-6px 0 12px">'+niceFull(d)+'</p>'+
    '<div class="fld"><label>Shift</label><div>'+['open','mid','close','other','off'].map(k=>'<button type="button" class="chip'+(x.type===k?' on':'')+'" data-ty="'+k+'">'+dot(SHT[k].c,8)+SHT[k].l+'</button>').join('')+'</div></div>'+
    '<div id="tsf" style="'+(x.type&&x.type!=='off'?'':'display:none')+'"><div style="display:flex;gap:10px"><div class="fld" style="flex:1"><label for="tsa">Starts</label><input id="tsa" type="time" value="'+esc(x.start||'')+'"></div><div class="fld" style="flex:1"><label for="tsb">Ends</label><input id="tsb" type="time" value="'+esc(x.end||'')+'"></div></div><p class="mut" id="tsh" style="margin:-4px 2px 12px;font-size:13px"></p></div>'+
    '<div class="row" style="border:0;padding:4px 0 12px"><span class="rt"><b>It’s set</b><small>The shift is final, not a maybe</small></span><button type="button" class="tog'+(x.set?' on':'')+'" id="tset" aria-label="It is set"></button></div>'+
    '<div class="fld"><label for="tsn">Note</label><input id="tsn" value="'+esc(x.note||'')+'" placeholder="Optional"></div>'+
    '<button class="btn ink wide" id="tsv">Save</button>'+(ex?'<button class="btn ghost wide" id="tsdel" style="margin-top:8px">Clear this day</button>':'');
  openSheet(body(),sh=>{ const upd=()=>{ const h=$('#tsh'); if(h){ const n=hrs({type:x.type,start:$('#tsa').value,end:$('#tsb').value}); h.textContent=n?hfmt(n)+' shift':''; } };
    $$('[data-ty]',sh).forEach(b=>b.onclick=()=>{ x.type=b.dataset.ty; $$('[data-ty]',sh).forEach(c=>c.classList.toggle('on',c===b)); haptic(); const f=$('#tsf'); f.style.display=x.type==='off'?'none':''; if(x.type!=='off'){ const last=lastOfType(S.me,x.type); const T=SHT[x.type]; if(!ex||ex.data.type!==x.type){ $('#tsa').value=last?last.data.start:T.a; $('#tsb').value=last?last.data.end:T.b; } } upd(); });
    $('#tsa').oninput=upd; $('#tsb').oninput=upd; upd();
    $('#tset').onclick=e=>{ x.set=!x.set; e.currentTarget.classList.toggle('on',x.set); haptic(); };
    $('#tsv').onclick=()=>{ if(!x.type){ sfx('error'); toast('Pick a shift first.'); return; } const data={who:S.me,date:d,type:x.type,start:x.type==='off'?'':$('#tsa').value,end:x.type==='off'?'':$('#tsb').value,set:!!x.set,note:$('#tsn').value.trim()};
      if(data.type!=='off'&&(!data.start||!data.end)){ sfx('error'); toast('Add a start and end time.'); return; }
      if(ex) edit(ex.id,data); else make('shift',data); saved('Shift saved'); };
    const del=$('#tsdel'); if(del) del.onclick=()=>{ remove(ex.id); closeSheet(); toast('Cleared'); render(true); }; }); }
function planForm(e,d){ const x=e?Object.assign({},e.data):{title:'',date:d||today(),allday:false,start:'',end:'',who:'Us',note:''};
  openSheet('<h2>'+(e?'Plan':'New plan')+'</h2><div class="fld"><label for="pt">What</label><input id="pt" value="'+esc(x.title)+'" placeholder="Dinner, date night, trip…" autofocus></div>'+
    '<div class="fld"><label>Who</label><div class="seg" style="margin:0">'+['Us','Josh','Aimee'].map(w=>'<button type="button" data-pw="'+w+'" class="'+(x.who===w?'on':'')+'">'+(w==='Us'?'Both of us':w)+'</button>').join('')+'</div></div>'+
    '<div class="fld"><label for="pd">Day</label><input id="pd" type="date" value="'+esc(x.date)+'"></div>'+
    '<div class="row" style="border:0;padding:4px 0 12px"><span class="rt"><b>All day</b></span><button type="button" class="tog'+(x.allday?' on':'')+'" id="pad" aria-label="All day"></button></div>'+
    '<div id="ptm" style="display:'+(x.allday?'none':'flex')+';gap:10px"><div class="fld" style="flex:1"><label for="pa">Starts</label><input id="pa" type="time" value="'+esc(x.start||'')+'"></div><div class="fld" style="flex:1"><label for="pb">Ends</label><input id="pb" type="time" value="'+esc(x.end||'')+'"></div></div>'+
    '<div class="fld"><label for="pn">Note</label><input id="pn" value="'+esc(x.note||'')+'" placeholder="Optional"></div>'+
    '<button class="btn ink wide" id="pv">Save</button>'+(e?'<button class="btn ghost wide" id="pdel" style="margin-top:8px">Delete plan</button>':''),
  sh=>{ $$('[data-pw]',sh).forEach(b=>b.onclick=()=>{ x.who=b.dataset.pw; $$('[data-pw]',sh).forEach(c=>c.classList.toggle('on',c===b)); haptic(); });
    $('#pad').onclick=ev=>{ x.allday=!x.allday; ev.currentTarget.classList.toggle('on',x.allday); $('#ptm').style.display=x.allday?'none':'flex'; };
    $('#pv').onclick=()=>{ const title=$('#pt').value.trim(); if(!title){ sfx('error'); toast('Name the plan.'); return; } const data={title,who:x.who,date:$('#pd').value||today(),allday:!!x.allday,start:x.allday?'':$('#pa').value,end:x.allday?'':$('#pb').value,note:$('#pn').value.trim()};
      if(e) edit(e.id,data); else make('event',data); S.cday=data.date; S.cmonth=data.date.slice(0,7); saved(e?'Plan saved':'Plan added'); };
    const del=$('#pdel'); if(del) del.onclick=()=>{ remove(e.id); closeSheet(); toast('Plan deleted'); render(true); }; }); }
// ---------- shell changes: name, + button per page, Today panel on desktop, the other person's adds
const _icon=icon; icon=function(n,c){ return _icon(IC_EXTRA[n]||n,c); };
const SECIC={main:'home',calendar:'l:calendar',schedule:'l:users',home:'l:wallet',more:'l:ellipsis'};
const _shell=shell; shell=function(){ _shell(); const b=$('.side .brand'); if(b) b.textContent='Tandem';
  // section icons in the bar + sidebar (Money = wallet so it is not mistaken for Home)
  setTimeout(()=>barTo(PAGES.indexOf(secOf(S.page)),true),0);
  PAGES.forEach((p,i)=>{ const kb=$('#kpill [data-i="'+i+'"]'); if(kb) kb.innerHTML=_icon(SECIC[p]); const sb=$('.side [data-go="'+p+'"]'); if(sb) sb.innerHTML=_icon(SECIC[p])+PAGELAB[p]; });
  const fab=$('#fab'); const orig=fab.onclick; fab.onclick=ev=>{ if(S.page==='calendar'&&!arcState){ planForm(null,S.cday||today()); return; } if(S.page==='schedule'&&!arcState){ const ws=S.sweek||sunday(today()); let d=today()<ws||today()>addDays(ws,6)?ws:today(); for(let i=0;i<7&&shiftOf(S.me,d);i++) d=addDays(d,1); shiftForm(d); return; } orig(ev); }; };
go=function(p,opt){ if(!VIEWS[p]) p='main'; const changed=S.page!==p; const secChanged=secOf(S.page)!==secOf(p); if(changed){ S.page=p; S.sub=opt||null; } else if(opt!==undefined) S.sub=opt; LS.set('page',p); if(secChanged) barTo(PAGES.indexOf(secOf(p))); closeArc(); requestAnimationFrame(()=>{ render(); window.scrollTo(0,0); }); };
function moneyTabs(){ return '<div class="tabs2 tmtabs">'+MONEY.map(p=>'<button data-mt="'+p+'" class="'+(S.page===p?'on':'')+'">'+MONEYLAB[p]+'</button>').join('')+'</div>'; }
const _render=render; render=function(soft){ _render(soft); $$('.side [data-go]').forEach(b=>b.classList.toggle('on',b.dataset.go===secOf(S.page)));
  if(MONEY.includes(S.page)){ const pg=$('#view .page'); if(pg){ pg.insertAdjacentHTML('afterbegin',moneyTabs()); $$('[data-mt]',pg).forEach(b=>b.onclick=()=>{ if(b.dataset.mt!==S.page){ sfx('snap',.2); go(b.dataset.mt); } }); const on=$('.tmtabs .on',pg); if(on) on.scrollIntoView({inline:'center',block:'nearest'}); } } const tp=$('#todayPanel'); if(tp&&getComputedStyle(tp).display!=='none'&&(S.page==='calendar'||S.page==='schedule'||S.page==='main'||S.page==='more')){ const t=today(); tp.innerHTML='<div class="sec" style="margin-top:0"><span>Today</span></div><div class="card">'+dayList(t)+'</div><div class="sec"><span>Tomorrow</span></div><div class="card">'+dayList(addDays(t,1))+'</div>'; bindDay(tp); } };
const _auth=showAuth; showAuth=async function(){ await _auth(); const c=$('.authcard'); if(!c) return; const mk=$('.mk',c); if(mk) mk.textContent='T'; const h=$('h1',c); if(h&&/Set up/.test(h.textContent)) h.textContent='Set up Tandem'; const s=$('button[type=submit]',c); if(s) s.textContent=/Set code/.test(s.textContent)?'Set code and open':'Open Tandem'; };
const _pull=pull; let seenTandem=null; pull=async function(first){ const before=new Set(); S.items.forEach((i,k)=>{ if(i.kind==='event'||i.kind==='shift') before.add(k+'@'+i.updated_at); }); await _pull(first); if(first) return; const news=[]; S.items.forEach((i,k)=>{ if((i.kind==='event'||i.kind==='shift')&&!i.deleted&&i.who&&i.who!==S.me&&!before.has(k+'@'+i.updated_at)) news.push(i); }); news.slice(-1).forEach(i=>toast(esc(i.who)+(i.kind==='shift'?' updated '+(i.who==='Aimee'?'her':'his')+' shifts':' added '+esc(i.data.title||'a plan')))); };
// ---------- boot (budget app.js, with Calendar as the first page)
async function boot(){ try{ IC=await (await fetch('icons.json?v=27')).json(); }catch(e){ IC={}; }
  S.muted=LS.get('muted',false); S.look=LS.get('look','auto'); S.prices=LS.get('prices',{}); loadLocal(); applyLook();
  S.code=LS.get('code',null); S.me=LS.get('me',null); if(!S.code||!S.me) return showAuth();
  try{ const ok=await rpc('budget2_check',{code:S.code}); if(!ok) return signOut(); }catch(e){}
  start(); }
let started=false;
async function start(){ S.page=LS.get('page','main'); if(!VIEWS[S.page]) S.page='main'; shell(); render(); await pull(true); runRecurring(); render(true); loadPrices().then(()=>{ if(['home','accounts','invest'].includes(S.page)) render(true); });
  if(started) return; started=true;
  liveConnect(); setInterval(()=>{ if(!document.hidden&&!LIVE.ok) pull(false); },5000); setInterval(()=>{ if(!document.hidden) pull(false); },30000); setInterval(()=>{ if(!document.hidden) loadPrices().then(()=>{ if(['home','invest','accounts'].includes(S.page)&&!$('#sw.show')) render(true); }); },60000); setInterval(applyLook,60000);
  document.addEventListener('visibilitychange',()=>{ if(!document.hidden){ pull(false); pushNow(); liveConnect(); } });
  window.addEventListener('online',()=>{ pushNow(); pull(false); }); }
['gesturestart','gesturechange','gestureend'].forEach(ev=>document.addEventListener(ev,e=>e.preventDefault(),{passive:false}));
document.addEventListener('touchmove',e=>{ if(e.touches&&e.touches.length>1) e.preventDefault(); },{passive:false});
boot();
