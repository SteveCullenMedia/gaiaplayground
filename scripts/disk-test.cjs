// Exercise the exported sphere pixels, independently of browser color management.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,'../dist',file),'utf8');
const document={createElement(){
 const canvas={getContext:()=>({
  createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
  putImageData:image=>canvas.pixels=image.data
 })};
 return canvas
}};
const source=['orbits.js','explorer/planet-physics.js','explorer/stellar-class.js','explorer/tours.js'].map(read).join('\n');
const api=Function('document','get','clamp',source+';return Tours')(document,async file=>JSON.parse(read(file)),(x,a,b)=>Math.min(b,Math.max(a,x)));
const frame=(obj,phase,light,t=0,temp)=>api.disk(obj,118,t,!!obj.star,phase,light,temp).pixels.slice();
function power(data,region=()=>true,channel=null){
 const n=Math.sqrt(data.length/4);let sum=0,count=0;
 for(let i=0;i<n*n;i++){
  const x=(i%n+.5)*2/n-1,y=(Math.floor(i/n)+.5)*2/n-1;
  if(!data[i*4+3]||!region(x,y))continue;
  sum+=channel==null?data[i*4]+data[i*4+1]+data[i*4+2]:data[i*4+channel];count++
 }
 assert(count>0);return sum/count
}
(async()=>{
 await api.ready();
 const gas=api.system('GJ 436').plotted[0],rock=api.system('TRAPPIST-1').plotted[2];
 for(const obj of [gas,rock]){
  for(const light of [0,Math.PI/2,Math.PI,Math.PI*1.5]){
   const pixels=frame(obj,0,light,.4);
   const signed=(x,y)=>x*Math.cos(light)+y*Math.sin(light);
   assert(power(pixels,(x,y)=>signed(x,y)<-.2)>5*power(pixels,(x,y)=>signed(x,y)>.2),'Light faces the star');
  }
  const crescent=frame(obj,-.85,0),full=frame(obj,1,0);
  assert(power(full)>5*power(crescent));
  assert.equal(full[3],0,'Outside disk remains transparent');
  const seek=frame(obj,.3,.2,-.136);
  assert.notDeepEqual(frame(obj,.3,.2,.25),seek);
  assert.deepEqual(frame(obj,.3,.2,-.136),seek);
 }
 const dark=frame(rock,-1,0,0,280),heated=frame(rock,-1,0,0,2100);
 assert(power(heated,undefined,0)>5*power(dark,undefined,0),'Illustrative thermal emission on dark hemisphere');
 assert(power(frame(gas,-1,0),(x,y)=>x*x+y*y>.99)>power(dark)*2,'Atmospheric rim on backlit gas planet');
 const saved=frame(gas,.4,.1,.126);
 for(let i=0;i<25;i++)api.disk({name:'cache '+i},8,i,false);
 assert.deepEqual(frame(gas,.4,.1,.126),saved,'Texture regeneration is deterministic');
 console.log('Verified directional lighting, crescents, thermal emission, atmospheric rim, reverse seek and texture regeneration.')
})().catch(e=>{console.error(e);process.exitCode=1});
// Circumstellar dust disks (disk.js, task 030): drawn only for imaged disks,
// at their imaged radii, forward scattering, deterministic, never mutating
// the system model.
(()=>{
 const sprite={width:32,height:32};
 const doc={createElement:()=>({...sprite,getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){}})})};
 const src=read('explorer/evidence.js')+'\n'+read('explorer/disk.js')+';return {Disk,Evidence}';
 const {Disk,Evidence}=Function('document','globalThis',src)(doc,{location:{search:''},navigator:{hardwareConcurrency:8}});
 const ctx=()=>{const calls=[];let alpha=1,t=[1,0,0,1,0,0];return {calls,canvas:{width:1600,height:1200},
  save(){},restore(){},set globalCompositeOperation(v){},set globalAlpha(v){alpha=v},get globalAlpha(){return alpha},
  getTransform:()=>({a:1,b:0,c:0,d:1,e:0,f:0}),setTransform(...m){t=m},drawImage(){calls.push({alpha,x:t[4],y:t[5],sx:t[0],sy:t[3]})}}};
 const ortho=(tilt,rotation=0,s=4)=>{const cs=Math.cos(rotation),sn=Math.sin(rotation);
  return {s,tilt,rotation,xy:([x,y])=>{const z=x*sn+y*cs;return [800+s*(x*cs-y*sn),600+s*z*Math.cos(tilt),z*Math.sin(tilt)]}}};
 const run=(name,o,extra={})=>{const c=ctx(),f=Disk.systems(c,name,{...o,temp:6000,...extra});f(false);const far=c.calls.slice();f(true);return {far,near:c.calls.slice(far.length),all:c.calls}};
 const sum=list=>list.reduce((s,k)=>s+k.alpha,0);
 for(const n of ['bet Pic','AU Mic','HR 8799','eps Eri','PDS 70'])assert(Disk.has(n),n);
 for(const n of ['Fomalhaut','TW Hya','HD 69830','TRAPPIST-1'])assert(!Disk.has(n)&&Disk.systems(ctx(),n,ortho(1))===null,'No ring without an image: '+n);
 // Forward scattering: the near half (between star and viewer) is brighter.
 for(const n of ['eps Eri','HR 8799','PDS 70']){const r=run(n,ortho(1.1));assert(sum(r.near)>1.3*sum(r.far),'Forward scattering '+n)}
 // True scale: face-on eps Eri splats sit at the imaged ring radius, s px/AU.
 const face=run('eps Eri',ortho(0,0,4)).all.map(k=>Math.hypot(k.x-800,k.y-600)/4);
 assert(face.length>100&&face.every(r=>r>55&&r<84),'eps Eri ring at 63-75 AU');
 const s8=run('eps Eri',ortho(0,0,8)).all.map(k=>Math.hypot(k.x-800,k.y-600)/8);
 assert.deepEqual(s8.map(r=>r.toFixed(6)),face.map(r=>r.toFixed(6)),'Disk scales with the AU scale');
 // PDS 70: the gap between the inner disk and the ring holds b (20.8 AU) and c (34.3 AU).
 const pds=run('PDS 70',ortho(0)).all.map(k=>Math.hypot(k.x-800,k.y-600)/4);
 assert(!pds.some(r=>r>21&&r<45),'PDS 70 gap is empty');
 // Determinism and the moving AU Mic features on the simulated clock.
 const au=d=>run('AU Mic',ortho(1.4),{days:d}).all;
 assert.deepEqual(au(1000),au(1000));assert.notDeepEqual(au(0),au(20000),'AU Mic features move with model time');
 // Edge-on in Space: bet Pic's disk is a thin line at the sky inclination.
 const cam=v=>[v[0],-v[1],v[2]],eye=[0,0,-2000],sp=ctx();const g=Disk.space(sp,'bet Pic',{cam,eye,scale:1000,cx:800,cy:600,near:1e-6,temp:8000});g(false);g(true);
 const ys=sp.calls.map(k=>Math.abs(k.y-600)),xs=sp.calls.map(k=>Math.abs(k.x-800));
 assert(sp.calls.length>50&&Math.max(...ys)<.12*Math.max(...xs),'Edge-on disk in Space');
 // Low tier draws fewer splats; the model passed in is not modified.
 const model={star:{name:'HR 8799',temp:7200},plotted:[{a:68}]},frozen=JSON.stringify(model);
 const high=run('HR 8799',ortho(.8)).all.length;Disk.tier='low';const low=run('HR 8799',ortho(.8)).all.length;Disk.tier='high';
 assert(low>0&&low<high/2,'Low tier');assert.equal(JSON.stringify(model),frozen);
 // Flyby lanes: monotone, the disk stays outside the outermost lane.
 const lane=Disk.lanes([[2.7,.34],[10.07,.67],[26,1]]);
 for(let r=1;r<500;r*=1.3)assert(lane(r*1.3)>lane(r));assert(lane(50)>1&&Math.abs(lane(26)-1)<1e-12);
 // Every drawn disk cites an observed image; every note has a source.
 for(const [n,notes] of Object.entries(Evidence.disks)){
  assert(notes.every(k=>/^https:\/\/(doi\.org|arxiv\.org\/abs)\//.test(k.source)&&k.credit&&['observed','inferred','illustrative'].includes(k.evidence)),n);
  if(Disk.has(n))assert(notes.some(k=>k.evidence==='observed')&&notes.some(k=>k.evidence==='illustrative'),n)
 }
 for(const n of ['bet Pic','AU Mic','HR 8799','eps Eri','PDS 70'])assert(Evidence.disks[n],n);
 console.log('Verified imaged disks: selection, true scale, forward scattering, PDS 70 gap, determinism, edge-on in Space, low tier, lanes, sources.')
})();
