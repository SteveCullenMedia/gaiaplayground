// Sky from another world (task 064). Part 1 (Node): geometry, magnitudes, star reprojection, the Solar System scene and
// the link format. Part 2 (headless Chromium, SwiftShader; skipped without Playwright): every way in, URL, reload, close.
// Nothing printed here is a device measurement.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{spawn}=require('node:child_process');
const read=n=>fs.readFileSync(path.join(__dirname,'../dist',n),'utf8'),A=require('../dist/explorer/astro.js');
const D=Math.PI/180,dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],len=a=>Math.hypot(...a);
const near=(a,b,e,m)=>assert.ok(Math.abs(a-b)<=e,(m||'')+' '+a+' vs '+b);
const ctx={Astronomy:A,location:{search:''},Date,Math,Number,String,Object,Array,Float32Array,Int16Array,Map,Set,URLSearchParams,performance,console,setTimeout,Promise};
ctx.window=ctx;vm.createContext(ctx);
vm.runInContext(read('explorer/sol.js')+';'+read('explorer/sky-from.js'),ctx);
const {Sol,SkyFrom:S}=ctx;

// Frames: the system basis is orthonormal and its z axis points away from us (the Sun is at -z from any host).
const host=[2.376,6.429,-10.415],axes=S.basis(host);
for(let i=0;i<3;i++)for(let j=0;j<3;j++)near(dot(axes[i],axes[j]),i===j?1:0,1e-12,'basis');
near(dot(axes[2],host)/len(host),1,1e-12,'z away from the Sun');
near(len(S.toLocal(axes,S.toWorld(axes,[1,2,3])).map((v,i)=>v-[1,2,3][i])),0,1e-12,'round trip');
// Horizon: the star stands at the chosen altitude; screen right = look x up; altaz inverts view.
for(const alt of [35,1,-25]){
 const star=[.3,-.8,.52],h=S.horizon(star,[0,0,1],alt*D);
 near(S.altaz(h,star)[1]/D,alt,1e-9,'star altitude');
 const v=S.view(h,70*D,20*D),[az,a]=S.altaz(h,v.f);near(az/D,70,1e-9,'az');near(a/D,20,1e-9,'alt');
 for(const k of [dot(v.f,v.r),dot(v.f,v.u),dot(v.r,v.u)])near(k,0,1e-12,'camera orthogonal');
 const c=[v.f[1]*v.u[2]-v.f[2]*v.u[1],v.f[2]*v.u[0]-v.f[0]*v.u[2],v.f[0]*v.u[1]-v.f[1]*v.u[0]];near(len(c.map((x,i)=>x-v.r[i])),0,1e-12,'right = f x u');
 near(dot(S.view(h,0,0).r,h.east),1,1e-12,'facing north, east is to the right')
}
// Sizes and brightness. The Sun from 1 au: 0.533 deg, 1x flux, m_bol -26.832 (IAU 2015 B2).
const RS=695700/149597870.7;
near(S.angle(RS,1)/D,.533,.001,'Sun diameter');near(S.luminosity(1,5772),1,1e-12);near(S.flux(1,1),1,1e-12);near(S.bolometric(1),-26.832,1e-12);
near(S.moved(10,10,100),15,1e-12,'ten times farther is 5 magnitudes fainter');
near(S.solar([10,0,0]).m,S.SUN_MV,1e-12,'absolute magnitude at 10 pc');assert.deepEqual(Array.from(S.solar([10,0,0]).d),[-1,-0,-0]);
near(S.litFraction([1,0,0],[0,0,0],[0,0,0]),1,1e-12,'full');near(S.litFraction([1,0,0],[0,0,0],[2,0,0]),0,1e-12,'new');near(S.litFraction([1,0,0],[0,0,0],[1,1,0]),.5,1e-12,'half');
// Field: a star seen from twice as far is 1.5 magnitudes fainter; the host is left out; Gaia copies of HYG stars are dropped.
const page=list=>{const v=new Float32Array(7*list.length),s=new Int16Array(14*list.length);list.forEach((p,i)=>{v.set(p.p,i*7);s[i*14+10]=p.g*1000;s[i*14+11]=600});return {v,s,n:list.length}};
const hyg=[{p:[10,0,0],mag:4,color:.6,name:'Near'},{p:[0,20,0],mag:2,color:0,name:'Host'}];
const got=S.field([-10,0,0],{hyg,pages:[page([{p:[10,0,0],g:4},{p:[0,0,30],g:5},{p:[0,20,0],g:2}])],visual:null},[0,20,0]);
assert.equal(got.stars.length,2,'host and duplicate removed');assert.equal(got.gaia,1);
const n=got.stars.find(x=>x.name==='Near');near(n.m,4+5*Math.log10(2),1e-6,'moved magnitude');near(dot(n.d,[1,0,0]),1,1e-9,'direction');
for(const x of got.stars)near(len(x.d),1,1e-6,'unit direction');
// Solar System scene: from Europa, Jupiter spans about 12 deg and the Sun about 0.1 deg; from Earth 0.53 deg.
Sol.epoch=Date.parse('2026-12-26T00:00:00Z');
const model=Sol.model(),europa=S.solScene(model,'europa',Sol.epoch),earth=S.solScene(model,'earth',Sol.epoch);
const jup=europa.worlds.find(w=>w.name==='Jupiter');
near(jup.size/D,12.2,.3,'Jupiter from Europa');near(europa.primary.size/D,.1,.01,'Sun from Europa');near(earth.primary.size/D,.54,.01,'Sun from Earth');
near(europa.primary.flux,1/europa.primary.dist**2,1e-9);near(earth.primary.V,-26.74,.04,'Sun V from Earth');
assert.ok(earth.worlds.some(w=>w.name==='Moon'),'Earth has its Moon');assert.ok(!earth.worlds.some(w=>w.name==='Io'),'no other planet moons');
for(const w of europa.worlds){near(len(w.dir),1,1e-9);assert.ok(w.lit>=0&&w.lit<=1)}
// Where you stand is a latitude and longitude on the body's IAU frame.
const h=S.horizon(europa.primary.dir,europa.hint,35*D),where=S.place(europa,h);assert.ok(Math.abs(where.lat)<=90&&Math.abs(where.lon)<=180);
assert.equal(S.resolveSol('Europa'),'europa');assert.equal(S.resolveSol('earth'),'earth');assert.equal(S.resolveSol('TRAPPIST-1 e'),null);

