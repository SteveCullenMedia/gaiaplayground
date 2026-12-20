// Run the shipped camera, orbital renderer and flight controls on a deterministic
// clock. Stub only browser APIs, canvas pixels and expensive surface textures.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=name=>fs.readFileSync(path.join(__dirname,'../dist',name),'utf8');
const noop=()=>{},gradient=()=>({addColorStop:noop});
const canvas=new Proxy({globalAlpha:1,createRadialGradient:gradient,createLinearGradient:gradient,
 measureText:t=>({width:t.length*7})},{get:(o,k)=>o[k]??noop});
const elements=new Map(),controls={};
function element(){
 return {style:{setProperty:noop},dataset:{},classList:{add:noop,remove:noop,toggle:noop,contains:()=>false},
  setAttribute:noop,addEventListener:noop,getContext:()=>canvas,setPointerCapture:noop,firstChild:{after:noop},
  value:'1',min:0,max:100,before:noop,after:noop,append:noop,replaceChildren:noop,focus:noop,
  click(){this.onclick?.()},querySelectorAll(selector){
   if(selector!=='[data-sh]')return [];
   return Array.from(this.innerHTML.matchAll(/data-sh="(\w+)"/g),([,key])=>controls[key]={...element(),dataset:{sh:key}})
  }}
}
const document={body:element(),createElement:element,addEventListener:noop,querySelectorAll:()=>[],querySelector:()=>null,
 getElementById(id){if(!elements.has(id))elements.set(id,element());return elements.get(id)}};
let now=1000,hud;
document.body.dataset.scene='space';
const drawn=new Map(),frames=[];
const body=(c,p,x,y,r)=>{
 assert.equal(c,canvas);assert([x,y,r].every(Number.isFinite)&&r>0);drawn.set(p.name,{x,y,r})
};
const env={document,console,URLSearchParams,atob,innerWidth:1024,innerHeight:768,devicePixelRatio:1,
 location:{hash:'',search:''},performance:{now:()=>now},setTimeout:noop,clearTimeout:noop,
 requestAnimationFrame:fn=>frames.push(fn),addEventListener:noop,matchMedia:()=>({matches:false}),
 fetch:async name=>({ok:true,json:async()=>JSON.parse(read(name))})};
