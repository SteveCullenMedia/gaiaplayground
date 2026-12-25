// Real packed Gaia rows, production transforms and Earth renderer. No GPU.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const file=n=>path.join(__dirname,'..','dist',n),read=n=>fs.readFileSync(file(n),'utf8');
const empty=()=>{},arcs=[];
const canvas=new Proxy({
 createRadialGradient:()=>({addColorStop:empty}),createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
 arc:(x,y,r)=>{if(r===13)arcs.push([x,y])}
},{get:(o,k)=>o[k]??empty});
const el=()=>({style:{setProperty:empty},classList:{add:empty,remove:empty,toggle:empty,contains:()=>false},
 getContext:()=>canvas,setAttribute:empty,addEventListener:empty,append:empty,before:empty,replaceChildren:empty,firstChild:{after:empty},
 min:0,max:100,value:'1',click(){this.onclick?.()}});
const els=new Map(),document={createElement:el,addEventListener:empty,querySelectorAll:()=>[],
 getElementById(id){if(!els.has(id))els.set(id,el());return els.get(id)}};
const fixture=n=>{
 const b=fs.readFileSync(file(n.split("?")[0]));return b.buffer.slice(b.byteOffset,b.byteOffset+b.length)
};
const ctx=vm.createContext({assert,document,window:{addEventListener:empty},innerWidth:390,innerHeight:844,
 devicePixelRatio:1,location:{hash:'',search:''},performance,Date,URLSearchParams,Blob,Response,DecompressionStream,
 console,setTimeout:empty,clearTimeout:empty,atob,arcs,fixture,Astronomy:require(file('explorer/astro.js')),
 fetch:async n=>({ok:true,arrayBuffer:()=>fixture(n),json:()=>JSON.parse(read(n))})});
const run=s=>vm.runInContext(s,ctx,{displayErrors:false});
const app=read('app.js');
run(app.slice(0,app.lastIndexOf('requestAnimationFrame(frame);init();')));
run(read('sky-math.js'));
run(`
let earthScene;
cinema={active:false};observatory={active:false,kind:()=>'earth',begin:()=>()=>true,c:ctx,
 invalidate(){},panel(){},snapshot(){return this.earthState()},open(s){earthScene=s;this.active=true}};
`);
run(require('./url-module.cjs').source);
run(read('explorer/earth.js'));
run(read('explorer/selection.js'));
run(`(async()=>{
 const O=observatory,go=()=>true;
 await O.earth();
 previewStars=true;mode=0;
 await O.point(1234,true);
 const first=StarLink.source();
 assert.equal(first.key,1234);assert.ok(StarLink.valid(first)&&first.point);
 const head=tiers[0].parts[0],tail=manifest.at(-1),key=tiers.at(-1).n-1,start=key+1-tail.n;
 const page=async(part,j)=>makePage(await unpackLocal(fixture(part.path),part.n,j),part.n,j);
 const small=await page(head,0);
 live.length=0;live.push(small,await page(tail,start));starCount=key+1;previewStars=false;mode=1;
 assert.deepEqual(first,StarLink.ref({index:first.key}));
 const r=StarLink.ref({index:key}),p=xyz(key,0);
 assert.ok(StarLink.valid(r));assert.ok(!StarLink.valid({...r,point:{...r.point,p:[0,NaN,1]}}));
 await StarLink.apply('earth',r,false,go);
 const a=JSON.parse(JSON.stringify(O.earthState()));
 assert.equal(a.target.point.id,starInfo(key).id);assert.equal(a.selected,-1);
 assert.ok(StarLink.same(StarLink.source(),r));
 // An equatorial observer sees this star near transit and below the horizon twelve hours later.
 const d=Date.UTC(2026,6,2,0),basis=Horizon.observer(d,0,0);
 const coord=Horizon.mul(basis.local,p.map((x,i)=>x+(basis.years-17.5)*r.point.v[i]));
 const east=Math.atan2(coord[0],coord[2])*180/Math.PI;
 a.city='custom';a.lat=0;a.lon=east;a.date=d;a.mag=1;a.air=false;
 a.localGaia=false;
 for(const hour of [0,12]){
  await O.earth({...a,date:d+3600000*hour});
  arcs.length=0;earthScene.draw(390,844,0);
  assert.equal($('obScale').textContent.includes('Below horizon'),hour===12);
  assert.equal($('obScale').textContent.includes('Position only'),hour===0);
  assert.equal(arcs.length,hour===0?1:0);
  if(!hour)assert.ok(Math.hypot(arcs[0][0]-195,arcs[0][1]-422)<.001)
 }
 const restored=StarLink.source();
 const savedPage=live.pop();starCount=150000;starCache=null;O.active=false;
 await StarLink.apply('space',restored,false,go);
 assert.equal(picked.gaia.key,key);assert.deepEqual(centerAt(picked),p);
 details(picked);$('magHere').click();assert.equal(visibility.save().origin.idx,key);
 flyTo(picked);arrive();assert.deepEqual(base,p);
 assert.equal(await StarLink.resolve({catalog:'gaia',key}),null);
 assert.equal(StarLink.same(r,{...r,point:{...r.point,id:'12'}}),false);
 live.push(savedPage);starCount=key+1;StarLink.draw();
 assert.equal(picked.index,key);assert.equal(center.index,key);assert.ok(!picked.gaia);
 console.log('Earth transfer, horizon markers, saved position, fly-to and observer passed for Gaia row '+key)
})()`).catch(e=>{console.error(e);process.exitCode=1});
