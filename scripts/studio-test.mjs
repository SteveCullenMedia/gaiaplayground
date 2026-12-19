// Execute the same scripts and event handlers as the editor, with a minimal DOM,
// a deterministic encoder double and camera assertions independent of a browser.
import {readFileSync} from 'node:fs'
import {createContext,runInContext} from 'node:vm'
import assert from 'node:assert/strict'
const read = f => readFileSync(new URL('../dist/'+f,import.meta.url),'utf8')
const explorer=process.argv.includes('--explorer'),prefix=explorer?'explorer/':''
const noop=()=>{},nodes=new Map()
const canvas=new Proxy({createRadialGradient:()=>({addColorStop:noop}),createLinearGradient:()=>({addColorStop:noop})},{get:(o,k)=>o[k]??noop})
function element(){
 const classes=new Set()
 return {classList:{add:v=>classes.add(v),remove:v=>classes.delete(v),toggle:(v,b)=>b?classes.add(v):classes.delete(v),contains:v=>classes.has(v)},
  style:{setProperty:noop},children:[],clientWidth:1024,clientHeight:660,value:'1',min:0,max:100,
  addEventListener:noop,setAttribute:noop,removeAttribute:noop,getContext:()=>canvas,querySelector:()=>element(),
  before:noop,append(...c){this.children.push(...c)},replaceChildren(){this.children=[]},firstChild:{after:noop},setPointerCapture:noop,
  focus:noop,pause:noop,load:noop,click(){return this.onclick?.()}}
}
const el=id=>{assert.ok(nodes.has(id),'Missing element '+id);return nodes.get(id)}
for(const [,id] of read(prefix+'index.html').matchAll(/\bid="([^"]+)"/g)){
 assert.ok(!nodes.has(id),'Duplicate element '+id)
 nodes.set(id,element())
}
const document={body:element(),createElement:element,querySelectorAll:q=>q==='#csPins button'?el('csPins').children:q==='#csFilms button'?el('csFilms').children:[],addEventListener:noop,getElementById:el}
const stash=new Map()
const frames=[]
class VideoFrame{
 constructor(c,o){this.t=o.timestamp;this.w=c.width;this.h=c.height}
 close(){frames.push(this)}
}
class VideoEncoder{
 static async isConfigSupported(){return {supported:true}}
 constructor(opts){this.opts=opts}
 configure(){}
 encode(f,o){
  this.opts.output({type:o.keyFrame?'key':'delta',timestamp:f.t,byteLength:1,copyTo:noop},{decoderConfig:{description:new Uint8Array([1])}})
 }
 flush(){}
 close(){}
}
const ctx=createContext({assert,document,window:{addEventListener:noop,VideoEncoder,VideoFrame},performance,
 innerWidth:1024,innerHeight:768,devicePixelRatio:2,location:{hash:'',search:''},
 setTimeout:fn=>queueMicrotask(fn),clearTimeout:noop,requestAnimationFrame:noop,atob,console,hostsFixture:JSON.parse(read('hosts7.json')),
 URLSearchParams,URL,Blob,VideoFrame,VideoEncoder,navigator:{},matchMedia:()=>({matches:true}),
 localStorage:{getItem:k=>stash.get(k),setItem:(k,v)=>stash.set(k,v),removeItem:k=>stash.delete(k)}})
