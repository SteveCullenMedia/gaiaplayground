// Review 006 harness: pixel-hash determinism of Explorer Studio export.
// Usage (server on :8765 serving dist/):  NODE_PATH=$(npm root -g) node docs/reviews/006/determinism.cjs [out.json]
// Every VideoFrame built from the Studio canvas is hashed (FNV-1a over RGBA) just before it is handed to the real
// H.264 VideoEncoder, so the hash is of exactly the pixels that get encoded. Headless Chromium + SwiftShader WebGL:
// this tests repeatability, not device speed or device pixels.
const {chromium}=require('playwright'),fs=require('fs')
const BASE=process.env.BASE||'http://127.0.0.1:8765/explorer/'
const SEC=+process.env.SEC||6,FPS=24
const hook=`
 window.__h=[];window.__keep=null
 const RealVF=window.VideoFrame
 const fnv=a=>{const u=new Uint32Array(a.buffer,a.byteOffset,a.byteLength>>2);let h=2166136261>>>0;for(let i=0;i<u.length;i++){h^=u[i];h=Math.imul(h,16777619)>>>0}return h>>>0}
 window.__fnv=fnv
 window.VideoFrame=class extends RealVF{constructor(s,o){
  if(s===cv){const d=ctx.getImageData(0,0,cv.width,cv.height);window.__h.push(fnv(d.data))}
  super(s,o)}}`
