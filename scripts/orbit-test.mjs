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
