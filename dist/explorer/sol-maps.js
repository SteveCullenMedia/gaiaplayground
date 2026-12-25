'use strict';
// Real spacecraft surface maps for the Solar System (task 036, docs/design/SOL-MAPS.md).
// Pure loader: no DOM writes, no dependency on the renderer. Maps are equirectangular 2:1 WebP in /explorer/sol/.
// get() never rejects: an unknown body, a missing map or a failed fetch resolves null, so callers keep a procedural fallback.
// Task 044: one decoded-byte budget for every map (and the GL texture caches that report to it), with LRU release of
// maps that are not on screen, retry with backoff, and recovery after offline. The rule is in docs/reviews/003-performance.md §8.
const SolMaps=(()=>{
 const TIERS=[1024,2048,4096];
 const MiB=1048576;
 // What one layer costs once decoded, computed from its size (never a memory reading): the bitmap held here (4 B/px)
 // and the copy the renderer keeps (sol.js readImage: Float32 RGBA, 16 B/px, never wider than 2048).
 const BITMAP_PX=4,COPY_PX=16,COPY_WIDTH=2048;
 // A square map (entry.aspect 1: relief, two slopes one above the other) has twice the pixels. opts.copy: bytes per pixel
 // of the renderer's copy when it is not that float array (sol.js bytes, or a GPU texture with its mipmaps).
 const shape=e=>e?.aspect===1?1:.5;
 const bitmapBytes=(t,e)=>t*t*shape(e)*BITMAP_PX;
 const copyBytes=(t,e,px)=>{const w=px?t:Math.min(t,COPY_WIDTH);return w*w*shape(e)*(px||COPY_PX)};
 const FAILED_WAIT=15000;
 let base='/explorer/sol/';
 let manifest=null,loading=null,manifestDown=false,manifestAt=0;
 let backoff=[500,1500],fixedLimit=null,seq=0;
 const cache=new Map();      // body/layer -> {body, tier, promise, image, bitmap, copy, spare, used, busy, pending}
 const failed=new Map();     // body/layer -> {body, layer, at}: every tier failed to download
 const refused=new Map();    // body/layer -> {body, layer}: no tier fits the budget
 const external=new Map();   // name -> bytes reported by another cache (StarGL, PlanetGL)
 const stats={peak:0,evictions:0,reclaims:0,downgrades:0,refusals:0,retries:0,failures:0};
 const hooks={pressure:null,evict:null,recover:null,status:new Set()};
 let detail='auto';
 try{if(new URLSearchParams(location.search).get('detail')==='high')detail='high'}catch{}
 try{if(localStorage.getItem('gaia.maps.detail')==='high')detail='high'}catch{}
 const key=(body,layer)=>String(body).toLowerCase()+'/'+(layer||'color');
 function entry(body,layer){return manifest?.bodies?.[String(body).toLowerCase()]?.layers?.[layer||'color']||null}
 const offline=()=>typeof navigator!=='undefined'&&navigator.onLine===false;
 const sleep=ms=>new Promise(r=>setTimeout(r,ms));
 function emit(){for(const f of hooks.status)try{f()}catch{}}
 // ---- What is on screen. The renderer calls touch(body) as it draws; a "pass" is one frame's worth of draws. ----
 let pass=0,ticking=false;const seen=new Map();
 function touch(body){
  const b=String(body).toLowerCase();
  if(!ticking){
   ticking=true;pass++;
   (typeof requestAnimationFrame==='function'?requestAnimationFrame:f=>setTimeout(f,0))(()=>{ticking=false})
  }
  seen.set(b,pass);
  for(const r of cache.values())if(r.body===b)r.used=++seq
 }
 const onScreen=b=>seen.get(String(b).toLowerCase())===pass&&pass>0;
 // ---- Budget ----
 const memory=()=>typeof navigator!=='undefined'?navigator.deviceMemory:undefined;
 // The budget by device class. Safari (iPad too) does not report deviceMemory, so it gets the conservative figure.
 // These are chosen limits, not measured device ceilings.
 function limit(){
  if(fixedLimit!=null)return fixedLimit;
  if(detail==='high')return 512*MiB;
  const m=memory();
  return (m==null?192:m<=1?64:m<=2?128:m<8?256:384)*MiB
 }
 function used(){
  let n=0;
  for(const r of cache.values())n+=r.bitmap+r.copy+r.spare;
  for(const v of external.values())n+=v;
  return n
 }
 const peak=()=>{stats.peak=Math.max(stats.peak,used())};
 const closeLater=img=>{if(img?.close)setTimeout(()=>img.close(),0)};
 // Can this key hold `tier` within the budget? Frees room if that makes it fit: first the bitmaps of maps that are not
 // on screen (oldest first; the renderer keeps its copy, so nothing blinks), then, if the renderer offers it, every
 // copy (it releases all its maps and reloads what it draws). Returns false, having freed nothing, if neither is enough.
 function fit(k,body,tier,e,px,again){
  const held=cache.get(k);
  const has=held?held.bitmap+held.copy+held.spare:0,old=held?.bitmap||0; // the old bitmap stays until the new one arrives
  const short=used()-has+old+bitmapBytes(tier,e)+copyBytes(tier,e,px)-limit();
  if(short<=0)return true;
  const idle=[...cache].filter(([id,r])=>id!==k&&!r.pending&&!r.busy&&!onScreen(r.body)).sort((a,b)=>a[1].used-b[1].used);
  if(idle.reduce((n,[,r])=>n+r.bitmap,0)>=short){
   let freed=0;
   for(const [id,r] of idle){
    if(freed>=short)break;
    if(!r.bitmap)continue;
    freed+=r.bitmap;r.image?.close?.();r.image=null;r.bitmap=0;stats.evictions++;
    if(!r.copy)cache.delete(id)
   }
   return true
  }
  // Then whole bodies that are not on screen, longest unseen first, each with the renderer's copies of it (task 048).
  if(pass&&hooks.evict){
   const last=new Map();
   for(const [,r] of [...cache].filter(([id,r])=>id!==k&&!r.pending&&r.body!==body&&!onScreen(r.body)))last.set(r.body,Math.max(last.get(r.body)||0,r.used));
   const bodies=[...last].sort((a,b)=>a[1]-b[1]).map(([b])=>b).filter(b=>![...cache.values()].some(r=>r.body===b&&(r.pending||r.busy)));
   const over=()=>{const h=cache.get(k);return used()-(h?h.bitmap+h.copy+h.spare:0)+(h?.bitmap||0)+bitmapBytes(tier,e)+copyBytes(tier,e,px)-limit()};
   const size=b=>[...cache.values()].filter(r=>r.body===b).reduce((n,r)=>n+r.bitmap+r.copy+r.spare,0);
   if(bodies.reduce((n,b)=>n+size(b),0)>=short)for(const b of bodies){
    if(over()<=0)break;
    if(hooks.evict(b)!==true)break;
    for(const [id,r] of [...cache])if(r.body===b){cache.delete(id);drop(r)}
    stats.reclaims++
   }
   if(over()<=0)return true
  }
  // Releasing the renderer's copies needs to know what is on screen; without that it could loop, so it is not tried.
  if(again||!pass||!hooks.pressure)return false;
  const away=[...cache].filter(([id,r])=>id!==k&&!r.pending&&!onScreen(r.body)&&r.body!==body).reduce((n,[,r])=>n+r.bitmap+r.copy,0);
  if(away<short||hooks.pressure()!==true)return false;
  stats.reclaims++;
  return fit(k,body,tier,e,px,true)
 }
 // ---- Loading ----
 // Manifest: load on first use. The shipped file is tiny and in the offline pack. A failure is not remembered for good.
 function ready(){
  if(manifest)return Promise.resolve(manifest);
  if(manifestDown&&Date.now()-manifestAt<FAILED_WAIT)return Promise.resolve(null);
  return loading??=(async()=>{
   try{manifest=await retrying(async()=>{const r=await fetch(base+'manifest.json');if(!r.ok)throw httpError(r.status);return r.json()})}catch{}
   manifestDown=!manifest;manifestAt=Date.now();loading=null;
   if(manifestDown)emit();
   return manifest
  })()
 }
 function httpError(status){
  const e=Error('sol-maps '+status);
  e.permanent=status>=400&&status<500&&status!==408&&status!==429;
  return e
 }
 // Try again after each backoff step, unless the file is simply not there, the device is offline, or `alive` says stop.
 async function retrying(job,alive){
  for(let i=0;;i++){
   try{return await job()}
   catch(e){
    if(e.permanent||i>=backoff.length||offline()||alive&&!alive())throw e;
    await sleep(backoff[i]);
    if(alive&&!alive())throw e;
    stats.retries++
   }
  }
 }
 async function decode(url){
  const r=await fetch(url);
  if(!r.ok)throw httpError(r.status);
  const blob=await r.blob();
  if(typeof createImageBitmap==='function'){
   try{return await createImageBitmap(blob,{premultiplyAlpha:'none',colorSpaceConversion:'none'})}catch{}
  }
  const img=new Image(),u=URL.createObjectURL(blob);
  try{img.src=u;await img.decode();return img}finally{URL.revokeObjectURL(u)}
 }
 // Highest tier the device should hold. 4096 only if the device reports 8 GB or the user asked for high detail.
 function cap(o){
  const m=memory();
  let c=detail==='high'?4096:m==null?2048:m>=8?4096:m<=1?1024:2048;
  // A one-channel GPU texture (opts.copy below 2 bytes a pixel) costs a quarter of a colour map: 4096 fits an iPad's budget.
  if(o?.copy<2&&c===2048&&!(m<4))c=4096;
  if(o&&o.maxTier)c=Math.min(c,o.maxTier);
  return c
 }
 // Smallest tier whose width covers the sphere's equator at the current size (PI*diameter*dpr), within the cap.
 function pick(e,sizePx,o){
  const have=TIERS.filter(t=>e.tiers[t]);
  if(!have.length)return null;
  const dpr=(o&&o.dpr)||(typeof devicePixelRatio==='number'?devicePixelRatio:1);
  const need=Math.max(1,+sizePx||0)*Math.PI*dpr,c=cap(o);
  const allowed=have.filter(t=>t<=c);
  const pool=allowed.length?allowed:[have[0]];
  return pool.find(t=>t>=need)??pool[pool.length-1]
 }
 // A map handed to a caller is not evicted until the caller's own callbacks have run.
 function deliver(rec){
  rec.busy++;rec.used=++seq;
  const done=()=>setTimeout(()=>rec.busy--,0);
  rec.promise.then(done,done);
  return rec.promise
 }
 function load(body,layer,want,e,px){
  const b=String(body).toLowerCase(),name=layer||'color',k=b+'/'+name,held=cache.get(k);
  // A cached map at least this large answers, unless its bitmap was evicted to save memory.
  if(held&&held.tier>=want&&(held.image||held.pending))return deliver(held);
  const lost=failed.get(k);
  if(lost&&Date.now()-lost.at<FAILED_WAIT)return held?.image||held?.pending?deliver(held):Promise.resolve(null);
  const have=TIERS.filter(t=>e.tiers[t]&&t<=want),floor=held&&(held.image||held.pending)?held.tier:0;
  const tier=have.filter(t=>t>floor).reverse().find(t=>fit(k,b,t,e,px));
  if(!tier){
   if(floor){stats.downgrades++;return deliver(held)}
   stats.refusals++;refused.set(k,{body:b,layer:name});emit();
   return Promise.resolve(null)
  }
  if(tier<want)stats.downgrades++;
 const prev=cache.get(k),keep=prev&&(prev.image||prev.pending)?prev:null; // fit() may have released everything
  // spare: the smaller bitmap stays charged until the larger one has arrived.
  const rec={body:b,tier,image:null,bitmap:bitmapBytes(tier,e),copy:copyBytes(tier,e,px),spare:keep?keep.bitmap:0,used:++seq,busy:0,pending:true,released:false,prev:keep};
  cache.set(k,rec);peak();
  const alive=()=>!rec.released,file=t=>base+b+'-'+name+'-'+t+'.webp';
  rec.promise=(async()=>{
   let img=null,got=tier;
   try{img=await retrying(()=>decode(file(tier)),alive)}
   catch{
    // Smaller tiers may still be there (the 1024 set is in the offline pack).
    for(const t of TIERS.filter(t=>e.tiers[t]&&t<tier&&t>(keep?.tier||0)).reverse()){
     if(!alive())break;
     try{img=await decode(file(t));got=t;break}catch{}
    }
   }
   if(rec.released)return img; // release() closes it
   rec.pending=false;rec.prev=null;
   if(img){rec.image=img;rec.tier=got;rec.bitmap=bitmapBytes(got,e);rec.copy=copyBytes(got,e,px);rec.degraded=got<tier}
   if(cache.get(k)!==rec)return img; // a larger request took over: it closes or restores this one
   rec.spare=0;
   if(img){
    keep?.promise.then(closeLater,()=>{});
    failed.delete(k);refused.delete(k);emit();
    return img
   }
   stats.failures++;
   if(keep&&(keep.image||keep.pending)){keep.spare=0;cache.set(k,keep);return keep.promise}
   cache.delete(k);failed.set(k,{body:b,layer:name,at:Date.now()});emit();
   return null
  })();
  return deliver(rec)
 }
 // Close a dropped record's bitmap, now or when it arrives (and that of the smaller map it was replacing).
 function drop(rec){
  const waits=[];
  for(let r=rec;r;r=r.prev){
   r.released=true;
   if(r.image){r.image.close?.();r.image=null}
   else if(r.pending)waits.push(r.promise.then(img=>{img?.close?.()},()=>{}))
  }
  return waits
 }
 // Back online (or a Retry button): forget failures and let the renderer ask again for what it draws.
 let waiting=null;
 async function recover(){
  clearTimeout(waiting);waiting=null;
  if(!failed.size&&!manifestDown&&![...cache.values()].some(r=>r.degraded))return false;
  if(manifestDown){manifestAt=0;if(!await ready())return false}
  // The renderer refuses while a film is playing or exporting: try again shortly.
  if(hooks.recover&&hooks.recover()===false){waiting=setTimeout(recover,5000);waiting?.unref?.();return false}
  failed.clear();refused.clear();
  for(const [k,r] of [...cache])if(r.degraded){cache.delete(k);r.promise.then(closeLater,()=>{})}
  emit();
  return true
 }
 if(typeof addEventListener==='function')addEventListener('online',()=>{recover()});
 return {
  TIERS,
  get manifest(){return manifest},
  ready,
  setBase(b){base=b.endsWith('/')?b:b+'/'},
  async get(body,sizePx,opts){
   try{
    await ready();
    const layer=opts&&opts.layer,e=entry(body,layer);
    if(!e)return null;
    const t=pick(e,sizePx,opts);
    return t?await load(body,layer,t,e,opts?.copy):null
   }catch{return null}
  },
  has(body,layer){return !!entry(body,layer)},
  layers(body){return Object.keys(manifest?.bodies?.[String(body).toLowerCase()]?.layers||{})},
  bodies(){return Object.keys(manifest?.bodies||{})},
  credit(body,layer){
   const e=entry(body,layer);
   if(!e)return null;
   return failed.has(key(body,layer))?'Map unavailable (download failed); the surface shown is an illustration':e.credit??null
  },
  info(body,layer){
   const e=entry(body,layer);
   return e?{source:e.source,mission:e.mission,licence:e.licence,url:e.url,retrieved:e.retrieved,date:e.date,latitude:e.latitude,note:e.note,credit:e.credit,tiers:{...e.tiers}}:null
  },
  tierFor(body,sizePx,layer,opts){const e=entry(body,layer);return e?pick(e,sizePx,opts):null},
  // The renderer holds its own copy and does not need the bitmap again: close it, keep the copy on the books.
  settle(body,layer){const r=cache.get(key(body,layer));if(r&&r.image&&!r.pending&&r.copy){r.image.close?.();r.image=null;r.bitmap=0}},
  // Drop cached images (one body, or all). The caller has dropped its copies too; ImageBitmaps are closed.
  release(body){
   const done=[],mine=k=>!body||k.startsWith(String(body).toLowerCase()+'/');
   for(const [k,rec] of [...cache]){
    if(!mine(k))continue;
    cache.delete(k);
    done.push(...drop(rec))
   }
   for(const m of [failed,refused])for(const k of [...m.keys()])if(mine(k))m.delete(k);
   emit();
   return Promise.all(done).then(()=>{})
  },
  cached(){return [...cache].map(([k,r])=>({key:k,tier:r.tier,loaded:!r.pending}))},
  // ---- Budget, screen and recovery (task 044) ----
  touch,onScreen,
  // Bytes another texture cache holds; counted against the budget, not evictable from here.
  external(name,bytes){bytes>0?external.set(name,bytes):external.delete(name);peak()},
  budget(){return {limit:limit(),used:used(),external:[...external.values()].reduce((a,b)=>a+b,0),detail,...stats}},
  get detail(){return detail},
  setDetail(v){
   detail=v==='high'?'high':'auto';
   try{localStorage.setItem('gaia.maps.detail',detail)}catch{}
  },
  // Called with one off-screen body when room is needed; return true after releasing the renderer's copies of it.
  onEvict(f){hooks.evict=f},
  // Fallback without onEvict: called when only releasing every renderer copy can make room; return true after releasing.
  onPressure(f){hooks.pressure=f},
  // Called when failed maps can be asked for again; release and redraw, or return false to be asked later.
  onRecover(f){hooks.recover=f},
  onStatus(f){hooks.status.add(f);return ()=>hooks.status.delete(f)},
  status(){return {failed:[...failed.values()].map(({body,layer})=>({body,layer})),refused:[...refused.values()],manifest:manifest?'ready':manifestDown?'unavailable':'not loaded'}},
  recover,
  setBackoff(steps){backoff=[...steps]},
  setBudget(bytes){fixedLimit=Number.isFinite(bytes)?bytes:null}
 }
})();
if(typeof module!=='undefined')module.exports=SolMaps;
