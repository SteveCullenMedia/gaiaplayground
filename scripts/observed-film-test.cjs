// Use the production projection and the archive shipped with the offline pack.
const fs=require('node:fs'),assert=require('node:assert/strict');
const read=file=>fs.readFileSync(__dirname+'/../dist/'+file,'utf8');
const data=file=>JSON.parse(read(file));
const source=['orbits.js','explorer/orbit-correction.js','sightlines.js','geometry.js','sight.js','photometry.js','explorer/documentary.js'].map(read).join('\n');
const create=get=>Function('get','Cinema',source+';return {Documentary,Photometry}')(get,{key:(...a)=>a});
const index=data('explorer/research/tess.json'),calls=new Map();
const {Documentary:D,Photometry}=create(async file=>{
 calls.set(file,(calls.get(file)||0)+1);return data(file)
});
function frame(a,w,h,u,titles=true){
 const labels=[],dots=[];
 let depth=0,last;
 const c=new Proxy({
  save(){depth++},restore(){depth--},createRadialGradient(){return {addColorStop(){}}},
  fillText(text){labels.push(text)},
  arc(x,y,r){assert([x,y,r].every(Number.isFinite));last={x,y,r}},
  fill(){dots.push({...last,color:this.fillStyle})},
  lineTo(x,y){assert(Number.isFinite(x)&&Number.isFinite(y))}
 },{get:(target,key)=>target[key]??(()=>{})});
 D.render(c,w,h,a,.59+u*.41,titles);
 assert.equal(depth,0);
 return {labels,dots}
}
(async()=>{
 const name='HD 189733 b',cycle=2621;
 assert.equal(D.scene(name,cycle),null);
 for(const bad of [undefined,null,1.5,'2621',NaN,2631]){
  await assert.rejects(D.visit(name,bad))
 }
 await assert.rejects(D.visit('Unknown planet',cycle));
 const [one,two]=await Promise.all([D.visit(name,cycle),D.visit(name,cycle+1)]);
 assert.notDeepEqual(one.tess.rows,two.tess.rows);
 assert.equal(D.scene(name,2631),null);
 assert.equal(D.scene(name,cycle),one);
 assert.equal(D.scene(name).tess,undefined);
 const model=D.sequence(D.scene(name),100,false);
 assert(!('cycle' in model));
 assert(frame(D.scene(name),720,720,.5).labels.some(s=>s.includes('Light blocked')));
 const windows=[0,1].map(i=>data('explorer/research/windows-'+i+'.json'));
 let count=0;
 for(const [n,info] of Object.entries(index)){
  for(const k of info.cycles||[]){
   const a=await D.visit(n,k),visit=a.tess;
   assert.equal(visit.sector,info.sector);
   assert.equal(visit.key,info.key);assert.equal(visit.tic,info.tic);
   assert.equal(visit.cycle,k);assert.equal(D.scene(n,k),a);
   const rows=windows[info.part][n].find(v=>v.cycle===k).rows;
   assert.deepEqual(visit.rows,rows);
   assert(rows.every(([x,y])=>Math.abs(x)<=visit.half&&y>visit.lo&&y<visit.hi));
   const film=D.sequence(a,100,false);
   assert.equal(film.cycle,k);assert(!JSON.stringify(film).includes('"rows"'));
   for(const i of [0,91,180,282,360]){
    const offset=(i/360-.5)*visit.half/720;
    assert(Math.abs(Photometry.forceModel(a.g,offset,false)-a.curve[i])<1e-10)
   }
   count++
  }
 }
 assert.equal(count,308);
 for(const callsPerPack of calls.values())assert.equal(callsPerPack,1);
 for(const [w,h] of [[1280,720],[720,1280],[720,720]]){
  for(const u of [.16,.5,.84]){
   const {labels,dots}=frame(one,w,h,u,u!==.5);
   const samples=dots.filter(d=>d.r<4&&['#a9c7ff','#89b3ff8c'].includes(d.color));
   assert.equal(samples.length,one.tess.rows.length);
   const first=samples[0],last=samples.at(-1),rows=one.tess.rows;
   for(const [i,[x,y]] of rows.entries()){
    // A gap in observations occupies the corresponding time on the x axis.
    const spacing=(x-rows[0][0])/(rows.at(-1)[0]-rows[0][0]);
    assert(Math.abs((samples[i].x-first.x)/(last.x-first.x)-spacing)<1e-9)
   }
   const dt=(u-.5)*one.tess.half/720;
   const flux=100*(1-Photometry.forceModel(one.g,dt,false));
   assert(labels.some(s=>s.includes('Derived')&&s.includes(flux.toFixed(3)+'%')));
   assert(labels.some(s=>s.includes('Sector 54')&&s.includes('Cycle 2621')));
   const q=Photometry.at(one.g,dt,false),planet=dots.find(d=>d.color==='#040613');
   assert(Math.abs((planet.x-w/2)/planet.r*one.g.k-q.x)<1e-9)
  }
 }
 let offline=true;
 const retry=create(async file=>{
  if(offline&&file.includes('windows-'))throw Error('offline');
  return data(file)
 }).Documentary;
 await assert.rejects(retry.visit(name,cycle),/offline/);
 assert.equal(retry.scene(name,cycle),null);offline=false;
 assert.equal((await retry.visit(name,cycle)).tess.cycle,cycle);
 const invalid=create(async file=>file.includes('windows-')?{[name]:[{cycle,rows:[[0,100],[0,99]]}]}:data(file)).Documentary;
 await assert.rejects(invalid.visit(name,cycle),/Incomplete/);
 assert.equal(invalid.scene(name,cycle),null);
 console.log('Verified '+count+' TESS visits, cycle identity, model timing, three film layouts, source credits and archive failure handling.');
})().catch(e=>{console.error(e);process.exitCode=1});
