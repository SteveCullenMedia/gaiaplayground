// Render the production Studio disk shader into ordinary byte arrays. No
// GPU, installed fonts, DOM or external canvas implementation required.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=name=>fs.readFileSync(path.join(__dirname,'../dist',name),'utf8');
const document={createElement(){
 const tile={};
 tile.getContext=()=>({
  createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
  putImageData(image){tile.pixels=image.data}
 });
 return tile
}};
const script=['cinema.js','orbits.js','explorer/evidence.js','explorer/planet-physics.js','explorer/stellar-class.js','explorer/tours.js'].map(read).join('\n');
const get=async name=>JSON.parse(read(name));
const render=vm.runInThisContext('(function(document,get,clamp){'+script+';return {...Tours,physics:PlanetPhysics}})')(document,get,(v,a,b)=>Math.min(b,Math.max(a,v)));
let depth=0,frames=[],texts=[],ox=0,oy=0,stack=[];
const c=new Proxy({
 save(){stack.push([ox,oy,this.globalAlpha]);depth++},
 restore(){[ox,oy,this.globalAlpha]=stack.pop();depth--},
 translate(x,y){ox+=x;oy+=y},globalAlpha:1,
 drawImage(tile,x,y,w,h){
  assert([x,y,w,h].every(Number.isFinite)&&w>0&&h>0);
  frames.push({data:tile.pixels.slice(),width:tile.width,x:ox+x+w/2,y:oy+y+h/2,r:w/2,alpha:this.globalAlpha})
 },
 fillText(s){texts.push(s)}
},{get(o,k){return o[k]??((...args)=>{
 for(const val of args)if(typeof val==='number')assert(Number.isFinite(val));
 return {addColorStop(){}}
})}});
const mean=({data,width},lo=0,hi=1)=>{
 let sum=0,count=0;
 for(let i=0;i<data.length;i+=4){
  const n=i/4,r=Math.hypot((n%width+.5)*2/width-1,(Math.floor(n/width)+.5)*2/width-1);
  if(r<lo||r>hi)continue;
  count++;sum+=data[i]+data[i+1]+data[i+2]
 }
 return sum/count
};
(async()=>{
 await render.ready();
 // Explicit Teff: a star without one is a neutral placeholder (StellarClass).
 const star={name:'Alnitak',temp:5600};
 for(const t of [.5,.75,.5])render.sun(c,star,160,160,98,t);
 assert.equal(depth,0);
 assert(mean(frames[0],0,.2)>mean(frames[0],.94,1));
 assert.deepEqual(frames[0].data,frames[2].data);
 assert.notDeepEqual(frames[0].data,frames[1].data);
 const film=render.create(['GJ 436','TRAPPIST-1','55 Cnc'],false,false);
 function paint(i,t,w,h){
  frames=[];texts=[];
  render.render(c,w,h,film,(i+t)/3,true);
  assert.equal(depth,0);assert(frames.length>=2);
  return frames.filter(frame=>![96,384].includes(frame.width)).sort((a,b)=>b.r-a.r)[0]
 }
 const full=paint(0,.32,1280,720);
 assert(texts.some(t=>t.includes('Hydrogen dimmed ultraviolet')));
 const thin=paint(0,.8,1280,720);
 assert(mean(full)>2*mean(thin));
 film.fx.Gas=false;
 paint(0,.52,720,720);
 assert(!texts.some(t=>t.includes('Hydrogen dimmed ultraviolet')));
 assert.equal(film.fx.Closeup,true);
 const starDisk=()=>frames.find(f=>[96,384].includes(f.width));
 const inside=({x,y,r},w,h)=>x>=r&&y>=r&&x+r<=w&&y+r<=h;
 for(const [w,h] of [[720,1280],[720,720],[1280,720]]){
  for(let i=0;i<3;i++){
   for(const time of [.48,.58,.66,.76,.81]){
    const target=paint(i,time,w,h),sun=starDisk();
    assert(inside(target,w,h)&&inside(sun,w,h),'Subject or star clipped');
    assert(Math.hypot(target.x-sun.x,target.y-sun.y)>target.r+sun.r,'Subject eclipsed');
    assert(target.r>.09*Math.min(w,h),'Subject too small')
   }
   const target=paint(i,.66,w,h);
   film.fx.Closeup=false;
   const wide=paint(i,.66,w,h);
   assert(target.r>wide.r*1.7);
   delete film.fx.Closeup; // Older films have no toggle.
   assert.deepEqual(paint(i,.66,w,h),target)
  }
 }
 // The same camera follows a specified outer world and the film's
 // label switch applies to that focus too.
 film.subject='TRAPPIST-1 h';
 const outer=paint(1,.6,720,1280);
 assert(texts.includes(film.subject));
 assert(texts.some(t=>t.includes('40.7 LIGHT-YEARS FROM THE SUN')),'Match Space at the catalog epoch');
 film.fx.Text=false;
 assert.deepEqual(paint(1,.6,720,1280),outer);
 assert(!texts.includes(film.subject));
 delete film.subject;
 // Authored keys survive the pullback and the sky is visible on both
 // sides of a change of system.
 film.keys[1].x=42;
 paint(0,.87,1280,720);const departure=starDisk();
 paint(0,.97,1280,720);
 assert(starDisk().r<departure.r&&starDisk().alpha<.03);
 paint(1,.03,1280,720);
 assert(starDisk().alpha<.03);
 assert.equal(film.keys[1].x,42);
 // Verify all local orbits and classification boundaries. Curated gas,
 // inferred dust, and heuristic illustrations remain distinct.
 const catalog=await render.ready(),P=render.physics;
 let total=0,gas=0,dust=0,possible=0,variable=0,thermal=0;
 const byName={};
 for(const name of catalog.keys()){
  const model=render.system(name);
  for(const p of model.plotted){
   const m=P.profile(p);byName[p.name]=p;total++;
   if(m.temp)thermal++;if(m.ratio)variable++;
   for(const factor of [1-p.ecc,1+p.ecc]){
    const heat=P.local(p,[0,p.a*factor]);
    assert(Math.abs(heat.ratio*factor**2-1)<1e-10);
    if(m.temp)assert(Math.abs(heat.temp*Math.sqrt(factor)-m.temp)<1e-7)
   }
   if(m.mode==='possible'){
    possible++;assert(!m.source&&m.status==='Possible escape'&&m.temp>=1050&&p.r>=3&&p.a<=.15&&m.flux>=180);
   }else if(m.mode){
    assert(m.source.startsWith('https://'));
    if(m.mode.startsWith('dust'))dust++;else gas++
   }
  }
 }
 assert.deepEqual([total,gas,dust,possible,variable,thermal],[4510,11,3,511,517,4490]);
 assert.equal(P.profile(byName['TRAPPIST-1 b']).mode,null);
 assert.equal(P.profile(byName['WASP-76 b']).mode,'possible');
 assert.equal(P.profile(byName['WASP-12 b']).mode,'halo'); // task 025: measured envelope, no unmeasured stream
 assert.equal(P.profile(byName['WASP-121 b']).mode,'twin');
 assert.equal(P.profile({name:'Unknown'}).temp,null);
 assert.equal(P.profile({name:'Unknown',r:12,temp:1800,a:.1}).mode,null);
 const cut=render.create(render.extremes,false,false),subjects=['WASP-121 b','K2-22 b','55 Cnc e','HD 80606 b'];
 for(const [i,body] of subjects.entries()){
  assert.equal(render.featured(cut,i).name,body);
  for(const [w,h] of [[720,1280],[720,720],[1280,720]]){
   frames=[];texts=[];render.render(c,w,h,cut,(i+.59)/4,true);
   const disk=frames.find(f=>f.width===256);
   assert(disk&&inside(disk,w,h),body);assert(texts.some(t=>t.includes(body)));
   assert(texts.includes(P.profile(byName[body]).story.short),'Missing study caption for '+body);
   assert(texts.some(s=>s.includes(P.profile(byName[body]).story.credit)),'Missing study credit');
   assert.equal(depth,0);
  }
 }
 cut.featured=[null,null,'55 Cnc f',null];
 assert.equal(render.featured(JSON.parse(JSON.stringify(cut)),2).name,'55 Cnc f');
 assert.equal(render.featured(cut,0).name,'WASP-121 b');
 const hypothetical=render.create(['WASP-76'],false,false);
 for(const show of [true,false]){
  texts=[];hypothetical.fx.Gas=show;render.render(c,1280,720,hypothetical,.58,false);
  assert.equal(texts.some(t=>t.includes('Possible escape')),show)
 }
 console.log('Checked all 4510 orbits, 13 sourced phenomena, 511 possible outflows and four extreme worlds across 3 formats.');
 console.log('Studio passes limb darkening, rotation, repeatable scrubbing, crescent phases, UV disclosure, closeups, transitions and three film aspect ratios.')
})().catch(e=>{console.error(e);process.exitCode=1});
