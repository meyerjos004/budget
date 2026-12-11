'use strict';
/* KING_ATTN (Dec 7): everything that needs you, as a swipeable card stack on Home + a To-do sheet (bell).
   Every card has a yes button and a "skip this time" button. Skips/dismissals sync as kind 'skip' items. */
const skipKeys=()=>{ const s=new Set(); list('skip').forEach(x=>s.add(x.data.key)); return s; };
const isSkipped=k=>list('skip').some(x=>x.data.key===k);
function skipIt(key,label,kind){ make('skip',{key,label,kind:kind||'skip',date:today()},S.me); }
function dueWord(d){ const n=daysBetween(today(),d); return n<=0?'today':n===1?'tomorrow':'on '+DOW[pd(d).getDay()]+' '+nice(d); }
function attnItems(){ const out=[]; const sk=skipKeys(); const t=today(); const m=availMath();
  // paychecks waiting to be added
  const st=settings(); paydayNeeded().forEach(w=>{ const key='pay:'+w+':'+cycleOf(t); if(sk.has(key)) return; out.push({key,tone:'ink',ic:'paycheck',title:'Add '+w+'’s paycheck',label:w+'’s paycheck',sub:'Payday is here',yes:'Add',no:'Not yet',onYes:()=>openForm('paycheck',{who:w})}); });
  // save + invest move
  // KING_PLANOWN (Dec 11): each person moves save + invest from their OWN paycheck. The card only shows to that person and
  // only until they log their own plan transfer on or after that payday (it no longer adds the other person's paycheck in).
  txns().filter(x=>x.data.type==='paycheck'&&(x.data.who||x.who)===S.me&&daysBetween(x.data.date,t)<=14).forEach(pay=>{ const w=S.me, a=Number(pay.data.amt)||0, pl=planOf(a), amt=round2(pl.save+pl.invest), pk='plan:'+w+':'+pay.id;
    const moved=txns().some(x=>x.data.type==='transfer'&&x.data.kind==='plan'&&(x.data.who||x.who)===w&&x.data.date>=pay.data.date); if(moved||amt<=0||sk.has(pk)) return;
    out.push({key:pk,tone:'acc',ic:'transfer',title:'Move '+fmt(amt)+' to Robinhood joint',label:'Save + invest move, '+fmt(amt),sub:'From your '+fmt(a)+' paycheck: '+fmt(pl.save)+' save, '+fmt(pl.invest)+' invest',yes:'Moved',no:'Skip this time',onYes:()=>{ const joint=list('account').find(x=>x.data.whose==='Ours'&&x.data.type==='invest'); openForm('transfer',{amt,to:joint&&joint.id,memo:'Save + invest',kind:'plan'}); }}); });
  // subscriptions renewing in the next 3 days
  list('sub').forEach(s=>{ const d=s.data.next; if(!d||d<t||daysBetween(t,d)>3) return; const key='sub:'+s.id+':'+d; if(sk.has(key)||sk.has('ack:'+key)) return;
    out.push({key,tone:'ink',ic:'subscriptions',title:esc(s.data.name)+' renews '+dueWord(d),label:s.data.name+' charge, '+nice(d),sub:fmt(s.data.amt)+' · '+esc(s.data.who||'Ours'),yes:'Got it',no:'Skip this time',noHint:'No charge this time',onYes:()=>{ skipIt('ack:'+key,s.data.name+' '+nice(d),'ack'); }}); });
  // bills due in the next 5 days, not paid
  list('bill').forEach(b=>{ const d=billDue(b,t); if(daysBetween(t,d)>5||billPaidFor(b,d)) return; const key='bill:'+b.id+':'+d.slice(0,7); if(sk.has(key)) return;
    out.push({key,tone:'ink',ic:'bills',title:esc(b.data.name)+' due '+dueWord(d),label:b.data.name+', '+nice(d),sub:fmt(b.data.amt)+' · '+esc(b.data.who),yes:'Paid',no:'Skip this time',onYes:()=>payBill(b)}); });
  // Available getting low
  const AV=availNow(), base=AV+Math.max(0,m.spent); const lk='low:'+m.start;
  if(base>0&&AV/base<.15&&!sk.has(lk)&&!sk.has('low:'+t)) out.push({key:lk,tone:'red',ic:'l:bell',title:'Available is getting low',sub:fmt(AV)+' left until the next paychecks',yes:'Got it',no:'Remind tomorrow',onNo:()=>skipIt('low:'+t,'Low available','ack'),onYes:()=>skipIt(lk,'Low available','ack')});
  return out; }
function attnCard(it,i,n){ return '<div class="acard t-'+it.tone+'" data-k="'+esc(it.key)+'" style="--i:'+i+';z-index:'+(n-i)+'">'+
  '<div class="atop">'+icon(it.ic)+'<div class="atx"><b>'+it.title+'</b><small>'+it.sub+'</small></div>'+(n>1?'<span class="acnt">'+(i+1)+' of '+n+'</span>':'')+'</div>'+
  '<div class="abtn"><button class="btn ano" data-no="'+esc(it.key)+'">'+it.no+'</button><button class="btn ayes" data-yes="'+esc(it.key)+'">'+it.yes+'</button></div></div>'; }
