// Sol (task 035): ephemeris positions equal astro.js, IAU poles and rotation match the NASA fact sheet,
// the compare overlay is at the exact AU scale, measured ring radii, and the name resolver.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=n=>fs.readFileSync(path.join(__dirname,'../dist',n),'utf8');
const A=require('../dist/explorer/astro.js');
const ctx={Astronomy:A,location:{search:''},Date,Math,Number,String,Object,Array,Float32Array,URLSearchParams,performance};
ctx.window=ctx;vm.createContext(ctx);vm.runInContext(read('explorer/sol.js'),ctx);
const Sol=ctx.Sol,AU=149597870.7,D=Math.PI/180;

// 1. Positions for three dates are astro.js HelioVector rotated EQJ -> ecliptic J2000, plane = [x, -y, z].
const R=A.Rotation_EQJ_ECL();
for(const iso of ['2026-12-21T04:00:00Z','2000-01-01T12:00:00Z','2051-07-04T18:30:00Z']){
 Sol.epoch=Date.parse(iso);
 const m=Sol.model();
 for(const p of m.planets){
  const v=A.HelioVector(p.name,A.MakeTime(new Date(iso))),e=A.RotateVector(R,v),q=Sol.position(p,0);
  assert.ok(Math.abs(q[0]-e.x)<1e-12&&Math.abs(q[1]+e.y)<1e-12&&Math.abs(q[2]-e.z)<1e-12,p.name+' '+iso);
  // 10 days later through the time argument as well
  const v2=A.RotateVector(R,A.HelioVector(p.name,A.MakeTime(new Date(Date.parse(iso)+10*864e5)))),q2=Sol.position(p,10);
  assert.ok(Math.hypot(q2[0]-v2.x,q2[1]+v2.y,q2[2]-v2.z)<1e-12,p.name+' +10 d')
 }
 // Moon is geocentric GeoMoon added to Earth.
 const moon=m.moons.find(x=>x.id==='moon'),earth=Sol.position(m.planets[2],0),g=A.RotateVector(R,A.GeoMoon(A.MakeTime(new Date(iso)))),mq=Sol.position(moon,0);
 assert.ok(Math.hypot(mq[0]-earth[0]-g.x,mq[1]-earth[1]+g.y,mq[2]-earth[2]-g.z)<1e-12,'Moon '+iso)
}
Sol.epoch=Date.parse('2026-12-21T04:00:00Z');

// 2. Spin axes: the IAU pole against the ephemeris orbit normal gives the fact sheet obliquity; W rates give the
// fact sheet sidereal periods and their sign (Venus, Uranus, Pluto retrograde).
for(const [id,b] of Object.entries(Sol.BODY)){
 const tilt=Sol.obliquity(id,0);
 assert.ok(Math.abs(tilt-b.obl)<.5,id+' obliquity '+tilt.toFixed(2)+' vs fact sheet '+b.obl);
 const hours=360/Math.abs(b.pole[5])*24;
 // Neptune: the IAU 2015 W rate (541.1397757 deg/d) gives 15.966 h; the fact sheet's 16.11 h is the Voyager 2 radio
 // period. The two sources differ by 0.9 %; Sol renders with the IAU rate and the card shows both.
 assert.ok(Math.abs(hours-Math.abs(b.rot))/Math.abs(b.rot)<(id==='neptune'?.01:1e-3),id+' rotation '+hours+' vs '+b.rot);
 // Retrograde in the fact sheet (negative period) exactly when the IAU pole gives an obliquity above 90 deg.
 assert.equal(b.rot<0,tilt>90,id+' spin sense');
 const F=Sol.frame(id,0),dot=(a,c)=>a[0]*c[0]+a[1]*c[1]+a[2]*c[2];
 assert.ok(Math.abs(dot(F.N,F.N)-1)<1e-12&&Math.abs(dot(F.M,F.M)-1)<1e-12&&Math.abs(dot(F.N,F.M))<1e-12,id+' frame orthonormal')
}
assert.ok(Math.abs(Sol.obliquity('uranus',0)-97.77)<.5&&Math.abs(Sol.obliquity('venus',0)-177.36)<.5);

// 3. Compare overlay: Sol's orbits drawn at exactly a(AU) x scale, face-on and tilted.
for(const tilt of [0,.88]){
 const s=37.5,segs=[],c={save(){},restore(){},setLineDash(){},beginPath(){segs.push([])},stroke(){},fillText(){},moveTo(x,y){segs.at(-1).push([x,y])},lineTo(x,y){segs.at(-1).push([x,y])}};
 const xy=([x,y])=>[x*s,y*s*Math.cos(tilt),y*Math.sin(tilt)];
 const drawn=Sol.overlay(c,xy,s);
 assert.equal(JSON.stringify(drawn.map(d=>d.id)),JSON.stringify(['mercury','venus','earth','mars','jupiter']));
 drawn.forEach((d,k)=>{
  assert.equal(d.a,Sol.BODY[d.id].dist*1e6/AU);assert.equal(d.px,d.a*s);
  const widest=Math.max(...segs[k].map(([x])=>Math.abs(x)));
  assert.ok(Math.abs(widest-d.a*s)<1e-9,d.id+' radius '+widest+' vs '+d.a*s)
 })
}

// 4. Saturn's rings at the NSSDCA radii: C from 74,658 km, Cassini Division 117,507-122,340 km thin, A to 136,780 km,
// empty between the A ring and the F ring.
const z=[0,0,0],eq=Sol.BODY.saturn.eq,at=km=>Sol.ringAt('saturn',km/eq,eq,1e-6,z)?z[0]:0;
assert.equal(at(74000),0);assert.ok(at(80000)>=.05&&at(80000)<=.35);assert.ok(at(105000)>=.4);
assert.ok(at(120000)<=.1);assert.ok(at(130000)>=.4&&at(130000)<=1);assert.equal(at(138500),0);assert.equal(at(150000),0);

// 5. Names: Sun, Sol, Solar System and planets resolve to Sol; catalog names do not.
for(const n of ['Sun','sol','Solar System','  solar system ','Earth','saturn','Pluto','Io'])assert.ok(Sol.match(n),n);
for(const n of ['TRAPPIST-1','WASP-12 b','Kepler-22'])assert.equal(Sol.match(n),null,n);
assert.equal(Sol.match('Earth').planet,'Earth');assert.equal(Sol.match('Sun').planet,null);

// 6. The model has the shape Systems expects, with measured radii and the Earth at 1 R_earth (equatorial).
const m=Sol.model();
assert.equal(m.planets.length,9);assert.equal(m.planets[2].r,1);assert.ok(m.planets.at(-1).dwarf);
assert.ok(Math.abs(m.planets[4].radius*AU-71492)<1e-6);assert.ok(m.extent>30&&m.extent<31);
console.log('sol-test OK: positions = astro.js on 3 dates, poles/rotation match fact sheet, overlay scale exact, ring radii, names');
