// Earth Transit Zone (task 050): band geometry, motion, transit numbers, and the embedded star snapshot.
//   node scripts/etz-test.cjs           check, including that the snapshot matches a fresh scan of dist/local6
//   node scripts/etz-test.cjs --write   rebuild the snapshot in dist/explorer/earth-transit-zone.js, then stamp versions
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const dist=path.join(__dirname,'../dist'),file=path.join(dist,'explorer/earth-transit-zone.js');
const Z=require(file),A=require(path.join(dist,'explorer/astro.js'));
const D=Math.PI/180,read=f=>fs.readFileSync(path.join(dist,f),'utf8');
const hosts=JSON.parse(read('hosts7.json'));

async function scan(){
 const app=read('app.js');
 const tiers=JSON.parse(app.match(/^const tiers=(\[.*\]);$/m)[1]).slice(0,4),names=JSON.parse(app.match(/^names=(\{.*\});/m)[1]);
 let out;const self={postMessage:d=>{out=d}};
 vm.runInNewContext(read('decode.js'),{self,Blob,Response,DecompressionStream});
 const host=new Map(hosts.filter(h=>h.v).map(h=>[h.id,h])),round=(x,k)=>+x.toFixed(k);
 const rows=[],rv0={now:0,ever:0},sine=Math.sin(Z.HALF*D);
 let start=0,scanned=0;
 for(const {path:url,n} of tiers.flatMap(t=>t.parts)){
  out=null;
  await self.onmessage({data:[new Uint8Array(fs.readFileSync(path.join(dist,url.split('?')[0]))).buffer,n,start]});
  assert.ok(out,'decode '+url);
  const groups=new Uint32Array(out,0,4)[2],off=16+32*groups;
  const v=new Float32Array(out,off,7*n),s=new Int16Array(out,off,14*n),ids=new BigUint64Array(out,off+28*n,n);
  for(let i=0;i<n;i++){
   let p=[v[7*i],v[7*i+1],v[7*i+2]];
   if(Math.hypot(...p)>Z.VOLUME+.01)continue;
   const k=14*i,f=s[k+13]*.01,id=String(ids[i]),h=host.get(id);
   let vel=[s[k+6]*f,s[k+7]*f,s[k+8]*f],rv=s[k+9]*f;
   if(h){p=h.p;vel=h.v;rv=h.rv}
   p=p.map(x=>round(x,6));vel=vel.map(x=>round(x,4));
   const d=Math.hypot(...p);
   if(d>Z.VOLUME)continue;
   scanned++;
   const spans=Z.windows(p,vel);
   // The paper's method: tangential velocity only.
   const radial=(vel[0]*p[0]+vel[1]*p[1]+vel[2]*p[2])/(d*d),flat=Z.windows(p,vel.map((x,j)=>x-radial*p[j]));
   if(flat.length)rv0.ever++;
   if(Z.inside(flat,0))rv0.now++;
   if(spans.length||Z.windowsMoving(p,vel).length)rows.push([start+i,id,names[start+i]||0,...p,...vel,round(rv,3),round(s[k+10]*.001,3),round(s[k+11]*.001,3),s[k+12]&65535])
  }
  start+=n
 }
 assert.equal(start,1e6);
 return {meta:{scanned,rv0},rows}
}
const block=data=>'/*<etz-data>*/{"meta":'+JSON.stringify(data.meta)+',"rows":[\n'+data.rows.map(r=>JSON.stringify(r)).join(',\n')+'\n]}/*</etz-data>*/';
const marked=/\/\*<etz-data>\*\/[\s\S]*?\/\*<\/etz-data>\*\//;

const REF=[[-2982.5,[.0014179625081125822,-.4083852610473454,.9128085604011484]],[2000,[0,-.397776969112606,.9174821430652418]],
 [2017.5,[.000003591409605248574,-.39774053742018045,.9174979372618816]],[7017.5,[.003227697703553024,-.38815231219045104,.9215895857206401]]];
// A point given in J2000 ecliptic coordinates (pc), in the app's Galactic frame.
function galactic([x,y,z]){
 const e=23.4392911*D,q=[x,Math.cos(e)*y-Math.sin(e)*z,Math.sin(e)*y+Math.cos(e)*z];
 const axis=[0,1,2].map(i=>Z.equatorial([0,1,2].map(j=>+(i===j))));
 return axis.map(a=>a[0]*q[0]+a[1]*q[1]+a[2]*q[2])
}
const sky=(lon,lat,d=10)=>galactic([d*Math.cos(lat*D)*Math.cos(lon*D),d*Math.cos(lat*D)*Math.sin(lon*D),d*Math.sin(lat*D)]);
const close=(a,b,tol,what)=>assert.ok(Math.abs(a-b)<=tol,what+': '+a+' vs '+b);

