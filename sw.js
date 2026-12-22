/* One complete version at a time: a new one is stored in full and checked before it replaces the old one. No training data passes through here. */
const VERSION='0623f34b1a',CACHE='motion-app-'+VERSION,FILES=["./", "manifest.webmanifest", "app.8b63f3ba7b.css", "app.60c5e845d2.js", "catalog.b4daa473a8.js", "boot.dca4ac519a.js", "frl-hebrew-500.woff2", "frl-hebrew-700.woff2", "frl-latin-500.woff2", "frl-latin-700.woff2", "icon-180.png", "icon-192.png", "icon-512.png", "run.jpg"];
self.addEventListener('install',e=>e.waitUntil((async()=>{
  const c=await caches.open(CACHE);
  try{const got=await Promise.all(FILES.map(async f=>{const r=await fetch(f,{cache:'reload'});if(!r.ok)throw Error(f+' '+r.status);return [f,r];}));
    const page=got.find(([f])=>f==='./')[1];if(!(await page.clone().text()).includes('data-version="'+VERSION+'"'))throw Error('page and worker differ');
    for(const [f,r] of got)await c.put(f,r);
  }catch(x){await caches.delete(CACHE);throw x;}
  await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('motion-app-')&&k!==CACHE)await caches.delete(k);await self.clients.claim();})()));
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin||!u.href.startsWith(self.registration.scope))return;
  e.respondWith((async()=>{const c=await caches.open(CACHE),hit=await c.match(e.request.mode==='navigate'?'./':e.request,{ignoreSearch:true});return hit||fetch(e.request);})());
});
