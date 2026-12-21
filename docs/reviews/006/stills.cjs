// Review 006: capture representative frames (preview canvas, 1280x720, downscaled to 960 wide) to inspect on-picture provenance.
const {chromium}=require('playwright'),fs=require('fs')
const {boot}=require('./determinism.cjs')
const shots=[
 ['film0-open',async p=>{},.12],
 ['film3-redshift',async p=>{await p.evaluate(()=>document.getElementById('csFilms').children[3].click())},.7],
 ['doc-tess',async p=>{await p.evaluate(async()=>{await cinema.documentary('GJ 436 b',1650);await new Promise(r=>setTimeout(r,800))})},.85],
 ['doc-model',async p=>{await p.evaluate(async()=>{await cinema.documentary('TRAPPIST-1 b');await new Promise(r=>setTimeout(r,500))})},.85],
 ['star-flyby',async p=>{await p.evaluate(async()=>{let cut;for(const key of [1,2,3]){cut=await FlightStory.create({catalog:'hyg',key}).catch(()=>null);if(cut)break}cinema.openProject(cut);await new Promise(r=>setTimeout(r,400))})},.6],
 ['route-stop2',async p=>{await p.evaluate(async()=>{await cinema.route(['GJ 436','TRAPPIST-1']);await new Promise(r=>setTimeout(r,800))})},.75],
 ['director-star',async p=>{await p.evaluate(async()=>{document.getElementById('csShowcase').click();await new Promise(r=>setTimeout(r,2500))})},.12]
]
;(async()=>{
 const browser=await chromium.launch(),p=await boot(browser)
 for(const [name,setup,t] of shots){
  await setup(p)
  const b64=await p.evaluate(async t=>{
   const s=document.getElementById('csSeek');s.value=Math.round(t*10000);s.oninput({target:s});cinema.tick(performance.now());cinema.tick(performance.now())
   const o=document.createElement('canvas');o.width=960;o.height=Math.round(960*cv.height/cv.width);const g=o.getContext('2d');g.fillStyle='#02050d';g.fillRect(0,0,o.width,o.height);if(buffer.parentNode===cv.parentNode&&buffer.width)g.drawImage(buffer,0,0,o.width,o.height);g.drawImage(cv,0,0,o.width,o.height)
   return o.toDataURL('image/jpeg',.82).split(',')[1]},t)
  fs.writeFileSync('docs/reviews/006/'+name+'.jpg',Buffer.from(b64,'base64'))
 }
 await browser.close()
})()
