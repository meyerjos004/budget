'use strict';
/* KING_BUDGET2 core: data, sync, money math, odometer, ring, sounds, icons */
const SB='https://cqetawiuvnwkmmcrluxj.supabase.co', SBKEY='sb_publishable_lpyZu3BGBfMRHRzEqLmqXw_VbxFAN5U';
const SETTINGS_ID='00000000-0000-4000-8000-000000000001';
let IC={};
const S={items:new Map(),code:null,me:null,page:'home',since:'1970-01-01T00:00:00Z',queue:[],prices:{},muted:false,look:'auto',online:true};
const $=(s,r)=>(r||document).querySelector(s), $$=(s,r)=>[...(r||document).querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>(crypto.randomUUID?crypto.randomUUID():'10000000-1000-4000-8000-100000000000'.replace(/[018]/g,c=>(c^crypto.getRandomValues(new Uint8Array(1))[0]&15>>c/4).toString(16)));
const LS={get(k,d){ try{ const v=localStorage.getItem('b2_'+k); return v==null?d:JSON.parse(v); }catch(e){ return d; } },set(k,v){ try{ localStorage.setItem('b2_'+k,JSON.stringify(v)); }catch(e){} },del(k){ try{ localStorage.removeItem('b2_'+k); }catch(e){} }};
function icon(n,cls){ const s=IC[n]||IC['l:'+n]||IC['l:ellipsis']||''; return '<span class="ic'+(cls?' '+cls:'')+'" aria-hidden="true">'+s+'</span>'; }
// ---------- money + dates
const fmt=(v,o)=>{ o=o||{}; const n=Number(v)||0; const s=Math.abs(n).toLocaleString('en-US',{minimumFractionDigits:o.whole?0:2,maximumFractionDigits:o.whole?0:2}); return (n<0&&!o.abs?'-':'')+(o.plus&&n>0?'+':'')+'$'+s; };
const money=(v,o)=>'<span class="num">'+fmt(v,o)+'</span>';
const round2=v=>Math.round((Number(v)||0)*100)/100;
const today=()=>dstr(new Date());
function dstr(d){ return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); }
function pd(s){ const [y,m,d]=String(s).slice(0,10).split('-').map(Number); return new Date(y,(m||1)-1,d||1); }
const addDays=(s,n)=>{ const d=pd(s); d.setDate(d.getDate()+n); return dstr(d); };
const daysBetween=(a,b)=>Math.round((pd(b)-pd(a))/864e5);
const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'], DOW=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
function nice(s){ const t=today(); if(s===t) return 'Today'; if(s===addDays(t,-1)) return 'Yesterday'; if(s===addDays(t,1)) return 'Tomorrow'; const d=pd(s); const dd=daysBetween(s,t); if(dd>0&&dd<7) return DOW[d.getDay()]; return MON[d.getMonth()]+' '+d.getDate(); }
function niceFull(s){ const d=pd(s); return DOW[d.getDay()]+', '+MON[d.getMonth()]+' '+d.getDate(); }
// safe math for amount fields ("hold for math"): digits . + - * / ( ) only
function evalAmt(s){ s=String(s||'').replace(/[$,\s]/g,''); if(!s) return NaN; if(!/^[0-9.+\-*/()]+$/.test(s)) return NaN; try{ const v=Function('"use strict";return ('+s+')')(); return isFinite(v)?round2(v):NaN; }catch(e){ return NaN; } }
// ---------- items
function list(kind){ const out=[]; S.items.forEach(i=>{ if(i.kind===kind&&!i.deleted) out.push(i); }); return out; }
function get(id){ const i=S.items.get(id); return i&&!i.deleted?i:null; }
function settings(){ const s=S.items.get(SETTINGS_ID); return Object.assign({cats:[],save:5,invest:5,tithe:10,paydays:{Josh:'2026-12-09',Aimee:'2026-12-11'},landing:{},notif:[],ocr:'cloud',names:['Josh','Aimee']},s?s.data:{}); }
function put(item){ item.updated_at=new Date().toISOString(); if(!item.created_at) item.created_at=item.updated_at; S.items.set(item.id,item); S.queue.push(item.id); saveLocal(); schedulePush(); return item; }
function make(kind,data,who){ return put({id:uid(),kind,data,who:who||S.me,deleted:false}); }
function edit(id,patch){ const i=S.items.get(id); if(!i) return; i.data=Object.assign({},i.data,patch); return put(i); }
function remove(id){ const i=S.items.get(id); if(!i) return; i.deleted=true; put(i); }
function saveLocal(){ LS.set('items',[...S.items.values()]); LS.set('since',S.since); LS.set('queue',[...new Set(S.queue)]); }
function loadLocal(){ (LS.get('items',[])||[]).forEach(i=>S.items.set(i.id,i)); S.since=LS.get('since',S.since); S.queue=LS.get('queue',[]); }
// ---------- server
async function rpc(fn,args){ const r=await fetch(SB+'/rest/v1/rpc/'+fn,{method:'POST',headers:{apikey:SBKEY,Authorization:'Bearer '+SBKEY,'Content-Type':'application/json'},body:JSON.stringify(args||{})}); const t=await r.text(); let j=null; try{ j=t?JSON.parse(t):null; }catch(e){} if(!r.ok){ const e=new Error((j&&j.message)||t||'error'); e.status=r.status; e.bad=(j&&(j.code==='28000'||/bad code/.test(j.message||''))); throw e; } return j; }
let pushTm=null, pushing=false, pushErrAt=0;
function schedulePush(){ clearTimeout(pushTm); pushTm=setTimeout(pushNow,0); }
async function pushNow(){ if(!S.code) return; if(pushing){ pushAgain=true; return; } const ids=[...new Set(S.queue)]; if(!ids.length) return; pushing=true; pushAgain=false;
  try{ const rows=ids.map(id=>S.items.get(id)).filter(Boolean).map(i=>({id:i.id,kind:i.kind,data:i.data,who:i.who,created_at:i.created_at,deleted:!!i.deleted}));
    for(let k=0;k<rows.length;k+=200) await rpc('budget2_push',{code:S.code,rows:rows.slice(k,k+200)});
    S.queue=S.queue.filter(id=>!ids.includes(id)); saveLocal(); setOnline(true); liveSend();
  }catch(e){ setOnline(false); if(e.bad) return signOut(); if(Date.now()-pushErrAt>30000){ pushErrAt=Date.now(); toast('Not synced yet: '+esc(String(e.message||e).slice(0,80))); } setTimeout(schedulePush,4000); } finally{ pushing=false; if(pushAgain) schedulePush(); } }
