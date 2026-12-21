// Review 006: what export does when a soundtrack is on but AAC encoding is missing (this Chromium: AudioEncoder exists, mp4a.40.2 unsupported).
// Records the film times handed to the renderer (Cinema.sample calls) in the live MediaRecorder path vs the offline path.
const {chromium}=require('playwright'),fs=require('fs')
const {boot}=require('./determinism.cjs')
async function run(p,mix,file){
 await p.evaluate(()=>{window.__t=[];const s=Cinema.sample;Cinema.sample=(k,t)=>{window.__t.push([t,performance.now()]);return s(k,t)}})
 await p.evaluate(()=>{const d=document.getElementById('csDuration');d.value='6';d.onchange({target:d})})
 await p.click('#csOutput')
 await p.evaluate(m=>{const x=document.getElementById('csMix');x.checked=m;x.onchange()},mix)
 await p.waitForFunction(()=>!document.getElementById('csRender').disabled,null,{timeout:20000})
 const label=await p.textContent('#csRender'),support=await p.textContent('#csSupport')
 await p.evaluate(()=>{window.__t.length=0})
 await p.click('#csRender')
 await p.waitForFunction(()=>!document.getElementById('csResult').hidden||document.getElementById('csError').textContent,null,{timeout:120000,polling:300})
 const r=await p.evaluate(()=>({err:document.getElementById('csError').textContent,t:window.__t.slice(),size:document.getElementById('csSize').textContent,name:document.getElementById('csDownload').download}))
 if(file){const b64=await p.evaluate(async()=>{const href=document.getElementById('csDownload').href;const b=await (await fetch(href)).blob();return await new Promise(res=>{const f=new FileReader();f.onload=()=>res(f.result.split(',')[1]);f.readAsDataURL(b)})});fs.writeFileSync(file,Buffer.from(b64,'base64'))}
 await p.evaluate(()=>document.getElementById('csClose').click())
 const ts=r.t.map(x=>x[0]),wall=r.t.map(x=>x[1]),gaps=wall.slice(1).map((w,i)=>w-wall[i])
 return {label,support,err:r.err,size:r.size,name:r.name,maxWallGapMs:Math.round(Math.max(...gaps))}
}
;(async()=>{
 const browser=await chromium.launch(),out={}
 const p=await boot(browser)
 await p.evaluate(async()=>{document.getElementById('csShowcase').click();await new Promise(r=>setTimeout(r,2500))})
 out.aacSupported=await p.evaluate(()=>StudioMux.canEncode())
 out.soundEnabled=await p.evaluate(()=>StudioSound.enabled())
 const D='/tmp/claude-0/s/297544411226/scratchpad/w/';out.liveA=await run(p,true,D+'liveA.mp4');out.liveB=await run(p,true,D+'liveB.mp4');out.silentOffline=await run(p,false,D+'offline.mp4')
  await browser.close()
 fs.writeFileSync('docs/reviews/006/live-path-result.json',JSON.stringify(out,null,1));console.log(JSON.stringify(out,null,1))
})()
