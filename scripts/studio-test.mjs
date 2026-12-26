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
if(explorer){
 // Task 071: 4:5, 4K with its fallbacks, the GIF writer and the share card's evidence labels.
 const choose=async(format,scale)=>{el('csClose').click();frames.length=0;el('cs'+format).click();el('csPixels').value=scale;el('csOutput').click();await new Promise(setImmediate)}
 const exported=async(width,height)=>{
  await el('csRender').click();assert.equal(frames.length,144)
  for(const [i,f] of frames.entries()){assert.equal(f.t,Math.round(i*1e6/24));assert.equal(f.w,width);assert.equal(f.h,height)}
 }
 await choose('Feed',1.5);assert.equal(run('W+"x"+H'),'720x900');assert.equal(run('cinema.project().feed'),true)
 await exported(1080,1350)
 await choose('Wide',3);assert.match(el('csSummary').textContent,/3840 × 2160/);await exported(3840,2160)
 await choose('Feed',3);assert.match(el('csSummary').textContent,/2160 × 2700/)
 assert.equal(run('cinema.project().feed'),true)
 await choose('Tall',3);assert.match(el('csSummary').textContent,/2160 × 3840/);assert.equal(run("'feed' in cinema.project()"),false)
 // Too little of the map budget left, a small device, or no 4K encoder: 1080p, and the dialog says why.
 for(const [setup,why,undo] of [
  ["globalThis.SolMaps={budget:()=>({limit:192*1048576,used:150*1048576})}",/budget is free/,"delete globalThis.SolMaps"],
  ["navigator.deviceMemory=4",/reports 4 GB/,"delete navigator.deviceMemory"],
  ["VideoEncoder.isConfigSupported=async c=>({supported:c.width<2000})",/cannot encode H.264 at 4K/,"VideoEncoder.isConfigSupported=async()=>({supported:true})"]]){
  run(setup);await choose('Wide',3)
  assert.match(el('csSupport').textContent,/4K is not available here, so this exports at 1080p/);assert.match(el('csSupport').textContent,why)
  assert.equal(el('csPixels').value,'1.5');await exported(1920,1080);run(undo)
 }
 assert.match(run('cinema.uhdBlocker(3840,2160,40e6,60)'),/film would hold about 287 MB/)
 assert.equal(run('cinema.uhdBlocker(3840,2160,40e6,20)'),'')

 for(const file of ['explorer/studio-mux.js','explorer/share-card.js'])run(read(file),file)
 // The GIF bytes are decoded here: header, loop extension, frame count and every pixel's colour.
 const width=40,height=30,paintFrame=n=>{const a=new Uint8Array(width*height*4);for(let y=0;y<height;y++)for(let x=0;x<width;x++){const i=(y*width+x)*4,on=x>=n*5&&x<n*5+8;a.set(on?[240,200,40,255]:[x*6,y*8,90,255],i)}return a}
 ctx.loopFrames=[0,1,2].map(paintFrame)
 const encode=()=>run('StudioGif.encode({width:40,height:30,frames:loopFrames,delay:8})').then(async b=>new Uint8Array(await b.arrayBuffer()))
 const gif=await encode();assert.deepEqual(gif,await encode())
 assert.equal(String.fromCharCode(...gif.slice(0,6)),'GIF89a');assert.equal(gif[6]+gif[7]*256,40);assert.equal(gif[8]+gif[9]*256,30)
 const palette=gif.slice(13,13+768);let at=13+768,decoded=0,shown=new Uint8Array(width*height)
 assert.equal(String.fromCharCode(...gif.slice(at+3,at+14)),'NETSCAPE2.0');at+=19
 const unlzw=data=>{
  let size=9,bits=0,value=0,i=0,table=[],prev=null;const out=[]
  const reset=()=>{table=Array.from({length:258},(_,k)=>k<256?[k]:[]);size=9;prev=null}
  reset()
  for(;;){
   while(bits<size){assert.ok(i<data.length);value|=data[i++]<<bits;bits+=8}
   const code=value&(1<<size)-1;value>>>=size;bits-=size
   if(code===256){reset();continue}
   if(code===257)return out
   const entry=code<table.length?table[code]:[...prev,prev[0]]
   out.push(...entry)
   if(prev&&table.length<4096){table.push([...prev,entry[0]]);if(table.length===1<<size&&size<12)size++}
   prev=entry
  }
 }
 while(gif[at]!==0x3b){
  assert.equal(gif[at],0x21);assert.equal(gif[at+4]+gif[at+5]*256,8);const clear=gif[at+3]&1?gif[at+6]:-1;at+=8
  assert.equal(gif[at],0x2c);at+=10;assert.equal(gif[at++],8)
  const data=[];while(gif[at]){data.push(...gif.slice(at+1,at+1+gif[at]));at+=gif[at]+1}at++
  const pixels=unlzw(data);assert.equal(pixels.length,width*height)
  pixels.forEach((v,i)=>{if(v!==clear)shown[i]=v})
  for(let i=0;i<shown.length;i+=7){
   const want=ctx.loopFrames[decoded].slice(i*4,i*4+3),got=palette.slice(shown[i]*3,shown[i]*3+3)
   for(let c=0;c<3;c++)assert.ok(Math.abs(want[c]-got[c])<=24,'GIF colour '+want+' became '+got)
  }
  decoded++
 }
 assert.equal(decoded,3)
 // A large noisy frame fills the code table and forces it to reset.
 let seed=1;const noise=new Uint8Array(200*200*4).map((_,i)=>(seed=seed*48271%2147483647)&255)
 ctx.noise=[noise]
 const big=new Uint8Array(await (await run('StudioGif.encode({width:200,height:200,frames:noise,delay:8})')).arrayBuffer())
 at=13+768+19+8+10+1
 const stream=[];while(big[at]){stream.push(...big.slice(at+1,at+1+big[at]));at+=big[at]+1}
 assert.equal(unlzw(stream).length,40000)

 // Share-card facts: every row carries a label from the shared vocabulary, and a missing value stays unknown.
 const facts=project=>{ctx.cardFilm=project;return run("ShareCard.facts(cardFilm,{hypothesis:['Possible thing']},{t:.5,tall:false,years:0,stars:150000,eye:3})")}
 const star=facts({point:{name:'Test star',p:[1,2,2],v:[0,0,0],temp:0,ref:{catalog:'gaia'}}})
 const row=name=>star.rows.find(r=>r.name===name)
 assert.deepEqual([row('Distance from the Sun').kind,row('Distance from the Sun').value],['measured','9.785 light-years'])
 assert.deepEqual([row('Temperature').kind,row('Temperature').value],['unknown','Unknown'])
 assert.equal(row('Radius').value,'Unknown');assert.equal(row('Not established').kind,'hypothesis')
 const field=facts({name:'My flight',keys:[]})
 assert.equal(field.rows.find(r=>r.name==='Camera distance from the Sun').value,'9.78 light-years')
 for(const r of [...star.rows,...field.rows])assert.ok(['measured','derived','hypothesis','illustration','unknown'].includes(r.kind))
 console.log('Studio formats: 4:5, 4K with fallbacks, GIF writer and share-card labels passed (mock encoder).')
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
if(explorer){
 // Open the exact archived visit, rebuild its project in the editor and
 // follow the same visit back to Systems. No flux array is saved in a film.
 ctx.fetch=async name=>({ok:true,json:async()=>JSON.parse(read(name))})
 for(const file of ['orbits.js','explorer/orbit-correction.js','sightlines.js','geometry.js','sight.js','photometry.js','explorer/documentary.js'])run(read(file),file)
 run("$('launchStudio').click()")
 await run("cinema.documentary('HD 189733 b',2621)")
 await new Promise(setImmediate)
 const project=run('cinema.project()')
 assert.equal(project.cycle,2621)
 assert.equal(project.documentary,'HD 189733 b')
 assert.equal(el('csVisit').value,'2621')
 assert.equal(el('csVisitActions').hidden,false)
 assert.ok(!JSON.stringify(project).includes('rows'))
 const lib=read('explorer/library.js')
 const validate=run("(()=>{"+lib.slice(lib.indexOf(' const check='),lib.indexOf(' let bad='))+";return validate})()")
 const view={kind:'studio',project,tier:0,title:project.name}
 validate(view)
 for(const cycle of ['2621',2.5,Infinity])assert.throws(()=>validate({...view,project:{...project,cycle}}))
 let link
 ctx.Desk={system:(name,params)=>link={name,params}}
 run("$('csVisitExplore').click()")
 assert.equal(link.params.get('system'),link.name)
 assert.equal(link.params.get('cycle'),'2621')
 assert.equal(link.params.get('transit'),'1')
 assert.equal(link.params.get('tess'),'1')
 await run("cinema.documentary('HD 189733 b',2631)")
 assert.equal(run('cinema.project().cycle'),2621)
 await run("cinema.documentary('HD 189733 b')")
 assert.equal(run('cinema.project().cycle'),undefined)
 assert.equal(el('csVisitActions').hidden,true)
 run("cinema.openProject("+JSON.stringify(project)+")")
 await new Promise(setImmediate)
 assert.equal(el('csVisit').value,'2621')
 assert.equal(run('cinema.project().cycle'),2621)
 const research=read('explorer/research/research.js')
 const cycleOf=Function('e','kind','sourceInfo','overlay','missionIndex',research.slice(research.indexOf('function filmCycle()'),research.indexOf('function visitLinks()'))+';return filmCycle()')
 const index=JSON.parse(read('explorer/research/tess.json')),event={p:{name:project.documentary},n:2621},info=index[event.p.name]
 assert.equal(cycleOf(event,'tess',info,null,index),2621)
 assert.equal(cycleOf(event,'demo',null,{info,cycle:2622},index),2622)
 assert.equal(cycleOf(event,'tess',{tic:info.tic,sector:info.sector},null,index),null)
 assert.equal(cycleOf(event,'demo',null,null,index),null)
 console.log('Research source identity, TESS project selection, model-only films and exact visit restoration passed.')
}