async function main(){
 if(process.argv.includes('--write')){
  const src=fs.readFileSync(file,'utf8'),data=await scan();
  assert.ok(marked.test(src));
  fs.writeFileSync(file,src.replace(marked,()=>block(data)));
  console.log('etz-test: wrote '+data.rows.length+' stars of '+data.meta.scanned);
  console.log(JSON.stringify(data.meta));
  return
 }
 // Frame: our rotation agrees with Astronomy Engine's J2000 ecliptic.
 const rot=A.Rotation_EQJ_ECL(),time=new A.AstroTime(0);
 for(const g of [[1,0,0],[0,1,0],[0,0,1],[3,-4,12]]){
  const q=Z.equatorial(g),r=A.RotateVector(rot,new A.Vector(...q,time));
  close(Z.latitude(g),Math.atan2(r.z,Math.hypot(r.x,r.y))/D,1e-4,'ecliptic latitude')
 }
 // Band geometry.
 for(const lon of [0,77,180,301]){
  const zone=lat=>Z.inside(Z.windows(sky(lon,lat),[0,0,0]),0);
  close(Z.latitude(sky(lon,.2)),.2,1e-6,'round trip');close((Z.longitude(sky(lon,.2))-lon+540)%360,180,1e-6,'longitude');
  assert.ok(zone(0),'a star on the ecliptic is in');
  assert.ok(!zone(1)&&!zone(-1),'one degree off is out');
  assert.ok(zone(.263)&&zone(-.263)&&!zone(.265)&&!zone(-.265),'edge at 0.264 degrees');
  assert.ok(Z.inside(Z.windows(sky(lon,.13),null,Z.RESTRICTED),0)&&!Z.inside(Z.windows(sky(lon,.134),null,Z.RESTRICTED),0),'restricted zone')
 }
 // Motion, by hand: 10 pc away, 0.5 degrees north, moving straight south at 20 km/s. It enters when the height above
 // the plane falls from 10 tan 0.5 = 0.0872687 pc to 10 tan 0.264 = 0.0460769 pc: 0.0411918 pc at 2.045424e-5 pc/yr
 // = 2013.8 years. It would leave after 0.1333456 pc = 6519 years, past the window.
 const p=galactic([10,0,10*Math.tan(.5*D)]),v=galactic([0,0,-20]),spans=Z.windows(p,v);
 assert.equal(spans.length,1);close(spans[0][0],2013.8,.5,'entry year');assert.equal(spans[0][1],5000);
 close(Z.latitude(Z.at(p,v,spans[0][0])),.264,1e-6,'on the edge at entry');
 assert.equal(Z.phase(spans,0),'future');assert.equal(Z.phase(spans,3000),'now');
 assert.equal(Z.phase(Z.windows(p,v.map(x=>-x)),0),'past','the time-reversed star was in before');
 // Twice as fast, it also leaves inside the window: 0.1333456 pc at 4.090848e-5 pc/yr.
 const fast=Z.windows(p,v.map(x=>2*x));close(fast[0][1],3259.6,.5,'exit year');
 // Exact intervals agree with stepping through time, also for receding and approaching stars.
 let seed=1;const rnd=()=>(seed=seed*48271%2147483647)/2147483647-.5;
 for(let n=0;n<300;n++){
  const q=sky(rnd()*720,rnd()*1.6,2+Math.abs(rnd())*60),w=[rnd()*120,rnd()*120,rnd()*120],got=Z.windows(q,w);
  for(let t=-5000;t<=5000;t+=250){
   const lat=Math.abs(Z.latitude(Z.at(q,w,t)));
   if(Math.abs(lat-.264)>1e-6)assert.equal(Z.inside(got,t),lat<.264,'star '+n+' at '+t)
  }
 }
 // Moving ecliptic (Vondrak et al. 2011): reference vectors from ERFA eraLtpecl (pyerfa), J2000 mean equatorial.
 for(const [epoch,want] of REF)Z.pole(epoch).forEach((x,i)=>close(x,want[i],1e-12,'ecliptic pole '+epoch));
 // Independent check: Astronomy Engine's orbit of the Earth-Moon barycentre. Its shortened planet series is built
 // for recent centuries and drifts from Vondrak's model (0.15 degrees by 5,000 years), so only within 1,000 years.
 const eps=23.4392911*D;
 for(const t of [-1000,0,1000]){
  const days=(Z.EPOCH+t-2000)*365.25,[a,b]=[0,20].map(x=>A.HelioVector(A.Body.EMB,new A.AstroTime(days+x)));
  const n=[a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x],m=Math.hypot(...n);
  close(Math.acos(Math.min(1,Z.pole(Z.EPOCH+t).reduce((s,x,i)=>s+x*n[i]/m,0)))/D,0,.02,'agrees with Astronomy Engine at '+t)
 }
 close(Math.acos(Z.pole(Z.EPOCH+5000)[1]*-Math.sin(eps)+Z.pole(Z.EPOCH+5000)[2]*Math.cos(eps))/D,.6275,.001,'tilt after 5,000 yr');
 // Stepping through time agrees with the moving-plane intervals.
 for(let n=0;n<200;n++){
  const q=sky(rnd()*720,rnd()*2.6,2+Math.abs(rnd())*60),w=[rnd()*120,rnd()*120,rnd()*120],got=Z.windowsMoving(q,w);
  for(let t=-5000;t<=5000;t+=130){
   const [x,y,z]=Z.eclipticOfDate(Z.at(q,w,t),t),lat=Math.abs(Math.atan2(z,Math.hypot(x,y))/D);
   if(Math.abs(lat-.264)>1e-5)assert.equal(Z.inside(got,t),lat<.264,'moving star '+n+' at '+t)
  }
 }

 // Transit: depth and duration from real radii, computed.
 close(Z.depth()*1e6,(6378.1/695700)**2*1e6,1e-9,'depth');close(Z.depth()*1e6,84.05,.05,'about 84 ppm');
 const mid=Z.transit(0,102.95+90);
 assert.equal(mid.kind,'full');close(mid.hours,2*(695700+6378.1)/29.79/3600,.05,'central duration, about 13.1 h');
 assert.ok(Z.transit(0,102.95).hours<mid.hours&&Z.transit(0,282.95).hours>mid.hours,'faster at perihelion');
 assert.equal(Z.transit(.267,200).kind,'grazing');assert.equal(Z.transit(.28,200).kind,'none');assert.equal(Z.transit(1,0).hours,0);
 assert.ok(Z.transit(Z.RESTRICTED,0).hours>10,'restricted zone: at least 10 hours, as in the paper');
 assert.ok(Z.nearEdge(.27,3)&&!Z.nearEdge(.27,100)&&!Z.nearEdge(0,3));

 // The snapshot is what the shipped catalog gives today.
 const data=await scan(),embedded=fs.readFileSync(file,'utf8').match(marked)[0];
 assert.equal(embedded,block(data),'snapshot is stale: node scripts/etz-test.cjs --write && node scripts/stamp-versions.mjs');
 assert.deepEqual(Z.DATA.rows,data.rows);

 // The paper's seven hosts, checked against the app's data rather than copied.
 const sight=vm.runInNewContext(read('sightlines.js')+';Sightlines');
 const list=Z.stars(hosts,sight),find=n=>list.find(s=>s.host===n);
 for(const [name,[from,to]] of Object.entries(Z.PAPER.hosts)){
  const s=find(name);assert.ok(s,name+' is listed');
  if(!s.v)continue;
  assert.equal(s.spans.length,1,name);
  close(s.spans[0][0],from,100,name+' entry');close(s.spans[0][1],to,100,name+' exit')
 }
 // Two have no velocity here: position only.
 assert.ok(!find("Teegarden's Star").v&&!Z.inside(find("Teegarden's Star").spans,0));
 assert.ok(!find('K2-65').v&&Z.inside(find('K2-65').spans,0));
 // Hosts beyond the paper's list were announced after it, as the view says.
 const planets=JSON.parse(read('planets.json'));
 for(const s of list.filter(s=>s.host&&s.spans.length&&!Object.hasOwn(Z.PAPER.hosts,s.host)))assert.ok(s.planets.every(n=>planets[n].discovery>2021),s.host);
 const c=Z.counts(list,0);
 const m=Z.counts(list,0,true);
 assert.equal(list.filter(s=>s.sample&&(s.spans.length||s.mspans.length)).length,data.rows.length,'every snapshot star is in one of the zones at some time');
 assert.ok(c.ever<data.rows.length&&m.ever<data.rows.length);
 // The plane of 2017.5 is 8 arcseconds from J2000, so the two nearly agree at the catalog epoch and not at the ends.
 assert.ok(Math.abs(m.now-c.now)<c.now*.05,JSON.stringify({c,m}));
 for(const t of [-5000,5000]){
  const fixed=Z.counts(list,t).now,moving=Z.counts(list,t,true).now,both=list.filter(s=>s.sample&&Z.inside(s.spans,t)&&Z.inside(s.mspans,t)).length;
  assert.ok(both<fixed/2&&both<moving/2,'the planes part: '+[t,fixed,moving,both]);
  console.log('etz-test: year',t,JSON.stringify({fixed,moving,both}))
 }
 console.log('etz-test: fixed',JSON.stringify(c),'\netz-test: moving',JSON.stringify(m));
 assert.ok(c.now<Z.PAPER.now&&c.now>500&&c.restricted<c.now&&c.ever===c.now+c.past+c.future,JSON.stringify(c));
 console.log('etz-test: ok',JSON.stringify({scanned:data.meta.scanned,...c,hosts:list.filter(s=>s.host&&s.spans.length).map(s=>s.host)}))
}
module.exports=main().catch(e=>{console.error(e);process.exit(1)});
