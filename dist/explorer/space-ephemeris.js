// NASA Exoplanet Archive snapshot in planets.json, sightlines.js and geometry.js.
// Model coordinates are AU. An Earth observer looks down +Z with +Y up.
// The unconstrained node is horizontal. No position angle is inferred from Gaia.
// See Winn (2010) https://arxiv.org/abs/1001.2010 and the pl_orblper caveat
// https://exoplanetarchive.ipac.caltech.edu/docs/API_TD_columns.html
const SpaceEphemeris=(()=>{
 const {abs,cos,sin,atan2,hypot,PI,max,min,sqrt}=Math;
 const tau=2*PI,rad=PI/180,J2000=2451545,start=Date.UTC(2000,0,1,12),day=86400000;
 const data=new WeakMap(),stars=new WeakMap(),hosts=new WeakMap(),errors=new Map();
 // Per-star quadratic limb darkening (Claret 2017). Until the grid arrives the
 // assumed linear u = 0.54 is used and curves are recomputed afterwards.
 if(typeof Photometry!=='undefined')Photometry.load('/explorer/limb-darkening.json');
 // Dates represent BJD-TDB calendar labels. "Today" initializes the simulation
 // approximately. No site-dependent timestamp or visibility prediction is made.
 function today(host,ms=Date.now()){
  const elapsed=(ms-start)/day;
  if(typeof Astronomy==='undefined'||!host?.p||!hypot(...host.p))return elapsed;
  // Match Research's current TT approximation to TDB. Rotate the barycentric
  // Earth position to Galactic axes for the light-time projection. This uses
  // the geocenter, the catalog direction and the contemporary UTC offset.
  const A=Astronomy,e=A.BaryState('Earth',new Date(ms));
  const v=A.RotateVector(A.Rotation_EQJ_GAL(),new A.Vector(e.x,e.y,e.z,e.t));
  const [x,y,z]=host.p;
  return elapsed+69.184/86400+(x*v.x+y*v.y+z*v.z)/hypot(x,y,z)/A.C_AUDAY
 }
 function date(t){
  const d=new Date(start+Math.round(t*1440)*60000);
  return Number.isFinite(t)&&Number.isFinite(d.getTime())&&d.getUTCFullYear()>0&&d.getUTCFullYear()<10000?
   d.toISOString().slice(0,16):''
 }
 function days(iso){
  if(typeof iso!=='string'||!/^\d{4}-\d\d-\d\d(?:T\d\d:\d\d(?::\d\d(?:\.\d{1,3})?)?)?Z?$/.test(iso))return NaN;
  const plain=iso.replace(/Z$/,'');
  const d=new Date(plain+(plain.includes('T')?'':'T00:00')+'Z');
  return Number.isFinite(d.getTime())&&d.toISOString().startsWith(plain)?(d-start)/day:NaN
 }
 function prepare(model){
  // Sometimes the composite table gives a different stellar radius per
  // planet. Use the single star actually on screen for every projected chord.
  for(const p of model.plotted){
   hosts.set(p,model.star);
   if(stars.get(p)!==model.star.radius){stars.set(p,model.star.radius);data.delete(p)}
  }
  return model
 }
 function timings(targets){
  // Use published errors only for exactly matching reference epoch AND period.
  for(const row of targets?.records||[]){
   const fit=OrbitData.epochs[row[0]];
   if(fit&&fit[0]===row[7]&&fit[1]===row[6]&&row[10]>0&&row[11]>0)
    errors.set(row[0],[row[10],row[11]])
  }
 }
 // Center a measured transit at the local minimum of sky separation. For
 // eccentric, inclined orbits this differs from true longitude pi/2.
 function conjunction(g){
  let nu=PI/2-g.w;
  if(g.e&&abs(g.ci)>1e-10&&abs(g.ci)<.7){
   const projected=t=>hypot(sin(t),g.ci*cos(t))/(1+g.e*cos(t+nu));
   let lo=-.45,hi=.45;
   for(let j=0;j<58;j++){
    const a=(lo*2+hi)/3,b=(lo+hi*2)/3;
    if(projected(a)<projected(b))hi=b;else lo=a
   }
   if(abs(lo)<.4499)nu+=(lo+hi)/2
  }
  const E=atan2(g.minor*sin(nu),g.e+cos(nu));
  return E-g.e*sin(E)
 }
 function project(g,E){
  const x=g.a*(cos(E)-g.e),y=g.a*g.minor*sin(E);
  const v=x*g.sw+y*g.cw;
  return [y*g.sw-x*g.cw,g.ci*v,-g.si*v]
 }
 function solve(g,offset){
  // Safeguard Newton's step near periastron, including reverse scrubbing.
  let M=g.M+tau*(offset/g.period);
  M-=tau*Math.round(M/tau);
  if(!g.e)return project(g,M);
  let lo=-PI,hi=PI,E=M;
  for(let i=0;i<40;i++){
   const residual=E-g.e*sin(E)-M;
   if(abs(residual)<1e-14)break;
   if(residual>0)hi=E;else lo=E;
   const next=E-residual/(1-g.e*cos(E));
   E=next>lo&&next<hi?next:(lo+hi)/2
  }
  return project(g,E)
 }
 function separation(g,t){
  const [x,y,z]=solve(g,t);
  return z<0?hypot(x,y)*g.scale:Infinity
 }
 function contact(g,sign){
  let lo=0,hi=g.period/1e6;
  const within=t=>separation(g,t*sign)<1+g.k;
  while(hi<g.period&&within(hi))hi=min(g.period,hi*1.35);
  if(hi===g.period)return null;
  for(let j=0;j<40;j++){
   const t=(lo+hi)/2;
   if(within(t))lo=t;else hi=t
  }
  return hi*sign
 }
 function build(p){
  const name=p.name,t=Sightlines[name]||{},pair=OrbitData.epochs[name];
  // Preserve the period associated with each epoch. Never combine an epoch
  // with a different catalog period. Reject substantial discrepancies,
  // including the known 3:1 period alias for K2-22 b in this snapshot.
  const timed=pair&&t.transit&&p.period>0&&abs(pair[1]/p.period-1)<=.001;
  const epoch=timed?pair[0]:null,period=timed?pair[1]:p.period||0;
  const rs=stars.get(p)??(p.rs>0?p.rs*Orbits.solar:0);
  const inc=!t.limit&&Number.isFinite(p.i)&&p.i>=0&&p.i<=180?p.i:null;
  // A transiting planet takes a/R★, Rp/R★, impact parameter, e and ω from
  // the same parameter set as the Photometry chart (Sight.transit). Distances
  // stay in catalog AU; the transit chord is measured in that set's R★.
  const star=hosts.get(p)||{rs:p.rs};
  const set=t.transit&&p.a>0&&typeof Sight!=='undefined'?Sight.transit(star,p):null;
  const usable=!!(set&&Number.isFinite(set.a)&&set.k&&set.bc!=null&&set.bc<=set.a);
  // The drawn orbit keeps the catalog e (ω assumed 0 when unknown). Photometry
  // omits e without ω, so those transit durations can differ (sessions/012.md).
  const e=p.ecc||0,omega=OrbitData.angles[name]??null,w=(omega??0)*rad;
  const k=usable?set.k:p.radius>0&&rs>0?p.radius/rs:null;
  const scale=usable?set.a/p.a:rs>0?1/rs:0;
  const r=(usable?set.a:p.a)*(1-e*e)/(1+e*sin(w));
  // Keep the catalog inclination when the set uses it; otherwise derive the
  // tilt from the archive impact parameter at conjunction.
  const derive=usable&&set.known;
  const inclination=derive?Math.acos(Math.min(1,set.bc/r)*(inc>90?-1:1))/rad:inc;
  const tilt=(inclination??(t.transit?90:60))*rad;
  const g={a:p.a,e,minor:sqrt(1-e*e),w,sw:sin(w),cw:cos(w),ci:cos(tilt),si:sin(tilt),rs,k,scale,period,set:usable?set:null,p,star};
  g.M=conjunction(g);
  g.zero=timed?epoch-J2000:(g.M-(p.phase||0))*period/tau;
  let duration=0,span=0;
  if(t.transit&&inclination!=null&&period>0&&k>0&&k<=1&&p.a*(1-e)*scale>1+k&&separation(g,0)<1+k){
   const first=contact(g,-1),last=contact(g,1);
   if(first<0&&last>0){
    duration=last-first;
    span=min(period,3.2*max(-first,last));
    g.first=first;g.last=last
   }
  }
  const source=timed?'Transit epoch · BJD-TDB':period?'Illustrative phase':'Period unknown';
  const note=[
   inclination==null?'Inclination unknown. Tilt is illustrative.':derive?'Tilt inferred from the transit chord.':'Catalog inclination.',
   'Sky rotation assumed.',
   'Spin axes assumed along each orbit normal.',
   e&&omega==null?'Periastron direction assumed.':omega!=null?'Periastron angle follows the archive convention, which may differ by 180°.':'',
   usable?'Transit geometry: '+set.src.a+', '+set.src.k+', '+set.src.b+'.':'',
   timed?'Linear timing can drift. Transit timing variations are omitted.':pair?'Period mismatch. No dated position.':'',
   t.transit&&!duration?'Insufficient consistent data for a transit curve.':''
  ].filter(Boolean).join(' ');
  g.info={inclination,catalogInclination:inc,derived:derive,omega,epoch,period,transit:duration>0,duration,span,source,note,geometry:usable?set.src:null};
  data.set(p,g);return g
 }
 const model=p=>data.get(p)||build(p);
 // Sol (task 039): real ephemeris positions, no orbit fit. Every p.sol branch below hands over to sol-space.js.
 const info=p=>p.sol?SolSpace.info(p):model(p).info;
 function ellipse(p,E){if(p.sol)return SolSpace.ellipse(p,E);return p.star||!p.a?[0,0,0]:project(model(p),E)}
 function center(g,t){return g.zero+Math.round((t-g.zero)/g.period)*g.period}
 function mid(p,t){if(p.sol)return SolSpace.mid(p,t);const g=model(p);return g.period?center(g,t):null}
 function position(p,t){
  if(p.star||!p.a)return [0,0,0];
  if(p.sol)return SolSpace.position(p,t);
  const g=model(p);
  if(!g.period)return project(g,p.phase||0);
  return solve(g,t-center(g,t))
 }
 // One opaque disk and the star's limb law (Photometry.limb). Artistic rings,
 // plasma, atmospheric extensions and other planets do not change this model.
 function limb(g){
  const table=Photometry.limbs();
  if(g.table!==table||!g.ld){g.table=table;g.ld=Photometry.limb(g);g.points=null}
  return g.ld
 }
 function flux(g,d){
  if(!g.info.transit)return null;
  return d>=1+g.k?1:1-Photometry.blocked(g.k,d,limb(g))
 }
 function sky(p,t){
  if(p.sol)return SolSpace.transitSky(p,t);
  const g=model(p);if(!(g.rs>0))return null;
  const [x,y,z]=position(p,t).map(v=>v*g.scale);
  return {x,y,z,k:g.k,scale:g.scale,front:z<0,flux:flux(g,z<0?hypot(x,y):Infinity)}
 }
 function curve(p,t){
  if(p.sol)return SolSpace.curve(p,t);
  const g=model(p),{transit,duration,span,epoch}=g.info;
  if(!transit)return null;
  limb(g);
  const offset=t-center(g,t),phase=offset/g.period;
  const cursor=abs(offset)<=span/2?offset/span+.5:null;
  if(!g.points){
   g.points=Array.from({length:201},(_,i)=>flux(g,separation(g,span*(i-100)/200)));
   g.depth=1-min(...g.points)
  }
  const err=epoch&&errors.get(p.name);
  const cycle=epoch?Math.round((t-g.zero)/g.period):null;
  const minutesError=err?1440*hypot(cycle*err[0],err[1]):null;
  return {points:g.points,duration,span,offset,phase,cursor,depth:g.depth,limb:g.ld,
   flux:flux(g,separation(g,offset)),cycle,minutesError,first:g.first,last:g.last}
 }
 return {prepare,timings,today,days,date,info,position,ellipse,sky,mid,curve,limb:p=>limb(model(p))}
})();
