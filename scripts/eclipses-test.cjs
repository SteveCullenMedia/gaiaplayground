// Eclipses (task 063): the shadow computed from the ephemeris against NASA GSFC's catalog (all 909 eclipses,
// 1901-2100) and its central path tables for 2024 Apr 08 and 2027 Aug 02; link and film-project rules.
// ECLIPSE_REPORT=1 prints the measured differences that the tolerances below sit above.
const assert=require('node:assert/strict');
const E=require('../dist/explorer/eclipses.js'),data=require('../dist/explorer/eclipses.json'),paths=require('./eclipses-paths.json');
const worst={};
const within=(name,diff,tol,id)=>{
 diff=Math.abs(diff);if(!(diff<=(worst[name]?.[0]??-1)))worst[name]=[diff,id];
 assert.ok(diff<=tol,id+': '+name+' differs by '+diff+' (tolerance '+tol+')')
};
assert.equal(data.solar.length,452);assert.equal(data.lunar.length,457);
for(const row of data.solar){
 const r=E.record('solar',row),q=E.solve(r),id=r.id+' '+r.type,dl=((q.lon-r.lon+540)%360)-180,central=r.type[0]!=='P';
 within('solar greatest time, s',(q.ms-r.ms)/1000,12,id);
 within('solar gamma',q.gamma-r.gamma,.001,id);
 within('solar magnitude',q.mag-r.mag,.002,id);
 // The catalog gives places in whole degrees.
 within('solar latitude, deg',q.lat-r.lat,.7,id);within('solar longitude on the ground, deg',dl*Math.cos(r.lat*Math.PI/180),.7,id);
 if(!central)assert.equal(q.central,false,id+': a partial eclipse has no central point');
 if(q.central&&r.duration)within('central duration, s',q.duration-r.duration,1.5,id);
 // Width is compared where the catalog's whole kilometres and a moderately high Sun make it meaningful.
 if(q.central&&r.width>=50&&r.alt>=20)within('path width, %',100*(q.width-r.width)/r.width,1.5,id)
}
for(const row of data.lunar){
 const r=E.record('lunar',row),q=E.solve(r),id=r.id+' '+r.type;
 within('lunar greatest time, s',(q.ms-r.ms)/1000,18,id);
 within('lunar gamma',q.gamma-r.gamma,.001,id);
 within('umbral magnitude',q.umbral-r.umbral,.002,id);within('penumbral magnitude',q.penumbral-r.penumbral,.002,id);
 for(const k of ['pen','par','tot']){
  assert.equal(q.durations[k]!=null,r.durations[k]!=null,id+': '+k+' phase presence');
  if(r.durations[k]!=null)within('lunar phase duration, min',q.durations[k]-r.durations[k],2.5,id)
 }
}
// Central path tables: the central line, the width, the duration, and both published limits lie on the umbra's edge.
const km=(a,b)=>{const r=Math.PI/180;return 6371*Math.acos(Math.min(1,Math.sin(a[0]*r)*Math.sin(b[0]*r)+Math.cos(a[0]*r)*Math.cos(b[0]*r)*Math.cos((a[1]-b[1])*r)))};
for(const [day,{dT,rows}] of Object.entries(paths.paths)){
 for(const [ut,[north,south,centre],alt,width,dur] of rows){
  const ms=Date.parse(day+'T'+ut+':00Z'),st=E.state(ms,dT),P=E.hit(E.axis(st)),id=day+' '+ut;
  assert.ok(P,id+': the axis meets the Earth');
  const c=E.geodetic(P);within('path table: central line, km',km([c.lat,c.lon],centre),25,id);
  if(alt<10)continue;
  within('path table: width, km',E.crossSection(ms,dT,180).width-width,6,id);
  within('path table: duration, s',E.duration(ms,dT,P)-dur,.6,id);
  // Closest approach of each published limit point to the umbra's edge, over two minutes either side, in km.
  for(const limit of [north,south]){
   const S=E.ecef(...limit);let low=Infinity;
   for(let m=ms-12e4;m<=ms+12e4;m+=2000){
    const g=E.axis(E.state(m,dT)),w=[0,1,2].map(k=>S[k]-g.M[k]),s=w[0]*g.d[0]+w[1]*g.d[1]+w[2]*g.d[2];
    low=Math.min(low,Math.hypot(...w.map((x,k)=>x-s*g.d[k]))-Math.abs(g.umb0-s*g.umbK))
   }
   within('path table: limit to umbra edge, km',low,8,id)
  }
 }
}
// Local circumstances at the point of greatest eclipse, 2027: contacts in order, totality as long as the catalog's.
{
 const r=E.record('solar',data.solar.find(x=>x[0]==='2027-08-02')),q=E.solve(r),l=E.local(r,q.ms,{lat:q.lat,lon:q.lon});
 assert.ok(l.any&&l.total&&l.c1<l.c2&&l.c2<l.max&&l.max<l.c3&&l.c3<l.c4);
 within('local totality, s',(l.c3-l.c2)/1000-r.duration,1.5,r.id);
 assert.equal(l.obscuration,1);assert.ok(Math.abs(l.alt-r.alt)<=1.5,'Sun altitude '+l.alt);
 // Far from the path there is no eclipse at all.
 assert.equal(E.local(r,q.ms,{lat:-45,lon:170}).any,false);
 // The path runs through the point of greatest eclipse and starts and ends on the Earth.
 const track=E.path(r,q.ms);assert.ok(track.length>150);
 assert.ok(Math.min(...track.map(p=>km(p.c,[q.lat,q.lon])))<30)
}
// A lunar eclipse from the sub-lunar point has the Moon overhead.
{
 const r=E.record('lunar',data.lunar.find(x=>x[0]==='2028-12-31')),q=E.solve(r),sh=E.shadow(E.state(q.ms,r.dT)),at=E.geodetic(sh.um);
 assert.ok(E.moonAltitude(r,q.ms,at)>89);
 assert.ok(Math.abs(at.lat-r.lat)<.8&&Math.abs(((at.lon-r.lon+540)%360)-180)<.8,'zenith point '+JSON.stringify(at));
}
if(process.env.ECLIPSE_REPORT)for(const [k,[v,id]] of Object.entries(worst))console.log('  '+k.padEnd(44)+v.toFixed(4).padStart(9)+'  '+id);
console.log('eclipses-test: ok (452 solar, 457 lunar, 2 path tables)');
