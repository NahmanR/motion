/* Installs new versions by itself. Kept apart from the app, so a faulty version can still be replaced by the next one. */
(()=>{
const VERSION='44814d2755',LABEL='17.1.1';window.MOTION_VERSION=LABEL+' · '+VERSION;
if(!('serviceWorker'in navigator)||location.protocol!=='https:')return;
const sw=navigator.serviceWorker,started=Date.now();let shownAt=started,waiting=false,reg=null,had=!!sw.controller,reloading=false;
/* Reload only when nothing can be interrupted: just after opening, or just after coming back with no workout running. */
function apply(){
  if(!waiting||reloading||document.hidden)return;const s=window.MXIdle?.()||{},now=Date.now();
  if(s.typing||s.dialog||s.saving)return;if(now-started<9000||(now-shownAt<9000&&!s.workout)){reloading=true;location.reload();}
}
const check=()=>reg?.update().catch(()=>{});window.MOTION_CHECK=async()=>{if(!reg)return 'none';try{await reg.update();}catch{return 'offline';}return reg.installing||reg.waiting||waiting?'new':'current';};
sw.addEventListener('controllerchange',()=>{if(!had){had=true;return;}waiting=true;apply();});
sw.register('./sw.js',{scope:'./',updateViaCache:'none'}).then(r=>{reg=r;check();}).catch(()=>{});
document.addEventListener('visibilitychange',()=>{if(!document.hidden){shownAt=Date.now();check();apply();}});
setInterval(()=>{if(!document.hidden)check();},30*60000);setInterval(apply,3000);
navigator.storage?.persist?.().catch(()=>{});
try{const k='motion-version-seen',old=localStorage.getItem(k);if(old!==VERSION){localStorage.setItem(k,VERSION);if(old)window.MOTION_UPDATED=LABEL;}}catch{}
})();
