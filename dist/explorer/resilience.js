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

// Task 044: the Sol map budget's view of the screen. SolMaps counts and releases decoded maps; only the page knows
// what is being drawn, when it is safe to release the renderer's copies, and where to say that a map is missing.
(()=>{
 if(typeof Sol==='undefined')return;
 // Every body drawn is "on screen" for this frame. Preload draws use a near-zero scale and do not count.
 const draw=Sol.draw;
 Sol.draw=(c,p,...rest)=>{
  const m=c?.getTransform?.(),scale=m?Math.hypot(m.a,m.b||0):1;
  if(typeof SolMaps!=='undefined'&&p?.id&&scale>.01)SolMaps.touch(p.id);
  return draw(c,p,...rest)
 };
 const wire=()=>{
  if(typeof SolMaps==='undefined'||!SolMaps.onPressure)return;
  // Drop every renderer copy; what is on screen asks for its map again as it is redrawn. Never during a film or a
  // recording: playback and export must draw the same pixels at the same time.
  const releaseMaps=()=>{
   if(record||stillShot||cinema?.active)return false;
   if(typeof SolSpace!=='undefined')SolSpace.release();
   Sol.release();
   dirty=true;observatory?.layout();
   return true
  };
  SolMaps.onPressure(releaseMaps);
  // Room is needed: let go of one body that is off screen, not of everything.
  SolMaps.onEvict?.(id=>{if(record||stillShot||cinema?.active)return false;Sol.drop(id);return true});
  SolMaps.onRecover(releaseMaps);
  // A film starts its maps from an empty budget, so which size each body gets does not depend on the visit so far.
  if(typeof SolSpace!=='undefined'){
   const load=SolSpace.filmReady;let pending=null,token='';
   SolSpace.filmReady=s=>{
    if(!SolSpace.valid(s)||SolSpace.isSettled(s))return load(s);
    const next=s.kind+':'+s.body+(s.lights?':lights':'');
    if(pending&&token===next)return pending;
    SolSpace.release();Sol.release();
    token=next;
    const done=()=>{pending=null};
    pending=load(s);pending.then(done,done);
    return pending
   }
  }
  // The "map unavailable" line. Shown only in views that draw the Solar System.
  const line=document.createElement('div'),text=document.createElement('span'),retry=document.createElement('button');
  line.id='mapStatus';line.hidden=true;line.setAttribute('role','status');
  line.style.cssText='position:fixed;left:0;right:0;margin:0 auto;width:fit-content;bottom:calc(env(safe-area-inset-bottom,0px) + 116px);z-index:40;display:flex;gap:10px;align-items:center;max-width:min(92vw,560px);padding:6px 8px 6px 12px;border-radius:10px;background:#0b1626ee;border:1px solid #6b5a33;color:#ffe2a8;font:13px/1.35 Inter,system-ui,sans-serif';
  retry.type='button';retry.textContent='Retry';
  retry.style.cssText='min-width:44px;min-height:36px;border-radius:8px;border:1px solid #6b5a33;background:transparent;color:inherit;font:inherit';
  retry.onclick=()=>{SolMaps.recover()};
  line.append(text,retry);
  // "Jupiter", or "Earth night" for a layer other than the surface colour.
  const names=list=>list.map(f=>f.body[0].toUpperCase()+f.body.slice(1)+(f.layer==='color'?'':' '+f.layer)).join(', ');
  const shown=list=>list.some(f=>f.layer==='color')?' Surface shown is an illustration.':' Shown without '+(list.length>1?'these layers.':'this layer.');
  let timer=null;
  const show=()=>{
   const s=SolMaps.status(),down=s.manifest==='unavailable';
   const any=down||s.failed.length||s.refused.length;
   if(any&&!timer)timer=setInterval(show,1000);
   if(!any&&timer){clearInterval(timer);timer=null}
   const view=typeof Explorer!=='undefined'?Explorer.top():'';
   const hide=!any||!['space','systems','studio'].includes(view);
   if(line.hidden!==hide)line.hidden=hide;
   if(hide)return;
   // Above the bottom controls; in Studio those are the timeline, so there it sits above the preview.
   const studio=view==='studio';
   Object.assign(line.style,studio?{top:'calc(env(safe-area-inset-top,0px) + '+(innerHeight>innerWidth?192:70)+'px)',bottom:'auto',left:'10px',right:'auto',margin:'0'}:
    {top:'auto',bottom:'calc(env(safe-area-inset-bottom,0px) + 116px)',left:'0',right:'0',margin:'0 auto'});
   const say=down?'Map list unavailable. Surfaces shown are illustrations.':
    s.failed.length?'Map unavailable: '+names(s.failed)+'.'+shown(s.failed):
    'Map not loaded (memory limit): '+names(s.refused)+'.'+shown(s.refused);
   if(text.textContent!==say)text.textContent=say;
   retry.hidden=!down&&!s.failed.length
  };
  document.body.append(line);
  SolMaps.onStatus(show);show()
 };
 // sol-maps.js and sol-space.js load after this file.
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',wire);else wire()
})();

// Task 056: say when a download failed, with a way to try again, and keep the wording plain.
(()=>{
 const wire=()=>{
  // "Observe from Sirius" needs a word on what observing means here.
  const sirius=document.getElementById('sirius'),run=sirius?.onclick;
  if(run)sirius.onclick=async e=>{
   await run.call(sirius,e);
   if(sirius.textContent==='Observe from Sirius')sirius.textContent='See the sky from Sirius'
  };
  if(typeof readPart!=='function'||typeof setInterval!=='function')return;
  // A star page (local6/) that fails twice leaves the starter or current sample on screen.
  let missed=null;
  const read=readPart;
  readPart=async(part,signal)=>{
   const bytes=await read(part,signal);
   if(!bytes&&!signal.aborted)missed=part.tier;
   else if(bytes&&missed===part.tier)missed=null;
   return bytes
  };
  const line=document.createElement('div'),text=document.createElement('span'),retry=document.createElement('button');
  line.id='starStatus';line.hidden=true;line.setAttribute('role','alert');
  line.style.cssText='position:fixed;left:0;right:0;margin:0 auto;width:fit-content;bottom:calc(env(safe-area-inset-bottom,0px) + 168px);z-index:40;display:flex;gap:10px;align-items:center;max-width:min(92vw,560px);padding:6px 8px 6px 12px;border-radius:10px;background:#0b1626ee;border:1px solid #6b5a33;color:#ffe2a8;font:13px/1.35 Inter,system-ui,sans-serif';
  retry.type='button';retry.textContent='Retry';
  retry.style.cssText='min-width:44px;min-height:44px;border-radius:8px;border:1px solid #6b5a33;background:transparent;color:inherit;font:inherit';
  retry.onclick=()=>{const tier=missed??0;missed=null;line.hidden=true;requestTier(tier)};
  line.append(text,retry);document.body.append(line);
  setInterval(()=>{
   // previewStars with nothing loading also covers a first download that failed before this file ran.
   const down=mode&&!loading&&(missed!==null||previewStars)&&!cinema?.active&&!record&&!observatory?.active;
   if(line.hidden===!down)return;
   line.hidden=!down;
   if(down)text.textContent=previewStars?'Stars did not download. Showing the 4K preview.':'The larger star sample did not download. Keeping '+sampleTitle(starCount)+'.'
  },700)
 };
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',wire);else wire()
})();
