'use strict';
// Real spacecraft surface maps for the Solar System (task 036, docs/design/SOL-MAPS.md).
// Pure loader: no DOM writes, no dependency on the renderer. Maps are equirectangular 2:1 WebP in /explorer/sol/.
// get() never rejects: an unknown body, a missing map or a failed fetch resolves null, so callers keep a procedural fallback.
const SolMaps=(()=>{
 const TIERS=[1024,2048,4096];
 let base='/explorer/sol/';
 let manifest=null,loading=null;
 const cache=new Map();      // file -> {tier, promise, image}
 const key=(body,layer)=>String(body).toLowerCase()+'/'+(layer||'color');
 function entry(body,layer){return manifest?.bodies?.[String(body).toLowerCase()]?.layers?.[layer||'color']||null}
 // Manifest: load on first use. The shipped file is tiny and in the offline pack.
 function ready(){
  return loading??=(async()=>{
   try{const r=await fetch(base+'manifest.json');if(r.ok)manifest=await r.json()}catch{}
   return manifest
  })()
 }
 // Highest tier the device should hold. Safari (iPad too) does not expose deviceMemory: assume a 2048 cap there.
 function cap(o){
  const m=typeof navigator!=='undefined'?navigator.deviceMemory:undefined;
  let c=m==null?2048:m>=4?4096:m<=1?1024:2048;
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
 async function decode(url){
  const r=await fetch(url);
  if(!r.ok)throw Error('sol-maps '+r.status);
  const blob=await r.blob();
  if(typeof createImageBitmap==='function'){
   try{return await createImageBitmap(blob,{premultiplyAlpha:'none',colorSpaceConversion:'none'})}catch{}
  }
  const img=new Image(),u=URL.createObjectURL(blob);
  try{img.src=u;await img.decode();return img}finally{URL.revokeObjectURL(u)}
 }
 function load(body,layer,tier){
  const k=key(body,layer),held=cache.get(k);
  if(held&&held.tier>=tier)return held.promise;
  const file=String(body).toLowerCase()+'-'+(layer||'color')+'-'+tier+'.webp';
  const rec={tier,image:null};
  rec.promise=decode(base+file).then(img=>{rec.image=img;return img},()=>{if(cache.get(k)===rec)cache.delete(k);return held?held.promise:null});
  cache.set(k,rec);
  // An upgrade does not close the smaller bitmap (a caller may still hold it); only release() closes.
  return rec.promise
 }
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
    return t?await load(body,layer,t):null
   }catch{return null}
  },
  has(body,layer){return !!entry(body,layer)},
  layers(body){return Object.keys(manifest?.bodies?.[String(body).toLowerCase()]?.layers||{})},
  bodies(){return Object.keys(manifest?.bodies||{})},
  credit(body,layer){return entry(body,layer)?.credit??null},
  info(body,layer){
   const e=entry(body,layer);
   return e?{source:e.source,mission:e.mission,licence:e.licence,url:e.url,retrieved:e.retrieved,note:e.note,credit:e.credit,tiers:{...e.tiers}}:null
  },
  tierFor(body,sizePx,layer,opts){const e=entry(body,layer);return e?pick(e,sizePx,opts):null},
  // Drop cached images (one body, or all). Call when leaving Sol; ImageBitmaps are closed.
  release(body){
   const done=[];
   for(const [k,rec] of [...cache]){
    if(body&&!k.startsWith(String(body).toLowerCase()+'/'))continue;
    cache.delete(k);
    done.push(rec.promise.then(img=>{if(img&&img.close)img.close()},()=>{}))
   }
   return Promise.all(done).then(()=>{})
  },
  cached(){return [...cache].map(([k,r])=>({key:k,tier:r.tier,loaded:!!r.image}))}
 }
})();
if(typeof module!=='undefined')module.exports=SolMaps;
