// Review 006: JS-heap growth of an offline export WITHOUT the hashing hook (the hook's getImageData adds garbage). Chromium only; V8 usedJSHeapSize
// excludes most ArrayBuffer backing stores, so compare with the blob size separately.
const {chromium}=require('playwright'),fs=require('fs')
const {boot}=require('./determinism.cjs')
;(async()=>{
 const browser=await chromium.launch({args:['--enable-precise-memory-info','--js-flags=--expose-gc']}),p=await boot(browser,{nohook:true}),out={}
 const cdp=await p.context().newCDPSession(p)
 for(const [px,sec] of [['1','10'],['1.5','10']]){
  await p.evaluate(({sec})=>{const d=document.getElementById('csDuration');d.value=sec;d.onchange({target:d})},{sec})
  await p.click('#csOutput');await p.evaluate(px=>{const a=document.getElementById('csPixels');a.value=px;a.onchange()},px)
  await p.waitForFunction(()=>!document.getElementById('csRender').disabled)
  await p.evaluate(()=>gc());const h0=await p.evaluate(()=>performance.memory.usedJSHeapSize)
  let peak=0,stop=false;const loop=(async()=>{while(!stop){peak=Math.max(peak,await p.evaluate(()=>performance.memory.usedJSHeapSize).catch(()=>0));await new Promise(r=>setTimeout(r,300))}})()
  await p.click('#csRender')
  await p.waitForFunction(()=>!document.getElementById('csResult').hidden||document.getElementById('csError').textContent,null,{timeout:300000})
  stop=true;await loop
  const after=await p.evaluate(()=>performance.memory.usedJSHeapSize)
  const blob=await p.evaluate(async()=>(await (await fetch(document.getElementById('csDownload').href)).blob()).size)
  out[px==='1'?'720p_10s':'1080p_10s']={baseMB:+(h0/1e6).toFixed(1),peakMB:+(peak/1e6).toFixed(1),endMB:+(after/1e6).toFixed(1),blobMB:+(blob/1e6).toFixed(1)}
  await p.evaluate(()=>document.getElementById('csClose').click())
 }
 await browser.close();fs.writeFileSync('docs/reviews/006/heap-result.json',JSON.stringify(out,null,1));console.log(JSON.stringify(out,null,1))
})()
