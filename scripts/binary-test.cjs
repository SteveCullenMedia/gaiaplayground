// Binary and multiple host stars (task 031): measured orbits, eclipse timing,
// barycentre, determinism, unchanged planets, Inspector rows and film hook.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=n=>fs.readFileSync(path.join(__dirname,'../dist',n),'utf8');
const hosts=JSON.parse(read('hosts7.json')),catalog=JSON.parse(read('planets.json'));
const byName=new Map(hosts.map(h=>[h.name,h]));
const calls=[];
function load(withBinary){
 const src=['orbits.js',withBinary?'explorer/binary.js':'','explorer/planet-physics.js','explorer/space-orbits.js'].filter(Boolean).map(read).join('\n');
 const systems=new Map();
 const Tours={host:n=>byName.get(n)||null,
  system(n){if(!byName.has(n))return null;if(!systems.has(n))systems.set(n,O.system(byName.get(n),catalog));return systems.get(n)},
  sun:(c,p,x,y,r,t,view)=>calls.push(['sun',p.name,x,y,r,view]),world:(c,p,x,y,r)=>calls.push(['world',p.name,x,y,r])};
 let O;
 const out=Function('Tours','globalThis',src+';return {Orbits,SpaceOrbits,Binary:typeof Binary!=="undefined"?Binary:null}')(Tours,{});
 O=out.Orbits;out.Tours=Tours;return out
}
const A=load(true),B=A.Binary,J2000=2451545;

