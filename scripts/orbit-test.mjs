// Run the production camera and touch handlers without a GPU or network.
import {readFileSync} from 'node:fs'
import {createContext,runInContext} from 'node:vm'
import assert from 'node:assert/strict'
const read = f => readFileSync(new URL('../dist/'+f,import.meta.url),'utf8')
const app = read('app.js')
const hosts = JSON.parse(read('hosts7.json'))
const noop = ()=>{}
const canvas = new Proxy({createRadialGradient:()=>({addColorStop:noop})},{get:(o,k)=>o[k]??noop})
const element = ()=>({
  classList:{add:noop,remove:noop,toggle:noop,contains:()=>false},style:{setProperty:noop},
  value:'1',min:0,max:100, addEventListener:noop,setAttribute:noop,getContext:()=>canvas,
  before:noop,append:noop,replaceChildren:noop,firstChild:{after:noop},setPointerCapture:noop,
  click(){this.onclick?.()}
})
const elements=new Map()
const document={createElement:element,querySelectorAll:()=>[],addEventListener:noop,
 getElementById(id){if(!elements.has(id))elements.set(id,element());return elements.get(id)}}
const context=createContext({assert,document,window:{addEventListener:noop},performance,
 innerWidth:1024,innerHeight:768,devicePixelRatio:2,location:{hash:'',search:''},
 setTimeout:noop,clearTimeout:noop,atob,console,hostsFixture:hosts,URLSearchParams})
const run = s=>runInContext(s,context,{filename:'camera.js',displayErrors:false})
run(app.slice(0,app.lastIndexOf('requestAnimationFrame(frame);init();')))
run(`
mode=1;previewStars=false;starCount=150000;requested=tier;reset();
hostData=hostsFixture;
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,[a,b].join(' != '));
function centered(point){
 const {eye,project}=proj3(),[x,y]=project(point);
 close(x,W/2);close(y,H/2);close(Math.hypot(...add(point,eye,-1)),dist)
}
function touch(type,pointerId,clientX,clientY=180){cv['onpointer'+type]({pointerId,clientX,clientY,buttons:1})}
function pinch(){
 const before=dist;
 touch('down',1,150);touch('down',2,250);
 touch('move',1,135);touch('move',2,260);
 touch('up',1,135);touch('up',2,260);close(dist,before*.8)
}
pinch();centered([0,0,0]);cameraCaption();assert.equal($('where').textContent,'Orbit · Sun');
hostMode=true;updateHosts();
const trappist=hostData.find(h=>h.name==='TRAPPIST-1');
showHost(trappist);advanceFlight(anim.t+800);assert.ok(anim.target);
advanceFlight(anim.t+1551);clearPick();pinch();
touch('down',1,100);touch('move',1,162,215);touch('up',1,162,215);
const startYaw=yaw,startDist=dist;
play();assert.ok(playing);
for(const t of [0,7.5,15,22.5,30]){
 $('seek').oninput({target:{value:t*100}});centered(trappist.p);
 close(yaw,startYaw+Math.PI*2*t/30);close(dist,startDist)
}
cameraCaption();assert.equal($('where').textContent,'Orbit · TRAPPIST-1');
$('home').click();centered([0,0,0]);assert.ok(dist>startDist&&!playing&&!center);assert.equal(hostRadius,100);
const movingHost=hostData.find(h=>h.v);
showHost(movingHost);play();year=8500;trackCenter();centered(hostAt(movingHost));
year=0;hostMin=10;updateHosts();trackCenter();assert.equal(center,null);hostMin=1;
hostMode=false;W=390;H=800;live.push({start:0,n:1,ids:[123456n],v:[5,20,3],s:[0,0,0,0,0,0,35,-7,10,2,5,0,5500,100]});
details({index:0});$('focus').click();advanceFlight(anim.t+1600);assert.ok($('inspector').hidden);
clearPick();year=9999;trackCenter();centered(xyz(0));pinch();play();position(10);centered(xyz(0));
touch('down',1,90);touch('down',2,180);
touch('move',1,105);touch('move',2,195);touch('up',1,105);touch('up',2,195);
assert.ok(center.free);const pivot=base.slice();play();position(13);centered(pivot);
$('home').click();assert.ok(wideOrbit&&!center&&!playing&&dist>100);centered([0,0,0]);
assert.equal(year,9999);assert.equal(tour,0);
mode=0;sunOverview();assert.equal(fov,138);
`)
console.log('Orbit tests passed for Sun, Gaia stars, hosts, time, gestures, playback and reset.')