env.window=env;
const context=vm.createContext(env);
const run=(s,file='space-check.js')=>vm.runInContext(s,context,{filename:file,displayErrors:false});
const app=read('app.js');
run(app.slice(0,app.lastIndexOf('requestAnimationFrame(frame);init();')),'app.js');
for(const file of ['orbits.js','sightlines.js','geometry.js','photometry.js','sight.js','explorer/space-ephemeris.js','explorer/planet-physics.js','explorer/tours.js','explorer/planet-scene.js','explorer/space-orbits.js','explorer/space-hud.js','explorer/space-flight.js'])run(read(file),file);
Object.assign(run('Tours'),{world:body,sun:body});
const dock=run('SpaceHUD'),flight=env.SpaceFlight,show=dock.show,hide=dock.hide;
dock.show=state=>{hud=state;show(state)};
dock.hide=()=>{hud=null;hide()};
function tick(n=1,ms=80){
 for(let i=0;i<n;i++){
  now+=ms;for(const fn of frames.splice(0))fn(now);
  drawn.clear();run('draw3()');
  if(hud)assert(hud.distance>0&&[hud.distance,hud.days].every(Number.isFinite))
 }
}
async function check(){
 await run('get("hosts7.json").then(h=>hostData=h)');
 run('mode=1;previewStars=false;starCount=150000;requested=tier;reset();hostMode=hostSolo=true;updateHosts()');
 const host=run('const targetHost=hostData.find(h=>h.name==="TRAPPIST-1");targetHost');
 run('showHost(targetHost);advanceFlight(anim.t+1600)');
 tick();
 for(let i=0;i<14&&!hud;i++){
  run('zoomAt(.5,W/2,H/2)');await new Promise(setImmediate);tick()
 }
 tick(40);
 assert.equal(hud?.model.star.name,host.name);
 assert.equal(hud.model.plotted.length,7);
 assert(drawn.has(host.name)&&drawn.has(hud.planet.name));
 const name='TRAPPIST-1 e';
 controls.select.value=name;controls.select.onchange();tick(40);
 assert.equal(hud.planet.name,name);
 assert.equal(flight.planet.name,name);
 if(!hud.focused){controls.focus.click();tick(40)}
 assert(hud.focused&&drawn.get(name)?.r>30);
 if(hud.playing){controls.play.click();tick()}
 const frozen=hud.days;tick(3);assert.equal(hud.days,frozen);
 controls.play.click();tick(5);assert(hud.days>frozen);
 controls.size.click();tick();assert(hud.trueSize);
 const selected=drawn.get(name);
 assert(Math.hypot(selected.x-512,selected.y-384)<1e-6);
 run('pan(25,10)');tick();
 const moved=drawn.get(name);
 assert(Math.hypot(moved.x-537,moved.y-394)<1e-6);
 run('pick(537,394)');tick(40);
 assert(Math.abs(drawn.get(name).x-512)<1e-6);
 const saved=JSON.parse(JSON.stringify(flight.save()));
 controls.tour.click();tick();assert(hud.touring);
 const stops=new Set();
 for(let i=0;i<240&&hud?.touring;i++){tick();stops.add(hud.planet.name)}
 assert(stops.size>1);
 flight.leave();tick();assert(!hud);
 await flight.enter(host,name,false,saved);tick();
 assert.equal(hud.planet.name,name);assert(hud.trueSize&&hud.focused);
 assert.equal(hud.days,saved.days);assert(Math.abs(hud.distance-saved.distance)<saved.distance*1e-10);
 controls.exit.click();tick(40);assert(!hud);
 assert.equal(run('mode'),1);assert.equal(flight.save(),null);
 // The archive has no usable orbital distance for Ross 458 c.
 flight.enter(run('hostData.find(h=>h.name==="Ross 458")'));tick();
 assert(!hud);assert.equal(flight.save(),null);
 // At 2.5 fps the approach must still finish in about two seconds.
 flight.enter(host);tick(6,400);
 assert(!hud.motion&&hud.distance<.3);
 const epoch=hud.days;
 tick(5,400);assert(Math.abs(hud.days-epoch-run('SpaceEphemeris').info(hud.planet).period/20)<1e-8);
 controls.star.click();tick(30);
 assert(hud.star&&drawn.get(host.name).r>120&&hud.seconds>0);
 controls.transit.click();tick();
 assert(hud.earth&&hud.span>0);
 controls.scrub.value=5000;controls.scrub.oninput();tick();
 assert(!hud.playing&&run('SpaceEphemeris').curve(hud.planet,hud.days).flux<1);
 const edge=flight.save();flight.leave();flight.enter(host,edge.planet,false,edge);tick();
 assert(hud.earth&&!hud.playing&&hud.days===edge.days);
 controls.earth.click();tick(35);
 assert(hud.aligned&&!hud.earth&&Math.abs(run('yaw'))<1e-8);
 controls.free.click();tick();assert(hud.free);
 const eyeBefore=hud.eye;run('zoomAt(.5)');tick();
 assert(Math.hypot(...hud.eye)<Math.hypot(...eyeBefore));
 controls.free.click();tick(35);assert(!hud.free);
 controls.date.value='2025-10-01T06:00';controls.apply.click();tick();
 assert.equal(run('SpaceEphemeris').date(hud.days),'2025-10-01T06:00');
 controls.play.click();tick();
 document.hidden=true;tick(2,400);document.hidden=false;const previous=hud.days;
 tick(1,9000);assert.equal(hud.days,previous);
 flight.leave();
 env.matchMedia=()=>({matches:true});
 flight.enter(host);tick(2);assert(hud&&!hud.playing);
 run('zoomAt(3)');tick(2);assert(!hud);
 console.log('Space zoom, rendered planets, follow, pan, tap, time, tour, restore, missing orbit and reduced motion passed.')
}
check().catch(error=>{console.error(error);process.exitCode=1});
