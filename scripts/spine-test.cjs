// Task 027 · one target spine, one vocabulary. Driven in Playwright Chromium (software WebGL: correctness
// and layout, not device speed; no real iPad or Safari). Skips cleanly without a browser.
// Acceptance test = docs/reviews/005-ux.md section 6A: search "HD 189733" -> System -> Research -> Studio;
// the target chip reads the same in all three, the first Films item and primary button name the planet,
// one tap on Save project lands in the Library, and the same holds after a reload.
// Set SPINE_SHOTS=<dir> to write screenshots.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
let chromium;
try{({chromium}=require('playwright'))}catch{console.log('spine: skipped (playwright not installed)');return}
const root=process.env.UX_ROOT||path.join(__dirname,'..','dist');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.webmanifest':'application/manifest+json','.bin':'application/octet-stream'};
const server=http.createServer((req,res)=>{
 let p=decodeURIComponent(new URL(req.url,'http://x').pathname);if(p.endsWith('/'))p+='index.html';
 const f=path.join(root,p);if(!f.startsWith(root)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){res.writeHead(404);res.end();return}
 res.writeHead(200,{'content-type':types[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res)
});
const shots=process.env.SPINE_SHOTS;
// Synonyms the review retired. Each intent has one verb: Look (Explore), Observe (Research), Film (Studio).
const BANNED=[/make (a |model )?film/i,/film flyby/i,/build planet film/i,/cinematic studio/i,/watch a transit/i,/explore transit/i,/transit planet/i,/make a flyby/i,/view transit\b/i];
const labels=()=>[...document.querySelectorAll('button,a.button,[role=tab],summary,input,select')].flatMap(e=>[e.matches('input,select')?'':e.textContent,e.getAttribute('title'),e.getAttribute('aria-label')]).map(t=>(t||'').replace(/\s+/g,' ').trim()).filter(Boolean);
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+server.address().port+'/explorer/';
 let browser;
 try{browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']})}
 catch(e){console.log('spine: skipped (no Chromium: '+e.message.split('\n')[0]+')');server.close();return}
 const errors=[];
 try{
  const ctx=await browser.newContext({viewport:{width:1366,height:1024},deviceScaleFactor:1});
  const p=await ctx.newPage();p.setDefaultTimeout(60000);
  p.on('pageerror',e=>errors.push(e.message));
  const shot=async name=>{if(shots){fs.mkdirSync(shots,{recursive:true});await p.screenshot({path:path.join(shots,name)})}};
  const chip=()=>p.evaluate(()=>{const c=document.getElementById('xChip'),t=document.getElementById('xTarget');return c.hidden||!t.offsetParent?'':t.textContent.trim()});
  const visibleChip=async()=>{await p.waitForFunction(()=>{const c=document.getElementById('xChip');return !c.hidden&&c.offsetParent&&document.getElementById('xTarget').textContent.trim()},null,{timeout:30000});return chip()};
  const lint=async name=>{
   const all=[...await p.evaluate(labels)];
   for(const f of p.frames())if(f!==p.mainFrame())all.push(...await f.evaluate(labels).catch(()=>[]));
   for(const t of all)for(const re of BANNED)assert.ok(!re.test(t),name+': retired wording "'+t+'" ('+re+')')
  };
  // The Studio checks, run once from a fresh Studio view and once after the reload.
  const studioChecks=async(label)=>{
   await p.waitForFunction(()=>document.getElementById('csStory').textContent==='Film HD 189733 b',null,{timeout:45000});
   const r=await p.evaluate(()=>{
    const pane=document.getElementById('csPlanetPane'),tabs=[...document.querySelectorAll('#csFilmTabs button')];
    const first=[...pane.querySelectorAll('button')].find(b=>b.offsetParent&&!b.hidden);
    const scroll=document.getElementById('csScroll');
    return {first:first?.textContent,id:first?.id,primary:getComputedStyle(document.getElementById('csStory')).fontWeight,
     tabs:tabs.map(b=>b.textContent+':'+b.classList.contains('active')),pane:!pane.hidden,guided:document.getElementById('csGuidedPane').hidden,mine:document.getElementById('csMinePane').hidden,
     sh:scroll.scrollHeight,ch:scroll.clientHeight}
   });
   assert.match(r.first,/HD 189733 b/,label+': first Films item names the planet');assert.equal(r.id,'csStory');
   assert.deepEqual(r.tabs,['Planet:true','Guided:false','Mine:false'],label+': Planet tab is the default');
   assert.ok(r.pane&&r.guided&&r.mine,label+': only the Planet pane is open');
   assert.ok(r.sh<=1.3*r.ch,label+': Films panel scrollHeight '+r.sh+' <= 1.3 x '+r.ch)
  };
  // 1 · Explore: search, pick the star's System.
  await p.goto(base,{waitUntil:'domcontentloaded'});await p.waitForSelector('#xSearch');
  assert.equal(await chip(),'','no chip before a target exists');
  await p.click('#xSearch');await p.fill('#xTerm','HD 189733');await p.waitForSelector('#xHits .hit');
  await p.click('#xHits .hit:first-child .choices button:has-text("System")');
  const explore=await visibleChip();
  assert.match(explore,/^HD 189733 b · K-type host, 64 ly$/,'chip text in Explore: '+explore);
  await p.waitForSelector('#observatory:not([hidden])');
  await lint('explore');
  const label=await p.getAttribute('#xTarget','aria-label');assert.match(label,/Open its card/);
  await shot('explore.png');
  // The same planet's labels use the Look / Observe / Film verbs.
  const verbs=await p.evaluate(()=>({eye:document.getElementById('sysEye').textContent,research:document.getElementById('researchObject').textContent,film:document.getElementById('filmObject').textContent}));
  assert.match(verbs.eye,/^Look at the transit view$/);assert.match(verbs.research,/^Observe\b/);assert.match(verbs.film,/^Film\b/);
  // Tapping the chip opens the target's card.
  await p.click('#xTarget');await p.waitForSelector('dialog[open]');
  assert.ok(/HD 189733 b/.test(await p.evaluate(()=>document.querySelector('dialog[open]').innerText)),'chip opens the planet card');
  await p.keyboard.press('Escape');await p.waitForFunction(()=>!document.querySelector('dialog[open]'));
  // 2 · Research.
  await p.click('#researchLink');
  await p.waitForSelector('#bench:not([hidden]) iframe');
  await p.waitForFunction(()=>document.querySelector('#bench iframe')?.contentWindow?.activeTarget?.()?.planet==='HD 189733 b',null,{timeout:45000});
  const research=await visibleChip();assert.equal(research,explore,'chip text in Research');
  await lint('research');await shot('research.png');
  const rlabels=await p.frames().find(f=>f!==p.mainFrame()).evaluate(()=>({visit:document.getElementById('visit').textContent,film:document.getElementById('makeFilm').textContent}));
  assert.match(rlabels.visit,/^Look at the transit view$/);assert.match(rlabels.film,/^Film\b/);
  // 3 · Studio.
  await p.click('#studioTab');
  await p.waitForSelector('#studio:not([hidden]) #csName:not(:empty)');
  const studio=await visibleChip();assert.equal(studio,explore,'chip text in Studio');
  await studioChecks('studio');await lint('studio');await shot('studio.png');
  const name=await p.evaluate(()=>document.getElementById('csName').textContent.trim());
  // 4 · One tap saves into the Library.
  await p.click('#xStudio');
  await p.waitForFunction(n=>document.getElementById('xShelf').textContent.includes(n),name,{timeout:2000});
  assert.ok(await p.evaluate(()=>!document.querySelector('dialog[open]')),'save does not open the drawer');
  // Mine and Guided tabs reveal their own content.
  await p.click('#csMineTab');assert.ok(await p.evaluate(()=>!document.getElementById('csMinePane').hidden&&document.getElementById('csPlanetPane').hidden));
  await p.click('#csGuidedTab');assert.ok(await p.evaluate(()=>!document.getElementById('csGuidedPane').hidden&&!!document.getElementById('csShowcase').offsetParent));
  await p.click('#csPlanetTab');
  // 5 · Same after a reload.
  await p.reload({waitUntil:'domcontentloaded'});
  await p.waitForSelector('#studio:not([hidden]) #csName:not(:empty)');
  assert.equal(await visibleChip(),explore,'chip text in Studio after reload');
  await studioChecks('studio after reload');
  await p.click('#exploreTab');await p.waitForSelector('#observatory:not([hidden]),#ui:not([hidden])');
  // 6 · Clear is one tap and stays cleared.
  await p.click('#xTargetClear');
  assert.equal(await chip(),'','clear hides the chip');
  await p.waitForTimeout(1500);assert.equal(await chip(),'','chip stays cleared while the same star is open');
  // 7 · A link restores the target through ExplorerURL.
  await p.goto(base+'?scene=systems&system=HD+189733&body=HD+189733+b',{waitUntil:'domcontentloaded'});
  assert.match(await visibleChip(),/^HD 189733 b · K-type host, 64 ly$/,'chip follows an address-bar link');
  await ctx.close();
  assert.deepEqual(errors.filter(e=>!/GPU stall|WebGL/i.test(e)),[],'page errors');
  console.log('spine: target chip (Explore, Research, Studio, reload, clear, link), one-tap save, Films tabs and vocabulary lint verified (headless Chromium, software GL)')
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exit(1)});