// Links: from= is its own route, above system/space; the writer keeps the address it sits on and restores it.
const url={location:{search:'?space=TRAPPIST-1+e',pathname:'/explorer/',hash:''},history:{state:null,replaceState(s,t,u){url.location.search=u.slice(u.indexOf('?')<0?u.length:u.indexOf('?'))}},URLSearchParams,Number,String,Array,Object,Math};
url.window=url;vm.createContext(url);vm.runInContext(require('./url-module.cjs').source+';this.U=ExplorerURL',url);
const U=url.U;
const r=U.read('?from=Europa&look=12,-3,40&stand=night&ground=0&at=1798300000000&system=WASP-12');
assert.equal(r.kind,'skyfrom');assert.equal(r.name,'Europa');assert.deepEqual([r.az,r.alt,r.fov,r.stand,r.ground,r.at],[12,-3,40,'night',false,1798300000000]);
assert.deepEqual((o=>[o.az,o.alt,o.fov,o.stand,o.ground,o.at])(U.read('?from=Europa')),[null,null,null,'day',true,null]);
U.sky({world:'TRAPPIST-1 e',az:1,alt:2,fov:70,stand:'dusk',ground:true,at:9855.123456});
assert.equal(U.read(url.location.search).name,'TRAPPIST-1 e');assert.equal(U.read(url.location.search).at,9855.12346);
U.sync({kind:'sky'});assert.ok(url.location.search.startsWith('?from='),'the view underneath cannot overwrite the open sky');
U.sky(null);assert.equal(url.location.search,'?space=TRAPPIST-1+e','closing puts the address back');
// Film shots (task 075): a look is valid only with sane numbers; a Sol film carries its own.
const good={type:'sky',at:9855.5,az:null,alt:null,fov:70,stand:'day',ground:true};
assert.ok(S.validShot(good));assert.ok(S.validShot({...good,az:-180,alt:19.25}));
for(const bad of [{at:NaN},{fov:999},{alt:90},{stand:'noon'},{ground:1},{type:'sweep'}])assert.ok(!S.validShot({...good,...bad}),JSON.stringify(bad));
const solFilm={sol:{kind:'body',body:'europa',at:Sol.epoch,sky:{...good,type:undefined,at:undefined,world:'Europa'}}};
assert.ok(S.has(solFilm));assert.equal(S.shotAt(solFilm,.5).at,Sol.epoch);assert.ok(!S.has({sol:{kind:'body',body:'europa',at:Sol.epoch}}));
assert.ok(!S.has({sol:{...solFilm.sol,sky:{...solFilm.sol.sky,world:'Vulcan'}}}));
console.log('OK · sky-from geometry, reprojection, Solar System scene, links and film shots');