let attnOrder=[];
function attnHTML(){ let L=attnItems(); if(!L.length) return ''; const keys=L.map(x=>x.key); attnOrder=attnOrder.filter(k=>keys.includes(k)); keys.forEach(k=>{ if(!attnOrder.includes(k)) attnOrder.push(k); }); L=attnOrder.map(k=>L.find(x=>x.key===k));
  return '<div class="adeck" id="adeck" style="height:'+(118+Math.min(2,L.length-1)*10)+'px">'+L.map((it,i)=>attnCard(it,i,L.length)).join('')+'</div>'+(L.length>1?'<div class="ahint mut">Swipe to see the next one</div>':''); }
function attnAct(key,yes){ const it=attnItems().find(x=>x.key===key); if(!it) return; haptic(); sfx('snap',.25);
  if(yes) it.onYes(); else { if(it.onNo) it.onNo(); else { skipIt(key,it.label||it.title.replace(/<[^>]+>/g,''),'skip'); toast('Skipped this time'+(it.noHint?' · '+it.noHint:'')); } }
  setTimeout(()=>{ const box=$('#attnBox'); if(box){ box.innerHTML=attnHTML(); bindAttn(box.parentNode); } const hb=$('#hbell'); if(hb){ const n=attnItems().length; const i=hb.querySelector('i'); if(n){ if(i) i.textContent=n; else hb.insertAdjacentHTML('beforeend','<i>'+n+'</i>'); } else if(i) i.remove(); } },yes?400:60); }
function bindAttn(v){ v.querySelectorAll('[data-yes]').forEach(b=>b.onclick=e=>{ e.stopPropagation(); attnAct(b.dataset.yes,true); }); v.querySelectorAll('[data-no]').forEach(b=>b.onclick=e=>{ e.stopPropagation(); attnAct(b.dataset.no,false); });
  const deck=v.querySelector('#adeck'); if(!deck) return; const top=()=>deck.querySelector('.acard');
  let x0=null,y0=0,dx=0,lock=null,card=null;
  deck.onpointerdown=e=>{ if(e.target.closest('button')||deck.children.length<2) return; card=top(); x0=e.clientX; y0=e.clientY; dx=0; lock=null; card.style.transition='none'; };
  deck.onpointermove=e=>{ if(x0==null) return; const mx=e.clientX-x0, my=e.clientY-y0; if(lock==null&&(Math.abs(mx)>6||Math.abs(my)>6)) lock=Math.abs(mx)>Math.abs(my)?'x':'y'; if(lock!=='x') return; e.preventDefault(); dx=mx; card.style.transform='translateX('+dx+'px) rotate('+(dx/30)+'deg)'; };
  const up=()=>{ if(x0==null) return; x0=null; if(lock!=='x'||Math.abs(dx)<70){ card.style.transition='transform .45s cubic-bezier(.3,1.4,.5,1)'; card.style.transform=''; return; }
    card.style.transition='transform .28s ease-in,opacity .28s'; card.style.transform='translateX('+(dx>0?420:-420)+'px) rotate('+(dx>0?12:-12)+'deg)'; card.style.opacity='0'; haptic();
    setTimeout(()=>{ attnOrder.push(attnOrder.shift()); const box=$('#attnBox'); box.innerHTML=attnHTML(); bindAttn(box.parentNode); },260); };
  deck.onpointerup=up; deck.onpointercancel=up; deck.style.touchAction='pan-y'; }
// ---------- To-do sheet (bell): everything open + what was skipped/dismissed lately, with undo
function todoSheet(){ const L=attnItems(); const done=list('skip').sort((a,b)=>a.created_at<b.created_at?1:-1).slice(0,12);
  openSheet('<h2>To-do</h2>'+(L.length?'<div class="card">'+L.map(it=>'<div class="row" style="flex-wrap:wrap"><span class="tile">'+icon(it.ic)+'</span><span class="rt"><b style="white-space:normal">'+it.title+'</b><small>'+it.sub+'</small></span><div style="display:flex;gap:6px;width:100%;padding:8px 0 2px 48px"><button class="chip" data-tno="'+esc(it.key)+'">'+it.no+'</button><button class="chip on" data-tyes="'+esc(it.key)+'">'+it.yes+'</button></div></div>').join('')+'</div>':'<div class="card empty">Nothing needs you right now.</div>')+
    (done.length?'<div class="sec">Skipped or dismissed</div><div class="card">'+done.map(s=>'<div class="row"><span class="tile">'+icon(s.data.kind==='ack'?'l:check':'l:x')+'</span><span class="rt"><b>'+esc(s.data.label||s.data.key)+'</b><small>'+(s.data.kind==='ack'?'Dismissed':'Skipped')+' '+nice(s.data.date)+' · '+esc(s.who||'')+'</small></span><button class="chip" data-undo="'+s.id+'">Undo</button></div>').join('')+'</div>':''),
  sh=>{ sh.querySelectorAll('[data-tyes]').forEach(b=>b.onclick=()=>{ closeSheet(); attnAct(b.dataset.tyes,true); }); sh.querySelectorAll('[data-tno]').forEach(b=>b.onclick=()=>{ attnAct(b.dataset.tno,false); setTimeout(todoSheet,120); }); sh.querySelectorAll('[data-undo]').forEach(b=>b.onclick=()=>{ remove(b.dataset.undo); haptic(); setTimeout(()=>{ todoSheet(); if(S.page==='home') render(true); },60); }); }); }
