'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const read=p=>fs.readFileSync(path.join(__dirname,'../dist',p),'utf8');
const load=p=>JSON.parse(read(p+'.json'));
const source=['orbits','sightlines','geometry','photometry','sight','explorer/space-ephemeris']
 .map(file=>read(file+'.js')).join('\n');
const {E,O,A,S,P}=Function('Astronomy',source+';return {E:SpaceEphemeris,O:Orbits,A:OrbitData,S:Sightlines,P:Photometry}')(require('../dist/explorer/astro.js'));
const hosts=load('hosts7'),planets=load('planets'),targets=load('explorer/research/targets');
const systems=hosts.map(h=>E.prepare(O.system(h,planets)));
const all=systems.flatMap(m=>m.plotted),get=name=>all.find(p=>p.name===name);
const near=(a,b,tol=1e-8)=>assert(Math.abs(a-b)<=tol,a+' vs '+b);
assert.equal(E.date(0),'2000-01-01T12:00');
for(const iso of ['2024-02-29T20:23','1900-05-21T00:00','2000-01-01T00:00','2038-11-20T18:11'])assert.equal(E.date(E.days(iso)),iso);
for(const iso of ['','2026-02-31','1999-12-32T00:00','2026-13-01','1900-02-29','no date'])assert(Number.isNaN(E.days(iso)));
const Lab=require('../dist/explorer/research/science.js');
const h=hosts.find(h=>h.name==='HD 189733'),lab=Lab.target(targets.records.find(t=>t[0]==='HD 189733 b'));
const ms=Date.UTC(2026,11,20,0,0);
near(E.today(h,ms),Lab.bjd(ms,lab,{lat:40,lon:-83})-2451545,1/86400);
E.timings(targets);
const now=E.days('2026-12-20T00:00');
let inclinations=0,derived=0,epochs=0,curves=0,paired=0,timedCurves=0;
for(const m of systems){
 for(const p of m.plotted){
  const i=E.info(p),period=i.period;
  if(i.catalogInclination!==null){inclinations++;assert(!S[p.name].limit);assert.equal(i.catalogInclination,p.i)}
  if(i.derived){derived++;assert(S[p.name].transit&&Number.isFinite(S[p.name].b))}
  if(i.epoch!=null){
   epochs++;
   assert.equal(i.epoch,A.epochs[p.name][0]);assert.equal(period,A.epochs[p.name][1]);
   near(E.mid(p,i.epoch-2451545),i.epoch-2451545)
  }
  for(const t of [now,-71460.32,0]){
   const xyz=E.position(p,t),d=Math.hypot(...xyz);
   assert(d>0&&d>=p.a*(1-p.ecc)-1e-10&&d<=p.a*(1+p.ecc)+1e-10,p.name);
   const q=E.sky(p,t);
   if(m.star.radius>0){
    // Sky units are the transit set's R★ (Sight.transit), shared with Photometry.
    [q.x,q.y,q.z].forEach((r,j)=>near(r/q.scale,xyz[j]));
    assert.equal(q.front,xyz[2]<0)
   }else assert.equal(q,null)
  }
  near(Math.hypot(...E.ellipse(p,0)),p.a*(1-p.ecc));
  near(Math.hypot(...E.ellipse(p,Math.PI)),p.a*(1+p.ecc));
  const a=E.position(p,now),b=E.position(p,period?now-period:now+9000);
  a.forEach((v,j)=>near(v,b[j],1e-8*Math.max(p.a,1)));
  if(!i.transit){assert.equal(E.curve(p,now),null);continue}
  curves++;if(i.epoch)timedCurves++;
  const mid=E.mid(p,now),c=E.curve(p,mid),q=E.sky(p,mid);
  assert(S[p.name].transit&&q.front&&i.inclination!=null);
  near(c.offset,0);near(c.cursor,.5);near(c.phase,0);
  assert(c.flux>=0&&c.flux<1&&c.depth>0&&c.depth<=1);
  near(q.k,S[p.name].k>0&&S[p.name].k<=1?S[p.name].k:p.radius/((p.rs||m.star.rs)*O.solar));near(c.flux,q.flux);
  near(1-c.flux,P.blocked(q.k,Math.hypot(q.x,q.y),E.limb(p)));
  near(c.duration,c.last-c.first);assert(c.first<0&&c.last>0);
  for(const offset of [c.first,c.last]){
   const contact=E.sky(p,mid+offset);
   near(Math.hypot(contact.x,contact.y),1+contact.k,1e-7);
   assert(contact.front)
  }
  for(const index of [0,43,100,147,200]){
   const offset=(index/200-.5)*c.span;
   near(E.sky(p,mid+offset).flux,c.points[index],1e-8)
  }
  assert.equal(c.points[0],1);assert.equal(c.points.at(-1),1);
  if(c.span<period*.98)assert.equal(E.curve(p,mid-.49*period).cursor,null);
  if(c.minutesError!=null){
   paired++;
   const r=targets.records.find(t=>t[0]===p.name);
   assert.equal(r[7],i.epoch);assert.equal(r[6],period);
   near(c.minutesError,1440*Math.hypot(r[10]*c.cycle,r[11]))
  }
 }
}
// Recompute durations from the projected geometry, not catalog duration
// rescaling. Check a nearly circular and a very eccentric orbit independently.
near(E.info(get('TRAPPIST-1 b')).duration*24,.601,.005);
near(E.info(get('HD 80606 b')).duration*24,11.98,.1);
assert.equal(E.info(get('K2-22 b')).epoch,null);
assert.equal(E.info(get('Proxima Cen b')).inclination,null);
assert.equal(E.info(get('Proxima Cen b')).transit,false);
// The shared transit set derives the tilt from the archive impact parameter.
near(E.info(get('TRAPPIST-1 b')).inclination,89.728,.05);assert.equal(E.info(get('TRAPPIST-1 b')).catalogInclination,89.728);
assert.equal(E.info(get('TRAPPIST-1 b')).epoch,2457322.514193);
assert.equal(all.length,4510);
assert.equal(epochs,1083);assert.equal(curves,3084);assert.equal(timedCurves,1067);
console.log('Space ephemeris passed',inclinations,'catalog tilts,',derived,'adopted chord tilts,',epochs,'dated phases,',curves,'transit curves,',timedCurves,'dated transits and',paired,'matching timing errors.');
