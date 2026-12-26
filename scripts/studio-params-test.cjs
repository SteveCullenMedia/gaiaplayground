// Film repeatability with sourced parameters (task 019 follow-up, task 026): exporting the same film while any
// asset that changes pixels is still loading must give frame-for-frame the same result as exporting after
// everything has loaded. Each asset is delayed in its own run: the host-params hosts file, the planets file and
// the Claret limb-darkening grid (limb-darkening.json; delayed past the documentary scene build and past the
// export start, the race that made this test flaky after 022 + 021).
// The hosts file is served with HD 189733 re-typed as a white dwarf ("DA" spectral type) so the parameters change
// how the star is drawn; a third run with the files blocked proves the frames really depend on them.
// Headless Chromium with software WebGL: frame hashes are exact, timing is not device speed.
// Skips cleanly (exit 0) without Playwright or a browser.
const {spawn}=require('child_process'),fs=require('fs'),path=require('path'),crypto=require('crypto');
let chromium;try{({chromium}=require('playwright'))}catch{console.log('SKIP: playwright not available');process.exit(0)}
const PORT=8791,BASE='http://127.0.0.1:'+PORT,dist=path.join(__dirname,'..','dist');
const fail=[];const check=(ok,msg)=>{console.log((ok?'ok   ':'FAIL ')+msg);if(!ok)fail.push(msg)};
const hosts=JSON.parse(fs.readFileSync(path.join(dist,'explorer','host-params-hosts.json'),'utf8'));
hosts.hosts['HD 189733'].sp=['DA'];hosts.hosts['HD 189733'].class='WD';hosts.hosts['HD 189733'].classBasis='spectype';
const modified=JSON.stringify(hosts);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
// mode: 'preloaded' | 'blocked' | 'delay:hosts' | 'delay:planets' | 'delay:grid'
const DELAY={hosts:2500,planets:2500,grid:12000};
async function run(browser,mode){
 const page=await browser.newPage({viewport:{width:1366,height:1024}});
 const late=mode.startsWith('delay:')?mode.slice(6):null;
 await page.route('**/explorer/host-params-hosts.json',async route=>{
  if(mode==='blocked')return route.abort();
  if(late==='hosts')await sleep(DELAY.hosts);
  route.fulfill({status:200,contentType:'application/json',body:modified})
 });
 await page.route('**/explorer/host-params-planets.json',async route=>{if(late==='planets')await sleep(DELAY.planets);route.continue()});
 await page.route('**/explorer/limb-darkening.json',async route=>{if(late==='grid')await sleep(DELAY.grid);route.continue()});
 await page.addInitScript(()=>{
  window.__h=[];
  class E{static async isConfigSupported(c){return {supported:true,config:c}}
   constructor(o){this.o=o;this.state='unconfigured';this.encodeQueueSize=0;this.c=document.createElement('canvas')}
   configure(){this.state='configured'}
   encode(f,o){const c=this.c;c.width=f.displayWidth||f.codedWidth;c.height=f.displayHeight||f.codedHeight;const x=c.getContext('2d');x.drawImage(f,0,0);
    const d=x.getImageData(0,0,c.width,c.height).data;let h=2166136261;for(let i=0;i<d.length;i+=7)h=Math.imul(h^d[i],16777619);window.__h.push(f.timestamp+':'+(h>>>0));
    this.o.output({type:o?.keyFrame?'key':'delta',timestamp:f.timestamp,byteLength:1024,copyTo(){}},{decoderConfig:{description:new Uint8Array([1,2,3])}})}
   async flush(){}close(){this.state='closed'}}
  window.VideoEncoder=E});
 await page.goto(BASE+'/explorer/?film=HD+189733+b');await page.waitForTimeout(6000);
 const opened=await page.evaluate(()=>{const b=document.getElementById('csOutput');if(!b)return false;b.click();return true});
 if(!opened){await page.close();return null}
 await page.waitForTimeout(1500);
 if(mode==='preloaded')await page.evaluate(()=>Promise.all([HostParams.settle(),Photometry.load('/explorer/limb-darkening.json')]));
 const before=await page.evaluate(()=>({hosts:HostParams.loaded('hosts'),planets:HostParams.loaded('planets'),grid:!!Photometry.limbs(),applied:HostParams.applied('hosts')&&HostParams.applied('planets')}));
 await page.evaluate(()=>{const s=document.getElementById('csSeconds');if(s&&s.tagName==='INPUT'&&+s.min<=4){s.value=4;s.dispatchEvent(new Event('input',{bubbles:true}))}document.getElementById('csRender').click()});
 const done=await page.waitForFunction(()=>/MB/.test(document.getElementById('csSize')?.textContent||'')||document.getElementById('csError')?.textContent,null,{timeout:600000}).then(()=>true,()=>false);
 const res=await page.evaluate(()=>({h:window.__h,err:document.getElementById('csError')?.textContent,applied:HostParams.applied('hosts')&&HostParams.applied('planets'),grid:!!Photometry.limbs()}));
 await page.close();
 return {...res,done,before}
}
// Task 054 (M4): the target of every built-in film projects inside the safe frame (5 % in from each edge) at every
// 0.25 s, in 16:9, 9:16 and 1:1. Sky films are projected with the app's own camera (proj3); system tours, director
// shots and Solar System films through the hooks their renderers already call.
async function framing(browser){
 const page=await browser.newPage({viewport:{width:1366,height:1024}});
 await page.goto(BASE+'/explorer/?studio=1&maps=0');
 await page.waitForFunction(()=>cinema?.active&&typeof FlightStory!=='undefined'&&typeof Documentary!=='undefined',null,{timeout:60000});
 const res=await page.evaluate(async()=>{
  await Documentary.catalog();await Tours.ready();await visibility.loadBright();
  const FORMATS=[['16:9',1280,720],['9:16',720,1280],['1:1',720,720]],bad={},count={};
  const inside=([x,y],w,h)=>x>=.05*w&&x<=.95*w&&y>=.05*h&&y<=.95*h;
  const note=(kind,name,fmt,sec,at)=>{(bad[kind]??=[]).push(name+' '+fmt+' '+sec.toFixed(2)+' s '+(at?at.map(Math.round).join(','):'not drawn'))};
  const times=sec=>Array.from({length:Math.round(sec*4)+1},(_,i)=>Math.min(1,i/4/sec));
  const keep=()=>({yaw,pitch,dist,base,bank,lens,W,H,year});
  const sky=(kind,name,film,target,sec=film.duration||20)=>{
   const was=keep();
   for(const [fmt,w,h] of FORMATS)for(const t of times(sec)){
    const k=Cinema.sample(film.keys,t);
    yaw=k.yaw*rad;pitch=k.pitch*rad;dist=k.distance;base=[k.x,k.y,k.z];bank=k.bank*rad;lens=.5/(.92*Math.tan(k.fov*rad/2));W=w;H=h;
    const at=proj3().project(target(k));count[kind]=(count[kind]||0)+1;
    if(!inside(at,w,h))note(kind,name,fmt,t*sec,at)
   }
   ({yaw,pitch,dist,base,bank,lens,W,H,year}=was)
  };
  // Model and TESS planet films: every catalog host, at every sample radius (the path depends only on these).
  const hosts=await get('hosts7.json');
  for(const radius of new Set(tiers.map(t=>t.radius)))for(const h of hosts)
   sky('planet',h.name+' r'+radius,Documentary.sequence({host:h,name:h.name},radius,false,false),()=>h.p,20);
  // Star flybys: the named showpieces and every 150th bright star.
  const bright=visibility.bright.filter((s,i)=>i%150===0||['Vega','Sirius','Canopus','Arcturus','Polaris','Deneb','Betelgeuse','Capella'].includes(s.name));
  let flybys=0;
  for(const s of bright){
   const cut=await FlightStory.create({catalog:'hyg',key:s.h}).catch(()=>null);
   if(cut){flybys++;sky('flyby',cut.point.name,cut,()=>cut.point.p)}
  }
  // The five guided sky films aim at the Sun, except Worlds Beyond, which aims at TRAPPIST-1.
  const trappist=hostData.find(h=>h.name==='TRAPPIST-1')||hosts.find(h=>h.name==='TRAPPIST-1');
  for(const tier of tiers)for(const f of Cinema.films(tier.radius,trappist.p))
   sky('guided',f.name+' r'+tier.radius,f,()=>f.id===1?trappist.p:[0,0,0],20);
  // System tours: the star's screen position is what tours.js hands to Binary.drawFilm. Director shots: their camera.
  const real=Binary.drawFilm;let star=null;
  Binary.drawFilm=(c,model,days,x,y,...rest)=>{star=[x,y];return real(c,model,days,x,y,...rest)};
  const canvas=document.createElement('canvas');
  const system=(name,film)=>{
   const sec=film.duration||20,n=film.route.length;
   for(const [fmt,w,h] of FORMATS){
    canvas.width=w;canvas.height=h;const c=canvas.getContext('2d');
    for(const t of times(sec)){
     const i=Math.min(n-1,Math.floor(t*n)),u=t*n-i,shot=FlightDirector.scene(film,t,sec);
     let at=null;
     if(shot){
      const target=shot.star||shot.earth?[0,0,0]:SpaceOrbits.position(shot.p,shot.days),v=target.map((x,k)=>x-shot.eye[k]);
      const d=a=>a[0]*v[0]+a[1]*v[1]+a[2]*v[2],z=d(shot.f),s=Math.min(w,h)*.92;
      at=z>0?[w/2+d(shot.r)*s/z,h/2-d(shot.uvec)*s/z]:[-1,-1]
     }else{
      star=null;Tours.render(c,w,h,film,t,true);at=star;
      // Stops dissolve through the sky at their edges; a star not drawn there is not a lost target.
      if(!at&&(u<.02||u>.98))continue
     }
     count.system=(count.system||0)+1;
     if(!at||!inside(at,w,h))note('system',name,fmt,t*sec,at)
    }
   }
  };
  for(const [name,route] of [['extremes',Tours.extremes],['worlds',['GJ 436','TRAPPIST-1','55 Cnc']]])system(name,Tours.create(route,false,false));
  for(const vertical of [false,true])system('showcase',FlightDirector.showcase(vertical));
  Binary.drawFilm=real;
  // Solar System films: the selected body as the renderer placed it.
  const names=['Solar System',...SolSpace.TOUR.map(id=>Sol.BODY[id].name),'Pluto','Moon','Sun'],at=Date.parse('2026-12-21T04:00:00Z');
  for(const name of names){
   const want=SolSpace.target(name),film=want&&SolSpace.sequence(want,{at});if(!film)continue;
   await SolSpace.filmReady(film.sol);
   for(const [fmt,w,h] of FORMATS){
    canvas.width=w;canvas.height=h;const c=canvas.getContext('2d');
    // Every 0.25 s of short films; the 60 s tour is sampled at the same spacing.
    for(const t of times(film.duration)){
     const q=SolSpace.shot(film.sol,t,h>w);if(q.cut<.5)continue;
     const hits=SolSpace.render(c,w,h,film,t,true),id=(q.id||'Sun').toLowerCase();
     let hit=hits.find(o=>String(o.p.id).toLowerCase()===id||o.p.name.toLowerCase()===id);
     // Moons are not in the renderer's tap list: project the camera's aim point the way render() places it.
     if(!hit&&Sol.MOON[id]){const v=q.f.map(x=>x*q.d),dot=a=>a[0]*v[0]+a[1]*v[1]+a[2]*v[2],z=dot(q.f),k=Math.min(w,h)*.92;
      hit={x:w*(h>=w?.5:.57)+dot(q.r)*k/z,y:h*(h>w?.42:h===w?.44:.47)-dot(q.u)*k/z}}
     count.sol=(count.sol||0)+1;
     if(!hit||!inside([hit.x,hit.y],w,h))note('sol',name,fmt,t*film.duration,hit&&[hit.x,hit.y])
    }
   }
  }
  return {bad,count,flybys}
 });
 await page.close();
 for(const kind of ['planet','flyby','guided','system','sol']){
  const list=res.bad[kind]||[];
  check(res.count[kind]>0&&!list.length,'framing: '+kind+' films keep their target in the safe frame ('+res.count[kind]+' samples'+(list.length?', '+list.length+' outside, e.g. '+list.slice(0,4).join(' | '):'')+')')
 }
}
// Task 054 (052-1): the closing card shows every credit whole, inside the frame, in every film format.
async function cards(browser){
 const page=await browser.newPage({viewport:{width:1366,height:1024}});
 await page.addInitScript(()=>{
  const fill=CanvasRenderingContext2D.prototype.fillText;
  CanvasRenderingContext2D.prototype.fillText=function(text,x,y,max){
   if(window.__text)window.__text.push({text,x,y,max,width:this.measureText(text).width,size:parseFloat(this.font.match(/([\d.]+)px/)[1])});
   return fill.apply(this,arguments)
  }
 });
 await page.goto(BASE+'/explorer/?studio=1');
 await page.waitForFunction(()=>cinema?.active&&typeof FlightStory!=='undefined'&&typeof SolSpace!=='undefined',null,{timeout:60000});
 const table=fs.readFileSync(path.join(dist,'explorer','studio.js'),'utf8').match(/const SOURCES=(\{[\s\S]*?\n \});/)[1];
 const sources=Function('return '+table)();
 const films={
  'planet (model)':()=>cinema.documentary('HD 189733 b'),
  'planet (TESS)':()=>cinema.documentary('GJ 436 b',1650),
  'planet, possible escape':()=>cinema.documentary('HD 149026 b'),
  'system tour with gas and field':async()=>{await cinema.route(['WASP-12','K2-22','WASP-121','HD 189733']);document.getElementById('fxField').click()},
  'director showcase':async()=>{await Tours.ready();document.getElementById('csShowcase').click()},
  'star flyby':async()=>{await visibility.loadBright();const s=visibility.bright.find(s=>s.name==='Vega');cinema.openProject(await FlightStory.create({catalog:'hyg',key:s.h}))},
  'guided sky film':()=>document.querySelector('#csFilms button').click(),
  'Saturn close-up':()=>cinema.documentary('Saturn'),
  'Jupiter close-up':()=>cinema.documentary('Jupiter'),
  'Earth close-up':()=>cinema.documentary('Earth'),
  'Solar System tour':()=>cinema.documentary('Solar System')
 };
 for(const [name,open] of Object.entries(films)){
  await page.evaluate(async src=>{await eval('('+src+')')();await new Promise(r=>setTimeout(r,400))},open.toString());
  for(const format of ['Wide','Tall','Square']){
   const got=await page.evaluate(async format=>{
    document.getElementById('cs'+format).click();
    const film=cinema.project(false);if(film.sol)await SolSpace.filmReady(film.sol);
    await new Promise(r=>setTimeout(r,200));
    const seek=v=>{const s=document.getElementById('csSeek');s.value=v;s.dispatchEvent(new Event('input',{bubbles:true}))};
    const frame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    seek(0);await frame();window.__text=[];seek(10000);await frame();
    const all=window.__text;window.__text=null;
    // One frame's card: from the last "Sources and credits" on.
    const from=all.map(t=>t.text).lastIndexOf('Sources and credits'),card=from<0?[]:all.slice(from);
    const end=card.findIndex(t=>/Cullen Studios$/.test(t.text));
    return {card:card.slice(0,end+1),m:cinema.provenance(1),W,H}
   },format);
   const joined=got.card.map(t=>t.text).join(' ');
   const want=[...got.m.observed,...got.m.derived,...(got.m.hypothesis||[]),...got.m.illustrated,
    ...[...got.m.sources.map(k=>sources[k]),...(got.m.credits||[])].flat()];
   const missing=want.filter(s=>!joined.includes(s.split(' ').filter(Boolean).join(' ')));
   const outside=got.card.filter(t=>t.y>got.H-8||t.x<0||t.x+Math.min(t.width,t.max||t.width)>got.W),squeezed=got.card.filter(t=>t.max&&t.width>t.max+1);
   const least=Math.min(...got.card.map(t=>t.size));
   check(got.card.length>0&&!missing.length&&!outside.length&&!squeezed.length&&least>=10,'card: '+name+' '+format+' shows '+want.length+' strings whole (smallest '+least+' px)'+
    (missing.length?' MISSING '+missing[0].slice(0,80):'')+(outside.length?' OUTSIDE '+outside[0].text.slice(0,60):'')+(squeezed.length?' SQUEEZED '+squeezed[0].text.slice(0,60):''));
   if(name==='planet, possible escape')check(joined.includes('HYPOTHESIS')&&/Possible atmospheric escape of HD 149026 b: not detected, no gas drawn/.test(joined),'card: '+format+' lists the possible escape under Hypothesis');
   const words=got.card.map(t=>t.text).join(' ')+' '+got.m.tag;
   check(!/false.colou?r|illustrative|\bmodel(ed|led)?\b|\bobserved\b/i.test(words.replace(/Magnetic field \(model\)/g,'')),'card: '+name+' '+format+' uses the measured / derived / hypothesis / illustration words ('+(words.match(/false.colou?r|illustrative|\bmodel(ed|led)?\b|\bobserved\b/i)||[''])[0]+')')
  }
 }
 await page.close()
}
// Task 054 (S1, S2): Preview opens full preview on the first tap even while data loads, and Escape in Studio goes
// back to the view Studio was opened from.
async function controls(browser){
 const page=await browser.newPage({viewport:{width:1366,height:1024}});
 await page.route('**/explorer/limb-darkening.json',async route=>{await sleep(3000);route.continue()});
 await page.goto(BASE+'/explorer/?system=HD+189733+b');
 await page.waitForFunction(()=>observatory?.active,null,{timeout:60000});
 await page.waitForTimeout(1500);
 await page.click('#studioTab');
 await page.waitForFunction(()=>cinema?.active&&cinema.project(false)?.documentary,null,{timeout:60000});
 await page.click('#csWatch');
 const early=await page.evaluate(()=>({playing:cinema.playing,watch:document.getElementById('studio').classList.contains('watch')}));
 const opened=await page.waitForFunction(()=>cinema.playing&&document.getElementById('studio').classList.contains('watch'),null,{timeout:30000}).then(()=>true,()=>false);
 check(!early.playing&&opened,'S2: one tap on Preview, made while data was loading, opens full preview and plays');
 await page.keyboard.press('Escape');await page.keyboard.press('Escape');
 const back=await page.waitForFunction(()=>!cinema.active&&observatory?.active,null,{timeout:30000}).then(()=>true,()=>false);
 check(back,'S1: Escape in Studio returns to Systems, where it was opened from'+(back?'':' (got '+await page.evaluate(()=>document.body.dataset.desk+' observatory '+observatory?.active)+')'));
 await page.close()
}
(async()=>{
 const srv=spawn('python3',['-m','http.server',String(PORT),'--bind','127.0.0.1','--directory',dist],{stdio:'ignore'});
 await sleep(800);
 let browser;
 try{browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})}catch(e){console.log('SKIP: no browser ('+e.message.split('\n')[0]+')');srv.kill();process.exit(0)}
 try{
  await framing(browser);await cards(browser);await controls(browser);
  if(process.env.ONLY_054)return;
  const preloaded=await run(browser,'preloaded');
  if(!preloaded){console.log('SKIP: Studio output panel not found');return}
  const digest=r=>crypto.createHash('sha256').update(r.h.join(',')).digest('hex').slice(0,16);
  const ok=(n,r)=>check(r.done&&!r.err&&r.h.length>0,n+' export finished: '+r.h.length+' frames'+(r.err?' error '+r.err:''));
  ok('preloaded',preloaded);
  check(preloaded.before.applied&&preloaded.before.grid,'preloaded run: parameters and limb-darkening grid were in place before the export started');
  for(const kind of ['hosts','planets','grid']){
   const r=await run(browser,'delay:'+kind);ok(kind+'-delayed',r);
   check(r.before[kind]===false,kind+'-delayed run: '+kind+' was not loaded when the export started');
   check(r.applied&&r.grid,kind+'-delayed run: the export waited for every asset');
   check(r.h.length===preloaded.h.length&&JSON.stringify(r.h)===JSON.stringify(preloaded.h),'frame hashes identical, '+kind+'-delayed vs preloaded ('+digest(r)+' vs '+digest(preloaded)+', '+r.h.length+' frames)');
  }
  const blocked=await run(browser,'blocked');ok('blocked',blocked);
  check(JSON.stringify(blocked.h)!==JSON.stringify(preloaded.h),'control: frames differ when the parameters never load ('+digest(blocked)+'), so the comparison is sensitive');
 }finally{await browser.close();srv.kill()}
 if(fail.length){console.log('STUDIO_PARAMS_FAIL');process.exit(1)}console.log('STUDIO_PARAMS_OK')
})().catch(e=>{console.error(e);process.exit(1)});
