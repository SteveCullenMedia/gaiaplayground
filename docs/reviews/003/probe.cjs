// Review 003 throwaway probe. Headless Chromium only: software WebGL (SwiftShader),
// so numbers are relative cost and correctness, never iPad or Mac frame rates.
// Usage: node docs/reviews/003/probe.cjs <scenario>   (server on 127.0.0.1:8765)
// Scenarios: load | tiers | systems | switch | export
const {chromium}=require('playwright');
const BASE='http://127.0.0.1:8765';
const scenario=process.argv[2]||'load';

// Injected before any app script: long tasks, rAF intervals, WebGL buffer bytes,
// listener and timer counts, and a heap sampler for allocation rate and GC drops.
const INIT=`(()=>{
 const P=window.__p={long:[],frames:[],gpu:0,gpuPeak:0,buffers:new Map(),timers:0,intervals:0,raf:0,heap:[]};
 try{new PerformanceObserver(l=>{for(const e of l.getEntries())P.long.push([Math.round(e.startTime),Math.round(e.duration)])}).observe({type:'longtask',buffered:true})}catch{}
 let last=0;const tick=t=>{if(last)P.frames.push(t-last);last=t;const m=performance.memory;if(m)P.heap.push(m.usedJSHeapSize);requestAnimationFrame(tick)};requestAnimationFrame(tick);
 for(const C of [window.WebGLRenderingContext,window.WebGL2RenderingContext]){if(!C)continue;
  const bd=C.prototype.bufferData,cb=C.prototype.bindBuffer,db=C.prototype.deleteBuffer;
  C.prototype.bindBuffer=function(t,b){if(t===this.ARRAY_BUFFER||t===this.ELEMENT_ARRAY_BUFFER)this.__b=b;return cb.call(this,t,b)};
  C.prototype.bufferData=function(t,d,u){const n=typeof d==='number'?d:(d?.byteLength||0),b=this.__b;if(b){P.gpu+=n-(P.buffers.get(b)||0);P.buffers.set(b,n);P.gpuPeak=Math.max(P.gpuPeak,P.gpu)}return bd.apply(this,arguments)};
  C.prototype.deleteBuffer=function(b){if(b&&P.buffers.has(b)){P.gpu-=P.buffers.get(b);P.buffers.delete(b)}return db.call(this,b)};
 }
 const st=window.setTimeout,si=window.setInterval;window.setTimeout=function(){P.timers++;return st.apply(this,arguments)};window.setInterval=function(){P.intervals++;return si.apply(this,arguments)};
})();`;