// Exercise the same overlay pass the canvas uses, including long paths and
// the hosts-only mode. Record projected coordinates instead of rasterizing.
const lines=[]
canvas.createLinearGradient=(...points)=>{lines.push(points);return {addColorStop:noop}}
canvas.measureText=s=>({width:s.length*7})
document.body=element()
context.lines=lines
context.requestAnimationFrame=noop
run(`
mode=1;hostMode=false;hostSolo=false;year=0;W=1024;H=768;live.length=0;
loadStarter();previewStars=true;reset();$('trails').click();assert.ok(trails);
draw3();assert.ok(lines.length>10);
const starterTrails=lines.length;
$('trailSpan').onchange({target:{value:1000000}});
lines.length=0;draw3();
assert.ok(lines.some(([x,y,u,v])=>Math.hypot(x-u,y-v)>140));
assert.ok(lines.flat().every(Number.isFinite));
$('trails').click();lines.length=0;draw3();assert.equal(lines.length,0);
hostMode=true;hostSolo=true;hostRadius=100;updateHosts();frameHosts();
$('trails').click();draw3();assert.ok(lines.length>0);
for(const n of [10000,100000,1000000]){
 $('range'+n).click();assert.equal(timeLimit,n);assert.equal(+$('time').min,-n);
 $('time').oninput({target:{value:-n}});assert.equal(year,-n);
 $('epoch').click();assert.equal(year,0);
 $('move').click();frame.last=1000;frame(2000);
 assert.equal(year,n/20);
 $('time').oninput({target:{value:n}});assert.equal(year,n);assert.ok(!moving);
}
$('range10000').click();assert.equal(year,10000);
$('epoch').click();assert.equal(year,0);
console.log('Passed all three time ranges, hosts-only, long trails and',starterTrails,'starter trails.')
`)