const run=(s,f)=>runInContext(s,ctx,{filename:f,displayErrors:false})
const app=read('app.js')
run(app.slice(0,app.lastIndexOf('requestAnimationFrame(frame);init();')),'app.js')
for(const s of ['cinema.js',prefix+'studio.js'])run(read(s),s)
run(`
mode=1;hostData=hostsFixture;loadStarter();previewStars=false;starCount=loaded=150000;
const tr=hostData.find(h=>h.name==='TRAPPIST-1');
for(const t of tiers){
 const films=Cinema.films(t.radius,tr.p);
 assert.equal(films.length,5)
 for(const f of films){
  for(const k of f.keys){
   const snap=Cinema.sample(f.keys,k.t)
   for(const c of Cinema.channels)assert.ok(Math.abs(snap[c]-k[c])<1e-7)
  }
  for(let i=0;i<=240;i++){
   const v=Cinema.sample(f.keys,i/240)
   assert.ok(Cinema.channels.every(c=>Number.isFinite(v[c])))
   assert.ok(v.distance>0&&v.fov>0&&v.fov<120)
  }
 }
}
hostMode=true;hostRadius=100;updateHosts();starMode=3;center={host:tr};base=tr.p;dist=5;yaw=2;pitch=.4;
$('launchStudio').click();assert.ok(cinema.active);assert.equal($('csFilms').children.length,5)
for(const [i,b] of $('csFilms').children.entries()){
 b.click();$('csPlay').click();cinema.tick(1000);cinema.tick(11000);assert.ok(cinema.playing)
 if(i===2)assert.equal(year,0)
 if(i===3)assert.equal(starMode,2)
 cinema.tick(21000);assert.ok(!cinema.playing)
 if(i===1)assert.deepEqual(base,[...tr.p])
}
$('csFrom').click();assert.equal(dist,5);assert.ok(Math.abs(yaw-2)<1e-10);
$('csTall').click();assert.equal(W,720);assert.equal(H,1280);
$('csSeek').oninput({target:{value:5000}});$('csFwd').click();$('csKey').click()
assert.equal($('csPins').children.length,3)
$('csTime').oninput({target:{value:6200}});$('csTime').onchange();
assert.equal($('csPins').children[1].style.left,'62%');
$('csRemove').click();assert.equal($('csPins').children.length,2)
$('csUndo').click();assert.equal($('csPins').children.length,3)
$('csMine').click();assert.equal($('csPins').children.length,3)
$('csMove').selectedIndex=2;$('csBuild').click();$('csPins').children[1].click();assert.equal(year,100000);
$('csExit').click();assert.ok(!cinema.active);assert.equal(W,1024);assert.equal(lens,1);assert.equal(bank,0);
assert.equal(center.host,tr);assert.equal(dist,5);assert.equal(starMode,3);assert.equal(hostRadius,100);
$('launchStudio').click();$('csTall').click();
$('csRate').value=24;$('csPixels').value=1.5;$('csDuration').onchange({target:{value:'6'}});
$('csOutput').click()
`,'editor')
await new Promise(setImmediate)
assert.equal(el('csRender').disabled,false)
const pending=el('csRender').click()
el('csAbort').click();await pending
assert.ok(el('csShade').hidden)
el('csOutput').click();await new Promise(setImmediate)
await el('csRender').click()
assert.ok(!el('csResult').hidden)
assert.equal(frames.length,144)
for(const [i,f] of frames.entries()){
 assert.equal(f.t,Math.round(i*1e6/24));assert.equal(f.w,1080);assert.equal(f.h,1920)
}
if(explorer){
 for(const [format,scale,width,height] of [['Square',1.5,1080,1080],['Square',1,720,720],['Wide',1,1280,720]]){
  el('csClose').click();frames.length=0
  el('cs'+format).click();el('csPixels').value=scale
  el('csOutput').click();await new Promise(setImmediate);await el('csRender').click()
  assert.equal(frames.length,144)
  for(const [i,f] of frames.entries()){
   assert.equal(f.t,Math.round(i*1e6/24));assert.equal(f.w,width);assert.equal(f.h,height)
  }
 }
 console.log('Explorer fixed-time exports passed with mock encoder at 1080 square, 720 square and 720 landscape.')
}
el('csClose').click();el('csExit').click()
console.log('Studio passed all tier paths, playback, persistence, undo, cancellation and fixed-time portrait export.')
run(`
$('launchStudio').click();
$('csFilms').children[0].click();
$('csNext').click();const poseA=dist;
$('csHosts').click();assert.ok(hostMode);
$('csColor').onchange({target:{selectedIndex:2}});
$('csNext').click();assert.ok(hostMode);assert.equal(starMode,2);
$('csHosts').click();assert.ok(!hostMode);
$('csColor').onchange({target:{selectedIndex:4}});
$('csPrev').click();assert.ok(hostMode);assert.equal(starMode,2);assert.equal(dist,poseA);
$('csKey').click();$('csPrev').click();assert.ok(!hostMode);assert.equal(starMode,0);
$('csNext').click();assert.ok(hostMode);assert.equal(starMode,2);
$('csExit').click();$('launchStudio').click();assert.ok(hostMode);assert.equal(starMode,2);
$('csNext').click();assert.equal(starMode,4);assert.ok(!hostMode);
$('csMine').click();$('csSeek').oninput({target:{value:3000}});
assert.equal(starMode,2);assert.ok(hostMode);
$('csSeek').oninput({target:{value:8000}});assert.ok(!hostMode);assert.equal(starMode,4);
$('csExit').click();
`,'look-keys')
console.log('Look keys survive navigation, camera updates, reverse scrubbing and reopening.')
