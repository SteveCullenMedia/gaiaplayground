// Optional integration test with linkedom 0.18.12 and @napi-rs/canvas 0.1.100.
// Simulated viewports and real canvas methods. No CSS, GPU or browser engine.
let parseHTML,createCanvas,Image;
try{({parseHTML}=require('linkedom'));({createCanvas,Image}=require('@napi-rs/canvas'))}
catch(e){console.log('SKIP research-dom: linkedom and @napi-rs/canvas are not installed (see README, set NODE_PATH to a temp install).');process.exit(0)}
const {readFileSync}=require('fs'),{createContext,runInContext}=require('vm'),assert=require('assert/strict');
// Research picks tonight's target from the clock, so the page sees a fixed Date (same instant as the golden suite).
const FIXED=Date.UTC(2026,11,21,4,0,0);
class FixedDate extends Date{constructor(...a){a.length?super(...a):super(FIXED)}static now(){return FIXED}}
const read=f=>readFileSync('dist/'+f,'utf8'),html=read('explorer/research/index.html');
const sizes=[[1366,934],[834,1112],[390,800],[844,390],[1440,880]];
async function main([w,h],route){
 const {document,window}=parseHTML(html),el=id=>document.getElementById(id);
 Object.defineProperty(window.HTMLSelectElement.prototype,'value',{get(){return this._v||this.children[this.selectedIndex||0]?.getAttribute('value')||''},set(v){this._v=String(v)},configurable:true});
 for(const [k,v] of Object.entries({clientWidth:w,clientHeight:h,offsetWidth:w,offsetHeight:h}))Object.defineProperty(window.HTMLElement.prototype,k,{configurable:true,get(){return v}});
 window.HTMLInputElement.prototype.checkValidity=()=>true;el("days").value=7;el("bin").value=5;el("cadence").value=2;el("weather").value="cloud";el("speed").value="10";
 const cv=window.HTMLCanvasElement.prototype;
 for(const attr of ['width','height'])Object.defineProperty(cv,attr,{get(){return this['_'+attr]||300},set(x){this['_'+attr]=x;if(this.buf)this.buf[attr]=x},configurable:true});
 cv.getContext=function(t){
  if(t!=='2d')return null;
  const width=+this.width||300,height=+this.height||150;
  if(this.buf)return this.ctx;
  this.buf=createCanvas(width,height);const c=this.ctx=this.buf.getContext('2d'),draw=c.drawImage.bind(c);
  c.drawImage=(a,...args)=>draw(a.buf||a,...args);return c
 };
 // linkedom has no HTMLDialogElement or scrollIntoView; the inspector creates its dialog at run time, so patch the prototype.
 Object.assign(window.HTMLElement.prototype,{showModal(){this.open=true},close(){this.open=false},scrollIntoView(){}});
 const geo={calls:0},noop=()=>{},store=new Map(),location=new URL('https://localhost/explorer/research/'+route);
 const ctx=createContext({document,Math,Date:FixedDate,console,performance,innerWidth:w,innerHeight:h,devicePixelRatio:1,location,history:{replaceState:noop},navigator:{onLine:true,geolocation:{getCurrentPosition(ok){geo.calls++;ok({coords:{latitude:-33.8688,longitude:151.2093}})}}},Image:class extends Image{set src(f){super.src=readFileSync('dist/'+f)}},URLSearchParams,URL,Blob,Response,DecompressionStream,AbortController,TextEncoder,TextDecoder,atob,btoa,setTimeout:(fn,ms)=>ms===30000?0:setTimeout(fn,ms),clearTimeout,setInterval,clearInterval,requestAnimationFrame:noop,addEventListener:noop,MutationObserver:window.MutationObserver,matchMedia:()=>({matches:true}),localStorage:{setItem:(k,v)=>store.set(k,v),getItem:k=>store.get(k),removeItem:k=>store.delete(k)},fetch:async f=>new Response(readFileSync((f.startsWith("/")?"dist":"dist/explorer/research/")+String(f).split('?')[0]))});
 ctx.window=ctx;ctx.self=ctx;ctx.parent=ctx;ctx.scrollTo=noop;
 if(route.includes('hd189733b'))runInContext(require('./url-module.cjs').source,Object.assign(ctx,{URLSearchParams}),{filename:'url'});
 const downloads=[]
 ctx.URL=class extends URL{static createObjectURL(blob){downloads.push(blob);return 'blob:test'}}
 cv.toDataURL=function(){return this.buf.toDataURL('image/png')}
 const run=(s,f='test')=>runInContext(s,ctx,{filename:f,displayErrors:false});
 for(let a of document.querySelectorAll('script[src]')){const f=a.getAttribute('src').split('?')[0];run(read("explorer/research/"+f),f)}
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 const click=k=>el(k).onclick(),val=k=>el(k).textContent;
 await wait(200)
 assert.equal(el('workspace').hidden,false,val('total'))
 // First visit (task 028): the planner asks for a site, labels the sample, and never asks the browser for a location without a tap.
 assert.equal(geo.calls,0,'no geolocation request on load')
 assert.equal(el('siteCard').hidden,false,'first visit asks for a site')
 assert.match(val('locationName'),/sample site/)
 assert.match(val('siteHint'),/Sample site/)
 if(route.includes('site=1')){
  el('place').value='Sydney';el('placeForm').onsubmit({preventDefault:noop})
  assert.equal(geo.calls,0,'typing a place never requests a location')
  assert.equal(el('siteCard').hidden,true);assert.doesNotMatch(val('locationName'),/sample/);assert.match(val('locationName'),/Sydney/)
  assert.equal(JSON.parse(store.get('gx.research.site')).zone,'Australia/Sydney')
  assert.equal(el('date').value,Intl.DateTimeFormat('sv-SE',{timeZone:'Australia/Sydney'}).format(FIXED),'start date is the site local date')
  assert.match(val('zoneLabel'),/Australia\/Sydney · UTC\+11/)
  el('place').value='39.9612, -82.9988';el('placeForm').onsubmit({preventDefault:noop})
  assert.equal(el('date').value,'2026-12-20','Columbus local date at the fixed instant')
  assert.match(val('locationName'),/39\.96/)
  assert.match(val('placeNote'),/America\/New_York|Columbus/)
  el('useGeo').onclick();assert.equal(geo.calls,1,'one request, from the tap');await wait(50)
  assert.match(val('locationName'),/-33\.87/);{const z=JSON.parse(store.get('gx.research.site')).zone,h=+new Intl.DateTimeFormat('en-US',{timeZone:z,hour:'2-digit',hourCycle:'h23'}).format(FIXED);assert.equal(el('date').value,new Intl.DateTimeFormat('sv-SE',{timeZone:z}).format(FIXED-(h<8?864e5:0)))}
  el('city').value='Columbus, OH';el('city').onchange();el('config').onsubmit({preventDefault:noop});await wait(50)
  assert.equal(el('date').value,'2026-12-20');assert.doesNotMatch(val('locationName'),/sample/)
  assert.equal(geo.calls,1)
  console.log('Site card, sample label, typed place, tap-only location and local date passed');return
 }
 if(route.includes('archive=1')){
  await click('planetDetails')
  assert.match(val('targetInspector'),/11 visits/)
  assert.ok(el('makeFilm').href.includes('film=HD'))
  assert.match(val('power'),/Trial exposure/)
  assert.equal(el('nights').children.length,7)
  assert.match(el('navExplore').href,/cycle=2621/)
  el('lostPct').value='35';click('applyNight')
  assert.equal(JSON.parse(store.get('gx.research.assumptions')).lost,35)
  // Re-planning picks the night's best event, which replaces the archive visit. Re-open cycle 2621 so the rest does not depend on that pick.
  await click('browse');const visit2621=[...el('visitDate').children].find(o=>o.textContent.endsWith(' · 2621'));assert.ok(visit2621,'cycle 2621 listed');
  el('visitDate').value=visit2621.value;el('visitDate').onchange();await click('useEvent');await wait(200)
  click('paper');const report=await downloads.at(-1).text()
  assert.match(report,/TIC 256364928/);assert.match(report,/Reference check/);assert.match(report,/data:image/)
  click('tab-series');await wait(100)
  assert.match(val('seriesStatus'),/11 of 11/,val('seriesStatus'))
  click('timingCSV');assert.match(await downloads.at(-1).text(),/used_in_trend/)
  assert.equal(el('ocGraph').hidden,false)
  click('tab-light')
  assert.match(val('dataLabel'),/TESS · Sector 54/)
  assert.match(val('fitStats'),/2.36/);assert.match(val('fitNote'),/Correlated/)
  click('saveCurve')
  const entries=JSON.parse(store.get('gx.research.logs'))
  assert.equal(entries[0].kind,'tess')
  click('demo');click('saveCurve');click('tab-log')
  assert.equal(JSON.parse(store.get('gx.research.logs')).length,2)
  const buttons=()=>[...el('entries').querySelectorAll('button')]
  buttons().filter(b=>b.textContent==='Open curve').at(-1).onclick()
  assert.match(val('dataLabel'),/TESS/)
  click('tab-log');buttons().find(b=>b.textContent==='Compare').onclick()
  assert.match(val('refLegend'),/Simulation/)
  click('clearRef');await click('browse');assert.ok(el('archive').open)
  assert.equal(el('visitDate').children.length,11)
  el('visitDate').value='1';el('visitDate').onchange();click('overlay')
  assert.match(val('refLegend'),/2622/)
  await click('browse');el('visitDate').value='1';click('useEvent')
  assert.match(val('dataLabel'),/TESS/);assert.match(val('night'),/2022/)
  click('goSim');assert.equal(el('simulator').hidden,false)
  console.log('Archive, fit, saved curve restore, cross-cycle overlay and simulation handoff passed')
  return
 }
 if(route.includes('words=1')){
  // Task 053: a transiting planet outside the planner list is never called hypothetical, and placeholders are named.
  const shown=val('night')+' '+val('summary')+' '+val('stats')+' '+val('simTitle')
  assert.match(val('summary'),/Not in the planner's target list: no observing prediction\. This planet is known to transit\./)
  assert.doesNotMatch(shown,/hypothetical|no transit|implied/i)
  assert.match(val('stats'),/NASA Exoplanet Archive/);assert.match(val('stats'),/V magnitude\d+\.\d\dNASA Exoplanet Archive pscomppars \(sy_vmag\), accessed/)
  assert.doesNotMatch(val('stats'),/Transit length120 min/,'archive duration, not the old fixed 120 min')
  assert.equal(ctx.activeTarget().chosen,true,'a linked planet is the user\'s choice')
  console.log('Practice wording for',val('planet'),'passed');return
 }
 if(route.includes('choice=1')){
  // Task 053: the planner's own pick is not the user's choice; a tap, or the exact name in the search box, is.
  assert.equal(ctx.activeTarget().chosen,false,'best fit is not chosen')
  const other=[...el('results').querySelectorAll('button')].find(b=>b.getAttribute('aria-current')!=='true')
  other.onclick();assert.equal(ctx.activeTarget().chosen,true);const tapped=ctx.activeTarget().planet
  el('tonight').onclick();await wait(100);assert.equal(ctx.activeTarget().chosen,ctx.activeTarget().planet===tapped)
  el('query').value='wasp12b';el('query').oninput();await wait(450)
  assert.equal(ctx.activeTarget().planet,'WASP-12 b');assert.equal(ctx.activeTarget().chosen,true,'exact name in the search box')
  console.log('Planner auto-picks and user choices are told apart');return
 }
 if(route.includes('auto=1')){
  assert.equal(val('planet'),'TRAPPIST-1 b');assert.equal(ctx.activeTarget().chosen,false,'Explorer\'s pick for a multi-planet star is not chosen')
  console.log('Explorer pick is not reported as chosen');return
 }
 const practice=route.includes('TRAPPIST');
 console.log(w,route,val('planet'),val('total'))
 if(route.includes('hd189733b')){
  // Task 045: the Explorer parser folds the planet name, and the plan offers the next observable window in UTC and local.
  assert.equal(val('planet'),'HD 189733 b')
  assert.match(val('zoneLabel'),/America\/New_York · UTC−5/);assert.match(val('timing'),/ UTC · /)
  assert.match(val('logLabel'),/UTC · local .*\(America\/New_York\)/)
  const before=val('night');el('nextWindow').onclick()
  assert.match(val('alert'),/Next observable window/);assert.notEqual(val('night'),before);assert.match(val('summary'),/Full window above/)
  console.log('Folded name, local and UTC times and next observable window passed');return
 }
 if(!practice){
 click('tab-finder');await wait(100);assert.match(val('fieldInfo'),/Gaia DR3/)
 click('tab-plan')
 click('tab-simulator')
 }else assert.equal(el('tab-plan').hidden,true)
 assert.match(val('counter'),/Ready/)
 assert.match(val('fieldSource'),practice?/Training field/:/Gaia DR3/)
 if(!practice){el('rotation').value='4';el('rotation').onchange();assert.match(val('counter'),/Ready/)}
 assert.ok(el('startSim').disabled)
 click('connectSim');click('startSim');click('connectSim')
 assert.match(val('connection'),/retained/);assert.ok(el('finishSim').disabled)
 click('connectSim');click('startSim');click('startSim')
 const early=click('finishSim');click('connectSim');await early
 assert.match(val('connection'),/retained/);const frozen=val('counter')
 await wait(25);assert.equal(val('counter'),frozen)
 click('connectSim');await click('finishSim')
 assert.match(val('connection'),/complete/)
 assert.match(val('counter'),/frames/)
 assert.ok(!el('inspectSim').disabled)
 assert.equal(+el('captureProgress').value,+el('captureProgress').max)
 click('inspectSim')
 assert.match(val('dataLabel'),/simulated/)
 console.log(val('values'))
 click('tab-other');click('pulsate');assert.match(val('varStatus'),/variable star/)
 click('scanPeriod');assert.ok(Math.abs(+el('period').value-2.5)<.02)
 click('twicePeriod');assert.ok(Math.abs(+el('period').value-5)<.04);click('halfPeriod')
 el('period').value='0';el('period').oninput();assert.ok(el('phase').hidden)
 el('period').value='2.5';el('period').oninput();assert.ok(!el('phase').hidden)
 if(!practice){
  await click('labDemo');assert.match(val('plateInfo'),/TAN header/)
  if(route.includes('HD%20')){
   el('pairLabels').checked=true
   click('autoPlate');assert.match(val('plateResult'),/RMS/)
   const labeled=el('plate').buf.toDataURL()
   el('pairLabels').checked=false;el('pairLabels').onchange()
   assert.notEqual(el('plate').buf.toDataURL(),labeled)
   click('blink');assert.match(val('blink'),/Stop/);click('blink');assert.equal(val('blink'),'Blink frames')
   assert.ok(el('navExplore').href.includes('HD%20189733%20b'))
   assert.ok(el('navStudio').href.includes('film='))
  }
  el('plate').getBoundingClientRect=()=>({left:0,top:0,width:240,height:176})
  el('plate').onclick({clientX:119,clientY:88});click('addPoint');await wait(30)
  el('plate').onclick({clientX:119,clientY:88});click('addPoint');assert.match(val('track'),/2 positions/)
 }
 if(!practice){
 click('tab-simulator');click('resetSim')
 assert.equal(val('startSim'),'Start capture');assert.equal(+el('captureProgress').value,0)
 click('tab-frames');await click('testFrames');click('measure')
 for(let i=0;i<90&&!val('run').includes('measured');i++)await wait(50)
 console.log(val('run'));assert.ok(!el('showData').hidden)
 click('showData');assert.match(val('dataLabel'),/Simulated FITS/)
 click('tab-team');assert.match(val('join'),/Simulated FITS/)
 click('tab-log');click('record');assert.ok(store.has('gx.research.logs'))
 }
}
// The page's own timers keep the process alive, so exit explicitly once every route has passed.
(async()=>{await main([705,245],'?target=HD%20189733%20b&cycle=2621&tab=light&archive=1');await main([705,245],'?site=1');await main([705,245],'?target=hd189733b');for(const n of ['HD%20209458%20b','TRAPPIST-1%20e'])await main([390,800],'?target='+n+'&words=1');await main([705,245],'?choice=1');await main([705,245],'?target=TRAPPIST-1%20b&auto=1');if(process.env.ARCHIVE_ONLY)process.exit(0);await main([705,245],'?target=HD%20189733%20b&tab=simulator');await main([310,245],'?target=TRAPPIST-1%20b&tab=simulator');await main([600,245],'');process.exit(0)})().catch(e=>{console.error(e);process.exit(1)})