// Part 2: the app.
let chromium;try{({chromium}=require('playwright'))}catch{console.log('SKIP: sky-from browser checks (playwright not available)')}
async function browserChecks(){
 const port=8798,srv=spawn('python3',['-m','http.server',String(port),'--bind','127.0.0.1','--directory',path.join(__dirname,'../dist')],{stdio:'ignore'});
 let browser;
 try{
  await new Promise(r=>setTimeout(r,800));
  try{browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})}catch{console.log('SKIP: sky-from browser checks (no browser)');return}
  const base='http://127.0.0.1:'+port+'/explorer/';
  const p=await browser.newPage({viewport:{width:1366,height:1024}}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  // The dialog's close event, which restores the address, is delivered just after close().
  const closed=()=>p.waitForFunction('!SkyFrom.isOpen&&!SkyFrom.state',null,{timeout:30000});
  const opened=()=>p.waitForFunction('window.SkyFrom&&SkyFrom.isOpen',null,{timeout:60000});
  const state=()=>p.evaluate(()=>{const s=SkyFrom.state;return {title:s.title,az:s.az,alt:s.alt,fov:s.fov,stand:s.stand,ground:s.ground,days:s.days,ms:s.ms,stars:s.field.stars.length,sun:s.sunMark?.m}});
  // A link opens it; reload restores the same look and date.
  await p.goto(base+'?from=TRAPPIST-1+e');await opened();
  const first=await state();assert.equal(first.title,'TRAPPIST-1 e');assert.ok(first.stars>3000,'star field '+first.stars);near(first.sun,5.31,.05,'Sun from TRAPPIST-1');
  await p.keyboard.press('ArrowRight');await p.keyboard.press('ArrowUp');await p.keyboard.press('-');await p.waitForTimeout(500);
  const moved=await state();assert.ok(moved.az!==first.az&&moved.alt!==first.alt&&moved.fov>first.fov,'keyboard looks and zooms');
  const link=await p.evaluate(()=>location.search);assert.ok(link.startsWith('?from=TRAPPIST-1+e'),link);
  await p.reload();await opened();const again=await state();
  near(again.az,moved.az,.001,'az');near(again.alt,moved.alt,.001,'alt');near(again.fov,moved.fov,.02,'fov');near(again.days,moved.days,1e-4,'date');
  // Time, ground and stand controls.
  await p.click('#skyFrom button[aria-label="Later"]');assert.ok((await state()).days>again.days);
  await p.click('#skyFrom >> text="Night"');assert.equal((await state()).stand,'night');
  await p.click('#skyFrom >> text="Ground"');assert.equal((await state()).ground,false);
  // Escape closes and the address goes back to the view beneath.
  await p.keyboard.press('Escape');await closed();
  assert.ok(!(await p.evaluate(()=>location.search)).includes('from='),'address restored');
  // Systems card and back.
  await p.goto(base+'?system=TRAPPIST-1&body=TRAPPIST-1+e');
  await p.waitForSelector('#sysSky',{state:'attached',timeout:60000});
  const before=await p.evaluate(()=>location.search);
  await p.evaluate(()=>document.getElementById('sysSky').click());await opened();assert.equal((await state()).title,'TRAPPIST-1 e');
  await p.click('#skyFrom button[aria-label="Close the sky view"]');await closed();
  assert.equal(await p.evaluate(()=>location.search),before,'same Systems link after closing');
  // Space HUD: same planet and date; Space is untouched underneath.
  await p.goto(base+'?space=TRAPPIST-1+e');
  await p.waitForSelector('#sfFromSpace',{state:'visible',timeout:60000});await p.waitForTimeout(3000);
  const space=await p.evaluate(()=>SpaceFlight.save());
  await p.click('#sfFromSpace');await opened();
  const fromSpace=await state();assert.equal(fromSpace.title,space.planet);near(fromSpace.days,space.days,Math.abs(space.days)*1e-3+5,'same date');
  await p.keyboard.press('Escape');await closed();const kept=await p.evaluate(()=>SpaceFlight.save());
  assert.equal(kept.planet,space.planet);assert.equal(kept.distance,space.distance,'Space camera kept');
  // Search result action, a Solar System moon and the film handoff.
  await p.click('#xSearch');await p.fill('#xTerm','Europa');await p.locator('#xHits button',{hasText:/^Sky from here$/}).first().click();await opened();
  assert.equal((await state()).title,'Europa');assert.ok(await p.locator('#skyFrom button',{hasText:/^Film$/}).isVisible(),'Solar System skies film too');
  await p.keyboard.press('Escape');
  await films(browser,base,errors);
  // Phone: every control reachable and at least 44 px.
  const q=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});q.on('pageerror',e=>errors.push(e.message));
  await q.goto(base+'?from=Europa&at=1798300000000');await q.waitForFunction('window.SkyFrom&&SkyFrom.isOpen',null,{timeout:60000});
  const small=await q.evaluate(()=>[...document.querySelectorAll('#skyFrom button')].filter(b=>b.offsetParent).filter(b=>{const r=b.getBoundingClientRect();return r.height<43.5||r.width<43.5}).map(b=>b.textContent));
  assert.deepEqual(small,[],'touch targets');
  const off=await q.evaluate(()=>[...document.querySelectorAll('#sfFoot .sfRow:not(:first-child) button')].filter(b=>b.offsetParent).filter(b=>{const r=b.getBoundingClientRect();return r.left<0||r.right>innerWidth}).map(b=>b.textContent));
  assert.deepEqual(off,[],'controls on screen');
  // A world that does not exist says so and opens nothing.
  await q.goto(base+'?from=Vulcan');await q.waitForTimeout(3000);assert.equal(await q.evaluate(()=>SkyFrom.isOpen),false);
  assert.deepEqual(errors,[],'page errors');
  console.log('OK · sky-from in the app: link, reload, keyboard, Systems, Space, search, Studio, phone')
 }finally{await browser?.close();srv.kill()}
}
 // Task 075: Studio films of a sky. Same saved body, time and look; preview, playback and export agree.
