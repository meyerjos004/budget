'use strict';
/* KING_BUDGET2 boot */
async function boot(){ try{ IC=await (await fetch('icons.json?v=25')).json(); }catch(e){ IC={}; }
  S.muted=LS.get('muted',false); S.look=LS.get('look','auto'); S.prices=LS.get('prices',{}); loadLocal(); applyLook();
  S.code=LS.get('code',null); S.me=LS.get('me',null); if(!S.code||!S.me) return showAuth();
  try{ const ok=await rpc('budget2_check',{code:S.code}); if(!ok) return signOut(); }catch(e){ /* offline: keep going with local data */ }
  start(); }
let started=false;
async function start(){ S.page=LS.get('page','home'); if(!VIEWS[S.page]) S.page='home'; shell(); render(); await pull(true); runRecurring(); render(true); loadPrices().then(()=>{ if(S.page==='home'||S.page==='accounts'||S.page==='invest') render(true); });
  if(started) return; started=true;
  liveConnect(); setInterval(()=>{ if(!document.hidden&&!LIVE.ok) pull(false); },5000); setInterval(()=>{ if(!document.hidden) pull(false); },30000); setInterval(()=>{ if(!document.hidden) loadPrices().then(()=>{ if(['home','invest','accounts'].includes(S.page)&&!$('#sw.show')) render(true); }); },60000); setInterval(applyLook,60000);
  document.addEventListener('visibilitychange',()=>{ if(!document.hidden){ pull(false); pushNow(); liveConnect(); } });
  window.addEventListener('online',()=>{ pushNow(); pull(false); });
  if('serviceWorker' in navigator){ navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(r=>{ document.addEventListener('visibilitychange',()=>{ if(!document.hidden) r.update().catch(()=>{}); }); }).catch(()=>{}); let had=!!navigator.serviceWorker.controller; navigator.serviceWorker.addEventListener('controllerchange',()=>{ if(had&&!$('#sw.show')) location.reload(); had=true; }); } }
['gesturestart','gesturechange','gestureend'].forEach(ev=>document.addEventListener(ev,e=>e.preventDefault(),{passive:false}));
document.addEventListener('touchmove',e=>{ if(e.touches&&e.touches.length>1) e.preventDefault(); },{passive:false});
let lastTouchEnd=0; document.addEventListener('touchend',e=>{ const n=Date.now(); if(n-lastTouchEnd<300&&!e.target.closest('input,textarea,select')) e.preventDefault(); lastTouchEnd=n; },{passive:false});
boot();