async function boot(url,{w=1366,h=1024}={}){
 const browser=await chromium.launch({args:['--enable-precise-memory-info','--js-flags=--expose-gc','--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 const page=await browser.newPage({viewport:{width:w,height:h},deviceScaleFactor:1});
 const errors=[];page.on('pageerror',e=>errors.push(String(e).slice(0,200)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))});
 await page.addInitScript(INIT);
 const cdp=await page.context().newCDPSession(page);await cdp.send('Performance.enable');
 const t0=Date.now();await page.goto(BASE+url,{waitUntil:'load'});const loadMs=Date.now()-t0;
 return {browser,page,cdp,errors,loadMs};
}
async function metrics(cdp){const {metrics}=await cdp.send('Performance.getMetrics');const o={};for(const m of metrics)o[m.name]=m.value;return o}
async function gcHeap(page,cdp){await cdp.send('HeapProfiler.collectGarbage');await page.waitForTimeout(200);await cdp.send('HeapProfiler.collectGarbage');const m=await metrics(cdp);return {heapMB:+(m.JSHeapUsedSize/1e6).toFixed(1),nodes:m.Nodes,listeners:m.JSEventListeners,docs:m.Documents}}
const pct=(a,p)=>{if(!a.length)return null;const s=[...a].sort((x,y)=>x-y);return +s[Math.min(s.length-1,Math.floor(p*s.length))].toFixed(1)};
async function window_(page,ms,action){
 await page.evaluate(()=>{__p.frames.length=0;__p.heap.length=0;__p.long.length=0});
 const m0=Date.now();if(action)await action();const rest=ms-(Date.now()-m0);if(rest>0)await page.waitForTimeout(rest);
 return page.evaluate(()=>{const f=__p.frames,h=__p.heap;let alloc=0,drops=0;for(let i=1;i<h.length;i++){const d=h[i]-h[i-1];if(d>0)alloc+=d;else if(d<-1e6)drops++}
  const dur=f.reduce((a,b)=>a+b,0)/1000;return {frames:f.length,secs:+dur.toFixed(1),allocMBps:+(alloc/1e6/Math.max(dur,.001)).toFixed(1),gcDrops:drops,longTasks:__p.long.length,longMax:Math.max(0,...__p.long.map(x=>x[1])),longSum:__p.long.reduce((a,b)=>a+b[1],0),f:f}})
  .then(r=>({...r,p50:pct(r.f,.5),p95:pct(r.f,.95),max:pct(r.f,1),f:undefined}));
}
async function drag(page,n=40){const cx=683,cy=512;await page.mouse.move(cx,cy);await page.mouse.down();for(let i=0;i<n;i++)await page.mouse.move(cx+200*Math.sin(i/6),cy+90*Math.cos(i/7),{steps:2});await page.mouse.up()}
const out=o=>console.log(JSON.stringify(o));
// Resident memory of Chromium processes by type (Linux ps). Typed arrays live outside the JS heap.
function rss(){const t={};for(const l of require('child_process').execSync('ps -eo rss,args').toString().split('\n')){if(!/chrom/i.test(l))continue;const kb=+l.trim().split(/\s+/)[0];const k=/--type=renderer/.test(l)?'renderer':/--type=gpu-process/.test(l)?'gpu':/--type=/.test(l)?'other':'browser';t[k]=(t[k]||0)+kb}for(const k in t)t[k]=Math.round(t[k]/1024);return t}

(async()=>{
 if(scenario==='load'){
  for(const run of [1,2]){
   const {browser,page,cdp,errors,loadMs}=await boot('/explorer/');
   const t=await page.evaluate(()=>new Promise(r=>{const s=performance.now();const w=()=>typeof Explorer!=='undefined'&&Explorer.go&&document.querySelector('#dest-space')?r(performance.now()):setTimeout(w,20);w()}));
   await page.waitForTimeout(4000);
   const nav=await page.evaluate(()=>{const n=performance.getEntriesByType('navigation')[0];const r=performance.getEntriesByType('resource');return {dcl:Math.round(n.domContentLoadedEventEnd),load:Math.round(n.loadEventEnd),requests:r.length,transferMB:+(r.reduce((a,b)=>a+(b.encodedBodySize||0),0)/1e6).toFixed(2),biggest:r.sort((a,b)=>b.encodedBodySize-a.encodedBodySize).slice(0,6).map(x=>[x.name.replace(location.origin,''),+(x.encodedBodySize/1e6).toFixed(2),Math.round(x.duration)]),long:__p.long.slice(0,12),gpuMB:+(__p.gpu/1e6).toFixed(1)}});
   const m=await metrics(cdp);
   out({scenario,run,loadMs,interactiveMs:Math.round(t),...nav,scriptS:+m.ScriptDuration.toFixed(2),taskS:+m.TaskDuration.toFixed(2),...(await gcHeap(page,cdp)),errors});
   await browser.close();
  }
 }
 if(scenario==='tiers'){
  const {browser,page,cdp,errors}=await boot('/explorer/');
  await page.evaluate(()=>Explorer.go('space'));await page.waitForTimeout(3000);
  for(const i of (process.env.TIERS||'0,4,6,10').split(',').map(Number)){
   const t0=Date.now();
   await page.evaluate(i=>document.querySelectorAll('#samples button')[i].click(),i);
   const ok=await page.waitForFunction(i=>!document.querySelectorAll('#samples button')[i].classList.contains('load')&&document.querySelectorAll('#samples button')[i].classList.contains('active'),i,{timeout:+(process.env.TO||600000)}).then(()=>true,()=>false);
   const loadS=(Date.now()-t0)/1000;
   const still=await window_(page,3000);
   const moving=await window_(page,6000,()=>drag(page,30));
   const g=await page.evaluate(()=>({gpuMB:+(__p.gpu/1e6).toFixed(1),gpuPeakMB:+(__p.gpuPeak/1e6).toFixed(1),buffers:__p.buffers.size,status:document.getElementById('sampleStatus')?.textContent,budget:document.getElementById('sampleBudget')?.textContent,fps:document.getElementById('fps')?.textContent}));
   out({scenario,tier:i,ok,loadS,rssMB:rss(),...g,...(await gcHeap(page,cdp)),still,moving});
  }
  out({errors});await browser.close();
 }
 if(scenario==='systems'){
  const {browser,page,cdp,errors}=await boot('/explorer/?system=kap+And+b');
  await page.waitForTimeout(6000);
  const base=await gcHeap(page,cdp);
  const idle=await window_(page,4000);
  const dragging=await window_(page,8000,()=>drag(page,60));
  // Playback: press the space key / play control if present.
  const played=await page.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(b=>/play/i.test(b.getAttribute('aria-label')||b.title||'')&&b.offsetParent);if(b){b.click();return b.id||b.title||b.getAttribute('aria-label')}return null});
  const playing=await window_(page,10000);
  const after=await gcHeap(page,cdp);
  const hidden=await (async()=>{await page.evaluate(()=>{Object.defineProperty(document,'hidden',{value:true,configurable:true});Object.defineProperty(document,'visibilityState',{value:'hidden',configurable:true});document.dispatchEvent(new Event('visibilitychange'))});const m0=await metrics(cdp);await page.waitForTimeout(5000);const m1=await metrics(cdp);return {scriptSPer5s:+(m1.ScriptDuration-m0.ScriptDuration).toFixed(2),taskSPer5s:+(m1.TaskDuration-m0.TaskDuration).toFixed(2),note:'document.hidden faked; real hidden tabs also throttle rAF'}})();
  out({scenario,played,base,idle,dragging,playing,after,hidden,errors});await browser.close();
 }
 if(scenario==='switch'){
  const {browser,page,cdp,errors}=await boot('/explorer/');await page.waitForTimeout(4000);
  const seq=['space','systems','earth','sky','studio','discover'];const rows=[];
  for(let round=0;round<=6;round++){
   for(const k of seq){await page.evaluate(k=>Explorer.go(k),k).catch(e=>errors.push(k+': '+e.message));await page.waitForTimeout(700)}
   if(round%2===0){const g=await gcHeap(page,cdp);const p=await page.evaluate(()=>({timers:__p.timers,intervals:__p.intervals,gpuMB:+(__p.gpu/1e6).toFixed(1),buffers:__p.buffers.size,canvases:document.querySelectorAll('canvas').length}));rows.push({round,...g,...p})}
  }
  out({scenario,rows,errors:errors.slice(0,8)});await browser.close();
 }
 if(scenario==='export'){
  // Mock path: a VideoEncoder double that accepts H.264 configs and emits 1 kB chunks,
  // so we time paint() + VideoFrame capture + muxing without a real H.264 encoder.
  const {browser,page,cdp,errors}=await boot('/explorer/?film=kap+And+b');
  await page.evaluate(()=>{class E{static async isConfigSupported(c){return {supported:true,config:c}}constructor(o){this.o=o;this.state='unconfigured';this.encodeQueueSize=0}configure(){this.state='configured'}
   encode(f,o){const ts=f.timestamp;this.o.output({type:o?.keyFrame?'key':'delta',timestamp:ts,byteLength:1024,copyTo(d){}},{decoderConfig:{description:new Uint8Array([1,2,3])}});window.__p.encoded=(window.__p.encoded||0)+1}
   async flush(){}close(){this.state='closed'}};window.VideoEncoder=E});
  await page.waitForTimeout(6000);
  const opened=await page.evaluate(()=>{const b=document.getElementById('csOutput');if(!b)return 'no csOutput';b.click();return 'ok'});
  await page.waitForTimeout(1500);
  const setup=await page.evaluate(()=>{const g=id=>document.getElementById(id);const s=g('csSeconds')||g('csDuration');return {support:g('csSupport')?.textContent,summary:g('csSummary')?.textContent,render:g('csRender')?.disabled,pixels:g('csPixels')?.value,rate:g('csRate')?.value}});
  const m0=await metrics(cdp);const h0=await gcHeap(page,cdp);const t0=Date.now();
  await page.evaluate(()=>{__p.frames.length=0;__p.heap.length=0;__p.long.length=0;document.getElementById('csRender').click()});
  const done=await page.waitForFunction(()=>document.getElementById('csSize')?.textContent?.includes('MB')||document.getElementById('csError')?.textContent,null,{timeout:900000}).then(()=>true,()=>false);
  const secs=(Date.now()-t0)/1000;const m1=await metrics(cdp);
  const res=await page.evaluate(()=>({encoded:__p.encoded,size:document.getElementById('csSize')?.textContent,error:document.getElementById('csError')?.textContent,longTasks:__p.long.length,longMax:Math.max(0,...__p.long.map(x=>x[1])),heapPeakMB:+(Math.max(...__p.heap)/1e6).toFixed(1)}));
  out({scenario,opened,setup,done,secs,msPerFrame:res.encoded?+(secs*1000/res.encoded).toFixed(1):null,...res,heapBeforeMB:h0.heapMB,after:await gcHeap(page,cdp),scriptS:+(m1.ScriptDuration-m0.ScriptDuration).toFixed(1),errors:errors.slice(0,6)});
  await browser.close();
 }
})().catch(e=>{console.error(e);process.exit(1)});