let pushAgain=false;
// ---------- live: Supabase Realtime broadcast tells the other phone to pull right away (no data goes over it)
let LIVE={ws:null,topic:null,ok:false,hb:null,retry:0,ref:1};
async function liveTopic(){ const b=new TextEncoder().encode('budget2|'+S.code); const h=await crypto.subtle.digest('SHA-256',b); return 'realtime:b2-'+[...new Uint8Array(h)].slice(0,10).map(x=>x.toString(16).padStart(2,'0')).join(''); }
async function liveConnect(){ if(!S.code||(LIVE.ws&&LIVE.ws.readyState<2)) return; try{ LIVE.topic=await liveTopic(); }catch(e){ return; } const ws=new WebSocket(SB.replace('https','wss')+'/realtime/v1/websocket?apikey='+SBKEY+'&vsn=1.0.0'); LIVE.ws=ws;
  ws.onopen=()=>{ ws.send(JSON.stringify({topic:LIVE.topic,event:'phx_join',payload:{config:{broadcast:{self:false},presence:{key:''},private:false}},ref:String(LIVE.ref++)})); clearInterval(LIVE.hb); LIVE.hb=setInterval(()=>{ try{ ws.send(JSON.stringify({topic:'phoenix',event:'heartbeat',payload:{},ref:String(LIVE.ref++)})); }catch(e){} },25000); };
  ws.onmessage=m=>{ let d; try{ d=JSON.parse(m.data); }catch(e){ return; } if(d.event==='phx_reply'&&d.topic===LIVE.topic&&d.payload&&d.payload.status==='ok'){ LIVE.ok=true; LIVE.retry=0; pull(false); } if(d.event==='broadcast'&&d.payload&&d.payload.event==='sync') pull(false); };
  ws.onclose=()=>{ LIVE.ok=false; clearInterval(LIVE.hb); const w=Math.min(15000,1000*Math.pow(2,LIVE.retry++)); setTimeout(()=>{ if(!document.hidden) liveConnect(); },w); };
  ws.onerror=()=>{ try{ ws.close(); }catch(e){} }; }
