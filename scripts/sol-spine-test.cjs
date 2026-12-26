// Task 037 · Sol in the target chip and the Research/Studio Inspector. Driven in Playwright Chromium (software
// WebGL: correctness and DOM, not device speed; no real iPad or Safari). Skips cleanly without a browser.
// Inspector values are compared with what Sol and SolMaps return in the same page, never with typed numbers.
// Set SPINE_SHOTS=<dir> to write screenshots.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=process.env.UX_ROOT||path.join(__dirname,'..','dist');

// No browser needed: every body's card facts can be read. Moons without mean elements (the Moon and the Galilean
// moons) once threw a TypeError here, which left their Systems card empty.
{
 const ctx=require('node:vm').createContext({console,URLSearchParams,location:{search:''}});ctx.window=ctx;
 for(const f of ['astro.js','sol.js'])require('node:vm').runInContext(fs.readFileSync(path.join(root,'explorer',f),'utf8'),ctx);
 const Sol=ctx.Sol,m=Sol.model(),bodies=[m.star,...m.planets,...m.moons];
 for(const id of Object.keys(Sol.MOON))assert.ok(bodies.some(b=>b.id===id),'model lists '+id);
 for(const p of bodies){
  let rows;assert.doesNotThrow(()=>{rows=Sol.facts(p,0)},'Sol.facts('+p.name+')');
  const labels=Array.from(rows,r=>r[0]);assert.ok(labels.length>=4,p.name+' has facts');
  for(const [k,v] of rows)assert.ok(!/undefined|NaN/.test(k+v),p.name+' '+k+': '+v);
  if(p.moon)assert.ok(labels.includes('Orbits'),p.name+' says what it orbits')
 }
}

