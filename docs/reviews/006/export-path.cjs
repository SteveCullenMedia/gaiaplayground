// Review 006: export cancellation, failure recovery, JS heap growth, soundtrack mix cost (headless Chromium, SwiftShader GL).
const {chromium}=require('playwright'),fs=require('fs')
const {boot}=require('./determinism.cjs')
async function open(p,pixels,sec){
 await p.evaluate(({sec})=>{const d=document.getElementById('csDuration');d.value=sec;d.onchange({target:d});window.__h.length=0},{sec})
 await p.click('#csOutput')
 await p.evaluate(px=>{const a=document.getElementById('csPixels');a.value=px;a.onchange()},pixels)
 await p.waitForFunction(()=>!document.getElementById('csRender').disabled,null,{timeout:20000})
}
;(async()=>{
 const browser=await chromium.launch({args:['--enable-precise-memory-info']}),out={}
 let p=await boot(browser)
 // 1. cancel mid-export
 await open(p,'1','6');await p.click('#csRender')
 await p.waitForFunction(()=>window.__h.length>=40,null,{timeout:60000})
 await p.click('#csAbort');const at=await p.evaluate(()=>window.__h.length);await p.waitForTimeout(2500)
 out.cancel=await p.evaluate(at=>({framesAtAbort:at,framesAfter2s:window.__h.length,shadeHidden:document.getElementById('csShade').hidden,canvas:cv.width+'x'+cv.height,stillShot,rendering:document.getElementById('csStage').style.width!==''}),at)
 // 2. a new export after cancel completes with the full frame count
 await open(p,'1','6');await p.click('#csRender')
 await p.waitForFunction(()=>!document.getElementById('csResult').hidden||document.getElementById('csError').textContent,null,{timeout:120000})
 out.afterCancelExport=await p.evaluate(()=>({frames:window.__h.length,err:document.getElementById('csError').textContent}))
 await p.evaluate(()=>document.getElementById('csClose').click())
 // 3. encoder failure at frame 30
 await p.evaluate(()=>{const e=VideoEncoder.prototype.encode;let n=0;window.__restore=()=>{VideoEncoder.prototype.encode=e};VideoEncoder.prototype.encode=function(...a){if(++n===30)throw new Error('injected');return e.apply(this,a)}})
 await open(p,'1','6');await p.click('#csRender')
 await p.waitForFunction(()=>document.getElementById('csError').textContent||!document.getElementById('csResult').hidden,null,{timeout:60000})
 out.encoderThrow=await p.evaluate(()=>({err:document.getElementById('csError').textContent,setupVisible:!document.getElementById('csSetup').hidden,renderEnabled:!document.getElementById('csRender').disabled,canvas:cv.width+'x'+cv.height}))
 await p.evaluate(()=>{window.__restore();document.getElementById('csClose').click()})
 // 4. tab hidden mid-export
 await open(p,'1','6');await p.click('#csRender')
 await p.waitForFunction(()=>window.__h.length>=20)
 await p.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'))})
 await p.waitForTimeout(1500)
 out.hiddenTab=await p.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>false});return {shadeHidden:document.getElementById('csShade').hidden,frames:window.__h.length}})
 // 5. JS heap growth: 1080p 24fps 10 s
 await p.evaluate(()=>{gc?.()}).catch(()=>{})
 const heap0=await p.evaluate(()=>performance.memory.usedJSHeapSize)
 await open(p,'1.5','10')
 let peak=0;const sampler=setInterval(async()=>{try{peak=Math.max(peak,await p.evaluate(()=>performance.memory.usedJSHeapSize))}catch{}},400)
 await p.click('#csRender')
 await p.waitForFunction(()=>!document.getElementById('csResult').hidden||document.getElementById('csError').textContent,null,{timeout:300000})
 clearInterval(sampler)
 out.heap1080p10s={baseMB:+(heap0/1e6).toFixed(1),peakMB:+(peak/1e6).toFixed(1),blobMB:+(await p.evaluate(async()=>(await (await fetch(document.getElementById('csDownload').href)).blob()).size/1e6)).toFixed(1)}
 await p.evaluate(()=>document.getElementById('csClose').click())
 // 6. soundtrack synthesis cost on the main thread
 out.mixMs=await p.evaluate(()=>{const r={};for(const [score,sec] of [['dawn',20],['orbit',60]]){StudioSound.settings();const t=performance.now();
  const s=StudioSound;document.getElementById('csSound');const sel=document.querySelector('[data-audio=score]');sel.value=score;sel.onchange();const pcm=s.mix(sec);r[score+'_'+sec+'s']=Math.round(performance.now()-t)+' ms, '+(pcm?pcm.length:0)+' samples'}return r})
 await browser.close()
 fs.writeFileSync('docs/reviews/006/export-path-result.json',JSON.stringify(out,null,1));console.log(JSON.stringify(out,null,1))
})().catch(e=>{console.error(e);process.exit(1)})
