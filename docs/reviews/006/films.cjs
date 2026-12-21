// Review 006: determinism across film types (Cinema keys, modeled/TESS documentary, star flyby, route + director shots).
// Each case is exported twice with a perturbation in between (scrub, 2x speed, degraded quality); hashes must match.
const {chromium}=require('playwright'),fs=require('fs')
const {boot,exportFilm,cmp}=require('./determinism.cjs')
const cases={
 'cinema-1-hosts':async p=>{await p.evaluate(async()=>{document.getElementById('csFilms').children[1].click();await new Promise(r=>setTimeout(r,2500))})},
 'cinema-2-trails':async p=>{await p.evaluate(async()=>{document.getElementById('csFilms').children[2].click();await new Promise(r=>setTimeout(r,1500))})},
 'cinema-4-pale-blue':async p=>{await p.evaluate(async()=>{document.getElementById('csFilms').children[4].click();await new Promise(r=>setTimeout(r,500))})},
 'doc-model':async p=>{await p.evaluate(async()=>{await cinema.documentary('TRAPPIST-1 b');await new Promise(r=>setTimeout(r,400))})},
 'doc-tess':async p=>{await p.evaluate(async()=>{await cinema.documentary('GJ 436 b',1650);await new Promise(r=>setTimeout(r,800))})},
 'star-flyby':async p=>{await p.evaluate(async()=>{
   let cut=null;for(const key of [1,2,3,4,5,100,500]){cut=await FlightStory.create({catalog:'hyg',key}).catch(()=>null);if(cut)break}
   if(!cut)throw Error('no flyby');cinema.openProject(cut);await new Promise(r=>setTimeout(r,400))})},
 'route':async p=>{await p.evaluate(async()=>{await cinema.route(['GJ 436','TRAPPIST-1','55 Cnc']);await new Promise(r=>setTimeout(r,800))})},
 'director-showcase':async p=>{await p.evaluate(async()=>{document.getElementById('csShowcase').click();await new Promise(r=>setTimeout(r,2500))})}
}
;(async()=>{
 const only=process.argv[2]&&process.argv[2]!=='all'?process.argv[2]:null,out={}
 const browser=await chromium.launch()
 for(const [name,setup] of Object.entries(cases)){
  if(only&&only!==name)continue
  const p=await boot(browser)
  const r={}
  try{
   await setup(p)
   r.title=await p.evaluate(()=>document.getElementById('csName').textContent+' | '+film.name+' | route='+(film.route||'-'))
   const mx=name==='director-showcase'?{mix:false}:{};const a=await exportFilm(p,mx);const b=await exportFilm(p,mx)
   await p.evaluate(()=>{quality=.72;detailFraction=.1;fastDraw=true;document.getElementById('csSpeed').value='2';const s=document.getElementById('csSeek');s.value=9000;s.oninput({target:s})})
   const c=await exportFilm(p,mx)
   r.err=[a.err,b.err,c.err].filter(Boolean);r.frames=[a,b,c].map(x=>x.hashes.length)
   r.a_vs_b=cmp(a.hashes,b.hashes);r.a_vs_perturbed=cmp(a.hashes,c.hashes)
   // distinct hashes: a frozen/blank film would make equality trivial
   r.distinctFrames=new Set(a.hashes).size
   r.sizeMB=+(a.size/1e6).toFixed(1)
  }catch(e){r.exception=String(e).slice(0,300)}
  out[name]=r;console.log(name,JSON.stringify(r))
  await p.context().close()
 }
 await browser.close()
 fs.writeFileSync(process.argv[3]||'docs/reviews/006/films-result.json',JSON.stringify(out,null,1))
})()
