// Acceptance checks for the 011 UX quick fixes, driven in Playwright Chromium (software WebGL:
// these verify layout and behaviour, not device speed). Skips cleanly without a browser.
// Set UX_SHOTS=<dir> to also write the 1366x1024 review screenshots.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
let chromium;
try{({chromium}=require('playwright'))}catch{console.log('ux-quick: skipped (playwright not installed)');return}
const root=process.env.UX_ROOT||path.join(__dirname,'..','dist');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.webmanifest':'application/manifest+json','.ttf':'font/ttf','.bin':'application/octet-stream'};
const server=http.createServer((req,res)=>{
 let p=decodeURIComponent(new URL(req.url,'http://x').pathname);if(p.endsWith('/'))p+='index.html';
 const f=path.join(root,p);if(!f.startsWith(root)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){res.writeHead(404);res.end();return}
 res.writeHead(200,{'content-type':types[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res)
});
const shots=process.env.UX_SHOTS;
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+server.address().port+'/explorer/';
 let browser;
 try{browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']})}
 catch(e){console.log('ux-quick: skipped (no Chromium: '+e.message.split('\n')[0]+')');server.close();return}
 const errors=[];
 async function open(url,size={width:1366,height:1024}){
  const ctx=await browser.newContext({viewport:size,deviceScaleFactor:1});
  const page=await ctx.newPage();page.setDefaultTimeout(45000);
  page.on('pageerror',e=>errors.push(e.message));
  // The first-visit guide (task 072, scripts/first-visit-test.cjs) is already seen: this checks the card behind it.
  await ctx.addInitScript(()=>localStorage.setItem('gx.guide.seen','1'));
  await page.goto(base+url,{waitUntil:'domcontentloaded'});
  return page
 }
 const shot=async(page,name,opts={})=>{if(shots){fs.mkdirSync(shots,{recursive:true});await page.screenshot({path:path.join(shots,name),...opts})}};
 try{
  // 7 · first-run card: one plain sentence, dismiss inside the card.
  {
   const p=await open('');await p.waitForSelector('#begin:not([hidden]) #skip');
   const r=await p.evaluate(()=>{
    const b=document.getElementById('begin').getBoundingClientRect(),s=document.getElementById('skip').getBoundingClientRect();
    const words=[...document.getElementById('begin').childNodes].flatMap(n=>n.nodeType===1&&n.tagName==='P'?[n.textContent.trim().split(/\s+/).length]:[]);
    return {inside:s.left>=b.left-.5&&s.right<=b.right+.5&&s.top>=b.top-.5&&s.bottom<=b.bottom+.5,words:Math.max(0,...words),w:s.width,h:s.height}
   });
   assert.ok(r.inside,'#skip lies inside #begin');assert.ok(r.words>=8,'#begin has a sentence of 8+ words');assert.ok(r.w>=44&&r.h>=44,'#skip keeps a 44 px target');
   await shot(p,'after-7-first-run.png');
   // 9 · seek slider hit area.
   const seek=await p.evaluate(()=>{const e=document.getElementById('seek').getBoundingClientRect();return e.height});
   assert.ok(seek>=44,'#seek hit height '+seek);
   // 8 · search hint and provenance.
   await p.click('#xSearch');await p.fill('#xTerm','HD 189733');await p.waitForSelector('#xHits .hit');
   let tip=await p.evaluate(()=>({hidden:document.getElementById('searchTip').hidden||getComputedStyle(document.getElementById('searchTip')).display==='none',actions:!!document.querySelector('#xHits .choices:not([hidden])')}));
   assert.ok(tip.actions,'exact match shows its actions');assert.ok(tip.hidden,'hint hidden while actions are visible');
   const text=await p.evaluate(()=>document.getElementById('drawer').innerText);
   assert.ok(!/\(archive\)/.test(text),'no "(archive)" in results');
   assert.equal((text.match(/NASA Exoplanet Archive/g)||[]).length,1,'provenance said once');
   await p.fill('#xTerm','HD 1897');await p.waitForSelector('#xHits .hit');
   tip=await p.evaluate(()=>({shown:!document.getElementById('searchTip').hidden&&getComputedStyle(document.getElementById('searchTip')).display!=='none',actions:!!document.querySelector('#xHits .choices:not([hidden])')}));
   if(!tip.actions)assert.ok(tip.shown,'hint visible when no action row is');
   await p.context().close();
  }
  // 5 + 9 · units in "Inspect a body", both iPad orientations; sysSeek hit area.
  for(const [size,name] of [[{width:1366,height:1024},'landscape'],[{width:1024,height:1366},'portrait']]){
   const p=await open('?scene=systems',size);await p.waitForSelector('.ob-fact b .ob-sym');
   await p.evaluate(()=>document.querySelector('.ob-fact b .ob-sym').scrollIntoView({block:'center'}));
   const r=await p.evaluate(()=>{
    const out=[];
    for(const sym of document.querySelectorAll('.ob-fact b .ob-sym')){
     const b=sym.parentElement,sr=sym.getBoundingClientRect(),prev=sym.previousSibling,range=document.createRange();
     range.selectNodeContents(prev);const pr=range.getBoundingClientRect(),br=b.getBoundingClientRect();
     const stack=document.elementsFromPoint(sr.left+sr.width/2,sr.top+sr.height/2),hit=stack.slice(0,Math.max(0,stack.indexOf(sym)));
     out.push({sym:sym.textContent,gap:sr.left-pr.right,font:parseFloat(getComputedStyle(sym).fontSize),clipped:b.scrollWidth>b.clientWidth+1,cover:hit.map(e=>e.id||e.tagName)})
    }
    return {out,seek:document.getElementById('sysSeek').getBoundingClientRect().height}
   });
   assert.ok(r.out.length>=2,name+': earth/sun symbols present');
   for(const o of r.out){assert.ok(o.gap>=-.5,name+' '+o.sym+' overlaps the unit letter ('+o.gap+')');assert.ok(o.font>=12,name+' symbol size');assert.ok(!o.clipped,name+' value clipped');assert.deepEqual(o.cover,[],name+' covered by '+o.cover)}
   assert.ok(r.seek>=44,name+' sysSeek hit height '+r.seek);
   if(name==='landscape')await shot(p,'after-5-units.png',{clip:{x:1000,y:124,width:366,height:900}});
   await p.context().close()
  }
  // 1 + 2 + 9 · Studio: one-tap save, target-first Films, text floor.
  {
   const p=await open('?scene=studio');await p.waitForSelector('#csName:not(:empty)');
   const name=await p.evaluate(()=>document.getElementById('csName').textContent.trim());
   await p.click('#xStudio');
   await p.waitForFunction(n=>document.getElementById('xShelf').textContent.includes(n),name,{timeout:1000});
   await p.waitForFunction(()=>!document.getElementById('xToast').hidden,null,{timeout:1000});
   assert.ok(await p.evaluate(()=>!document.querySelector('dialog[open]')),'save does not open the Library drawer');
   await p.waitForFunction(()=>document.getElementById('xSaved').dataset.state==='saved',null,{timeout:2000});
   assert.ok((await p.textContent('#xSaved')).includes(name),'header shows the saved name');
   await shot(p,'after-1-saved.png');
   await p.evaluate(()=>{const s=document.getElementById('csDuration');s.selectedIndex=(s.selectedIndex+1)%s.options.length;s.dispatchEvent(new Event('change',{bubbles:true}))});
   await p.waitForFunction(()=>document.getElementById('xSaved').dataset.state==='dirty',null,{timeout:3000});
   const small=await p.evaluate(()=>[...document.querySelectorAll('#studio *,#deck *')].filter(el=>{
    if(el.closest('[hidden]'))return false;const cs=getComputedStyle(el),r=el.getBoundingClientRect();if(cs.display==='none'||cs.visibility==='hidden'||r.width<1||r.height<1)return false;
    return [...el.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())&&parseFloat(cs.fontSize)<12}).map(el=>(el.id||el.className)+':'+getComputedStyle(el).fontSize));
   assert.deepEqual(small,[],'text below 12 px: '+small);
   // Target carried in: its own film leads and is primary; generic tours collapse.
   await p.evaluate(()=>Explorer.go('studio',null,{subject:'HD 189733 b',tour:['HD 189733']}));
   await p.waitForFunction(()=>document.getElementById('csStory').textContent==='Film HD 189733 b',null,{timeout:20000});
   const lead=await p.evaluate(()=>{
    const first=[...document.querySelectorAll('#csPlanetPane button')].find(b=>b.offsetParent&&!b.hidden);
    return {first:first?.textContent,id:first?.id,more:document.getElementById('moreFilms').open,trip:document.getElementById('newTrip').offsetParent!==null,y:first.getBoundingClientRect().top}
   });
   assert.match(lead.first,/HD 189733 b/);assert.equal(lead.id,'csStory');assert.equal(lead.more,false,'generic tours collapsed');assert.equal(lead.trip,false,'generic tours are under Guided, not on the Planet tab');
   await shot(p,'after-2-target-first.png');
   await p.context().close()
  }
  assert.deepEqual(errors.filter(e=>!/GPU stall|WebGL/i.test(e)),[],'page errors');
  console.log('ux-quick: first-run card, search hint, units, slider hit areas, one-tap save and target-first Studio verified (headless Chromium, software GL)')
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exit(1)});
