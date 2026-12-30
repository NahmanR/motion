/* One complete version at a time: a new one is stored in full and checked before it replaces the old one. No training data passes through here. */
const VERSION='9d182419e6',CACHE='motion-app-'+VERSION,FILES=["./", "manifest.webmanifest", "app.b7764dc160.css", "app.9a6778cf3a.js", "catalog.a57e138b0e.js", "boot.33da133da7.js", "data.940a924846.js", "art-blade00.webp", "art-blade01.webp", "art-blade02.webp", "art-blade03.webp", "art-blade04.webp", "art-blade05.webp", "art-blade06.webp", "art-blade07.webp", "art-blade08.webp", "art-blade09.webp", "art-blade10.webp", "art-blade11.webp", "art-blade12.webp", "art-blade14.webp", "art-blade17.webp", "art-blade22.webp", "art-dojo.webp", "art-dusk-glow.webp", "art-dusk.webp", "art-hall.webp", "art-hilt-abs.webp", "art-hilt-arms.webp", "art-hilt-back.webp", "art-hilt-chest.webp", "art-hilt-legs.webp", "art-hilt-shoulders.webp", "art-home.webp", "art-lake.webp", "art-path.webp", "art-road.webp", "art-scroll.webp", "frl-hebrew-500.woff2", "frl-hebrew-700.woff2", "frl-latin-500.woff2", "frl-latin-700.woff2", "icon-180.png", "icon-192.png", "icon-512.png", "run.jpg"];
self.addEventListener('install',e=>e.waitUntil((async()=>{
  const c=await caches.open(CACHE);
  try{const got=await Promise.all(FILES.map(async f=>{const r=await fetch(f,{cache:'reload'});if(!r.ok)throw Error(f+' '+r.status);return [f,r];}));
    const page=got.find(([f])=>f==='./')[1];if(!(await page.clone().text()).includes('data-version="'+VERSION+'"'))throw Error('page and worker differ');
    for(const [f,r] of got)await c.put(f,r);
  }catch(x){await caches.delete(CACHE);throw x;}
  await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('motion-app-')&&k!==CACHE)await caches.delete(k);await self.clients.claim();})()));
let store=null;
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin||!u.href.startsWith(self.registration.scope))return;
  /* The exact address first: looking past the query part makes the browser go over every file. */
  e.respondWith((async()=>{const c=await(store??=caches.open(CACHE)),q=e.request.mode==='navigate'?'./':e.request,hit=await c.match(q)||await c.match(q,{ignoreSearch:true});return hit||fetch(e.request);})());
});
