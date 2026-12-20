'use strict';
// Explorer extends the shared renderer here. No changes to Playground's frame loop.
(()=>{
 // A missing pointerup (app switch, palm rejection or an orientation change)
 // must never leave the next single finger in two-finger pan mode.
 const cancelTouches=()=>{
  for(const id of fingers.keys())if(cv.hasPointerCapture?.(id))cv.releasePointerCapture(id);
  fingers.clear();tap=pair=null;swallow=false;gestureUntil=perfLast=0;dirty=true
 };
 cv.addEventListener('lostpointercapture',e=>{
  if(fingers.has(e.pointerId))endTouch(e)
 });
 window.addEventListener('blur',cancelTouches);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelTouches()});
 window.addEventListener('orientationchange',()=>{
  cancelTouches();
  requestAnimationFrame(()=>{
   if(!cinema?.active&&(W!==innerWidth||H!==innerHeight))size();
   observatory?.layout();
  })
 });
 window.addEventListener('pageshow',e=>{if(e.persisted){cancelTouches();size();observatory?.layout()}});
 // Suppress a third contact. If either original finger is released, the
 // remaining finger can orbit normally without any stale pinch coordinates.
 const down=cv.onpointerdown;
 cv.onpointerdown=e=>{if(fingers.size<2)down(e)};

 // Bound work on the first few drag frames before the FPS estimator has
 // enough samples. Let the existing controller adapt normally thereafter.
 // Restore the estimator's value, never the transient cap, between frames.
 const measure=qualityStep,render=draw3;
 let started=null,uncapped=null;
 qualityStep=()=>{
  const q=measure(),now=performance.now();
  if(!fastDraw||!gl||!fingers.size||starCount<=5e6||record||stillShot||cinema?.active||hostsAlone()){
   started=null;return q
  }
  started??=now;
  const speed=+$('fpsGoal').value,initial=speed===55?2e6:speed===30?6e6:4e6;
  const t=Math.min(1,(now-started)/500);
  if(t<1){
   uncapped=detailFraction;
   const first=Math.min(detailFraction,initial/starCount);
   detailFraction=first+(detailFraction-first)*t*t
  }
  return q
 };
 draw3=()=>{
  try{return render()}finally{if(uncapped!==null){detailFraction=uncapped;uncapped=null}}
 };
 // Above 2M the original coordinates reside only on the GPU. Alternating
 // between a tracked pivot and a different selection otherwise forces a
 // synchronous readback every draw. Cache raw records, never moving positions.
 // An entry expires automatically when a compact page is released.
 const read=starInfo,records=new WeakMap();
 starInfo=i=>{
  if(i<keepVertices||previewStars||!gl||i>=starCount)return read(i);
  const page=live.find(p=>i>=p.start&&i<p.start+p.n);
  if(!page?.gpu||page.v)return read(i);
  let rows=records.get(page);
  if(!rows){rows=new Map();records.set(page,rows)}
  if(rows.has(i))return rows.get(i);
  const star=read(i);
  if(!gl.isContextLost()){
   if(rows.size>=16)rows.delete(rows.keys().next().value);
   rows.set(i,star)
  }
  return star
 };
 // The WebGL drawing buffer may be discarded by a mobile browser while
 // backgrounded. GPU-only records cannot be read back once lost. Keep just
 // the selected star's portable record while it is still available.
 const normalFallback=graphicsFallback,caption=cameraCaption;
 let lost=false;
 const remembered=new WeakMap();
 const starter=tiers[0].n;
 cameraCaption=()=>{
  caption();
  if(previewStars||!gl||cinema?.active)return;
  for(const o of [picked,center]){
   if(!(o?.index>=starter)||remembered.has(o)||gl.isContextLost())continue;
   const r=StarLink.ref(o);
   if(r?.point&&StarLink.valid(r))remembered.set(o,r)
  }
 };
 const replay=document.createElement('button');
 replay.type='button';replay.hidden=true;
 $('perf').after(replay);
 let retryTier=0;
 replay.onclick=()=>{
  if(!gl||!retryTier)return;
  replay.hidden=true;requestTier(retryTier)
 };
 const sync=syncTier;
 syncTier=()=>{sync();if(requested)replay.hidden=true};
 function recover(){
  if(lost)return;
  lost=true;retryTier=Math.max(tier,requested);replay.hidden=true;
  if(cinema?.active){
   if(stillShot)$('csAbort').click();
   if(cinema.playing)$('csPlay').click()
  }
  if(record)finish();
  const pose={base:base.slice(),dist,yaw,pitch};
  cancelTouches();stop();pauseMotion();resetFlight();
  gl=null;picker=null;starCache=null;previewIndices.clear();
  for(const p of pages)p.gpu=null;
  // Do not call sunOverview on an out-of-range pivot or erase a valid
  // bright star, host, observing position, selected epoch or film.
  if(center?.index>=starter){
   const gaia=remembered.get(center);
   center=gaia?{gaia}:{free:true};orbitStart=null
  }
  if(picked?.index>=starter){
   const gaia=remembered.get(picked);
   clearPick();
   if(gaia)picked={gaia,linked:true}
  }
  requestTier(0);trimPages(starter);
  ({base,dist,yaw,pitch}=pose);dirty=true;
  note('Graphics reset. Using the starter sample in CPU mode.')
 }
 // A draw can discover the loss one frame before the browser dispatches
 // the event. Do not let the second notification reset the camera again.
 graphicsFallback=e=>{
  if(e?.type==='webglcontextlost'){e.preventDefault();recover()}
  else if(gl?.isContextLost())recover();
  else if(!lost)normalFallback()
 };
 buffer.removeEventListener('webglcontextlost',normalFallback);
 buffer.addEventListener('webglcontextlost',graphicsFallback);
 buffer.addEventListener('webglcontextrestored',()=>{
  if(!lost)return;
  lost=false;init3();dirty=true;
  if(!gl){note('Graphics restart failed. Continuing in CPU mode.');return}
  // Retrying the original allocation automatically could cause a loss loop.
  if(retryTier>requested){
   replay.textContent='Reload '+sampleTitle(tiers[retryTier].n)+' stars';replay.hidden=false
  }
  note(replay.hidden?'Graphics restored.':'Graphics restored. Reload the larger sample under Advanced.')
 });
})();