function liveSend(){ try{ if(LIVE.ok&&LIVE.ws&&LIVE.ws.readyState===1) LIVE.ws.send(JSON.stringify({topic:LIVE.topic,event:'broadcast',payload:{type:'broadcast',event:'sync',payload:{by:S.me}},ref:String(LIVE.ref++)})); }catch(e){} }
let lastOthers=0;
async function pull(first){ if(!S.code) return; try{ const rows=await rpc('budget2_pull',{code:S.code,since:S.since}); let changed=false; const fresh=[];
    (rows||[]).forEach(r=>{ if(S.queue.includes(r.id)) return; const had=S.items.get(r.id); S.items.set(r.id,r); changed=true; if(r.updated_at>S.since) S.since=r.updated_at; if(!first&&!had&&r.who&&r.who!==S.me&&r.kind==='txn') fresh.push(r); });
    (rows||[]).forEach(r=>{ if(r.updated_at>S.since) S.since=r.updated_at; });
    if(changed){ saveLocal(); if(!first) render(true); }
    fresh.slice(-2).forEach(r=>toast(esc(r.who)+' added '+esc(r.data.place||r.data.cat||'something')+' '+fmt(r.data.amt)));
    setOnline(true);
  }catch(e){ setOnline(false); if(e.bad) signOut(); } }
function setOnline(v){ S.online=v; }
// ---------- pay periods + Available (King: combined paychecks, minus 5% save and 5% invest each, after tithe; tithe entered manually)
function periodOf(d){ const st=settings(); const anchor=st.paydays.Josh||'2026-12-09'; const k=Math.floor(daysBetween(anchor,d)/14); const start=addDays(anchor,k*14); return {start,end:addDays(start,14)}; }
function inRange(s,a,b){ return s>=a&&s<b; }
function txns(){ return list('txn'); }
// KING_PLANGROSS (Dec 11): save + invest come from the whole paycheck, before tithe (tithe still goes out first). About 20% always leaves.
function planOf(amt){ const st=settings(); const base=Number(amt)||0; return {save:round2(base*(st.save||0)/100),invest:round2(base*(st.invest||0)/100)}; }
function periodMath(d,who){ const p=periodOf(d||today()); let inc=0,other=0,save=0,inv=0,spent=0; const T=txns().filter(t=>inRange(t.data.date,p.start,p.end)&&(!who||(t.data.who||t.who)===who));
  T.forEach(t=>{ const a=Number(t.data.amt)||0; if(t.data.type==='paycheck'){ inc+=a; const pl=planOf(a); save+=pl.save; inv+=pl.invest; } else if(t.data.type==='income') other+=a; else if(t.data.type==='charge') spent+=a; else if(t.data.type==='refund') spent-=a; });
  const budget=round2(inc-save-inv); return {p,inc:round2(inc),other:round2(other),save:round2(save),invest:round2(inv),spent:round2(spent),budget,avail:round2(budget-spent),T}; }
