// Single-star stories must also work outside the GPU page loaded at export.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=n=>fs.readFileSync(path.join(__dirname,'../dist',n),'utf8');
const ctx={StarLink:{valid:r=>r&&r.key>=0,resolve:async r=>r.key===32?{hyg:{name:'Alnitak',p:[-185,-125,-10],v:[0,0,0],color:-.199}}:
 r.point?{gaia:r}:null},centerName:o=>o.hyg?.name||o.gaia.point.id,clamp:(x,l,h)=>Math.min(h,Math.max(x,l))};
const {Cinema,FlightStory}=vm.runInNewContext(read('cinema.js')+'\n'+read('explorer/flight-story.js')+';({Cinema,FlightStory})',ctx);
(async()=>{
 for(const ref of [{catalog:'hyg',key:32},{catalog:'gaia',key:29999999,point:{id:'123456789876543210',temp:4900,p:[11,87,-115],v:[.001,.0001,0]}}]){
  const film=await FlightStory.create(ref);
  assert.ok(FlightStory.valid(film.point));assert.equal(film.keys.length,5);
  assert.equal(FlightStory.valid({...film.point,p:[Infinity,0,0]}),false);
  assert.equal(FlightStory.valid({...film.point,v:[2,3]}),false);
  assert.ok(!film.route&&!film.documentary);
  assert.equal(film.point.temp,ref.point?.temp||0);
  for(let frame=0;frame<=450;frame++){
   const k=Cinema.sample(film.keys,frame/450);
   for(const key of Cinema.channels)assert.ok(Number.isFinite(k[key]));
   assert.ok(k.distance>.05);
   if(frame>144)assert.ok(Math.hypot(k.x-film.point.p[0],k.y-film.point.p[1],k.z-film.point.p[2])<1e-6);
  }
 }
 assert.equal(await FlightStory.create({catalog:'hyg',key:999}),null);
 console.log('Single-star HYG and detached Gaia camera paths verified at 30 fps for 15 seconds each.')
})().catch(e=>{console.error(e);process.exitCode=1});