// 1. Kepler-453: Welsh et al. 2015 Table 4 gives barycentric Cartesian
// positions at BJD 2,454,964.00 (x, y on the sky, z toward the observer).
// B relative to A there: (0.05672, -0.00089, 0.18557) AU. Space axes put
// z < 0 toward Earth; x may be mirrored (sky rotation is assumed).
{
 const o=B.ORBITS['Kepler-453'],v=B.relative(o,2454964.0);
 assert(Math.abs(Math.abs(v[0])-0.05672)<1.5e-3,'Kepler-453 B sky x '+v[0]);
 assert(Math.abs(v[1]-(-0.00089))<3e-4,'Kepler-453 B sky y '+v[1]);
 assert(Math.abs(-v[2]-0.18557)<1.5e-3,'Kepler-453 B toward observer '+v[2]);
}
// 2. Primary eclipses (B in front of A) at the published conjunction epoch
// plus whole periods; none half a period later; a secondary eclipse exists.
for(const name of ['TOI-1338 A','Kepler-453','Kepler-16']){
 const o=B.ORBITS[name];
 for(const n of [-40,0,1,57,300]){
  const days=o.T+n*o.P-J2000,e=B.eclipse(name,days);
  assert.equal(e.front,'B',name+' primary eclipse at cycle '+n);
  assert(e.overlap>.01,name+' overlap '+e.overlap);
  assert.equal(B.eclipse(name,days+o.P/2).front!=='B'||B.eclipse(name,days+o.P/2).overlap===0,true);
  assert(Math.abs(B.nextPrimary(name,days-1e-6)-days)<1e-6,'next primary');
 }
 let secondary=null;
 for(let k=0;k<4000&&secondary==null;k++){const d=o.T-J2000+o.P*k/4000,e=B.eclipse(name,d);if(e.front==='A'&&e.overlap>0)secondary=k/4000}
 assert(secondary!=null,name+' has a secondary eclipse');
 console.log(name,'secondary eclipse phase',secondary.toFixed(4));
}
// Kepler-16 (Doyle et al. 2011, Table 1 and Figure 1): the eclipse epochs the paper states, and its values.
{
 const o=B.ORBITS['Kepler-16'];
 assert.deepEqual([o.P,o.e,o.w,o.i,o.au,o.mA,o.mB,o.rB,o.tB],[41.079220,.15944,263.464,90.3401,.22431,.6897,.20255,.22623,null]);
 assert(/10\.1126\/science\.1210923/.test(o.url));
 // Conjunction from the mean longitude at the reference epoch: M = lambda - omega.
 const w=o.w*Math.PI/180,nu=Math.PI/2-w,E=Math.atan2(Math.sqrt(1-o.e*o.e)*Math.sin(nu),o.e+Math.cos(nu));
 const M=E-o.e*Math.sin(E),M0=(92.3520-o.w)*Math.PI/180,turns=((M-M0)/(2*Math.PI)%1+1)%1,T=2455212.12316+o.P*(turns>.5?turns-1:turns);
 assert(Math.abs(T-o.T)<1e-4,'conjunction '+T);
 let best=null;
 for(let t=2455225;t<2455240;t+=.005){const e=B.eclipse('Kepler-16',t-J2000);if(e.front==='A'&&e.overlap>0&&(!best||e.separation<best.d))best={t,d:e.separation}}
 assert(best&&Math.abs(best.t-2455232)<1,'secondary eclipse at BJD 2455232 '+best?.t);
}
// 3. Barycentre and determinism.
{
 const model=A.Tours.system('TOI-1338 A'),stars=B.stars(model);
 assert.equal(stars.length,2);assert.equal(stars[0],model.star,'primary is the catalog host object');
 assert.equal(stars[1].name,'TOI-1338 B');
 const o=B.ORBITS['TOI-1338 A'];
 for(const d of [0,1234.5,9000.125]){
  const a=B.offset(stars[0],d),b=B.offset(stars[1],d);
  for(let j=0;j<3;j++)assert(Math.abs(o.mA*a[j]+o.mB*b[j])<1e-12,'barycentre');
  assert.deepEqual(B.offset(stars[1],d),b,'deterministic');
  const rel=B.relative(o,J2000+d);
  for(let j=0;j<3;j++)assert(Math.abs(b[j]-a[j]-rel[j])<1e-12,'relative orbit')
 }
 assert.equal(model.star.rs,catalog['TOI-1338 b'].rs,'catalog radius untouched');
}
// 4. Space: planets draw at identical places with and without binary.js;
// the circumbinary companion and a wide companion appear as extra suns.
function frame(lib,name,days){
 calls.length=0;
 const model=lib.Tours.system(name),R=lib.SpaceOrbits.range(model);
 const eye=[0,R*.35,-R],n=Math.hypot(...eye),f=eye.map(x=>-x/n),r=[1,0,0];
 const u=[f[1]*r[2]-f[2]*r[1],f[2]*r[0]-f[0]*r[2],f[0]*r[1]-f[1]*r[0]];
 const c=new Proxy({measureText:t=>({width:t.length*7})},{get:(t,k)=>k in t?t[k]:()=>{},set:(t,k,v)=>(t[k]=v,true)});
 lib.SpaceOrbits.draw(c,model,{w:1200,h:800,eye,f,r,u,scale:900,days,labels:false,guides:false,selected:model.plotted[0]?.name});
 return calls.slice()
}
const plain=load(false);
for(const [name,expect] of [['TOI-1338 A','TOI-1338 B'],['Kepler-453','Kepler-453 B'],['Kepler-16','Kepler-16 B'],['Proxima Cen',null]]){
 for(const d of [0,8123.4]){
  const a=frame(A,name,d),b=frame(plain,name,d);
  // Positions are identical; only the decorative marker enlargement may
  // shrink near the extra sun (space-orbits keeps it ≥ the catalog radius).
  const worlds=x=>x.filter(c=>c[0]==='world').map(c=>c.slice(1,4).join(','));
  assert.deepEqual(worlds(a),worlds(b),name+' planets unchanged');
  const suns=a.filter(c=>c[0]==='sun').map(c=>c[1]);
  if(expect){assert(suns.includes(expect)||suns.length===1,name+' companion drawn or hidden behind');assert(suns.includes(name))}
  else assert.deepEqual(suns,[name],'no companion drawn without data')
 }
}
// 4b. Task 043: each sun is seen along its own line of sight. Its view takes
// the eye relative to that star (Binary.offset), not to the barycentre.
for(const name of ['TOI-1338 A','Kepler-453']){
 const model=A.Tours.system(name),list=B.stars(model),R=A.SpaceOrbits.range(model),eye=[0,R*.35,-R];
 for(const d of [0,8123.4]){
  const drawn=frame(A,name,d).filter(c=>c[0]==='sun');
  assert(drawn.length>0);
  for(const call of drawn){
   const body=list.find(b=>b.name===call[1]),off=A.SpaceOrbits.position(body,d),view=call[5];
   assert(Math.hypot(...off)>0,'off the barycentre');
   view.eye.forEach((x,j)=>assert(Math.abs(x-(eye[j]-off[j]))<1e-12,name+' '+body.name+' eye '+view.eye))
  }
 }
}
// 5. Inspector rows and wide pairs.
{
 const kinds=n=>B.of(n)?.kind;
 assert.equal(kinds('TOI-1338 A'),'circumbinary');assert.equal(kinds('Kepler-16'),'circumbinary');
 const k16=B.rows('Kepler-16',2).find(r=>r[0]==='Companion');
 assert(/temperature not in the cited table/.test(k16[2])&&!/null|undefined/.test(k16[2]),'unknown temperature stays unknown: '+k16[2]);
 assert.equal(kinds('55 Cnc'),'wide');assert.equal(kinds('TOI-2267 A'),'unresolved');
 const w=B.of('55 Cnc');assert(w.au>900&&w.au<1500&&w.pa>=0&&w.pa<360&&w.gaia,'55 Cnc B separation '+w.au);
 const rows=B.rows('TOI-1338 A',2);
 assert(rows.some(r=>r[0]==='Stars in system (sy_snum)'&&r[2]==='2'));
 assert(rows.some(r=>r[0]==='Transit model'&&/Single-star/.test(r[2])),'single-star transit model stated');
 assert(rows.some(r=>r[1]==='Illustrative'),'illustrative row labelled');
 assert(rows.every(r=>r[3]&&/^https:\/\//.test(r[3].url)),'every row has a source');
 const note=B.rows('Proxima Cen',3);
 assert(note.length===2&&/no companion position/.test(note[1][2]),'sy_snum > 1 without data: note only');
 assert.deepEqual(B.rows('Proxima Cen',1),[]);
 const m=A.Tours.system('55 Cnc'),s=B.stars(m);
 assert.equal(s[1].name,'55 Cnc B');assert(s[1].wide&&s[1].temp>0);
 const off=B.offset(s[1],0);assert(Math.abs(Math.hypot(...off)-w.au)<1e-9&&off[2]===0,'projected, depth unknown');
}
// 6. Film hook: deterministic, two suns ordered by depth, single host declines.
{
 const model=A.Tours.system('TOI-1338 A');
 const project=v=>[600+v[0]*900,400+v[1]*300,v[1],1];
 const run=d=>{calls.length=0;const c=new Proxy({},{get:(t,k)=>k in t?t[k]:()=>{},set:(t,k,v)=>(t[k]=v,true)});
  assert.equal(B.drawFilm(c,model,d,600,400,60,1,{rotation:0,tilt:1},project,true,1200,800),true);return calls.slice()};
 const a=run(3.7),b=run(3.7);
 assert.deepEqual(a,b,'film frames repeat');assert.equal(a.length,2);
 assert.equal(B.drawFilm({},A.Tours.system('Proxima Cen'),1,0,0,1,0,{},project,false,10,10),false);
}
// 6b. Task 054: in films the two suns turn the same way as their planets (Orbits.position runs counterclockwise
// in [x, y]), as in Systems and Space.
for(const name of Object.keys(B.ORBITS)){
 const model=A.Tours.system(name);if(!model)continue;
 const host=model.star.name,P=B.ORBITS[host].P;
 const xy=d=>B.film(model,d)[1].xy,a=xy(0),b=xy(P/50),p=model.plotted[0];
 const q=A.Orbits.position(p,0),r=A.Orbits.position(p,p.period/50);
 assert(a[0]*b[1]-a[1]*b[0]>0,name+': film suns turn counterclockwise');
 assert(q[0]*r[1]-q[1]*r[0]>0,name+': its planet does too');
}
// 7. The shared Orbits module is unchanged in behaviour.
assert.equal(read('orbits.js'),require('node:child_process').execSync('git show HEAD:dist/orbits.js',{cwd:path.join(__dirname,'..')}).toString(),'dist/orbits.js untouched');
console.log('binary-test: ok');