async function films(browser,base,errors){
 const p=await browser.newPage({viewport:{width:1366,height:1024}});p.on('pageerror',e=>errors.push('film '+e.message));
 // Studio's own export with a recording encoder: one hash per encoded frame.
 await p.addInitScript(()=>{window.__h=[];window.VideoEncoder=class{static async isConfigSupported(c){return {supported:true,config:c}}
  constructor(o){this.o=o;this.state='unconfigured';this.encodeQueueSize=0;this.c=document.createElement('canvas')}configure(){this.state='configured'}
  encode(f){window.__size=f.displayWidth+'x'+f.displayHeight;const c=this.c;c.width=320;c.height=180;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(f,0,0,320,180);const d=x.getImageData(0,0,320,180).data;let h=2166136261;for(let i=0;i<d.length;i++)h=Math.imul(h^d[i],16777619);window.__h.push(h>>>0);
   this.o.output({type:'key',timestamp:f.timestamp,byteLength:8,copyTo(){}},{decoderConfig:{description:new Uint8Array([1,2,3])}})}async flush(){}close(){this.state='closed'}}});
 const ready=()=>p.waitForFunction('document.body.dataset.scene==="studio"&&cinema.active&&SkyFrom.has(cinema.project(false))&&SkyFrom.isSettled(cinema.project(false))&&!previewStars&&requested===tier',null,{timeout:120000});
 const fromSky=async world=>{
  await p.goto(base+'?from='+world);await p.waitForFunction('window.SkyFrom&&SkyFrom.isOpen',null,{timeout:120000});
  await p.keyboard.press('ArrowRight');
  const look=await p.evaluate(()=>{const s=SkyFrom.state;return {az:((s.az*180/Math.PI)%360+540)%360-180,alt:s.alt*180/Math.PI,fov:s.fov,at:s.sol?s.ms:s.days}});
  await p.click('#skyFrom >> text="Film"');await ready();assert.ok(!(await p.evaluate(()=>SkyFrom.isOpen)));
  return look
 };
 // Frames drawn directly: the order and the screen's Sol.epoch do not matter.
 const frames=(ts,titles=true)=>p.evaluate(([ts,titles])=>{
  const film=cinema.project(false),cv=document.createElement('canvas');cv.width=960;cv.height=540;const g=cv.getContext('2d',{willReadFrequently:true}),words=[];
  const fill=g.fillText.bind(g);g.fillText=(t,...a)=>{words.push(String(t));fill(t,...a)};
  const out=ts.map(t=>{g.setTransform(.75,0,0,.75,0,0);SkyFrom.render(g,1280,720,film,t,titles,10);const d=new Uint32Array(g.getImageData(0,0,960,540).data.buffer);let h=2166136261;for(let i=0;i<d.length;i++)h=Math.imul(h^d[i],16777619);return h>>>0});
  return {out,words:words.join(' | ')}
 },[ts,titles]);
 const repeats=async()=>{
  const one=await frames([.05,.5,.9]),two=await frames([.9,.5,.05]);
  assert.deepEqual(two.out.reverse(),one.out,'same frames in any order');assert.equal(new Set(one.out).size,3,'the push-in moves');
  assert.match(one.words,/Illustration: ground and horizon/);assert.match(one.words,/Gaia DR4.*HYG 4\.1/);assert.match(one.words,/Derived directions and sizes/);
  const bare=await frames([.5],false);
  assert.match(bare.words,/Illustration: ground and horizon/,'label stays with Titles off');assert.match(bare.words,/Gaia DR4/,'credits stay');assert.doesNotMatch(bare.words,/Derived directions and sizes/)
 };
 const exported=async(pixels='1')=>{
  await p.evaluate(()=>{window.__h=[];const s=document.getElementById('csDuration');s.value=6;s.dispatchEvent(new Event('change'));document.getElementById('csOutput').click()});
  await p.waitForFunction(()=>!document.getElementById('csRender').disabled,null,{timeout:120000});
  await p.evaluate(v=>{document.getElementById('csRate').value='30';document.getElementById('csPixels').value=v;document.getElementById('csRate').onchange()},pixels);
  await p.waitForFunction(()=>!document.getElementById('csRender').disabled,null,{timeout:120000});
  await p.evaluate(()=>document.getElementById('csRender').click());
  await p.waitForFunction(()=>!document.getElementById('csResult').hidden&&/MB/.test(document.getElementById('csSize').textContent)||document.getElementById('csError').textContent,null,{timeout:240000});
  const r=await p.evaluate(()=>({h:window.__h,e:document.getElementById('csError').textContent}));await p.evaluate(()=>document.getElementById('csClose').click());
  assert.equal(r.e,'');assert.equal(r.h.length,180);return r.h
 };
 // Task 071's formats on a sky film: the other sizes, the GIF loop and the share card.
 const click=id=>p.evaluate(id=>document.getElementById(id).click(),id),size=()=>p.evaluate(()=>window.__size);
 const made=async button=>{
  await click('csOutput');await p.waitForFunction(()=>!document.getElementById('csRender').disabled,null,{timeout:120000});await click(button);
  await p.waitForFunction(()=>!document.getElementById('csResult').hidden||document.getElementById('csError').textContent,null,{timeout:240000,polling:300});
  const r=await p.evaluate(async()=>{
   const e=document.getElementById('csError').textContent;if(e)return {e};
   const b=new Uint8Array(await (await fetch(document.getElementById('csDownload').href)).arrayBuffer());
   let h=2166136261;for(const x of b)h=Math.imul(h^x,16777619);
   const png=b[1]===80,n=i=>(b[i]<<24|b[i+1]<<16|b[i+2]<<8|b[i+3]);
   return {e:'',hash:h>>>0,size:png?n(16)+'x'+n(20):(b[6]|b[7]<<8)+'x'+(b[8]|b[9]<<8)}
  });
  await click('csClose');assert.equal(r.e,'',button);return r
 };
 const formats=async uhd=>{
  await click('csFeed');await ready();
  await exported('1.5');assert.equal(await size(),'1080x1350','4:5 at 1080p');
  for(const [button,want] of [['csGif','432x540'],['csCard','1080x1350']]){
   const a=await made(button),b=await made(button);assert.equal(a.size,want,button);assert.equal(a.hash,b.hash,button+' repeats byte for byte')
  }
  await click('csWide');await ready();
  if(uhd){await exported('3');assert.equal(await size(),'3840x2160','4K')}
 };
 // A planet of another star: a route film whose shot is the sky.
 const look=await fromSky('TRAPPIST-1+e');
 const film=await p.evaluate(()=>cinema.project(false));
 assert.equal(film.name,'Sky from TRAPPIST-1 e');assert.deepEqual(film.route,['TRAPPIST-1']);assert.deepEqual(film.featured,['TRAPPIST-1 e']);
 const shot=film.shots[0];assert.equal(shot.type,'sky');near(shot.az,look.az,.001);near(shot.alt,look.alt,.001);near(shot.fov,look.fov,.001);near(shot.at,look.at,1e-9);
 // Studio's saved-project check accepts it (and still rejects a broken shot).
 assert.ok(await p.evaluate(()=>FlightDirector.validate(cinema.project(false))&&Journeys.protect(Explorer.snapshot())));
 assert.ok(!(await p.evaluate(()=>{const f=cinema.project(false);f.shots[0].fov=999;return FlightDirector.validate(f)})));
 await repeats();
 const first=await exported();await p.evaluate(()=>{const s=document.getElementById('csSeek');s.value=7777;s.dispatchEvent(new Event('input'))});
 assert.deepEqual(await exported(),first,'two exports give identical frames');
 // The shot list: switch away and back, the sky shot is a choice at a route stop.
 const types=await p.evaluate(()=>{const s=document.getElementById('csShot'),set=v=>{s.value=v;s.dispatchEvent(new Event('change'));return cinema.project(false).shots[0]};return [set('sweep'),set('sky')]});
 assert.equal(types[0].type,'sweep');assert.equal(types[1].type,'sky');near(types[1].at,look.at,1e-9,'kept date');
 // The card describes the sky, not the planet or the system.
 const card=await p.evaluate(()=>ShareCard.facts(cinema.project(false),{hypothesis:[]},{t:.5,tall:false,years:0,stars:1,eye:1}));
 assert.equal(card.title,'Sky from TRAPPIST-1 e');assert.ok(card.rows.some(r=>r.kind==='derived'&&/in the sky/.test(r.name)&&/wide/.test(r.value)),JSON.stringify(card.rows));
 await formats(true);
 // A Solar System moon: the film date is the shot's time.
 const moon=await fromSky('Europa');
 const sol=await p.evaluate(()=>cinema.project(false).sol);
 assert.equal(sol.sky.world,'Europa');near(sol.sky.az,moon.az,.001);assert.ok(Math.abs(sol.at-moon.at)<=6e4,'date to the minute');
 await repeats();
 const before=await frames([.5]);
 await p.evaluate(()=>{const d=document.getElementById('csSolDate');d.value='2027-03-01T00:00';d.dispatchEvent(new Event('change'))});
 await ready();assert.notDeepEqual((await frames([.5])).out,before.out,'another date, another sky');
 assert.equal(await p.evaluate(()=>ShareCard.facts(cinema.project(false),{hypothesis:[]},{t:.5,tall:false,years:0,stars:1,eye:1}).title),'Sky from Europa');
 await formats(false);
 await p.close();
 console.log('OK · sky films: saved look and date, frames repeat, two identical exports (180 frames), shot list, Solar System sky, 4:5, 4K, GIF and share card')
}
// A star catalog that cannot load must settle the film (Play would otherwise wait and retry for ever).
async function offline(){
 ctx.visibility={bright:null,loadBright:()=>Promise.reject(Error('offline (expected in this test)'))};ctx.Tours={ready:()=>Promise.resolve()};
 assert.ok(!S.isSettled(solFilm));await S.filmReady(solFilm);assert.ok(S.isSettled(solFilm),'settles without the catalog');
 delete ctx.visibility;delete ctx.Tours;
 console.log('OK · sky film settles when the star catalog cannot load')
}
module.exports=offline().then(()=>chromium?browserChecks():null);
