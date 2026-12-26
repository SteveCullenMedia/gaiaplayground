// Task 066: the small-body list, its positions against JPL Horizons vectors, orbit lines and the Sol hooks.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const dist=path.join(__dirname,'../dist'),read=n=>fs.readFileSync(path.join(dist,n),'utf8');
const data=JSON.parse(read('explorer/sol/small-bodies.json'));
const A=require('../dist/explorer/astro.js');
const ctx={Astronomy:A,location:{search:''},Date,Math,Number,String,Object,Array,Float32Array,URLSearchParams,performance,console,
 fetch:async()=>({ok:true,json:async()=>data})};
ctx.window=ctx;vm.createContext(ctx);
for(const f of ['explorer/sol.js','explorer/small-bodies.js'])vm.runInContext(read(f),ctx);
vm.runInContext('this.Sol=window.Sol;this.SmallBodies=window.SmallBodies',ctx);
const {Sol,SmallBodies:S}=ctx;
(async()=>{
 assert.equal(await S.load(),true);
 // The list: what was asked for is there, every value is finite, names are unique.
 assert.ok(data.asteroids.length>=4000&&data.comets.length>=400&&data.moons.length>=18,'counts');
 assert.equal(S.count,data.asteroids.length+data.comets.length+data.moons.length);
 assert.ok(data.asteroids.filter(r=>r[2]==='tj').length>=500,'trojans');
 const ids=new Set();
 for(const r of data.asteroids){assert.ok([4,5,6,7,8,9,10].every(k=>Number.isFinite(r[k]))&&r[5]>0&&r[6]>=0&&r[6]<1,'elements '+r[0]);assert.ok(!ids.has(r[0]));ids.add(r[0])}
 for(const r of data.comets)assert.ok([3,4,5,6,7,8,9].every(k=>Number.isFinite(r[k]))&&r[5]>0,'comet '+r[0]);
 assert.ok(!data.asteroids.some(r=>r[0]==='134340'),'Pluto is not listed twice');

 // Positions on 2027-01-01 00:00 TDB against JPL Horizons vectors read 2026-12-26 (AU, ecliptic J2000).
 const REF={"1 Ceres":[-0.682709831,2.509454198,0.205198813],"4 Vesta":[1.951266052,1.577987391,-0.28444231],"433 Eros":[0.9397262,-1.515300284,-0.014652881],"1P/Halley":[-19.304845254,27.47856919,-9.841590353],"2P/Encke":[0.653044679,0.686966216,0.181345512],"C/2023 A3 (Tsuchinshan-ATLAS)":[0.28780098,-7.202100478,5.889747854],"Miranda":[0.000444582,-0.000233908,-0.000709228],"Nereid":[-0.00941601,-0.005261294,-0.00089322],"Deimos":[-3.4003e-05,0.000150992,2.4814e-05]};
 const LIMIT={"1 Ceres":.1,"4 Vesta":.1,"433 Eros":.1,"1P/Halley":.5,"2P/Encke":1,"C/2023 A3 (Tsuchinshan-ATLAS)":.2,Miranda:2,Nereid:1,Deimos:.3};
 const angle=(a,b)=>Math.acos(Math.min(1,(a[0]*b[0]+a[1]*b[1]+a[2]*b[2])/Math.hypot(...a)/Math.hypot(...b)))/(Math.PI/180);
 Sol.epoch=Date.parse('2027-01-01T00:00:00Z')-69184;
 for(const [name,v] of Object.entries(REF)){
  const o=S.find(name);assert.ok(o,name+' found');
  let q=Sol.helio(o.id,0);
  if(o.kind==='moon'){const p=Sol.helio(o.parent,0);q=q.map((x,k)=>x-p[k])}
  const off=angle(q,v);
  assert.ok(off<LIMIT[name],name+' is '+off.toFixed(3)+' deg from Horizons');
  assert.ok(Math.abs(Math.hypot(...q)/Math.hypot(...v)-1)<.03,name+' distance');
 }
 // Every body has a finite position now, and the orbit line runs through it (plane coordinates).
 let worst=0;
 for(const r of [...data.asteroids.slice(0,300),...data.comets,...data.moons]){
  const id='sb:'+(r.id?'moon:'+r.id:r[0]),o=S.find(r.name||(r.length>12?(r[1]&&/^\d+$/.test(r[0])?r[0]+' '+r[1]:r[1]||r[0]):r[1]));
  assert.ok(o,id);
  const q=Sol.position(o,0);assert.ok(q.every(Number.isFinite),o.name+' position');
  const line=S.orbit(o,0);assert.ok(line.length>100&&line.every(p=>p.every(Number.isFinite)),o.name+' orbit');
  if(o.kind==='asteroid'){const near=Math.min(...line.map(p=>Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2])));worst=Math.max(worst,near/o.a)}
 }
 // The line has a vertex on the body itself (to rounding), so it runs through it at any zoom.
 assert.ok(worst<1e-9,'orbit lines pass their bodies: '+worst);
 for(const name of ['1P/Halley','C/2023 A3 (Tsuchinshan-ATLAS)','Miranda','Nereid']){
  const o=S.find(name),q=Sol.position(o,0),near=Math.min(...S.orbit(o,0).map(p=>Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2])));
  assert.ok(near<1e-8,name+' line misses by '+near+' AU')
 }
 // An open (hyperbolic) path and a parabola's neighbours stay finite far from perihelion.
 for(const [e,q] of [[6.1,1.36],[1,1],[1.0001,.9],[.99999,.5]])for(const dt of [-4e4,-10,0,10,4e4])assert.ok(S.conic(e,q,dt).every(Number.isFinite),'conic '+e+' '+dt);
 assert.ok(Math.abs(Math.hypot(...S.conic(.5,2,0))-2)<1e-9,'periapsis distance');

 // Sol hands small bodies over: card rows, caption, sources.
 for(const name of ['1 Ceres','433 Eros','1P/Halley','Miranda','99942 Apophis']){
  const o=S.find(name),rows=Sol.facts(o,0),text=Sol.caption(o),links=Sol.sources(o);
  assert.ok(rows.length>5&&rows.every(([k,v])=>k&&v&&!/NaN|undefined|null/.test(v)),name+' rows '+JSON.stringify(rows));
  assert.ok(!/undefined|NaN/.test(text)&&/approximat|not an ephemeris/.test(text),name+' says it is approximate');
  assert.ok(links.length>=2&&links.every(l=>/^https:\/\//.test(l.url)),name+' sources');
 }
 assert.match(Sol.caption(S.find('99942 Apophis')),/13 April 2029/);
 assert.equal(S.search('halley')[0].name,'1P/Halley');assert.equal(S.search('vesta')[0].name,'4 Vesta');
 // Names Sol itself owns are not taken over.
 for(const n of ['Earth','Titan','Pluto','Sun'])assert.equal(S.is(n),false,n);
 // Offline pack: the list and the three maps at 1024.
 const sw=read('explorer/sw.js');
 for(const f of ['small-bodies.json','ceres-color-1024.webp','vesta-color-1024.webp','bennu-color-1024.webp'])assert.ok(sw.includes('/explorer/sol/'+f),'offline '+f);
 assert.ok(fs.statSync(path.join(dist,'explorer/sol/small-bodies.json')).size<600000,'list size');
 console.log('small-bodies-test: OK ('+S.count+' bodies)');
})().catch(e=>{console.error(e);process.exit(1)});