// ---------- Available (King, Dec 6): only paychecks count; a new period starts only once BOTH Josh's and Aimee's paychecks for it are in.
function cycleOf(d){ const a=settings().paydays.Josh||'2026-12-09'; return Math.round(daysBetween(a,d)/14-0.1); }
function cycleDate(k){ return addDays(settings().paydays.Josh||'2026-12-09',k*14); }
function cycles(){ const P=txns().filter(t=>t.data.type==='paycheck'); const by={}; P.forEach(t=>{ const k=cycleOf(t.data.date); const w=t.data.who||t.who; const c=by[k]=by[k]||{k,list:[],who:{}}; c.list.push(t); c.who[w]=(c.who[w]&&c.who[w]>t.data.date)?c.who[w]:t.data.date; }); Object.values(by).forEach(c=>{ c.done=!!(c.who.Josh&&c.who.Aimee); c.start=c.done?(c.who.Josh>c.who.Aimee?c.who.Josh:c.who.Aimee):null; }); return by; }
function availMath(who){ const C=cycles(); const ks=Object.keys(C).map(Number).sort((a,b)=>a-b); const done=ks.filter(k=>C[k].done); let k=null,start,end=null;
  if(done.length){ k=done[done.length-1]; start=C[k].start; const nx=ks.find(x=>x>k&&C[x].done); end=nx!=null?C[nx].start:null; }
  else if(ks.length){ k=ks[ks.length-1]; start=C[k].list.map(t=>t.data.date).sort()[0]; }
  else { start=cycleDate(Math.floor(daysBetween(settings().paydays.Josh||'2026-12-09',today())/14)); }
  const pays=k==null?[]:C[k].list.filter(t=>!who||(t.data.who||t.who)===who); let inc=0,save=0,inv=0; pays.forEach(t=>{ const a=Number(t.data.amt)||0; inc+=a; const pl=planOf(a); save+=pl.save; inv+=pl.invest; });
  const T=txns().filter(t=>t.data.date>=start&&(!end||t.data.date<end)&&(!who||(t.data.who||t.who)===who)); const spent=T.reduce((s,t)=>s+(t.data.type==='charge'?(Number(t.data.amt)||0):t.data.type==='refund'?-(Number(t.data.amt)||0):0),0);
  const budget=round2(inc-save-inv); const nextK=(k==null?cycleOf(today()):k)+1;
  return {start,end,next:cycleDate(nextK),inc:round2(inc),save:round2(save),invest:round2(inv),spent:round2(spent),budget,avail:round2(budget-spent),T,pays,k,waiting:k!=null&&!C[k].done}; }
function paydayNeeded(){ const k=cycleOf(today()); const C=cycles(); const st=settings(); const off=((daysBetween(st.paydays.Josh||'2026-12-09',st.paydays.Aimee||'2026-12-11')%14)+14)%14; const days={Josh:cycleDate(k),Aimee:addDays(cycleDate(k),off)}; return ['Josh','Aimee'].filter(w=>days[w]<=today()&&!(C[k]&&C[k].who[w])); }
// ---------- Available = what's in the spending accounts right now, minus what's owed on cards (King, Dec 6). Savings never count.
// KING_SAVELINE (Dec 11): an account with a savings line (Josh's money market) counts only what sits ABOVE the line.
function countsAvail(a){ const d=a.data; if(d.line!=null) return true; if(d.avail===true||d.avail===false) return d.avail; if(d.type==='credit') return true; return d.type==='checking'||!!d.paycheck; }
function availParts(who){ return list('account').filter(a=>countsAvail(a)&&(!who||a.data.whose===who)).map(a=>({a,v:isCredit(a)?-(Number(a.data.bal)||0):a.data.line!=null?round2(Math.max(0,(Number(a.data.bal)||0)-Number(a.data.line))):(Number(a.data.bal)||0)})); }
function availNow(who){ return round2(availParts(who).reduce((s,p)=>s+p.v,0)); }
// ---------- what happens on a day (bills, subscriptions, paydays)
function isPayday(w,d){ const a=settings().paydays[w]; return !!a&&(((daysBetween(a,d)%14)+14)%14)===0; }
function subDates(s,until){ const out=[]; let n=s.data.next; let g=0; while(n&&n<=until&&g++<60){ out.push(n); n=nextDate(n,s.data.cycle); } return out; }
function scheduled(from,to){ const out=[]; list('bill').forEach(b=>{ let d=billDue(b,from); let g=0; while(d<=to&&g++<6){ out.push({d,k:'bill',id:b.id,name:b.data.name,amt:b.data.amt,ic:'bills',paid:billPaidFor(b,d),sub:'Bill \u00b7 '+b.data.who}); d=billDue(b,addDays(d,1)); } });
  list('sub').forEach(s=>subDates(s,to).filter(d=>d>=from&&!list('skip').some(x=>x.data.key==='sub:'+s.id+':'+d)).forEach(d=>out.push({d,k:'sub',id:s.id,name:s.data.name,amt:s.data.amt,ic:'subscriptions',sub:'Subscription \u00b7 '+s.data.who})));
  for(let d=from;d<=to;d=addDays(d,1)) ['Josh','Aimee'].forEach(w=>{ if(isPayday(w,d)) out.push({d,k:'pay',id:w,name:w+'\u2019s payday',amt:null,ic:'paycheck',sub:'Paycheck'}); });
  return out.sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:0); }