let chromium;
try{({chromium}=require('playwright'))}catch{console.log('sol-spine: skipped (playwright not installed)');return}
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.webmanifest':'application/manifest+json','.bin':'application/octet-stream'};
const server=http.createServer((req,res)=>{
 let p=decodeURIComponent(new URL(req.url,'http://x').pathname);if(p.endsWith('/'))p+='index.html';
 const f=path.join(root,p);if(!f.startsWith(root)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){res.writeHead(404);res.end();return}
 res.writeHead(200,{'content-type':types[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res)
});
const shots=process.env.SPINE_SHOTS;

// Runs in the page: every fact Sol returns for the body must be a row of the card, and each shipped map layer's
// credit must be shown. `dated` rows depend on the instant, so they are only compared for the same Systems date.
const audit=async([name,days,selector])=>{
 const card=document.querySelector(selector);
 const rows=[...card.querySelectorAll('.hp-row')].map(r=>[r.querySelector('.hp-k').textContent,r.querySelector('.hp-v b')?.textContent||'',[...r.querySelectorAll('.hp-badge')].map(b=>b.textContent)]);
 const p=(m=>[m.star,...m.planets,...m.moons])(Sol.model()).find(b=>b.name===name);
 const facts=Sol.facts(p,days??(Date.now()-Sol.epoch)/864e5).filter(([k])=>k&&k!=='Surface'&&k!=='Map credit');
 await SolMaps.ready();
 const missing=[];
 for(const [k,v] of facts){
  if(days==null&&['Distance now','Axial tilt','Tilt to the ecliptic','Disk centre from Earth','Spin pole (IAU 2015)'].includes(k))continue;
  if(!rows.some(r=>r[0]===k&&r[1]===v))missing.push(k+' = '+v)
 }
 // Titan ships only an infrared map that nothing draws (task 047): no credit is due for it.
 const credits=p.star||p.approx&&!SolMaps.has(p.id)?[]:SolMaps.layers(p.id).map(l=>SolMaps.credit(p.id,l));
 return {missing,credits,facts:facts.length,untagged:rows.filter(r=>!r[2].length).map(r=>r[0]),
  badges:[...new Set(rows.flatMap(r=>r[2]))],text:card.textContent}
};

(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const origin='http://127.0.0.1:'+server.address().port,base=origin+'/explorer/';
 let browser;
 try{browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']})}
 catch(e){console.log('sol-spine: skipped (no Chromium: '+e.message.split('\n')[0]+')');server.close();return}
 const errors=[];
 try{
  const ctx=await browser.newContext({viewport:{width:1366,height:1024},deviceScaleFactor:1});
  const p=await ctx.newPage();p.setDefaultTimeout(60000);
  p.on('pageerror',e=>errors.push(e.message));
  const shot=async n=>{if(shots){fs.mkdirSync(shots,{recursive:true});await p.screenshot({path:path.join(shots,n)})}};
  const chip=()=>p.evaluate(()=>{const c=document.getElementById('xChip');return c.hidden?'':document.getElementById('xTargetText').textContent});
  const chipIs=async(text,where)=>{
   try{await p.waitForFunction(t=>{const c=document.getElementById('xChip');return !c.hidden&&document.getElementById('xTargetText').textContent===t},text,{timeout:30000})}
   catch{assert.equal(await chip(),text,where)}
  };
  const stays=async(text,where)=>{await p.waitForTimeout(2600);assert.equal(await chip(),text,where+' (after two capture ticks)')};
  const research=()=>p.frames().find(f=>f!==p.mainFrame()&&f.url().includes('/research/'));
  const solView=async body=>{
   await p.waitForFunction(b=>{const w=document.querySelector('#bench iframe')?.contentWindow;return w?.activeTarget?.()?.sol&&w.document.querySelector('#solResearch h1')?.textContent===b},body+' · Solar System');
   return research()
  };
  const openCard=async()=>{await p.click('#xTarget');await p.waitForSelector('#targetInspector[open] .sol-card')};
  const closeCard=()=>p.evaluate(()=>document.getElementById('targetInspector').close());
  const days=()=>p.evaluate(()=>observatory.snapshot().days);
  const pick=name=>p.evaluate(n=>[...document.querySelectorAll('#sysBodies button')].find(b=>b.title===n).click(),name);

  // 1 · Systems: opening the Solar System and picking bodies names them in the chip.
  await p.goto(base+'?system=Solar%20System',{waitUntil:'domcontentloaded'});
  await chipIs('Earth · Solar System','opening the Solar System (Earth is the selected body)');
  const held=await days();await p.waitForTimeout(600);
  assert.equal(await days(),held,'the Solar System opens paused on today');
  for(const n of ['Sun','Mars','Io','Earth']){await pick(n);await chipIs(n+' · Solar System','selecting '+n)}
  await shot('systems.png');

  // 2 · The chip's card: Sol's values, tags, per-layer credits and honest captions, for every body.
  await openCard();
  await p.waitForFunction(()=>document.querySelector('#targetInspector .sol-surface .hp-credit'));
  let r=await p.evaluate(audit,['Earth',await days(),'#targetInspector .sol-card']);
  assert.deepEqual(r.missing,[],'Earth card equals Sol.facts');assert.ok(r.facts>=10);
  assert.deepEqual(r.untagged,[],'every Earth row is tagged');
  assert.deepEqual(r.badges.sort(),['Derived','Measured']);
  assert.equal(r.credits.length,5);for(const c of r.credits)assert.ok(r.text.includes(c),'Earth credit: '+c);
  assert.match(r.text,/DERIVED from one real day, not today/);
  await shot('card-earth.png');
  await closeCard();
  const CAPTIONS={Sun:/sunspot number above does not set them/,Titan:/orange haze hides the ground/,Mimas:/ENHANCED colour/,Iapetus:/dark leading and bright trailing sides are real/,Mercury:/Colour enhanced/,Venus:/radar of the ground below the clouds, not visible light/,Moon:/Spacecraft mosaic/,Mars:/Processed Viking colour/,Jupiter:/December 2000/,
   Saturn:/one day in 2011.*filled with smooth tone/,Uranus:/19 Oct 2026, not today/,Neptune:/31 Aug 2026, not today/,Charon:/26\.1 % of the globe was never imaged/,Triton:/33\.2 % of the globe was never imaged/,Pluto:/not what an eye would see/,Io:/Volcanism/,Europa:/Monochrome/,Ganymede:/Monochrome/,Callisto:/Monochrome/};
  const names=await p.evaluate(()=>(m=>[m.star,...m.planets,...m.moons])(Sol.model()).map(b=>b.name));
  for(const name of names){
   await p.evaluate(n=>TargetInspector.open(n),name);
   await p.waitForFunction(()=>{const s=document.querySelector('#targetInspector .sol-surface');return s&&s.children.length&&!/Loading/.test(s.textContent)});
   r=await p.evaluate(audit,[name,null,'#targetInspector .sol-card']);
   assert.deepEqual(r.missing,[],name+' card equals Sol.facts');
   assert.deepEqual(r.untagged,[],name+': every row is tagged');
   for(const c of r.credits)assert.ok(r.text.includes(c),name+' credit: '+c);
   if(CAPTIONS[name])assert.match(r.text,CAPTIONS[name],name+' caption');
   if(name==='Titan')assert.equal(r.credits.length,0,name+' has no map credit');
   if(name==='Mimas')assert.equal(r.credits.length,1,name+' shows its map credit')
  }
  // Task 047: once a moon's map is drawn its Systems caption says so; Titan stays an illustration of its haze.
  const captions=await p.evaluate(async()=>{const out={};for(const id of ['mimas','enceladus','tethys','dione','rhea','iapetus','titan']){Sol.want(id,200);await Sol.ready(id);out[id]=Sol.caption({id})}return out});
  for(const [id,text] of Object.entries(captions)){
   assert.match(text,/mean-element approximation/,id);
   if(id==='titan'){assert.match(text,/no surface map/);continue}
   assert.match(text,/Surface: spacecraft map \(Cassini\), enhanced colour/,id);assert.doesNotMatch(text,/procedural illustration/,id)
  }
  // Task 060: Titan's infrared view is off by default, toggles from the Systems card and says what it is.
  const ir=await p.evaluate(async()=>{Sol.infrared=true;Sol.want('titan',200);await Sol.ready('titan');const on={caption:Sol.caption({id:'titan'}),kind:Sol.surface('titan').kind};Sol.infrared=false;return {on,off:Sol.surface('titan').kind}});
  assert.match(ir.on.caption,/INFRARED map \(938 nm/);assert.equal(ir.on.kind,'map');assert.equal(ir.off,'illustration');
  const outer=await p.evaluate(async()=>{const out={};for(const id of ['pluto','uranus','neptune','charon','triton']){Sol.want(id,200);await Sol.ready(id);out[id]=Sol.caption({id})}return out});
  assert.match(outer.pluto,/July 2015.*21\.5 % was never imaged/);assert.match(outer.uranus,/Hubble telescope map.*19 Oct 2026.*48\.9 % was never imaged/);
  assert.match(outer.neptune,/Hubble telescope map.*31 Aug 2026.*14\.6 % was never imaged/);assert.match(outer.charon,/monochrome.*26\.1 %/);assert.match(outer.triton,/Voyager 2.*33\.2 %/);
  await p.evaluate(()=>TargetInspector.open('Solar System'));
  const overview=await p.evaluate(()=>document.querySelector('#targetInspector .sol-card').textContent);
  assert.match(overview,/8 planets/);assert.match(overview,/IAU WGCCRE 2015/);assert.match(overview,/Titan.*Mean-element approximation, not an ephemeris/);
  await closeCard();

  // 3 · Research: the same chip, the card, and plain statements about the tools that do not apply.
  await p.click('#researchLink');
  let f=await solView('Earth');
  await chipIs('Earth · Solar System','Research');await stays('Earth · Solar System','Research');
  await f.waitForSelector('#solResearch .sol-surface .hp-credit');
  r=await f.evaluate(audit,['Earth',null,'#solResearch .sol-card']);
  assert.deepEqual(r.missing,[],'Research card equals Sol.facts');for(const c of r.credits)assert.ok(r.text.includes(c));
  const panel=await f.evaluate(()=>({text:document.querySelector('#solResearch').innerText,
   hidden:['#workspace','main>aside'].map(s=>getComputedStyle(document.querySelector(s)).display)}));
  assert.deepEqual(panel.hidden,['none','none'],'no planner, chart or fit is shown for Sol');
  for(const re of [/Transit planner/,/transit fit/,/Radial velocity/,/Gaia astrometry of the host/,/Not applicable/,/one real day/])assert.match(panel.text,re);
  await shot('research.png');
  await p.reload({waitUntil:'domcontentloaded'});
  f=await solView('Earth');await chipIs('Earth · Solar System','Research after reload');await stays('Earth · Solar System','Research after reload');

  // 4 · Studio: from the Research notice the tab opens the film of the same body (task 039), and the chip stays.
  const film=async name=>{await p.waitForFunction(n=>document.querySelector('#studio:not([hidden]) #csName')?.textContent===n,name);};
  await p.click('#studioTab');
  await film('Earth · Close-up');
  await chipIs('Earth · Solar System','Studio');await stays('Earth · Solar System','Studio');
  await openCard();
  r=await p.evaluate(audit,['Earth',null,'#targetInspector .sol-card']);
  assert.deepEqual(r.missing,[],'Studio card equals Sol.facts');
  await closeCard();await shot('studio.png');
  await p.reload({waitUntil:'domcontentloaded'});
  await film('Earth · Close-up');
  await chipIs('Earth · Solar System','Studio after reload');await stays('Earth · Solar System','Studio after reload');
  await p.click('#researchLink');await solView('Earth');await chipIs('Earth · Solar System','Studio -> Research');
  await p.click('#studioTab');await film('Earth · Close-up');await chipIs('Earth · Solar System','Research -> Studio');

  // 5 · Back to Explore; another body's film from Systems; then a reload of the Systems URL.
  await p.click('#exploreTab');await p.waitForSelector('#observatory:not([hidden])');
  await chipIs('Earth · Solar System','Studio -> Explore');
  await pick('Mars');await chipIs('Mars · Solar System','Mars');
  await p.click('#studioTab');await p.click('#handoffActions button:has-text("Film Mars")');
  await film('Mars · Close-up');await chipIs('Mars · Solar System','Film Mars');
  await p.click('#exploreTab');await p.waitForSelector('#observatory:not([hidden])');
  await p.waitForFunction(()=>/body=Mars/.test(location.search));
  await p.reload({waitUntil:'domcontentloaded'});
  await chipIs('Mars · Solar System','Systems after reload');await stays('Mars · Solar System','Systems after reload');

  // 6 · Clear is one tap and stays cleared; another body of the same Solar System does not bring it back.
  await p.click('#xTargetClear');assert.equal(await chip(),'');
  await p.waitForTimeout(2600);assert.equal(await chip(),'','stays cleared');
  await p.click('#studioTab');await film('Mars · Close-up');
  await p.waitForTimeout(2600);assert.equal(await chip(),'','opening Studio does not bring a cleared Sol chip back');

  // 7 · Space has no star to select for Sol and says nothing is missing; the body in view names the chip.
  await ctx.close();
  const two=await browser.newContext({viewport:{width:834,height:1112}});
  const q=await two.newPage();q.setDefaultTimeout(60000);q.on('pageerror',e=>errors.push(e.message));
  const chip2=t=>q.waitForFunction(x=>!document.getElementById('xChip').hidden&&document.getElementById('xTargetText').textContent===x,t);
  await q.goto(base+'?scene=systems&system=Solar+System&body=Io',{waitUntil:'domcontentloaded'});
  await chip2('Io · Solar System');
  await q.evaluate(()=>{window.said=[];const n=note;note=t=>{said.push(t);n(t)}});
  await q.evaluate(()=>Explorer.go('space'));
  await q.waitForTimeout(2600);
  assert.ok(!(await q.evaluate(()=>said.join(' '))).includes('unavailable'),'no false "star unavailable" note');
  await chip2('Io · Solar System');
  await q.evaluate(()=>SolSpace.open('Saturn'));await chip2('Saturn · Solar System');

  // 8 · From the Sol notice to the planner: its own pick leaves the chip alone (task 053). Tapping a result is the
  // user's choice: the chip follows and nothing asks first.
  await q.evaluate(()=>Explorer.go('systems',null,{host:'Saturn'}));await chip2('Saturn · Solar System');
  await q.click('#researchLink');
  await q.waitForFunction(()=>document.querySelector('#bench iframe')?.contentWindow?.activeTarget?.()?.sol);
  const g=q.frames().find(x=>x.url().includes('/research/'));
  await g.click('#solResearch nav button');
  await q.waitForFunction(()=>{const t=document.querySelector('#bench iframe')?.contentWindow?.activeTarget?.();return t&&!t.sol});
  await q.waitForTimeout(2600);await chip2('Saturn · Solar System');
  await q.frames().find(x=>x!==q.mainFrame()&&x.url().includes('/research/')&&!x.url().includes('sol=')).click('#results button[aria-current="false"]');
  await q.waitForFunction(()=>!/Solar System/.test(document.getElementById('xTargetText').textContent));
  await q.click('#exploreTab');
  await q.evaluate(()=>Explorer.go('systems',null,{host:'HD 189733 b'}));await chip2('HD 189733 b · K-type host, 64 ly');

  // 9 · Over another target's film: the Sol notice offers that film or one of the Sol body; resuming the other
  // film hands the chip to it, as for any target.
  await q.click('#studioTab');
  await q.waitForFunction(()=>/HD 189733 b/.test(document.querySelector('#studio:not([hidden]) #csName')?.textContent||''));
  await q.click('#exploreTab');await q.evaluate(()=>Explorer.go('systems',null,{host:'Saturn'}));await chip2('Saturn · Solar System');
  await q.click('#researchLink');await q.click('#handoffActions button:has-text("Solar System: Saturn")');
  await q.waitForFunction(()=>document.querySelector('#bench iframe')?.contentWindow?.activeTarget?.()?.sol);
  await q.click('#studioTab');
  await q.waitForSelector('#handoff[open]');
  const offered=await q.evaluate(()=>[...document.querySelectorAll('#handoffActions button')].map(b=>b.textContent));
  assert.equal(offered.length,2);assert.match(offered[0],/^Resume .*HD 189733 b/);assert.equal(offered[1],'Film Saturn');
  await q.click('#handoffActions button:has-text("Resume")');
  await q.waitForSelector('#studio:not([hidden])');await chip2('HD 189733 b · K-type host, 64 ly');
  await two.close();
  assert.deepEqual(errors.filter(e=>!/GPU stall|WebGL/i.test(e)),[],'page errors');
  console.log('sol-spine: Sol chip (Systems, Research, Studio, reload, URL, clear), card values equal Sol and SolMaps, captions and not-applicable notices verified (headless Chromium, software GL)')
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exit(1)});
