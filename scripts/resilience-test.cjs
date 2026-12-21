// Exercise the production timing and page lifecycle with synthetic browser
// events. The WebGL driver is stubbed, so these tests do not measure FPS.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=n=>fs.readFileSync(__dirname+'/../dist/'+n,'utf8');
const noop=()=>{},canvas=new Proxy({createRadialGradient:()=>({addColorStop:noop})},{get:(o,k)=>o[k]??noop});
function element(){
 const events=new Map();
 return {style:{setProperty:noop},classList:{add:noop,remove:noop,toggle:noop,contains:()=>false},
  min:0,max:100,value:'0',setAttribute:noop,getContext:()=>canvas,setPointerCapture:noop,
  append:noop,before:noop,after(n){this.next=n},replaceChildren:noop,firstChild:{after:noop},
  addEventListener(n,f){if(!events.has(n))events.set(n,new Set());events.get(n).add(f)},
  removeEventListener(n,f){events.get(n)?.delete(f)},emit(n,e={}){for(const f of events.get(n)||[])f({type:n,...e})},
  click(){this.onclick?.()}
 }
}
const els=new Map(),document=Object.assign(element(),{
 body:element(),createElement:element,querySelectorAll:()=>[],
 getElementById(id){if(!els.has(id))els.set(id,element());return els.get(id)}
});
let now=1;
const sandbox=vm.createContext({assert,document,window:element(),performance:{now:()=>now},advance:t=>now+=t,
 console,atob,URLSearchParams,location:{search:'',hash:''},setTimeout:noop,clearTimeout:noop,
 requestAnimationFrame:f=>f(now),innerWidth:390,innerHeight:844,devicePixelRatio:2});
const run=s=>vm.runInContext(s,sandbox);
const app=read('app.js');
run(app.slice(0,app.lastIndexOf('requestAnimationFrame(frame);init();')));
run(`
mode=1;previewStars=false;cinema={active:false};observatory={active:false,layout(){}};
const device={isContextLost:()=>false};gl=device;initialized=true;
let fraction,restores=0;
draw3=()=>{qualityStep();fraction=fastDraw?detailFraction:1};
init3=()=>{restores++;gl=device;for(const p of pages)p.gpu={new:true}}
`);
run(read('explorer/selection.js'));
run(read('explorer/resilience.js'));
run(`
const down=pointerId=>cv.onpointerdown({pointerId,clientX:pointerId*60,clientY:100});
down(1);down(2);down(3);assert.equal(fingers.size,2);assert(pair);
cv.emit('lostpointercapture',{pointerId:2});assert.equal(fingers.size,1);assert.equal(pair,null);
innerWidth=844;innerHeight=390;window.emit('orientationchange');assert(!fingers.size);
assert.equal(W,844);assert.equal(H,390);assert.equal(tap,null);
down(1);window.emit('blur');assert(!fingers.size);
down(1);document.hidden=true;document.emit('visibilitychange');assert(!fingers.size);document.hidden=false;
for(const n of [5000000,10000000,15000000,20000000,30000000]){
 starCount=n;detailFraction=Math.min(1,12e6/n);const before=detailFraction;
 down(2);draw3();assert(fraction*n<=5e6);assert.equal(before,detailFraction);
 advance(250);draw3();assert(fraction<=detailFraction);
 stillShot=true;draw3();assert.equal(fraction,1);stillShot=false;
 window.emit('blur');advance(220);draw3();assert.equal(fraction,1)
}
let readbacks=0;
device.bindBuffer=()=>{};
device.getBufferSubData=(_,offset,out)=>{
 readbacks++;
 const v=new Float32Array(out.buffer);v[0]=offset/28+2;v[1]=5;v[2]=10;
 const s=new Int16Array(out.buffer);s[6]=130;s[13]=10;
};
starCount=30000000;
live.push({start:29999998,n:2,gpu:{},ids:[12n,13n]});
for(let j=0;j<30;j++){
 assert.equal(starInfo(29999998).x,2);assert.equal(starInfo(29999999).x,3);
 assert(xyz(29999999,10000)[0]>3)
}
assert.equal(readbacks,2);
live.length=0;starCache=null;
live.push({start:29999998,n:2,gpu:{},ids:[14n,15n]});
assert.equal(starInfo(29999998).id,'14');assert.equal(readbacks,3);
live.length=0;starCache=null;
const first={n:150000,start:0,gpu:{}},extra={n:150000,start:150000,gpu:{},
 v:[5,6,7],s:[0,0,0,0,0,0,1,2,3,4,20,30,40,1],ids:[7654321234567891234n]};
pages.push(first,extra);live.push(first,extra);starCount=loaded=300000;tier=requested=1;
center={index:150000};picked={index:150000};base=[5,6,7];dist=6;year=1200;cameraCaption();
let prevented=false;
gl={isContextLost:()=>true};graphicsFallback();
buffer.emit('webglcontextlost',{preventDefault:()=>{prevented=true}});
assert(prevented);assert.equal(gl,null);assert.equal(loaded,150000);assert.equal(first.gpu,null);
assert.equal(picked.gaia.point.id,'7654321234567891234');assert.equal(center.gaia.key,150000);
assert.equal(StarLink.ref(picked).point.p[0],5);assert.equal(dist,6);assert.equal(year,1200);
buffer.emit('webglcontextrestored');assert.equal(restores,1);assert(first.gpu.new);
assert.equal(requested,0);assert.equal($('perf').next.hidden,false);
buffer.emit('webglcontextrestored');assert.equal(restores,1);
picked={hyg:{name:'Alnitak',h:32}};buffer.emit('webglcontextlost',{preventDefault(){}});
assert.equal(picked.hyg.h,32);buffer.emit('webglcontextrestored');assert.equal(restores,2);
`);
console.log('Explorer drag budgets, GPU readback caching, interrupted gestures, orientation and graphics reset recovery passed.');

// A temporary canvas resize or invalid backing store must preserve Systems.
{
 const source=read('explorer/observatory.js');
 const body=source.slice(source.indexOf(' function tick(now)'),source.indexOf(' api.begin='));
 const ticks=[];
 const state={scene:{running:()=>true,draw(w,h,dt){
  ticks.push(dt);if(ticks.length===1)throw new DOMException('Transient canvas failure','InvalidStateError')
 }},w:0,h:720,needsDraw:true,last:0,d:1,c:{setTransform:noop},retryFrame:false,background:{},
 console:{warn:noop,error:noop},layout:noop,close:()=>assert.fail('Lost system'),DOMException};
 const tick=vm.runInNewContext(body+';tick',state);
 tick(10);assert.equal(ticks.length,0);
 state.w=960;tick(100);assert(state.retryFrame&&state.needsDraw);
 tick(160);assert(!state.retryFrame);tick(180);
 assert.deepEqual(ticks,[0,0,.02]);
 console.log('Systems recovers a transient canvas failure without advancing the clock twice.')
}
