// Binary and multiple host stars (task 031). Observed first: a companion is
// drawn only where its orbit is measured (circumbinary photodynamical fits)
// or where both stars are separate catalog entries with resolved positions
// (wide pairs). Everything else is a note. Nothing here changes a planet's
// catalog orbit, radius, transit photometry or the single-star transit model.
// Sources per target: docs/design/BINARIES.md.
const Binary=(()=>{
 const {sin,cos,atan2,hypot,sqrt,acos,PI,abs,round,min,max}=Math;
 const tau=2*PI,rad=PI/180,J2000=2451545,solar=695700/149597870.7;
 const doi=d=>'https://doi.org/'+d;
 // Relative orbit of B about A, osculating elements of the cited fit. T is
 // the binary conjunction (primary eclipse: B in front of A), BJD-TDB.
 // ω follows the paper; i is to the sky plane; the node is horizontal as for
 // every planet orbit in Space (SpaceEphemeris: sky rotation assumed).
 const ORBITS={
  'TOI-1338 A':{a:'TOI-1338 A',b:'TOI-1338 B',P:14.608559,T:2458336.8242,e:.15603,w:117.554,i:89.696,
   au:.1321,mA:1.127,mB:.3128,rB:.3089,tB:3332,tBFrom:'T₂/T₁ 0.5516 × T₁ 6040.8 K (fit)',
   cite:'Kostov et al. 2020, AJ 159, 253 · Table 4 median',url:doi('10.3847/1538-3881/ab8a48')},
  'Kepler-453':{a:'Kepler-453 A',b:'Kepler-453 B',P:27.322037,T:2454965.425987,e:.0510,w:262.86,i:90.275,
   au:.18479,mA:.934,mB:.1938,rB:.2143,tB:3309,tBFrom:'T₂ (Table 3)',
   cite:'Welsh et al. 2015, ApJ 809, 26 · Table 3',url:doi('10.1088/0004-637X/809/1/26')},
  // Table 1 read from arXiv:1109.3432 (2026-12-25). T is derived from the mean longitude 92.3520° at BJD 2455212.12316
  // and lands on that epoch; half an orbit later it gives the paper's secondary eclipse, BJD 2455232. The paper gives
  // no temperature for B, so B is drawn neutral.
  'Kepler-16':{a:'Kepler-16 A',b:'Kepler-16 B',P:41.079220,T:2455212.12372,e:.15944,w:263.464,i:90.3401,
   au:.22431,mA:.6897,mB:.20255,rB:.22623,tB:null,
   cite:'Doyle et al. 2011, Science 333, 1602 · Table 1 (arXiv:1109.3432)',url:doi('10.1126/science.1210923')}
 };
 // Known circumbinary hosts whose binary orbit is published but not encoded.
 const PENDING={
  // None at present: {name:{cite,url,why}}.
 };
 let low=false;
 try{low=/[?&]binary=low\b/.test(globalThis.location?.search||'')||globalThis.localStorage?.getItem('gaia.binary')==='low'}catch{}
 const roles=new WeakMap(),pairs=new WeakMap(),wideCache=new Map();
 const host=name=>typeof Tours!=='undefined'&&Tours.host?Tours.host(name):null;
 // Mean anomaly at conjunction: B in front (z < 0) at ν + ω = 90°.
 function geometry(o){
  if(o.g)return o.g;
  const w=o.w*rad,nu=PI/2-w,E=atan2(sqrt(1-o.e*o.e)*sin(nu),o.e+cos(nu));
  return o.g={sw:sin(w),cw:cos(w),ci:cos(o.i*rad),si:sin(o.i*rad),minor:sqrt(1-o.e*o.e),M0:E-o.e*sin(E)}
 }
 // B relative to A in AU, Space axes: +X along the node, +Y sky up, z < 0
 // toward Earth. Deterministic for a given BJD; Keplerian, no precession.
 function relative(o,bjd){
  const g=geometry(o);
  let M=g.M0+tau*((bjd-o.T)/o.P);M-=tau*Math.floor(M/tau);
  let E=o.e<.8?M:PI;
  for(let j=0;j<30;j++){const d=(E-o.e*sin(E)-M)/(1-o.e*cos(E));E-=d;if(abs(d)<1e-13)break}
  const x=o.au*(cos(E)-o.e),y=o.au*g.minor*sin(E),v=x*g.sw+y*g.cw;
  return [y*g.sw-x*g.cw,g.ci*v,-g.si*v]
 }
 const bjd=days=>J2000+days;
 // Galactic → ICRS (transpose of the IAU ICRS→Galactic matrix).
 const G=[[-.0548755604,.4941094279,-.8676661490],[-.8734370902,-.4448296300,-.1980763734],[-.4838350155,.7469822445,.4559837762]];
 const icrs=v=>G.map(r=>r[0]*v[0]+r[1]*v[1]+r[2]*v[2]);
 const unit=v=>{const n=hypot(...v);return v.map(x=>x/n)};
 function partner(name){
  const base=name.replace(/\s+(A|B|C|AB)$/,'');
  return [base,base+' A',base+' B',base+' C'].find(n=>n!==name&&host(n))||null
 }
 // Wide pair: two catalog hosts with resolved positions. Separation and
 // position angle from the catalog directions; depth and orbit unknown.
 function wide(name){
  if(wideCache.has(name))return wideCache.get(name);
  const h=host(name),other=partner(name),k=other&&host(other);
  let out=null;
  if(h?.p&&k?.p){
   const a=unit(icrs(h.p)),b=unit(icrs(k.p));
   const angle=acos(min(1,a[0]*b[0]+a[1]*b[1]+a[2]*b[2])),arcsec=angle/rad*3600;
   const east=unit([-a[1],a[0],0]),north=[a[1]*east[2]-a[2]*east[1],a[2]*east[0]-a[0]*east[2],a[0]*east[1]-a[1]*east[0]];
   const d=b.map((x,j)=>x-a[j]);
   const pa=(atan2(d[0]*east[0]+d[1]*east[1]+d[2]*east[2],d[0]*north[0]+d[1]*north[1]+d[2]*north[2])/rad+360)%360;
   const pc=h.d/3.26156,au=arcsec*pc;
   const gaia=!!(h.id&&k.id);
   out={kind:'wide',a:name,b:other,arcsec,pa,au,resolved:arcsec>=.5,
    distances:[h.d,k.d],mismatch:abs(k.d/h.d-1),gaia,
    cite:gaia?'Gaia DR3 positions (source '+h.id+' and '+k.id+') via the NASA Exoplanet Archive':'Catalog positions (NASA Exoplanet Archive)',
    url:gaia?'https://gea.esac.esa.int/archive/':'https://exoplanetarchive.ipac.caltech.edu/'}
  }
  if(h)wideCache.set(name,out);
  return out
 }
 function of(name){
  if(!name)return null;
  const o=ORBITS[name];
  if(o)return {kind:'circumbinary',...o};
  if(PENDING[name])return {kind:'pending',...PENDING[name]};
  const w=wide(name);
  return w&&w.resolved?w:w?{...w,kind:'unresolved'}:null
 }
 // Star bodies for a system model: [primary, companion]. The primary is the
 // catalog host object itself (unchanged); only its position is offset.
 function stars(model){
  if(!model?.star)return [];
  if(pairs.has(model))return pairs.get(model);
  const rec=of(model.star.name);
  let list=[model.star];
  if(rec?.kind==='circumbinary'){
   const q=rec.mB/(rec.mA+rec.mB);
   const b={name:rec.b,star:true,companion:true,rs:rec.rB,ms:rec.mB,temp:rec.tB,radius:rec.rB*solar};
   roles.set(model.star,{rec,k:-q});roles.set(b,{rec,k:1-q});
   list=[model.star,b]
  }else if(rec?.kind==='wide'){
   const other=typeof Tours!=='undefined'&&Tours.system(rec.b);
   const s=other?.star;
   if(s){
    // Sky plane at the measured separation and position angle with north
    // up (the same assumed sky rotation as the planet orbits). Depth unknown.
    const b={name:rec.b,star:true,companion:true,wide:true,rs:s.rs,ms:s.ms,temp:s.temp,radius:s.radius};
    const t=rec.pa*rad;
    roles.set(b,{rec,fixed:[-rec.au*sin(t),rec.au*cos(t),0]});
    list=[model.star,b]
   }
  }
  pairs.set(model,list);return list
 }
 // Barycentric offset of a star body in Space axes (AU).
 function offset(body,days){
  const r=roles.get(body);
  if(!r)return [0,0,0];
  if(r.fixed)return r.fixed;
  const v=relative(r.rec,bjd(days));
  return [v[0]*r.k,v[1]*r.k,v[2]*r.k]
 }
 // Which star is in front and the overlap of the two disks, in units of
 // A's projected area. Geometric only; no light curve is synthesised.
 function eclipse(name,days){
  const o=ORBITS[name];if(!o)return null;
  const rA=host(name)?.rs||Tours.system?.(name)?.star?.rs,v=relative(o,bjd(days));
  const RA=(rA||1)*solar,RB=o.rB*solar,d=hypot(v[0],v[1]);
  if(d>=RA+RB)return {front:null,separation:d,overlap:0};
  const small=min(RA,RB),big=max(RA,RB);
  let area;
  if(d<=big-small)area=PI*small*small;
  else{
   const a1=acos((d*d+RA*RA-RB*RB)/(2*d*RA)),a2=acos((d*d+RB*RB-RA*RA)/(2*d*RB));
   area=RA*RA*(a1-sin(2*a1)/2)+RB*RB*(a2-sin(2*a2)/2)
  }
  return {front:v[2]<0?'B':'A',separation:d,overlap:area/(PI*RA*RA)}
 }
 // Next primary eclipse (B in front) at or after a date, BJD days from J2000.
 function nextPrimary(name,days){
  const o=ORBITS[name];if(!o)return null;
  return o.T+o.P*Math.ceil((bjd(days)-o.T)/o.P)-J2000
 }
 // Film: offsets in the illustrative orbit plane (x, y) and relative size.
 // The film uses its own compressed plane; the binary keeps its measured
 // period, eccentricity, mass ratio and a/a_planet. Phase is illustrative.
 function film(model,days){
  const list=stars(model);
  if(list.length<2)return null;
  return list.map(body=>{
   const r=roles.get(body);
   if(r?.fixed)return {body,wide:true,au:r.rec.au,pa:r.rec.pa};
   if(!r)return {body,xy:[0,0]};
   const v=relative(r.rec,r.rec.T+days);
   // Rotate the sky-frame relative orbit back into its own plane.
   const g=geometry(r.rec),inPlane=-v[2]/g.si||0;
   return {body,xy:[v[0]*r.k,inPlane*r.k]}
  })
 }
 // Draw a companion. Its spin axis is unknown: never borrow the host's
 // planet frame (a wide companion that hosts planets uses its own). The low
 // tier (?binary=low) draws a flat disk tinted by temperature only.
 function sun(c,p,x,y,r,t,view){
  if(!(r>0))return;
  if(low||typeof Tours==='undefined'){
   const T=p.temp||0,col=!T?'200,206,214':T>7500?'190,210,255':T>5200?'255,240,214':T>3900?'255,206,150':'255,170,120';
   c.save();c.globalCompositeOperation='source-over';c.beginPath();c.arc(x,y,max(.75,r),0,tau);c.fillStyle='rgb('+col+')';c.fill();c.restore();return
  }
  Tours.sun(c,p,x,y,r,t,view?{...view,model:undefined}:view)
 }
 // Film hook (tours.js). project(v) maps an in-plane offset in AU to
 // [x, y, depth, perspective] with the innermost planet's compressed lane.
 // Returns false when the host is single, so the caller draws it alone.
 function drawFilm(c,model,days,x,y,rStar,t,view,project,text,w,h){
  const list=film(model,days);
  if(!list)return false;
  const host=model.star,short=min(w,h),alpha=c.globalAlpha;
  const near=[];
  for(const o of list){
   if(o.wide){
    // A distant second sun, far outside the frame at true scale: placed
    // in a fixed corner and labelled; only its existence and separation
    // (projected) are measured.
    const r=max(2.5,short*.013),px=w*.86,py=h*.2;
    sun(c,o.body,px,py,r,t,view);
    if(text){
     c.save();c.globalAlpha=alpha*.9;c.font='500 14px Inter';c.textAlign='center';c.fillStyle='#ffdfb1';
     c.fillText(o.body.name+' · '+Math.round(o.au)+' AU projected',px,py+r+18);
     c.font='12px Inter';c.fillStyle='#a8bdd4';c.fillText('Position not to scale · orbit unknown',px,py+r+34);c.restore()
    }
    continue
   }
   const [px,py,z,d]=project(o.xy);
   const r=rStar*(o.body===host?1:(o.body.rs||0)/(host.rs||o.body.rs||1))*d;
   near.push({o,px,py,z,r})
  }
  near.sort((a,b)=>a.z-b.z);
  for(const s of near)(s.o.body===host?(c2,...a)=>Tours.sun(c2,...a):sun)(c,s.o.body,s.px,s.py,s.r,t,view);
  if(near.length>1&&text){
   c.save();c.globalAlpha=alpha*.85;c.font='13px Inter';c.textAlign='left';c.fillStyle='#a0d6db';
   const rec=of(host.name);
   c.fillText('Two suns: measured binary period, eccentricity and mass ratio ('+(rec?.cite||'').split(' · ')[0]+') · phase and sizes illustrative',34,84,w-68);
   c.restore()
  }
  return true
 }
 // Inspector rows: [label, badge, value, source-url].
 function rows(name,snum){
  const rec=of(name),out=[],COLS={label:'NASA Exoplanet Archive · sy_snum',url:'https://exoplanetarchive.ipac.caltech.edu/docs/API_PS_columns.html'};
  const ref=rec?{label:rec.cite,url:rec.url}:COLS;
  if(snum>1)out.push(['Stars in system (sy_snum)','Observed',String(snum),COLS]);
  if(rec?.kind==='circumbinary'){
   out.push(['Binary orbit','Observed',rec.b+' · P '+rec.P+' d · e '+rec.e+' · i '+rec.i+'° · a '+rec.au+' AU',ref]);
   out.push(['Companion','Observed','M '+rec.mB+' M☉ · R '+rec.rB+' R☉ · '+(rec.tB?'T '+rec.tB+' K ('+rec.tBFrom+')':'temperature not in the cited table'),ref]);
   out.push(['Planet orbit','Derived','About the barycentre; catalog period, epoch and radius unchanged',ref]);
   out.push(['Transit model','Model','Single-star: transits of '+rec.a+' only. Circumbinary transit timing and depth vary; not modelled',ref]);
   out.push(['Binary sky angle','Illustrative','Node horizontal, Ω offsets and precession omitted; film phase illustrative',ref])
  }else if(rec?.kind==='wide'){
   out.push(['Companion','Observed',rec.b+' · '+rec.arcsec.toFixed(1)+'″ at PA '+Math.round(rec.pa)+'° · '+Math.round(rec.au)+' AU projected',ref]);
   out.push(['Companion orbit','Illustrative','Orbit unknown. Shown at projected separation, north up, depth unknown'+(rec.mismatch>.05?'; catalog distances differ by '+Math.round(rec.mismatch*100)+'%':''),ref])
  }else if(rec?.kind==='pending'){
   out.push(['Binary orbit','Observed','Published ('+rec.cite+'); '+rec.why,ref])
  }else if(rec?.kind==='unresolved'){
   out.push(['Companion','Observed',rec.b+' is a separate catalog host, but the positions are not resolved here; not drawn',ref])
  }else if(snum>1){
   out.push(['Companion','Observed','The archive lists '+snum+' stars; no companion position in the bundled data, so none is drawn',COLS])
  }
  return out
 }
 return {ORBITS,PENDING,of,stars,sun,drawFilm,offset,relative,eclipse,nextPrimary,film,rows,partner,
  tier:v=>{if(v)low=v==='low';return low?'low':'high'}}
})();
if(typeof module!=='undefined')module.exports=Binary;
