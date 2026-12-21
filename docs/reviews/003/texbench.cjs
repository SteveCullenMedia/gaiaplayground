// Review 003: time the CPU per-pixel disk shader (Tours.disk) per call, for stars and planets,
// at each mesh size, with t advancing every call (as in playback). Headless Chromium, CPU path only.
const {chromium}=require('playwright');
(async()=>{
 const b=await chromium.launch({args:['--enable-precise-memory-info']});const p=await b.newPage({viewport:{width:1366,height:1024}});
 await p.goto('http://127.0.0.1:8765/explorer/?system=kap+And+b',{waitUntil:'load'});await p.waitForTimeout(5000);
 const r=await p.evaluate(async()=>{
  const ix=await Tours.ready();const nm=[...ix.keys()].find(k=>/kap And/i.test(k));const m=Tours.system(nm);if(!m)return 'no system '+nm;
  const star=m.star||m.host||m,planet=(m.plotted||m.planets||[])[0];
  const out={keys:Object.keys(m).slice(0,15),star:star?.name,temp:star?.temp,planet:planet?.name};
  const time=(fn,n)=>{fn(0);const h0=performance.memory.usedJSHeapSize;const t0=performance.now();for(let i=1;i<=n;i++)fn(i);return {ms:+((performance.now()-t0)/n).toFixed(2),heapKBperCall:+((performance.memory.usedJSHeapSize-h0)/n/1e3).toFixed(1)}};
  // First-use cost: the equirectangular surface map is built once per body.
  const f0=performance.now();Tours.disk({...star,name:star.name+' bench'},60,0,true);out.firstStarMs=+(performance.now()-f0).toFixed(1);
  for(const r of [40,60,120])out['star r'+r]=time(i=>Tours.disk(star,r,i*0.001,true),30);
  if(planet)for(const r of [10,20,40,60])out['planet r'+r]=time(i=>Tours.disk(planet,r,i*0.001,false,.5,.3),30);
  return out});
 console.log(JSON.stringify(r));await b.close()})();
