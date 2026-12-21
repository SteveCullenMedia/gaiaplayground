const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict"),path=require("node:path");
const root=process.argv[2]||'dist';
const read=name=>fs.readFileSync(path.join(root,name),'utf8');
const ctx=vm.createContext({get:async name=>JSON.parse(read(name)),clamp:(v,a,b)=>Math.max(a,Math.min(b,v)),console});
for(const name of ['cinema.js','orbits.js','explorer/planet-physics.js','explorer/stellar-class.js','explorer/tours.js'])vm.runInContext(read(name),ctx);
const {Cinema,Tours,Orbits}=vm.runInContext('({Cinema,Tours,Orbits})',ctx);
(async()=>{
 const hosts=await Tours.ready(), stops=['GJ 436','TRAPPIST-1','55 Cnc'];
 const cut=Tours.create(stops,false,false);
 assert.equal(cut.keys.length,10);assert.equal(cut.duration,30);
 for(const [i,name] of stops.entries()){
  const a=hosts.get(name);
  const b=Cinema.sample(cut.keys,(i+.56)/3);
  assert.deepEqual([b.x,b.y,b.z],Array.from(a.p));
  for(const planet of Tours.system(name).plotted){
   let x=Orbits.position(planet,0),y=Orbits.position(planet,planet.period);
   assert(Math.hypot(x[0]-y[0],x[1]-y[1])<1e-9);
  }
 }
 assert.throws(()=>Tours.create([],false,false));assert.throws(()=>Tours.create([...stops,...stops,'GJ 436'],false,false));assert.throws(()=>Tours.create(['no such host'],false,false));
 let count=0,usable=0;
 for(const h of hosts.values()){
  let model=Tours.system(h.name);
  if(!model.plotted.length)continue;
  usable++;
  for(const p of model.plotted){const v=Orbits.position(p,1.2);assert(v.every(Number.isFinite));count++}
 }
 console.log('OK ·',usable,'host stars with',count,'plotted orbits. Three camera rendezvous and all default orbital cycles checked.');
})().catch(e=>{console.error(e);process.exit(1)});