// Exercise the exact memory-saving path with real data and a stand-in GPU.
const example=tiers=>tiers.at(-1).parts.at(-1)
const spec=JSON.parse(app.match(/^const tiers=(\[.*\]);$/m)[1])
const part=example(spec)
const bytes=readFileSync(new URL('../dist/'+part.path,import.meta.url))
context.sourceBuffer=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length)
context.Blob=Blob;context.Response=Response;context.DecompressionStream=DecompressionStream
await run(`(async()=>{
 const part=manifest.at(-1),start=tiers.at(-1).n-part.n
 const decoded=await unpackLocal(sourceBuffer,part.n,start);
 const page=makePage(decoded,part.n,start);
 live.length=0;live.push(page);previewStars=false;starCount=tiers.at(-1).n;tier=requested=tiers.length-1
 hostMode=false;hostSolo=false;year=0;center=null;trails=false;starMode=2;
 let backing=null,indices=[],submitted=0;
 const g=gl={
  createBuffer:()=>({}),bindBuffer(){},bufferData(type,data){if(type===1)backing=data;else indices=data},
  ARRAY_BUFFER:1,ELEMENT_ARRAY_BUFFER:2,NO_ERROR:0,getError:()=>0,vertexAttribPointer(){},
  getBufferSubData(type,offset,out){out.set(backing.subarray(offset,offset+out.length))},
  drawArrays(mode,start,n){submitted+=n},drawElements(mode,n){submitted+=n},deleteBuffer(){}
 };
 const first=starInfo(start),last=starInfo(starCount-1);
 uploadPage(page);compactPage(page);
 assert.equal(page.v,null);assert.equal(page.raw,null);
 assert.equal(page.ids.buffer.byteLength,8*page.n);assert.ok(page.tracers.n>=150);
 assert.deepEqual(starInfo(start),first);assert.deepEqual(starInfo(starCount-1),last);
 assert.ok(BigInt(last.id)>0n);
 const matches=[];findIds(last.id,matches);assert.equal(matches[0].index,starCount-1);
 W=1440;H=900;setOrbit(true);let cam=proj3();
 let n=renderPages(g,cam.f,cam.r,cam.u,cam.eye,cam.scale,.4)
 assert.equal(n,Math.floor(page.n*.4));assert.equal(n,submitted);
 assert.equal(new Set(indices).size,page.n);assert.equal(indices.length,page.n);
 for(let i=0;i<page.box.length;i+=8)assert.ok(indices.subarray(0,n).includes(page.box[i]));
 submitted=0;n=renderPages(g,cam.f,cam.r,cam.u,cam.eye,cam.scale,1)
 assert.equal(n,page.n);assert.equal(submitted,page.n);
 $('starLight').oninput({target:{value:45}});$('starSize').oninput({target:{value:75}});
 assert.equal(starLight,.45);assert.equal(starSize,.75);assert.equal(exposure,1);
 $('resetStars').click();assert.equal(starLight,1);assert.equal(starSize,1);
 $('trailOpacity').oninput({target:{value:45}});assert.equal(trailOpacity,.45);
 lines.length=0;trailYears=1000000;drawMotionTrails(cam);
 assert.ok(lines.length>0);assert.ok(lines.flat().every(Number.isFinite));
 const cold=lines.length;
 center={index:starCount-1,id:last.id};year=500000;trackCenter();centered(xyz(starCount-1));
 releasePage(page);assert.equal(page.gpu,null);
 console.log('Verified GPU record reads, ID',last.id,'at',starCount-1,'and',cold,'sampled paths on the last page')
})()`)
// Test real 3D photometry against the starter catalog, independent of camera.
const fileBuf=f=>new Uint8Array(readFileSync(new URL('../dist/'+f.split('?')[0],import.meta.url))).buffer
context.getFixture=async f=>f.endsWith('json')?JSON.parse(read(f)):fileBuf(f)
context.setTimeout=(fn)=>{fn();return 0}
context.fetch=async f=>({ok:true,arrayBuffer:()=>context.getFixture(f),json:()=>context.getFixture(f)})
await run(`(async()=>{
 const vis=visibility;
 gl=null;mode=1;year=0;hostMode=hostSolo=moving=playing=trails=false;
 starMode=population=tier=requested=0;anim=center=picked=null;previewStars=false;
 live.length=0;starCount=150000;
 const p=makePage(await unpackLocal(await getFixture('local6/p0000.bin'),starCount,0),starCount,0);
 live.push(p);starCache=null;
 close(vis.shift(3,100,1),8);close(vis.shift(3,.01,1),-2);
 assert.equal(vis.shift(1,0,1),Infinity);assert.equal(vis.visual(4,5),Infinity);
 close(vis.visual(5,1),5.21414);
 $('magSwitch').click();await vis.loadBright();vis.begin();
 const count=()=>parseInt($('magCount').textContent.replaceAll(',',''));
 const solar=count();
 console.log('HYG with distances',vis.bright.length,'supplement',vis.extras.length,'Solar V',solar, 'status',$('magCount').textContent);
 assert.ok(solar>4000&&solar<5600);assert.ok(vis.bright.length-vis.extras.length>2500);
 $('magLimit').oninput({target:{value:4}});vis.begin();assert.ok(count()<solar);
 $('magReset').click();vis.begin();assert.equal(count(),solar);
 $('magG').click();vis.begin();assert.equal(count(),1591);
 picked={index:100};$('magHere').click();vis.begin();assert.equal(vis.exclude,100);assert.equal(vis.measure(p.s,p.v,100),Infinity);
 const pinned=vis.save(),g=vis.measure(p.s,p.v,400);clearPick();yaw+=2;dist*=5;vis.begin();close(vis.measure(p.s,p.v,400),g);
 year=1000;vis.begin();assert.equal(vis.measure(p.s,p.v,100),Infinity);
 year=0;picked={host:hostsFixture[0]};$('magTarget').click();vis.begin();
 assert.equal($('magOrigin').textContent.split(' · ')[0],'Proxima Centauri');
 assert.ok(Math.abs(vis.measure(p.s,p.v,400)-g)>1e-6);
 $('magSun').click();vis.begin();assert.equal(count(),1591);
 vis.restore(pinned);vis.begin();close(vis.measure(p.s,p.v,400),g);
 $('magReset').click();vis.begin();picked={hyg:vis.extras[0]};$('magHere').click();vis.begin();
 assert.equal(vis.save().origin.h,picked.hyg.h);assert.ok(count()>0);
 $('magSun').click();vis.begin();assert.equal(count(),solar);
 $('magSwitch').click();vis.begin();assert.ok(!vis.active);
 console.log('Magnitude slider, Sun, Gaia, HYG, hosts, epoch and saved observer verified')
})()`)
assert.ok(!read('explorer/index.html').includes('location.replace("/explorer/research/")'))
run("cinema={active:false};observatory={active:true,snapshot:()=>({kind:'earth',localGaia:false,selected:32})}")
run(read('explorer/selection.js'))
await run(`(async()=>{
 const target=StarLink.source(), observer=JSON.stringify(visibility.save());
 assert.equal(target.catalog,'hyg');
 observatory.active=false;
 for(const [w,h] of [[390,844],[820,1080],[844,390],[1440,900]]){
  W=w;H=h;
  await StarLink.apply('space',target,false,()=>true);
  assert.equal(picked.hyg.name,'Alnitak');
  const p=centerAt(picked),project=proj3().project;
  assert.ok(Math.abs(Math.hypot(...p)*3.26156-736.2)<.2);
  for(const [x,y] of [project([0,0,0]),project(p)])assert.ok(x>0&&x<W&&y>0&&y<H);
  assert.equal(JSON.stringify(visibility.save()),observer);
  assert.ok(StarLink.same(StarLink.source(),target));
 }
 const before=dist=140;
 await StarLink.apply('space',target,true,()=>true);assert.equal(dist,before);
 await StarLink.apply('sky',target,false,()=>true);assert.ok(StarLink.same(StarLink.source(),target));
 const local={catalog:'gaia',key:32};
 await StarLink.apply('space',local,false,()=>true);assert.equal(picked.index,32);
 await StarLink.apply('space',target,false,()=>false);assert.equal(picked.index,32);
 console.log('Alnitak and Sun in frame at four sizes, observer, catalog identity and navigation cancellation verified')
})()`)
// Two suites run first, one at a time, each in its own process; the ones below share an event loop and overlap. The audio mux
// suite has a 15 s wall-clock stall limit that their synchronous parts can exceed, and the Earth and Moon renderer keeps the
// processor busy (software graphics) while other suites count frames in a fixed time.
for(const name of ['studio-mux-test.cjs','sol-gl-test.cjs']){
 const {spawnSync}=await import('node:child_process'),{fileURLToPath}=await import('node:url');
 const r=spawnSync(process.execPath,[fileURLToPath(new URL('./'+name,import.meta.url))],{stdio:'inherit'});
 if(r.status!==0)throw Error(name+' failed ('+(r.status??r.signal)+')')
}
await import('./route-test.cjs')
await import('./studio-test.mjs')
await import('./systems-test.mjs')
await import('./discovery-test.mjs')
await import('./earth-test.mjs')
await import('./explorer-test.mjs')
await import('./research-test.mjs')
// Run the Explorer-specific catalog, rendering and navigation checks against
// the same published assets as the production pipeline.
await import('./science-audit.mjs')
await import('./cinematic-test.cjs')
await import('./flight-story-test.cjs')
await import('./earth-link-test.cjs')
await import('./asterisms-test.cjs')
await import('./handedness-test.cjs')
await import('./resilience-test.cjs')
await import('./nav-test.cjs')
await import('./disk-test.cjs')
await import('./signals-test.cjs')
await import('./space-orbits-test.cjs')
await import('./planet-orientation-test.cjs')
await import('./space-flight-test.cjs')
await import('./space-ephemeris-test.cjs')
await import('./transit-geometry-test.cjs')
await import('./planner-test.cjs')
// Research practice mode (task 053): every planet outside the planner's target list, with the production wording.
{
 const src=readFileSync('dist/explorer/research/research.js','utf8')
 assert.doesNotMatch(src,/Hypothetical transit|Hypothetical event|No transit is implied/)
 const a=src.indexOf('// Practice begin'),b=src.indexOf('// Practice end');assert.ok(a>0&&b>a,'Practice markers')
 const Practice=new Function(src.slice(a,b)+';return Practice')()
 const planets=JSON.parse(readFileSync('dist/planets.json','utf8'))
 const Sight=new Function(readFileSync('dist/sightlines.js','utf8')+';return Sightlines')()
 const records=JSON.parse(readFileSync('dist/explorer/research/targets.json','utf8')).records
 const listed=new Set(records.map(r=>r[0])),sibling=new Map(records.map(r=>[r[1],{mag:r[4],band:r[5]}]))
 const host=new Map(JSON.parse(readFileSync('dist/hosts7.json','utf8')).flatMap(h=>h.planets.map(p=>[p,h.name])))
 let discovered=0,flagged=0,unknown=0
 for(const [name,info] of Object.entries(planets)){
  if(listed.has(name))continue
  const t=Sight[name]||{},m=Practice.model(info,t,sibling.get(host.get(name))),text=m.summary+' '+m.note
  const known=info.method==='Transit'||!!t.transit
  assert.equal(m.known,known,name)
  assert.ok(text.includes("Not in the planner's target list: no observing prediction."),name)
  if(known){assert.doesNotMatch(text,/hypothetical|no transit|implied/i,name);info.method==='Transit'?discovered++:flagged++}
  else{assert.match(text,/No transit is known/,name);unknown++}
  // Archive values pass through unchanged; anything invented is named as a placeholder; unknowns stay unknown.
  if(t.depth>0&&t.depth<100)assert.equal(m.depth.v,t.depth,name+' depth')
  if(t.hours>0)assert.equal(m.hours.v,t.hours,name+' length')
  assert.equal(m.period.v,info.period>0?info.period:null,name+' period')
  if(!sibling.has(host.get(name))){
   // The packed archive V magnitude where there is one, the named placeholder where there is none (task 057).
   assert.equal(!!m.mag.placeholder,!Number.isFinite(info.sy_vmag),name+' magnitude placeholder')
   if(Number.isFinite(info.sy_vmag)){assert.equal(m.mag.v,info.sy_vmag,name+' magnitude');assert.match(m.mag.source,/pscomppars \(sy_vmag\), accessed/)}
  }
  for(const [value,word] of [[m.depth,'dip'],[m.hours,'transit length'],[m.mag,'magnitude']]){
   assert.equal(!!value.placeholder,m.placeholders.includes(word),name+' '+word)
   if(value.placeholder){assert.match(value.source,/Placeholder/);assert.ok(m.note.includes(word),name+' note names '+word)}
   assert.ok(Number.isFinite(value.v)&&value.v>0,name+' '+word+' value')
  }
 }
 assert.ok(discovered>2500,'transit-discovered planets covered: '+discovered)
 console.log('Practice mode wording and values: '+discovered+' transit-discovered, '+flagged+' other transiting, '+unknown+' not known to transit')
}
// Research on Safari (task 045): the native Intl path and an older-Safari stand-in (no shortOffset, hourCycle ignored) agree.
{
 const src=readFileSync('dist/explorer/research/site.js','utf8')
 const Real=Intl.DateTimeFormat
 const Old=function(locale,opt={}){
  if(opt.timeZoneName==='shortOffset')throw new RangeError('unsupported')
  const {hourCycle,...rest}=opt;return new Real(locale,rest)
 }
 const load=intl=>new Function('Intl',src+';return Site')({DateTimeFormat:intl})
 const modern=load(Real),old=load(Old)
 const times=[Date.UTC(2026,11,21,4),Date.UTC(2026,11,21,5),Date.UTC(2026,6,1,0,30),Date.UTC(2026,2,8,7,59)]
 for(const zone of ['America/New_York','America/Phoenix','Europe/London','Asia/Kolkata','Australia/Sydney','Pacific/Chatham','UTC'])for(const t of times){
  for(const k of ['localDate','tonight','offset','stamp'])assert.equal(old[k](t,zone),modern[k](t,zone),k+' '+zone)
  assert.equal(old.format(t,zone),modern.format(t,zone),zone)
 }
 assert.equal(old.localDate(Date.UTC(2026,11,21,5),'America/New_York'),'2026-12-21')// local midnight
 assert.equal(old.offset(times[0],'Asia/Kolkata'),'UTC+5:30')
 assert.equal(modern.stamp(times[0],'America/New_York'),'2026-12-21 04:00 UTC · local 2026-12-20 23:00 UTC−5 (America/New_York)')
 assert.equal(modern.stamp(times[0],'Not/AZone'),'2026-12-21 04:00 UTC')
 assert.equal(load(function(){throw new RangeError('x')}).format(times[0],'UTC'),'2026-12-21 04:00 UTC')
 // Next observable window: skips blocked and started windows, gives up after the span.
 const day=864e5,ev=(p,n)=>({p,n,mid:n*day,start:n*day-1000,ok:n%5===0}),e={p:{period:1},n:3}
 assert.equal(modern.nextWindow(e,0,{},0,ev).n,5)
 assert.equal(modern.nextWindow(e,0,{},5*day,ev).n,10)
 assert.equal(modern.nextWindow(e,12,{},0,ev).n,15)
 assert.equal(modern.nextWindow(e,0,{},0,(p,n)=>({...ev(p,n),ok:false})),null)
 assert.equal(modern.nextWindow({p:{},n:0},0,{},0,ev),null)
 console.log('Safari Intl fallback and next-window search passed')
}
await import('./planet-art-test.cjs')
await import('./sol-maps-test.cjs')
await import('./eclipses-test.cjs')
await import('./stellar-test.cjs')
await import('./spin-test.cjs')
await import('./activity-test.cjs')
await import('./stellar-class-test.cjs')
await import('./host-params-wiring-test.cjs')
await import('./star-gl-test.cjs')
await import('./star-class-visual-test.cjs')
await import('./planet-gl-test.cjs')
await import('./escape-test.cjs')
await import('./panel-science-test.cjs')
await import('./flight-director-test.cjs')
await import('./direct-images-test.cjs')
await import('./studio-sound-test.cjs')

await import('./host-population-test.cjs')
await import('./observed-film-test.cjs')
await import('./ux-quick-test.cjs')
// Earth Transit Zone (task 050): geometry, motion, transit numbers and the star snapshot against dist/local6.
await (await import('./etz-test.cjs')).default
await import('./spine-test.cjs')
await import('./studio-trust-test.cjs')
await import('./binary-test.cjs')
await import('./sol-test.cjs')
await import('./small-bodies-test.cjs')
await import('./sol-spine-test.cjs')
await import('./sol-space-test.cjs')
await (await import('./sky-from-test.cjs')).default
// Variable stars (task 068): the packed Gaia DR4 light curves against the sample, then the card and marks.
await (await import('./variables-test.cjs')).default
await (await import('./ar-sky-test.cjs')).default