// ---------- balances
const isCredit=a=>a.data.type==='credit';
function holdingsOf(acctId){ return list('holding').filter(h=>h.data.acct===acctId); }
function priceOf(ysym){ const q=S.prices[ysym]; return q&&q.price!=null?q:null; }
function acctValue(a){ if(isCredit(a)) return -(Number(a.data.bal)||0); let v=Number(a.data.bal)||0; holdingsOf(a.id).forEach(h=>{ const q=priceOf(h.data.ysym); if(q) v+=h.data.qty*q.price; }); return round2(v); }
function holdingsValue(filter){ let v=0,prev=0; list('holding').forEach(h=>{ if(filter&&!filter(h)) return; const q=priceOf(h.data.ysym); if(!q) return; v+=h.data.qty*q.price; prev+=h.data.qty*(q.prev??q.price); }); return {v:round2(v),chg:round2(v-prev),pct:prev?(v-prev)/prev*100:0}; }
function netWorth(){ return round2(list('account').reduce((s,a)=>s+acctValue(a),0)); }
function savingsTotal(){ return round2(list('account').filter(a=>a.data.type==='savings'||a.data.savings).reduce((s,a)=>s+(Number(a.data.bal)||0),0)); }
function defaultAcct(who,forCharge){ const A=list('account'); const st=settings(); if(forCharge){ const c=A.find(a=>a.data.whose===who&&a.data.type==='checking'&&a.data.spend); return (c||A.find(a=>a.data.whose===who&&a.data.type==='checking')||A[0]||{}).id; } const land=st.landing&&st.landing[who]; return land||(A.find(a=>a.data.whose===who&&a.data.paycheck)||{}).id; }
function applyBal(acctId,delta){ const a=get(acctId); if(!a) return; if(isCredit(a)) edit(acctId,{bal:round2((Number(a.data.bal)||0)-delta)}); else edit(acctId,{bal:round2((Number(a.data.bal)||0)+delta)}); }
// ---------- categories
const CAT_IC={Groceries:'l:shopping-cart','Eating out':'l:utensils',Gas:'l:fuel',Coffee:'l:coffee',Fun:'l:gamepad-2',Shopping:'l:shopping-bag',Home:'l:sofa',Car:'l:car',Health:'l:heart-pulse',Gifts:'l:gift',Travel:'l:plane',Church:'l:church',Subscriptions:'l:repeat',Bills:'l:receipt',Other:'l:ellipsis'};
function cats(){ const c=settings().cats; return (c&&c.length?c:Object.keys(CAT_IC).map(n=>({n,on:1,fav:['Groceries','Eating out','Gas','Coffee'].includes(n)?1:0}))).filter(x=>x.on); }
const catIcon=n=>{ const c=(settings().cats||[]).find(x=>x.n===n); return (c&&c.ic)||CAT_IC[n]||'l:ellipsis'; };
// ---------- subscriptions due -> charges (on open)
function runRecurring(){ const t=today(); list('sub').forEach(s=>{ let n=s.data.next; let guard=0; while(n&&n<=t&&guard++<24){ if(list('skip').some(x=>x.data.key==='sub:'+s.id+':'+n)){ n=nextDate(n,s.data.cycle); continue; } const prev=txns().filter(x=>x.data.sub===s.id).sort((a,b)=>a.data.date<b.data.date?1:-1)[0]; const chg=prev&&Number(prev.data.amt)!==Number(s.data.amt)?round2(s.data.amt-prev.data.amt):0;
      make('txn',{type:'charge',amt:Number(s.data.amt),cat:'Subscriptions',place:s.data.name,who:s.data.who||'Ours',acct:s.data.acct||null,date:n,sub:s.id,auto:1,priceChange:chg||undefined},s.data.who||S.me); if(s.data.acct) applyBal(s.data.acct,-Number(s.data.amt));
      n=nextDate(n,s.data.cycle); } if(n!==s.data.next) edit(s.id,{next:n}); }); }
