/* Where the workouts are kept. Runs before the app and hands it the newest copy.
 * Two places: IndexedDB, which has plenty of room, and localStorage, for as long as it fits there. Every write gets a number, so
 * the newer copy is always known. If the newer copy cannot be read, the app does not start on an older one. */
(()=>{
const KEY='nahman-fit-v1',MARK='motion-mark',DB='motion-data',TAB=Math.random().toString(36).slice(2),next=(document.currentScript?.dataset.next||'').split(' ').filter(Boolean);
let ls=null;try{ls=window.localStorage;ls.setItem('mx-probe','1');ls.removeItem('mx-probe');}catch{ls=null;}
const mem=new Map(),cache=new Map(),dirty=new Map(),wait=ms=>new Promise(r=>setTimeout(r,ms));
/* The receipt of the last online backup is needed at the very start, so it stays in the small store. */
const RECEIPT=KEY+'-vault-receipt-v12',big=k=>k.startsWith(KEY+'-')&&!k.endsWith('-probe')&&k!==RECEIPT;let loadedNow;const loaded=new Promise(r=>{loadedNow=r;});
const read=k=>{try{return ls?ls.getItem(k):null;}catch{return null;}},parse=t=>{try{return JSON.parse(t);}catch{return null;}},rev=t=>parse(t)?.revision||0;
const sig=s=>{let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return (h>>>0).toString(36)+'.'+s.length;};
const within=(p,ms)=>Promise.race([p,wait(ms).then(()=>{throw Error('timeout');})]);
let db=null,can=false,seq=0,mark=null,busy=false,stored=0,verified=false;
const openDB=()=>new Promise((yes,no)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore('kv',{keyPath:'k'});r.onsuccess=()=>{const d=r.result;d.onclose=()=>{if(db===d)db=null;};d.onversionchange=()=>{d.close();if(db===d)db=null;};yes(d);};r.onerror=()=>no(r.error);r.onblocked=()=>no(Error('blocked'));});
const run=(mode,fn)=>new Promise((yes,no)=>{let r;const t=db.transaction('kv',mode,mode==='readwrite'?{durability:'strict'}:undefined);t.oncomplete=()=>yes(r?.result);t.onerror=t.onabort=()=>no(t.error||Error('aborted'));r=fn(t.objectStore('kv'));/* Closed by us at once: a page that goes away in the middle would otherwise hold the store and block the next opening. */t.commit?.();});
const use=async(mode,fn)=>{if(!db)db=await within(openDB(),4000);try{return await run(mode,fn);}catch(e){if(e?.name!=='InvalidStateError')throw e;db=await within(openDB(),4000);return run(mode,fn);}};
function note(){if(!ls||!mark)return;try{ls.setItem(MARK,JSON.stringify(mark));}catch{}}
/* Writes to the large store run one after another, always with the latest value. */
async function flush(){
  /* While leaving, a new write starts only if the small store does not already hold it. */
  if(busy||!can||leaving&&!mark?.full)return;busy=true;let fails=0;
  while(dirty.size){
    const batch=[...dirty.values()];dirty.clear();
    try{await use('readwrite',s=>{for(const x of batch)x.gone?s.delete(x.k):s.put(x);});fails=0;
      for(const x of batch){
        if(x.k===KEY){stored=x.seq;if(mark?.full&&read(KEY)!==null&&x.seq>=mark.seq){ls.removeItem(KEY);mark.ls=0;mark.sig='';note();}}
        else if(!x.gone&&read(x.k)!==null){const back=await use('readonly',s=>s.get(x.k));if(back?.v===x.v&&read(x.k)===x.v)ls.removeItem(x.k);}
      }
    }catch{for(const x of batch)if(!dirty.has(x.k))dirty.set(x.k,x);if(++fails>4){MXData.failed=true;MXData.onfail?.(!!mark?.full);break;}db=null;await wait(150*fails);}
  }
  busy=false;if(!dirty.size)MXData.failed=false;
}
function put(k,v){dirty.set(k,k===KEY?{k,v,seq}:{k,v});flush();}
const store={
  get persistent(){return !!ls||can;},
  getItem(k){
    if(k===KEY){
      const mine=cache.has(KEY)?cache.get(KEY):null;if(!ls)return mine;
      if(mark?.full){const m=parse(read(MARK));return m&&m.tab!==TAB&&m.seq>seq?'{"revision":-1}':mine;}
      const there=read(KEY);return there!==null&&there!==mine?there:mine;
    }
    if(cache.has(k))return cache.get(k);return ls?ls.getItem(k):mem.has(k)?mem.get(k):null;
  },
  setItem(k,v){
    v=String(v);
    if(k===KEY){
      let ok=false,error=null;if(ls&&!mark?.full){try{ls.setItem(KEY,v);ok=true;}catch(e){error=e;}}
      if(!ok&&!can&&ls)throw error||Error('full');
      seq++;cache.set(KEY,v);mark=ok?{seq,ls:seq,sig:sig(v),tab:TAB}:{...(mark||{ls:0,sig:''}),seq,tab:TAB,full:!!ls};note();if(can)put(KEY,v);return;
    }
    if(big(k)&&can){cache.set(k,v);put(k,v);return;}
    if(ls)ls.setItem(k,v);else mem.set(k,v);
  },
  removeItem(k){if(k===KEY||big(k)){cache.delete(k);if(can){dirty.set(k,{k,gone:true});flush();}}if(ls)ls.removeItem(k);else mem.delete(k);}
};
const openAll=async tries=>{for(let i=0;i<tries;i++)try{if(!window.indexedDB)return null;const all=await within(use('readonly',s=>s.getAll()),4000);can=true;return all;}catch{db=null;await wait(200*(i+1));}return null;};
/* Older safety copies live in the large store only; each leaves the small one after it was read back. */
function settleCopies(all){
  for(const x of all||[])if(big(x.k)&&!cache.has(x.k))cache.set(x.k,x.v);
  MXData.changes=(all||[]).find(x=>x.k===KEY+'-changes-v10')?.v||null;
  /* Up to 31.0 the receipt was in the large store. */
  const old=(all||[]).find(x=>x.k===RECEIPT);if(old&&ls){try{if(ls.getItem(RECEIPT)===null)ls.setItem(RECEIPT,old.v);dirty.set(RECEIPT,{k:RECEIPT,gone:true});}catch{}}
  if(can&&ls)for(let i=ls.length-1;i>=0;i--){const k=ls.key(i);if(k&&big(k)){const v=ls.getItem(k);cache.set(k,v);put(k,v);}}
}
/* The last picture of the first screen, until the app is ready. Only if nothing was saved since, and only today's and this version's. */
function picture(){
  try{const raw=ls?.getItem('motion-first'),ok=ls?.getItem('motion-first-ok'),m=parse(read(MARK));const p=raw?parse(raw):null,n=new Date(),day=n.getFullYear()+'-'+String(n.getMonth()+1).padStart(2,'0')+'-'+String(n.getDate()).padStart(2,'0');
    const good=!!p&&!!m&&String(m.seq)===ok;
    if(!good||p.v!==document.documentElement.dataset.version||p.d!==day){
      /* Another day, another version or a later change: today's date and the next workout only, until the rest is worked out. An open workout starts on its own screen. */
      if(!raw||p?.main?.includes('live17'))return;const at=(good?p.next||[]:[]).find(x=>x.d>=day),esc=t=>String(t).replace(/[&<>"]/g,''),tom=new Date(n);tom.setDate(n.getDate()+1);const tday=tom.getFullYear()+'-'+String(tom.getMonth()+1).padStart(2,'0')+'-'+String(tom.getDate()).padStart(2,'0');
      document.getElementById('main').innerHTML='<div class="screen wait30"><div class="art19 home" aria-hidden="true"></div><header class="date17"><h1>'+n.toLocaleDateString('he-IL',{weekday:'long'})+'</h1><p>'+n.toLocaleDateString('he-IL',{day:'numeric',month:'long'})+'</p></header><section class="c17 hero17"><div class="hd17"><span>'+(at?at.d===day?'היום':at.d===tday?'מחר':'האימון הבא':'&nbsp;')+'</span></div><h1>'+(at?esc(at.n):'&nbsp;')+'</h1><p>&nbsp;</p></section><section class="c17"></section></div>';
      window.MXShown={k:'day',at:performance.now()};return;
    }
    document.getElementById('main').innerHTML=p.main;document.getElementById('bottom-nav').innerHTML=p.nav;document.body.className=p.body;const bar=document.getElementById('topbar'),seal=bar.querySelector('.avatar-btn');if(p.pill&&seal)seal.insertAdjacentHTML('beforebegin',p.pill);
    const hold=e=>{const b=e.target.closest?.('button');if(!b)return;e.preventDefault();e.stopImmediatePropagation();if(window.MXFirst)window.MXFirst.tap={data:{...b.dataset},at:Date.now()};};
    window.addEventListener('click',hold,true);window.MXShown={k:'pic',at:performance.now()};window.MXFirst={tap:null,off:()=>window.removeEventListener('click',hold,true)};setTimeout(()=>window.MXFirst?.off(),10000);
  }catch{}
}
async function hydrate(){
  const raw=read(KEY);mark=parse(read(MARK));const known=raw!==null&&!!mark&&mark.sig===sig(raw);
  /* The usual case: the small store is known to hold the last write, so the app starts at once and the large store follows. */
  if(raw!==null&&(!mark||known&&mark.seq===mark.ls)){
    cache.set(KEY,raw);seq=mark?.seq||0;if(!mark){seq=1;mark={seq,ls:1,sig:sig(raw),tab:TAB};note();}
    (async()=>{for(let round=0;!can&&round<6;round++){const all=await openAll(2);if(!all){loadedNow();await wait(3000*(round+1));continue;}
      const rec=all.find(x=>x.k===KEY);stored=rec?.seq||0;if(rec&&rec.seq>seq)seq=rec.seq+1;settleCopies(all);if(!rec||rec.v!==cache.get(KEY))put(KEY,cache.get(KEY));loadedNow();flush();}})();
    return;
  }
  const all=await openAll(3),rec=all?.find(x=>x.k===KEY);
  if(!can&&mark&&(raw===null||known&&mark.seq>mark.ls))throw Error('newer copy unreadable');
  let pick=raw;
  if(rec){if(raw===null)pick=rec.v;else if(known?rec.seq>mark.ls:rev(rec.v)>rev(raw))pick=rec.v;
    /* Written by another version meanwhile: whichever is not used is put aside, not dropped. */
    if(raw!==null&&!known&&rec.v!==raw&&rev(rec.v)!==rev(raw))dirty.set('aside',{k:'aside',v:pick===raw?rec.v:raw,at:Date.now()});}
  MXData.lost=!!(rec&&raw===null&&mark&&rec.seq<mark.seq);seq=Math.max(mark?.seq||0,rec?.seq||0)+1;stored=rec?.seq||0;
  if(pick!==null){cache.set(KEY,pick);
    /* The app must find the chosen copy in both places before it starts. */
    if(ls&&!mark?.full){try{if(pick!==raw)ls.setItem(KEY,pick);mark={seq,ls:seq,sig:sig(pick),tab:TAB};}catch{ls.removeItem(KEY);mark={seq,ls:0,sig:'',tab:TAB,full:true};}note();}
    else if(mark){mark={...mark,seq,tab:TAB};note();}
    if(can)dirty.set(KEY,{k:KEY,v:pick,seq});}
  settleCopies(all);loadedNow();flush();
}
window.MXData={store,loaded,onfail:null,failed:false,lost:false,async info(){
  try{const r=can?await use('readonly',s=>s.get(KEY)):null;verified=!!r&&r.v===cache.get(KEY);}catch{verified=false;}
  let e=null;try{e=await navigator.storage?.estimate?.();}catch{}
  return {size:(cache.get(KEY)||'').length,large:verified,small:read(KEY)!==null&&read(KEY)===cache.get(KEY),full:!!mark?.full,usage:e?.usage||null,quota:e?.quota||null};
},settle:async()=>{while(busy||dirty.size&&!MXData.failed)await wait(20);},seq:()=>[seq,stored]};
window.addEventListener('storage',e=>{if(e.key===MARK&&mark?.full){const m=parse(e.newValue);if(m&&m.tab!==TAB)window.dispatchEvent(new StorageEvent('storage',{key:KEY}));}});
document.addEventListener('visibilitychange',()=>{if(!leaving)flush();});let leaving=false;window.addEventListener('pagehide',()=>{leaving=true;const d=db;db=null;d?.close();});window.addEventListener('pageshow',e=>{leaving=false;if(e.persisted)flush();});
const start=()=>{for(const src of next){const s=document.createElement('script');s.src=src;s.async=false;document.body.append(s);}};
picture();hydrate().then(start,()=>{window.MXFirst?.off();
  const m=document.getElementById('main');m.innerHTML='<section class="boot"><span class="boot-mark">M</span><p>הנתונים במכשיר לא נקראו הפעם. שום דבר לא נמחק ולא השתנה.</p><button type="button" class="primary">ניסיון נוסף</button></section>';m.querySelector('button').addEventListener('click',()=>location.reload());
});
})();
