// Review 006: Studio project persistence probes (real Explorer in headless Chromium).
const {chromium}=require('playwright'),fs=require('fs')
const {boot}=require('./determinism.cjs')
;(async()=>{
 const browser=await chromium.launch(),out={}
 let p=await boot(browser)
 // 1. Undo coverage: is a duration / format change a separate undo step?
 out.undo=await p.evaluate(async()=>{
  const q=id=>document.getElementById(id),sleep=ms=>new Promise(r=>setTimeout(r,ms))
  cinema.pause();q('csFrom').click();await sleep(50)
  const base=cinema.project(false),res={afterBuild:{name:base.name,duration:base.duration,portrait:base.portrait,keys:base.keys.length}}
  const d=q('csDuration');d.value='10';d.onchange({target:d});q('csTall').click()
  const edited=cinema.project(false);res.afterEdit={duration:edited.duration,portrait:edited.portrait}
  q('csUndo').click();await sleep(50)
  const u=cinema.project(false);res.afterOneUndo={name:u.name,duration:u.duration,portrait:u.portrait,keys:u.keys.length,id:u.id}
  return res})
 // 2. Route film edits: where do they live? (film.id -3 is not written to the single cut slot)
 await p.evaluate(async()=>{await cinema.route(['GJ 436','TRAPPIST-1']);await new Promise(r=>setTimeout(r,600));const t=document.getElementById('csTransition');t.value='cut';t.onchange()})
 out.routeAfterEdit=await p.evaluate(()=>{const j=cinema.project(false);return {id:j.id,transition:j.transition,route:j.route,slotBytes:(localStorage.getItem('gaia.explorer.cut.1')||'').length,slotHasRoute:/"route"/.test(localStorage.getItem('gaia.explorer.cut.1')||'')}})
 await p.reload({waitUntil:'load'});await p.waitForTimeout(4000)
 out.routeAfterReload=await p.evaluate(()=>{if(!cinema.active)return {studioActive:false};const j=cinema.project(false);return {studioActive:true,id:j.id,name:j.name,route:j.route,transition:j.transition}})
 // 3. size limits and format gate
 out.limits=await p.evaluate(async()=>{
  const keys=Array.from({length:60},(_,i)=>({t:i/59,yaw:i*7.123456789,pitch:10.123456789,distance:12.123456789,x:1.123456789012,y:2.123456789012,z:3.123456789012,fov:50,bank:0,year:0}))
  const proj={id:-1,name:'x',caption:'',info:'',keys,duration:20,portrait:false,square:false,titles:true,color:0,light:1,size:1,hosts:false,trails:false,playhead:0}
  const view={kind:'studio',project:proj,tier:0,title:'x'}
  const link=location.origin+'/explorer/#journey='+Journeys.encode(view)
  const json=JSON.stringify({format:'gaia-explorer-1',view})
  let v2,future;try{Journeys.parse(JSON.stringify({format:'gaia-explorer-2',view}));v2='accepted'}catch(e){v2='rejected whole file'}
  try{Journeys.parse(JSON.stringify({format:'gaia-explorer-1',view:{...view,project:{...proj,future:{a:1}}}}));future='unknown field accepted and silently kept'}catch{future='rejected'}
  let nan;try{Journeys.validate({...view,project:{...proj,duration:12}});nan='accepted'}catch{nan='rejected: duration not in preset list'}
  let noV;try{Journeys.parse(JSON.stringify({view}));noV='accepted'}catch{noV='rejected'}
  return {linkChars60Keys:link.length,jsonChars:json.length,linkLimit:16000,v2,future,duration12:nan,noVersion:noV}
 })
 await browser.close()
 fs.writeFileSync('docs/reviews/006/persistence-result.json',JSON.stringify(out,null,1));console.log(JSON.stringify(out,null,1))
})().catch(e=>{console.error(e);process.exit(1)})