function nextDate(s,cycle){ const d=pd(s); if(cycle==='year') d.setFullYear(d.getFullYear()+1); else if(cycle==='week') d.setDate(d.getDate()+7); else { const day=d.getDate(); d.setMonth(d.getMonth()+1); if(d.getDate()!==day) d.setDate(0); } return dstr(d); }
function billDue(b,from){ const f=pd(from||today()); const day=Math.max(1,Math.min(28,parseInt(b.data.day)||1)); let d=new Date(f.getFullYear(),f.getMonth(),day); if(dstr(d)<dstr(f)) d=new Date(f.getFullYear(),f.getMonth()+1,day); return dstr(d); }
function billPaidFor(b,due){ const mk=due.slice(0,7); return txns().some(t=>t.data.bill===b.id&&t.data.billMonth===mk)||list('skip').some(x=>x.data.key==='bill:'+b.id+':'+mk); }
// ---------- odometer (decided: 1.2x slower per digit, barely any overshoot, grows slightly at the end, green on increase)
function makeOdo(el,cents,opt){ opt=opt||{}; const slots=opt.slots||['d',',','d','d','d','.','d','d'];
  let html='<span class="sgn">-</span><span class="sym">$</span>'; let n=0; slots.forEach(s=>{ if(s==='d'){ html+='<span class="win"><span class="st">'+[...Array(30)].map((_,i)=>'<span>'+(i%10)+'</span>').join('')+'</span></span>'; n++; } else html+='<span class="sym">'+s+'</span>'; });
  el.innerHTML=html; el.classList.add('od'); const o={el,n,wins:[...el.querySelectorAll('.win')],pos:[],cents:0,over:.12,slow:1.2,stops:[],kids:[...el.children],keep:opt.keep||3};
  o.set=c=>{ odoDigits(o,c).forEach((d,i)=>odoPos(o,i,d)); o.cents=c; odoLead(o,c); }; o.roll=c=>odoRoll(o,c); o.set(cents); return o; }
function odoLead(o,c){ const ds=odoDigits(o,c); let first=ds.findIndex(d=>d!==0); if(first<0||first>o.n-o.keep) first=o.n-o.keep; let wi=-1,hide=false; o.kids.forEach(k=>{ if(k.classList.contains('win')){ wi++; hide=wi<first; k.classList.toggle('lead',hide); } else if(k.classList.contains('sym')&&k.textContent===',') k.classList.toggle('lead',hide); }); }
function odoDigits(o,c){ const m=Math.pow(10,o.n)-1; return String(Math.max(0,Math.min(m,Math.round(c)))).padStart(o.n,'0').split('').map(Number); }
function odoPos(o,i,p){ o.pos[i]=p; o.wins[i].firstChild.style.transform='translateY('+(-(((p%10)+10)%10)-10)*1.12+'em)'; }
function odoRoll(o,newC){ if(newC===o.cents) return; const up=newC>o.cents, target=odoDigits(o,newC); if(up) odoLead(o,newC); o.stops.forEach(s=>s()); o.stops=[]; let done=0; const n=o.n; let ticks=0;
  target.forEach((d,i)=>{ const place=n-1-i, from=o.pos[i]||0, cur=((Math.round(from)%10)+10)%10; let delta=((d-cur)+10)%10; if(!up&&delta) delta-=10;
    const changed=Math.floor(newC/Math.pow(10,place))!==Math.floor(o.cents/Math.pow(10,place)); const spins=changed?Math.max(0,2-place):0; const to=from+delta+(up?10:-10)*spins; const dur=380*Math.pow(o.slow,place);
    const t0=performance.now(), s=1+o.over*1.4, ease=t=>{t-=1;return t*t*((s+1)*t+s)+1;}; let id;
    const f=t=>{ const p=Math.min(1,(t-t0)/dur); odoPos(o,i,from+(to-from)*ease(p)); if(p<1) id=requestAnimationFrame(f); else { odoPos(o,i,to); if(changed&&place>1&&ticks++<6) sfx('roll',.18); if(++done===n) fin(); } };
    id=requestAnimationFrame(f); o.stops.push(()=>cancelAnimationFrame(id)); });
  function fin(){ odoLead(o,newC); o.el.classList.add('bump'); setTimeout(()=>o.el.classList.remove('bump'),240); if(up){ o.el.style.color='var(--up)'; setTimeout(()=>o.el.style.color='',1500); } }
  o.cents=newC; }
