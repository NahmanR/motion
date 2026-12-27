/* Installs new versions by itself. Kept apart from the app, so a faulty version can still be replaced by the next one. */
(()=>{
const VERSION='9fdaf84297',LABEL='30.0';window.MOTION_VERSION=LABEL+' · '+VERSION;
/* Opened in the middle of a rest: the clock is on the screen at once, and the app fills in the rest around it. */
try{const r=JSON.parse(localStorage.getItem('motion-rest')||'null'),left=()=>r.e?Math.max(0,r.e-Date.now()):r.l;
  if(r?.o&&left()>0&&left()<=7200000){
    const el=document.createElement('section'),face=()=>{const s=Math.floor(left()/1000),h=Math.floor(s/3600),m=Math.floor(s/60)%60,x=String(s%60).padStart(2,'0');return h?h+':'+String(m).padStart(2,'0')+':'+x:m+':'+x;};
    el.id='rest20';el.innerHTML='<div class="dusk28" id="dusk28" aria-hidden="true"><div class="pic28"><i class="glow28"></i><div class="sky28"><i></i></div></div><b></b></div><header style="min-height:44px"></header><h1 class="sr17">מנוחה</h1><div class="clock20 clock28"><span></span><span class="face28"><b class="time20 huge23"></b><small>&nbsp;</small></span><span></span></div>';
    const c=el.querySelector('.huge23'),draw=()=>{c.textContent=face();el.querySelector('.dusk28')?.style.setProperty('--p',Math.min(1,left()/r.t).toFixed(4));};draw();document.documentElement.append(el);
    const t=setInterval(()=>{if(!c.isConnected)return clearInterval(t);if(left()>0)draw();else if(!window.MX){el.remove();clearInterval(t);}},250);
    setTimeout(()=>{if(!window.MX)el.remove();},8000);
  }}catch{}
if(!('serviceWorker'in navigator)||location.protocol!=='https:')return;
const sw=navigator.serviceWorker,started=Date.now();let shownAt=started,waiting=false,reg=null,had=!!sw.controller,reloading=false;
/* Reload only when nothing can be interrupted: just after opening or coming back, and never while a workout is open.
   A version that did not start at all is still replaced. */
function apply(){
  if(!waiting||reloading||document.hidden)return;const now=Date.now();if(!window.MXIdle&&now-started<5000)return;const s=window.MXIdle?.()||{};
  if(s.typing||s.dialog||s.saving||s.workout)return;if(now-started<9000||now-shownAt<9000){reloading=true;location.reload();}
}
const check=()=>reg?.update().catch(()=>{});window.MOTION_CHECK=async()=>{if(!reg)return 'none';try{await reg.update();}catch{return 'offline';}return reg.installing||reg.waiting||waiting?'new':'current';};
sw.addEventListener('controllerchange',()=>{if(!had){had=true;return;}waiting=true;apply();});
sw.register('./sw.js',{scope:'./',updateViaCache:'none'}).then(r=>{reg=r;check();}).catch(()=>{});
document.addEventListener('visibilitychange',()=>{if(!document.hidden){shownAt=Date.now();check();apply();}});
setInterval(()=>{if(!document.hidden)check();},30*60000);setInterval(apply,3000);
navigator.storage?.persist?.().catch(()=>{});
try{const k='motion-version-seen',old=localStorage.getItem(k);if(old!==VERSION){localStorage.setItem(k,VERSION);if(old)window.MOTION_UPDATED=LABEL;}}catch{}
})();