async function boot(browser,opts={}){
 const ctx=await browser.newContext({viewport:{width:1280,height:800},deviceScaleFactor:opts.dsf||1})
 const p=await ctx.newPage()
 p.on('pageerror',e=>console.log('[pageerror]',e.message.slice(0,200)))
 await p.addInitScript(()=>{window.__cold=performance.now()})
 await p.goto(BASE+'?studio=1',{waitUntil:'load'})
 await p.waitForFunction(()=>typeof cinema!=='undefined'&&cinema.active&&!previewStars&&requested===tier&&starCount>0,null,{timeout:60000})
 if(!opts.nohook)await p.evaluate(hook)
 return p
}
// Drive the real Export dialog. Returns the frame hashes + blob facts.
async function exportFilm(p,{pixels='1',rate=String(FPS),sec=String(SEC),keepBlob=null,mix=null}={}){
 await p.evaluate(({pixels,rate,sec})=>{
  const d=document.getElementById('csDuration');d.value=sec;d.onchange({target:d})
  window.__h.length=0
 },{pixels,rate,sec})
 await p.click('#csOutput')
 if(mix!==null)await p.evaluate(m=>{const x=document.getElementById('csMix');x.checked=m;x.onchange()},mix)
 await p.evaluate(({pixels,rate})=>{
  const a=document.getElementById('csPixels'),b=document.getElementById('csRate');a.value=pixels;b.value=rate;a.onchange()
 },{pixels,rate})
 await p.waitForFunction(()=>!document.getElementById('csRender').disabled,null,{timeout:20000})
 const label=await p.textContent('#csRender')
 const t0=Date.now()
 await p.click('#csRender')
 await p.waitForFunction(()=>!document.getElementById('csResult').hidden||document.getElementById('csError').textContent,null,{timeout:600000,polling:500})
 const err=await p.textContent('#csError')
 const info=await p.evaluate(async()=>{
  const v=document.getElementById('csVideo');const href=document.getElementById('csDownload').href
  let bytes=null;if(href){const b=await (await fetch(href)).blob();bytes=b.size;window.__lastBlob=b}
  return {hashes:window.__h.slice(),size:bytes,name:document.getElementById('csDownload').download,summary:document.getElementById('csSize').textContent}
 })
 if(keepBlob&&info.size){
  const b64=await p.evaluate(async()=>{const b=window.__lastBlob;const r=new FileReader();return await new Promise(res=>{r.onload=()=>res(r.result.split(',')[1]);r.readAsDataURL(b)})})
  fs.writeFileSync(keepBlob,Buffer.from(b64,'base64'))
 }
 await p.evaluate(()=>document.getElementById('csClose').click())
 return {label,err,ms:Date.now()-t0,...info}
}
const cmp=(a,b)=>{const n=Math.min(a.length,b.length),bad=[];for(let i=0;i<n;i++)if(a[i]!==b[i])bad.push(i);return {nA:a.length,nB:b.length,differing:bad.length,first:bad.slice(0,8)}}
;if(require.main===module)(async()=>{
 const out={node:process.version,sec:SEC,fps:FPS,env:'headless Chromium (Playwright), SwiftShader WebGL — repeatability only',runs:{}}
 const browser=await chromium.launch()
 // ---- A: cold first export, then warm repeat in the same page
 let p=await boot(browser)
 out.fontsAtBoot=await p.evaluate(()=>[...document.fonts].map(f=>f.family+' '+f.weight+' '+f.status))
 const A1=await exportFilm(p,{keepBlob:'/tmp/claude-0/s/297544411226/scratchpad/w/a1.mp4'});out.runs.A1=A1
 const A2=await exportFilm(p);out.runs.A2=A2
 out.A1_vs_A2=cmp(A1.hashes,A2.hashes)
 // ---- B: perturb wall-clock/quality/scrub state, export again
 await p.evaluate(()=>{
  quality=.72;detailFraction=.1;fastDraw=true
  document.getElementById('csSpeed').value='2'
  const s=document.getElementById('csSeek');s.value=9000;s.oninput({target:s})
 })
 const B=await exportFilm(p);out.runs.B=B
 out.A1_vs_B_perturbed=cmp(A1.hashes,B.hashes)
 // ---- C: scrub determinism in the live preview canvas (seek forward, back, repeat; hash the visible canvas)
 const scrub=await p.evaluate(async()=>{
  document.getElementById('csSpeed').value='1';quality=1;detailFraction=1
  const seek=t=>{const s=document.getElementById('csSeek');s.value=Math.round(t*10000);s.oninput({target:s});cinema.tick(performance.now())}
  const hash=()=>window.__fnv(ctx.getImageData(0,0,cv.width,cv.height).data)
  const ts=[0,.1,.25,.31,.5,.7,.9,1],fwd={},rev={},again={}
  for(const t of ts){seek(t);fwd[t]=hash()}
  for(const t of [...ts].reverse()){seek(t);rev[t]=hash()}
  for(const t of ts){seek(t);seek(.77);seek(t);again[t]=hash()}
  return {fwd,rev,again}
 })
 out.scrub={}
 for(const t of Object.keys(scrub.fwd))out.scrub[t]={fwd_eq_rev:scrub.fwd[t]===scrub.rev[t],fwd_eq_again:scrub.fwd[t]===scrub.again[t]}
 await p.context().close()
 // ---- D: fresh page, different devicePixelRatio: the export must not depend on the display
 p=await boot(browser,{dsf:2})
 const D=await exportFilm(p);out.runs.D_dsf2=D
 out.A1_vs_D_dsf2=cmp(A1.hashes,D.hashes)
 await p.context().close()
 // ---- E: fresh page, export immediately (cold fonts / cold shaders), against the warm hashes
 p=await boot(browser)
 const E=await exportFilm(p);out.runs.E_cold=E
 out.A1_vs_E_fresh=cmp(A1.hashes,E.hashes)
 await p.context().close()
 await browser.close()
 for(const k of Object.keys(out.runs))out.runs[k].hashes=out.runs[k].hashes.length+' hashes; first='+out.runs[k].hashes[0]+' mid='+out.runs[k].hashes[Math.floor(out.runs[k].hashes.length/2)]
 const f=process.argv[2]||'docs/reviews/006/determinism-result.json'
 fs.writeFileSync(f,JSON.stringify(out,null,1));console.log(JSON.stringify(out,null,1))
})().catch(e=>{console.error(e);process.exit(1)})

module.exports={boot,exportFilm,cmp,hook}