// ---------- ring (blue -> green -> yellow -> orange -> red; overspend red counterclockwise from top)
const RSTOPS=[[1,'#2E5BBA'],[0.6,'#2E5BBA'],[0.45,'#2F8F5B'],[0.3,'#D9A520'],[0.15,'#E07B2E'],[0.05,'#D24B3A'],[0,'#D24B3A']];
const h2r=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
function ringColor(p){ for(let i=0;i<RSTOPS.length-1;i++){ const [a,ca]=RSTOPS[i],[b,cb]=RSTOPS[i+1]; if(p<=a&&p>=b){ const t=(a-p)/((a-b)||1); const A=h2r(ca),B=h2r(cb); return 'rgb('+A.map((v,j)=>Math.round(v+(B[j]-v)*t)).join(',')+')'; } } return p>1?'#2E5BBA':'#D24B3A'; }
function ringSVG(size,sw){ const r=(size-sw)/2, c=2*Math.PI*r, h=size/2; return '<svg width="'+size+'" height="'+size+'" viewBox="0 0 '+size+' '+size+'" aria-hidden="true"><circle cx="'+h+'" cy="'+h+'" r="'+r+'" fill="none" stroke="var(--line)" stroke-width="'+sw+'"/><circle class="rpos" cx="'+h+'" cy="'+h+'" r="'+r+'" fill="none" stroke-width="'+sw+'" stroke-linecap="round" stroke-dasharray="'+c+'" stroke-dashoffset="'+c+'" transform="rotate(-90 '+h+' '+h+')" style="transition:stroke-dashoffset .8s cubic-bezier(.3,1.05,.5,1),stroke .6s"/><circle class="rneg" cx="'+h+'" cy="'+h+'" r="'+r+'" fill="none" stroke="#D24B3A" stroke-width="'+sw+'" stroke-linecap="round" stroke-dasharray="'+c+'" stroke-dashoffset="'+c+'" transform="rotate(-90 '+h+' '+h+') scale(1,-1) translate(0,-'+size+')" style="transition:stroke-dashoffset .8s cubic-bezier(.3,1.05,.5,1)"/></svg>'; }
function setRing(el,p){ const pos=el.querySelector('.rpos'),neg=el.querySelector('.rneg'); if(!pos) return; const c=parseFloat(pos.getAttribute('stroke-dasharray')); requestAnimationFrame(()=>{ if(p>=0){ pos.style.strokeDashoffset=c*(1-Math.min(1,p)); pos.style.stroke=ringColor(p); neg.style.strokeDashoffset=c; } else { pos.style.strokeDashoffset=c; neg.style.strokeDashoffset=c*(1-Math.min(1,-p)); } }); }
function miniRing(p,size,color,label){ const sw=size>60?7:5, r=(size-sw)/2, c=2*Math.PI*r, h=size/2; return '<span style="position:relative;display:inline-block;width:'+size+'px;height:'+size+'px;flex:0 0 auto"><svg width="'+size+'" height="'+size+'"><circle cx="'+h+'" cy="'+h+'" r="'+r+'" fill="none" stroke="var(--line)" stroke-width="'+sw+'"/><circle cx="'+h+'" cy="'+h+'" r="'+r+'" fill="none" stroke="'+(color||'var(--acc)')+'" stroke-width="'+sw+'" stroke-linecap="round" stroke-dasharray="'+c+'" stroke-dashoffset="'+c*(1-Math.max(0,Math.min(1,p)))+'" transform="rotate(-90 '+h+' '+h+')"/></svg>'+(label?'<span style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font:700 '+(size>60?13:11)+'px Hanken Grotesk">'+label+'</span>':'')+'</span>'; }
// ---------- sounds (decided set; delete is silent)
const SFX={roll:'sounds/roll-678254.mp3',add:'sounds/add-151796.mp3',income:'sounds/income-209578.mp3',error:'sounds/error-339437.mp3',snap:'sounds/snap-740253.mp3',sheet:'sounds/sheet-571581.mp3',menu:'sounds/menu-878245.mp3',goal:'sounds/goal-878435.mp3'};
// Web Audio: on iPhone this follows the ringer switch (ringer on = sound, silent = quiet). King, Dec 6.
let ACX=null; const BUF={}; let lastSfx={};
try{ if(navigator.audioSession) navigator.audioSession.type='ambient'; }catch(e){}
function actx(){ if(!ACX){ const C=window.AudioContext||window.webkitAudioContext; if(!C) return null; ACX=new C(); } if(ACX.state==='suspended') ACX.resume().catch(()=>{}); return ACX; }
async function loadBuf(n){ if(BUF[n]) return BUF[n]; const c=actx(); if(!c) return null; BUF[n]=fetch(SFX[n]).then(r=>r.arrayBuffer()).then(a=>new Promise((res,rej)=>c.decodeAudioData(a,res,rej))).catch(()=>null); return BUF[n]; }
function preloadSfx(){ Object.keys(SFX).forEach(loadBuf); }
['pointerdown','touchend','keydown'].forEach(ev=>window.addEventListener(ev,()=>{ const c=actx(); if(c&&!preloadSfx.done){ preloadSfx.done=1; preloadSfx(); } },{passive:true}));
function sfx(n,vol){ if(S.muted||!SFX[n]) return; const now=performance.now(); if(lastSfx[n]&&now-lastSfx[n]<45) return; lastSfx[n]=now; const c=actx(); if(!c) return; Promise.resolve(loadBuf(n)).then(buf=>{ if(!buf) return; const s=c.createBufferSource(); s.buffer=buf; const g=c.createGain(); g.gain.value=vol??.45; s.connect(g); g.connect(c.destination); s.start(); }); }
function haptic(){ try{ navigator.vibrate&&navigator.vibrate(8); }catch(e){} }
// ---------- toast
let toastTm; function toast(html){ let t=$('#toast'); if(!t){ t=document.createElement('div'); t.id='toast'; t.className='toast'; t.setAttribute('role','status'); document.body.appendChild(t); } t.innerHTML=html; t.classList.add('show'); clearTimeout(toastTm); toastTm=setTimeout(()=>t.classList.remove('show'),2600); }
// ---------- evening mode (warm after sunset, dark after 7)
function sunsetHour(){ const m=new Date().getMonth(); return [17.4,17.9,19.6,20.1,20.5,20.9,20.9,20.5,19.8,19.0,17.3,17.1][m]; }
function applyLook(){ const h=new Date().getHours()+new Date().getMinutes()/60; let dark=false,warm=false; const L=S.look; if(L==='dark') dark=true; else if(L==='light'){} else { dark=h>=19||h<6; warm=!dark&&h>=sunsetHour()-.25; } document.body.classList.toggle('dark',dark); document.body.classList.toggle('warm',warm); document.body.classList.toggle('light',!dark); const m=document.querySelector('meta[name=theme-color]'); if(m) m.content=S.page==='invest'?(dark?'#000000':'#ffffff'):(dark?'#111315':'#ECEDEB'); }
// ---------- prices
async function loadPrices(range,interval){ const syms=[...new Set(list('holding').map(h=>h.data.ysym))]; if(!syms.length) return {}; const q='symbols='+encodeURIComponent(syms.join(','))+'&range='+(range||'1d')+(interval?'&interval='+interval:''); try{ const r=await fetch(SB+'/functions/v1/budget2-quotes?'+q); const j=await r.json(); if(!range||range==='1d') Object.keys(j).forEach(k=>{ if(j[k]&&j[k].price!=null) S.prices[k]=j[k]; }); LS.set('prices',S.prices); return j; }catch(e){ return {}; } }
