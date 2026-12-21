// Review 003: per-draw cost of the Systems scene (observatory.tick), kap And, overview vs Close approach,
// idle vs playing vs dragging. Headless Chromium 2D canvas (CPU raster); relative cost only.
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({args:['--enable-precise-memory-info']});const p=await b.newPage({viewport:{width:1366,height:1024},deviceScaleFactor:+(process.env.DPR||1)});
 await p.goto('http://127.0.0.1:8765/explorer/?system=kap+And+b',{waitUntil:'load'});await p.waitForTimeout(6000);
 const sample=(ms)=>p.evaluate(ms=>new Promise(r=>{const o=observatory.tick;const d=[];let h0=performance.memory.usedJSHeapSize,alloc=0,last=h0;
  observatory.tick=n=>{const s=performance.now();o(n);const e=performance.now()-s;if(e>.2)d.push(e);const h=performance.memory.usedJSHeapSize;if(h>last)alloc+=h-last;last=h};
  setTimeout(()=>{observatory.tick=o;d.sort((a,b)=>a-b);r({draws:d.length,p50:+(d[d.length>>1]||0).toFixed(1),p95:+(d[Math.floor(d.length*.95)]||0).toFixed(1),max:+(d[d.length-1]||0).toFixed(1),allocMBps:+(alloc/1e6/(ms/1000)).toFixed(1)})},ms)}),ms);
 const press=()=>p.evaluate(()=>{const c=document.getElementById('obCanvas');c.focus();document.dispatchEvent(new KeyboardEvent('keydown',{key:' ',bubbles:true}))});
 const drag=async()=>{await p.mouse.move(500,550);await p.mouse.down();for(let i=0;i<50;i++)await p.mouse.move(500+150*Math.sin(i/5),550+60*Math.cos(i/6),{steps:2});await p.mouse.up()};
 const res={};
 res.overviewIdle=await sample(2000);
 await p.click('#sysPlay');res.overviewPlaying=await sample(5000);await p.click('#sysPlay');
 const ca=await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Close approach'&&b.offsetParent);b?.click();return !!b});await p.waitForTimeout(2500);
 res.closeIdle=await sample(2000);
 await p.click('#sysPlay');res.closePlaying=await sample(6000);
 const dp=sample(6000);await drag();res.closePlayingDrag=await dp;await p.click('#sysPlay');
 await p.screenshot({path:process.env.SHOT||'/dev/null',type:'jpeg',quality:60}).catch(()=>{});
 console.log(JSON.stringify({dpr:+(process.env.DPR||1),closeApproach:ca,...res}));await b.close()})();
