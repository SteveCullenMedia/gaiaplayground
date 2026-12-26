'use strict';
// Solar and lunar eclipses (task 063).
//
// Catalog (derived, predictions): explorer/eclipses.json, packed by scripts/pack-eclipses.py from NASA GSFC's Five
// Millennium Catalogs, 1901-2100 (Espenak; lunar with Meeus), https://eclipse.gsfc.nasa.gov/. Fetched on first use.
// Geometry (derived here): Sun and Moon from Astronomy Engine (astro.js), apparent places turned into Earth-fixed
// coordinates with apparent sidereal time and the catalog's Delta T; WGS 84 ellipsoid. Constants: Moon radius
// k = 0.2725076 (IAU 1982, outer contacts) and 0.272281 (umbra) Earth radii, as NASA's eclipse predictions use
// (https://eclipse.gsfc.nasa.gov/SEmono/reference/radius.html); Sun semi-diameter 959.63" at 1 au (the standard
// value); lunar shadows enlarged by Danjon's rule, as the lunar catalog states
// (https://eclipse.gsfc.nasa.gov/SEpubs/5MKLE.html). No limb profile, no refraction. scripts/eclipses-test.cjs compares every one of
// the 909 catalog eclipses and two published path tables with this code.
// Illustration (never measured): the corona, sky and horizon colours, the colour of the Moon inside the umbra.
const Eclipses=(()=>{
 const A=typeof Astronomy!=='undefined'?Astronomy:require('./astro.js');
 const RE=6378.137,FL=1/298.257223563,AU=149597870.7,D=Math.PI/180,AS=648000/Math.PI,HOUR=36e5,MIN=6e4;
 const RSUN=Math.sin(959.63/AS)*AU,K1=.2725076,K2=.272281;
 const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],add=(a,b,k=1)=>[a[0]+k*b[0],a[1]+k*b[1],a[2]+k*b[2]];
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],len=a=>Math.hypot(a[0],a[1],a[2]);
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>{const l=len(a)||1;return [a[0]/l,a[1]/l,a[2]/l]};
 const clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x,smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};

 // ---- Ephemeris ----------------------------------------------------------------------------------------------
 // ms is UT milliseconds; dT is TT-UT in seconds. Positions are in km in the Earth-fixed frame.
 const states=new Map();
 function state(ms,dT){
  const key=ms+':'+dT;let v=states.get(key);if(v)return v;
  const ut=(ms-Date.UTC(2000,0,1,12))/864e5,t=A.AstroTime.FromTerrestrialTime(ut+dT/86400),rot=A.Rotation_EQJ_EQD(t);
  const get=body=>A.GeoVector(body,t,true),of=q=>{const r=A.RotateVector(rot,q);return [r.x*AU,r.y*AU,r.z*AU]};
  const sj=get('Sun'),mj=get('Moon');
  t.ut=ut;   // Earth rotation runs on UT; the positions above used TT
  const g=A.SiderealTime(t)*15*D,c=Math.cos(g),s=Math.sin(g),ef=q=>[c*q[0]+s*q[1],-s*q[0]+c*q[1],q[2]];
  v={S:ef(of(sj)),M:ef(of(mj)),gast:g,sunJ:[sj.x,sj.y,sj.z],moonJ:[mj.x,mj.y,mj.z]};
  if(states.size>4000)states.clear();
  states.set(key,v);return v
 }
 // The Moon's shadow: axis (from the Sun through the Moon) and the two cones.
 function axis(st){
  const d=unit(sub(st.M,st.S)),R=len(sub(st.M,st.S)),f1=Math.asin((RSUN+K1*RE)/R),f2=Math.asin((RSUN-K2*RE)/R);
  return {M:st.M,d,pen0:K1*RE/Math.cos(f1),penK:Math.tan(f1),umb0:K2*RE/Math.cos(f2),umbK:Math.tan(f2)}
 }
 // Distance of the axis from Earth's centre in equatorial radii, signed north positive.
 const gammaOf=g=>{const s=-dot(g.M,g.d),c=add(g.M,g.d,s);return (c[2]<0?-1:1)*len(c)/RE};
 const geodetic=p=>({lat:Math.atan2(p[2],(1-FL)**2*Math.hypot(p[0],p[1]))/D,lon:Math.atan2(p[1],p[0])/D});
 function ecef(lat,lon){
  const s=Math.sin(lat*D),c=Math.cos(lat*D),e2=FL*(2-FL),N=RE/Math.sqrt(1-e2*s*s);
  return [N*c*Math.cos(lon*D),N*c*Math.sin(lon*D),N*(1-e2)*s]
 }
 const normal=(lat,lon)=>[Math.cos(lat*D)*Math.cos(lon*D),Math.cos(lat*D)*Math.sin(lon*D),Math.sin(lat*D)];
 // Where the axis meets the ellipsoid (the point of central eclipse), else null.
 function hit(g){
  const q=1-FL,M=[g.M[0],g.M[1],g.M[2]/q],d=[g.d[0],g.d[1],g.d[2]/q];
  const a=dot(d,d),b=dot(M,d),c=dot(M,M)-RE*RE,disc=b*b-a*c;
  return disc<0?null:add(g.M,g.d,(-b-Math.sqrt(disc))/a)
 }
 // Greatest eclipse on the ground: the central point, or for a partial eclipse the surface point nearest the axis.
 function greatestPoint(g){
  const p=hit(g);if(p)return {p,central:true};
  const c=add(g.M,g.d,-dot(g.M,g.d)),u=unit([c[0],c[1],c[2]/(1-FL)]);
  return {p:[u[0]*RE,u[1]*RE,u[2]*RE*(1-FL)],central:false}
 }
 // Sun and Moon seen from a surface point: apparent radii, separation (radians) and unit directions.
 function topo(st,P){
  const s=sub(st.S,P),m=sub(st.M,P),ds=len(s),dm=len(m),us=unit(s),um=unit(m);
  return {rs:Math.asin(RSUN/ds),r1:Math.asin(K1*RE/dm),r2:Math.asin(K2*RE/dm),sep:Math.acos(clamp(dot(us,um),-1,1)),us,um}
 }
 const centralAt=t=>t.sep<Math.abs(t.r2-t.rs);
 // Fraction of the Sun's diameter covered; for a central eclipse the catalog quotes the ratio of diameters instead.
 const magnitude=t=>centralAt(t)?t.r2/t.rs:Math.max(0,(t.rs+t.r1-t.sep)/(2*t.rs));
 // Fraction of the Sun's area covered by the Moon (uniform disc).
 function obscuration(t){
  const a=t.rs,b=centralAt(t)?t.r2:t.r1,d=t.sep;
  if(d>=a+b)return 0;
  if(d<=Math.abs(a-b))return b>=a?1:(b/a)**2;
  const x=Math.acos(clamp((d*d+a*a-b*b)/(2*d*a),-1,1)),y=Math.acos(clamp((d*d+b*b-a*a)/(2*d*b),-1,1));
  return (a*a*(x-Math.sin(2*x)/2)+b*b*(y-Math.sin(2*y)/2))/(Math.PI*a*a)
 }
 // Is a surface point inside the umbra or antumbra?
 function inUmbra(g,P){
  const x=P[0]-g.M[0],y=P[1]-g.M[1],z=P[2]-g.M[2],s=x*g.d[0]+y*g.d[1]+z*g.d[2];
  return s>0&&Math.hypot(x-s*g.d[0],y-s*g.d[1],z-s*g.d[2])<=Math.abs(g.umb0-s*g.umbK)
 }
 function golden(f,a,b,n=40){
  const r=(Math.sqrt(5)-1)/2;let x=b-r*(b-a),y=a+r*(b-a),fx=f(x),fy=f(y);
  for(let i=0;i<n;i++){if(fx<fy){b=y;y=x;fy=fx;x=b-r*(b-a);fx=f(x)}else{a=x;x=y;fx=fy;y=a+r*(b-a);fy=f(y)}}
  return Math.round((a+b)/2)
 }
 // Last instant (ms) from `from` towards `to` at which `test` still holds; test(from) must be true.
 function edge(test,from,to){
  let a=from,b=to;
  while(Math.abs(b-a)>50){const m=(a+b)/2;if(test(m))a=m;else b=m}
  return a
 }
 // Seconds a fixed point stays inside the umbra around ms.
 function duration(ms,dT,P){
  const inside=m=>inUmbra(axis(state(m,dT)),P);
  return inside(ms)?(edge(inside,ms,ms+12*MIN)-edge(inside,ms,ms-12*MIN))/1000:0
 }
 const bearing=(a,b)=>{const p=a.lat*D,q=b.lat*D,l=(b.lon-a.lon)*D;return Math.atan2(Math.sin(l)*Math.cos(q),Math.cos(p)*Math.sin(q)-Math.sin(p)*Math.cos(q)*Math.cos(l))};
 function dest(lat,lon,az,km){
  const d=km/6371.0088,p=lat*D,q=Math.asin(clamp(Math.sin(p)*Math.cos(d)+Math.cos(p)*Math.sin(d)*Math.cos(az),-1,1));
  return [q/D,((lon*D+Math.atan2(Math.sin(az)*Math.sin(d)*Math.cos(p),Math.cos(d)-Math.sin(p)*Math.sin(q)))/D+540)%360-180]
 }
 // The umbra's outline on the ground at one instant: n points found by bisection outward from the central point.
 function footprint(ms,dT,n=48){
  const g=axis(state(ms,dT)),P=hit(g);if(!P)return null;
  const c=geodetic(P),pts=[];
  for(let i=0;i<n;i++){
   const az=i/n*2*Math.PI;let a=0,b=3000;
   for(let k=0;k<22;k++){const m=(a+b)/2;if(inUmbra(g,ecef(...dest(c.lat,c.lon,az,m))))a=m;else b=m}
   pts.push({az,r:a,p:dest(c.lat,c.lon,az,a)})
  }
  return {c,pts}
 }
 // Ground-track direction at ms (the central point half a minute either side).
 function heading(ms,dT){
  const at=m=>{const p=hit(axis(state(m,dT)));return p&&geodetic(p)},c=at(ms);if(!c)return null;
  return bearing(at(ms-MIN/2)||c,at(ms+MIN/2)||c)
 }
 // Outline plus its extremes across the track: the two edges of the path, and the width between them in km.
 function crossSection(ms,dT,n=48){
  const f=footprint(ms,dT,n),brg=f&&heading(ms,dT);if(brg==null)return null;
  let hi=null,lo=null,a=0,b=0;
  for(const q of f.pts){const x=q.r*Math.sin(q.az-brg);if(!hi||x>a){a=x;hi=q.p}if(!lo||x<b){b=x;lo=q.p}}
  return {...f,right:hi,left:lo,width:a-b}
 }

 // ---- Lunar geometry -----------------------------------------------------------------------------------------
 // Angles in radians as seen from Earth's centre. Umbra and penumbra radii by Danjon's rule, as in the catalog.
 function shadow(st){
  const dm=len(st.M),ds=len(st.S),a=unit([-st.S[0],-st.S[1],-st.S[2]]),um=unit(st.M);
  const pm=Math.asin(RE/dm),ss=Math.asin(RSUN/ds),ps=Math.asin(RE/ds);
  return {sep:Math.acos(clamp(dot(a,um),-1,1)),ru:1.01*pm-ss+ps,rp:1.01*pm+ss+ps,sm:Math.asin(K1*RE/dm),dm,a,um}
 }
 const umbralMag=q=>(q.ru+q.sm-q.sep)/(2*q.sm),penumbralMag=q=>(q.rp+q.sm-q.sep)/(2*q.sm);
 const lunarLimits={pen:q=>q.rp+q.sm,par:q=>q.ru+q.sm,tot:q=>q.ru-q.sm};
 // Greatest eclipse and the contact times {pen:[start,end], par, tot} in ms (null where the phase does not happen).
 function lunarTimes(approx,dT){
  const at=m=>shadow(state(m,dT)),ms=golden(m=>{const q=at(m);return q.dm*Math.sin(q.sep)},approx-HOUR,approx+HOUR),out={max:ms};
  for(const [k,limit] of Object.entries(lunarLimits)){
   const inside=m=>{const q=at(m);return q.sep<limit(q)};
   out[k]=inside(ms)?[edge(inside,ms,ms-4*HOUR),edge(inside,ms,ms+4*HOUR)]:null
  }
  return out
 }

 // ---- Records ------------------------------------------------------------------------------------------------
 const solarType={T:'Total',A:'Annular',H:'Hybrid',P:'Partial'},lunarType={T:'Total',P:'Partial',N:'Penumbral'};
 function record(kind,r){
  const [date,td,dT]=r,tdms=Date.parse(date+'T'+td+'Z'),base={kind,date,td,dT,id:kind[0]+date.replace(/-/g,''),saros:r[3],type:r[4],ms:tdms-dT*1000};
  base.name=(kind==='solar'?solarType:lunarType)[r[4][0]]+' '+kind+' eclipse';
  return kind==='solar'?{...base,gamma:r[5],mag:r[6],lat:r[7],lon:r[8],alt:r[9],width:r[10],duration:r[11]}
   :{...base,gamma:r[5],penumbral:r[6],umbral:r[7],durations:{pen:r[8],par:r[9],tot:r[10]},lat:r[11],lon:((r[12]+540)%360)-180}
 }
 // This code's own values at greatest eclipse, for showing beside the catalog's.
 function solve(rec){
  const dT=rec.dT;
  if(rec.kind==='lunar'){
   const times=lunarTimes(rec.ms,dT),q=shadow(state(times.max,dT)),z=q.um[2]-q.a[2];
   return {times,ms:times.max,gamma:(z<0?-1:1)*q.dm*Math.sin(q.sep)/RE,umbral:umbralMag(q),penumbral:penumbralMag(q),
    durations:Object.fromEntries(['pen','par','tot'].map(k=>[k,times[k]&&(times[k][1]-times[k][0])/MIN]))}
  }
  const ms=golden(m=>Math.abs(gammaOf(axis(state(m,dT)))),rec.ms-HOUR,rec.ms+HOUR),st=state(ms,dT),g=axis(st),gp=greatestPoint(g),at=geodetic(gp.p);
  const seen=topo(st,gp.p);
  // As in the catalog: where the axis reaches the Earth, the ratio of the two diameters for a central eclipse; where
  // it misses (partial and non-central eclipses), the fraction of the Sun's diameter covered at the nearest point.
  const mag=gp.central&&rec.type[0]!=='P'?seen.r2/seen.rs:(seen.rs+seen.r1-seen.sep)/(2*seen.rs);
  return {ms,gamma:gammaOf(g),mag,lat:at.lat,lon:at.lon,central:gp.central,
   duration:gp.central?duration(ms,dT,gp.p):null,width:gp.central?crossSection(ms,dT,180)?.width??null:null}
 }
 // The central line with the path's two edges, sampled every `step` ms while the axis meets the Earth.
 function path(rec,greatest,step=MIN){
  const at=m=>hit(axis(state(m,rec.dT)));if(!at(greatest))return [];
  const ends=[-1,1].map(dir=>edge(m=>!!at(m),greatest,greatest+dir*5*HOUR));
  const times=[ends[0]];for(let m=greatest-Math.floor((greatest-ends[0])/step)*step;m<ends[1];m+=step)if(m>ends[0])times.push(m);
  times.push(ends[1]);
  return times.map(ms=>{const c=geodetic(at(ms)),x=crossSection(ms,rec.dT,36);return {ms,c:[c.lat,c.lon],left:x?.left,right:x?.right}})
 }
 // Local circumstances of a solar eclipse at a site: contacts, maximum, and what the Sun looks like then.
 function local(rec,greatest,site){
  const P=ecef(site.lat,site.lon),up=normal(site.lat,site.lon),at=m=>topo(state(m,rec.dT),P);
  const gap=m=>{const t=at(m);return t.sep-t.rs-t.r1};
  let best=greatest,low=Infinity;
  for(let m=greatest-4*HOUR;m<=greatest+4*HOUR;m+=4*MIN){const t=at(m),v=t.sep-t.rs-t.r1;if(v<low){low=v;best=m}}
  best=golden(m=>at(m).sep,best-5*MIN,best+5*MIN,30);
  const alt=m=>Math.asin(clamp(dot(at(m).us,up),-1,1))/D;
  if(gap(best)>=0)return {any:false,max:best,alt:alt(best)};
  const partial=m=>gap(m)<0,central=m=>centralAt(at(m));
  const c1=edge(partial,best,best-4*HOUR),c4=edge(partial,best,best+4*HOUR),t=at(best),inside=central(best);
  const c2=inside?edge(central,best,best-15*MIN):null,c3=inside?edge(central,best,best+15*MIN):null;
  const altitudes=Object.fromEntries(Object.entries({c1,c2,max:best,c3,c4}).filter(([,m])=>m!=null).map(([k,m])=>[k,alt(m)]));
  // Geometry alone would also find one through the Earth, at night.
  if(Math.max(...Object.values(altitudes))<-.6)return {any:false,night:true,max:best,alt:alt(best)};
  return {any:true,c1,c2,max:best,c3,c4,magnitude:magnitude(t),obscuration:obscuration(t),central:inside,total:inside&&t.r2>=t.rs,alt:alt(best),altitudes}
 }
 // The Moon's altitude from a site (geocentric, then lowered by its horizontal parallax).
 function moonAltitude(rec,ms,site){
  const q=shadow(state(ms,rec.dT)),h=Math.asin(clamp(dot(q.um,normal(site.lat,site.lon)),-1,1));
  return (h-Math.asin(RE/q.dm)*Math.cos(h))/D
 }

 const core={state,axis,gammaOf,geodetic,ecef,hit,topo,magnitude,obscuration,footprint,crossSection,duration,shadow,lunarTimes,record,solve,path,local,moonAltitude,RE,RSUN,K1,K2};
 if(typeof document==='undefined')return core;

 // ================================================ Page =====================================================
 const DATA='/explorer/eclipses.json',PARAMS=['eclipse','et','esite'];
 const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};
 const button=(cls,text,action)=>{const b=make('button',cls,text);b.type='button';b.onclick=action;return b};
 const extern=(text,href)=>{const a=make('a','ecl-link',text);a.href=href;a.target='_blank';a.rel='noopener noreferrer';return a};
 const badge=kind=>make('i','ecl-badge ecl-'+kind,{observed:'Observed',derived:'Derived',hypothesis:'Hypothesis',illustration:'Illustration'}[kind]);
 const MONTHS=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
 const dayText=ms=>{const d=new Date(ms);return d.getUTCDate()+' '+MONTHS[d.getUTCMonth()]+' '+d.getUTCFullYear()};
 const clock=(ms,secs=true)=>new Date(Math.round(ms/1000)*1000).toISOString().slice(11,secs?19:16)+' UT';
 const where=(lat,lon)=>Math.abs(lat).toFixed(1)+'°\u2009'+(lat<0?'S':'N')+', '+Math.abs(lon).toFixed(1)+'°\u2009'+(lon<0?'W':'E');
 const span=s=>s>=60?Math.floor(Math.round(s)/60)+'\u00a0min '+String(Math.round(s)%60).padStart(2,'0')+'\u00a0s':s.toFixed(1)+'\u00a0s';

 let dataWait=null,data=null;
 function load(){
  return dataWait??=fetch(DATA).then(r=>{if(!r.ok)throw Error(DATA);return r.json()}).then(j=>{
   const list=[...j.solar.map(r=>record('solar',r)),...j.lunar.map(r=>record('lunar',r))].sort((a,b)=>a.ms-b.ms);
   return data={...j,list,byId:new Map(list.map(r=>[r.id,r]))}
  }).catch(e=>{dataWait=null;throw e})
 }

 // ---- Maps: a private copy of the pixels, so nothing here depends on what SolMaps keeps or releases --------------
 const maps=new Map();
 function map(body,width){
  const key=body+width;let m=maps.get(key);if(m)return m;
  m={px:null};maps.set(key,m);
  m.wait=(async()=>{
   try{
    if(typeof SolMaps==='undefined'||new URLSearchParams(location.search).get('maps')==='0')return;
    await SolMaps.ready();
    const img=await SolMaps.get(body,width,{maxTier:width});if(!img){maps.delete(key);return}
    const cv=document.createElement('canvas');cv.width=Math.min(width,img.width);cv.height=cv.width/2;
    const g=cv.getContext('2d',{willReadFrequently:true});g.drawImage(img,0,0,cv.width,cv.height);
    m.w=cv.width;m.h=cv.height;m.px=g.getImageData(0,0,cv.width,cv.height).data;m.credit=SolMaps.credit(body,'color')
   }catch{maps.delete(key)}
  })();
  return m
 }
 // Linear light from the sRGB bytes of a map.
 const LIN=Float32Array.from({length:256},(_,i)=>(i/255)**2.2);
 const ENC=Uint8ClampedArray.from({length:4097},(_,i)=>Math.round(255*(i/4096)**(1/2.2)));
 function sample(m,lon,lat,out){
  const x=(lon/360+.5)*m.w-.5,y=clamp((.5-lat/180)*m.h-.5,0,m.h-1.001),i=Math.floor(x),j=Math.floor(y),fx=x-i,fy=y-j;
  const i0=((i%m.w)+m.w)%m.w,i1=(i0+1)%m.w,a=4*(j*m.w+i0),b=4*(j*m.w+i1),c=a+4*m.w,d=b+4*m.w,p=m.px;
  for(let k=0;k<3;k++)out[k]=(LIN[p[a+k]]*(1-fx)+LIN[p[b+k]]*fx)*(1-fy)+(LIN[p[c+k]]*(1-fx)+LIN[p[d+k]]*fx)*fy
 }

 // ---- Drawing: the Earth with the Moon's shadow ----------------------------------------------------------------
 const scratch={};
 function raster(slot,w,h=w){
  let cv=scratch[slot];if(!cv)cv=scratch[slot]=document.createElement('canvas');
  if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
  return cv
 }
 // Camera basis in Earth-fixed coordinates for a view centred over (lat, lon), north up.
 function basis(lat,lon){
  const V=normal(lat,lon),R=[-Math.sin(lon*D),Math.cos(lon*D),0];
  return {V,R,U:cross(V,R)}
 }
 const colour=[0,0,0];
 // W x H pixels, the globe's centre at (cx, cy) and its radius r, all in those pixels.
 function paintEarth(W,H,cam,r,cx,cy,st,g,m){
  const cv=raster('earth',W,H),ctx=cv.getContext('2d'),img=ctx.createImageData(W,H),px=img.data,q=1-FL,{V,R,U}=cam;
  const sun=unit(st.S),cover=new Float32Array(W*H);
  // Ray (origin on the view plane, direction -V) against the spheroid, in coordinates where it is a sphere.
  const vx=V[0],vy=V[1],vz=V[2]/q,a2=vx*vx+vy*vy+vz*vz;
  for(let j=0;j<H;j++){
   const sy=-(j+.5-cy)/r;
   for(let i=0;i<W;i++){
    const sx=(i+.5-cx)/r,ox=sx*R[0]+sy*U[0],oy=sx*R[1]+sy*U[1],oz=(sx*R[2]+sy*U[2])/q;
    const b=ox*vx+oy*vy+oz*vz,c=ox*ox+oy*oy+oz*oz-1,disc=b*b-a2*c,at=4*(j*W+i);
    if(disc<0){
     // A thin illustrative limb glow so the globe reads against the sky.
     const h=Math.sqrt(Math.max(0,c+1-b*b/a2))-1;
     if(h<.025){px[at]=90;px[at+1]=150;px[at+2]=235;px[at+3]=110*(1-h/.025)**2}
     continue
    }
    const s=(-b+Math.sqrt(disc))/a2,x=ox+s*vx,y=oy+s*vy,z=(oz+s*vz)*q;   // unit: equatorial radii
    const nl=Math.hypot(x,y,z/(q*q)),nx=x/nl,ny=y/nl,nz=z/(q*q)/nl,lat=Math.asin(nz)/D,lon=Math.atan2(ny,nx)/D;
    const mu=nx*sun[0]+ny*sun[1]+nz*sun[2];
    let hidden=0;
    const X=x*RE,Y=y*RE,Z=z*RE,wx=X-g.M[0],wy=Y-g.M[1],wz=Z-g.M[2],along=wx*g.d[0]+wy*g.d[1]+wz*g.d[2];
    if(along>0&&mu>-.02&&Math.hypot(wx-along*g.d[0],wy-along*g.d[1],wz-along*g.d[2])<g.pen0+along*g.penK)hidden=obscuration(topo(st,[X,Y,Z]));
    cover[j*W+i]=hidden;
    if(m.px)sample(m,lon,lat,colour);else{colour[0]=.05;colour[1]=.11;colour[2]=.2}
    const day=smooth(-.08,.12,mu)*(.3+.7*Math.max(0,mu)),light=day*(1-.985*hidden);
    for(let k=0;k<3;k++)px[at+k]=ENC[Math.min(4096,(colour[k]*(light*1.5+.05)+(k===2?.0025:.001))*4096)|0];
    px[at+3]=255
   }
  }
  // Lines where a quarter, half and three quarters of the Sun's area are covered.
  for(let j=1;j<H;j++)for(let i=1;i<W;i++){
   const k=j*W+i,v=cover[k];
   for(const level of [.25,.5,.75])if((v>=level)!==(cover[k-1]>=level)||(v>=level)!==(cover[k-W]>=level)){
    const at=4*k;px[at]=(px[at]+255*.55)/1.55;px[at+1]=(px[at+1]+217*.55)/1.55;px[at+2]=(px[at+2]+138*.55)/1.55
   }
  }
  ctx.putImageData(img,0,0);return cv
 }
 // o: {w,h,lat,lon (view centre),zoom,site,size (raster pixels across the longer side),cx,cy,radius}; model:
 // {rec,greatest,track}. Returns the projection for taps.
 function drawGlobe(c,o,model,ms,m){
  const {w,h,cx=w/2,cy=h/2}=o,r=(o.radius??Math.min(w,h)*.47)*o.zoom,cam=basis(o.lat,o.lon);
  const st=state(ms,model.rec.dT),g=axis(st),scale=Math.max(64,o.size)/Math.max(w,h),W=Math.round(w*scale),H=Math.round(h*scale);
  c.save();c.beginPath();c.rect(0,0,w,h);c.clip();c.fillStyle='#02050d';c.fillRect(0,0,w,h);
  c.drawImage(paintEarth(W,H,cam,r*scale,cx*scale,cy*scale,st,g,m),0,0,w,h);
  const project=([lat,lon])=>{const p=ecef(lat,lon),k=r/RE;return {x:cx+dot(p,cam.R)*k,y:cy-dot(p,cam.U)*k,z:dot(normal(lat,lon),cam.V)}};
  const line=(points,style,width,dash)=>{
   c.beginPath();let pen=false;
   for(const p of points){const q=p&&project(p);if(q&&q.z>0){pen?c.lineTo(q.x,q.y):c.moveTo(q.x,q.y);pen=true}else pen=false}
   c.strokeStyle=style;c.lineWidth=width;c.setLineDash(dash||[]);c.stroke();c.setLineDash([])
  };
  const t=model.track;
  if(t.length){
   line(t.map(q=>q.left),'#ffd98ab0',1.2);line(t.map(q=>q.right),'#ffd98ab0',1.2);line(t.map(q=>q.c),'#ffe7b0',1.4,[5,4])
  }
  const spot=footprint(ms,model.rec.dT,60);
  if(spot){
   const pts=spot.pts.map(q=>project(q.p));
   if(pts.every(q=>q.z>0)){
    c.beginPath();pts.forEach((q,i)=>i?c.lineTo(q.x,q.y):c.moveTo(q.x,q.y));c.closePath();
    c.fillStyle='#01020acc';c.fill();c.strokeStyle='#fff';c.lineWidth=1.2;c.stroke()
   }
   // A ring finds the umbra when it is only a few pixels wide.
   const q=project([spot.c.lat,spot.c.lon]);if(q.z>0){c.beginPath();c.arc(q.x,q.y,13,0,2*Math.PI);c.strokeStyle='#ffffffa0';c.lineWidth=1;c.stroke()}
  }
  if(o.site){
   const q=project([o.site.lat,o.site.lon]);
   if(q.z>0){c.beginPath();c.arc(q.x,q.y,5,0,2*Math.PI);c.fillStyle='#8bfbe3';c.fill();c.lineWidth=2;c.strokeStyle='#04121a';c.stroke()}
  }
  c.restore();
  // Screen point to latitude and longitude (spherical is close enough for picking).
  return (x,y)=>{
   const sx=(x-cx)/r,sy=(cy-y)/r,k=1-sx*sx-sy*sy;if(k<0)return null;
   const p=add(add([0,0,0],cam.R,sx),cam.U,sy),n=add(p,cam.V,Math.sqrt(k));
   return {lat:Math.asin(clamp(n[2],-1,1))/D,lon:Math.atan2(n[1],n[0])/D}
  }
 }

 // ---- Drawing: the Sun and Moon from a site --------------------------------------------------------------------
 function drawSite(c,w,h,rec,ms,site){
  const t=topo(state(ms,rec.dT),ecef(site.lat,site.lon)),up=normal(site.lat,site.lon);
  const alt=Math.asin(clamp(dot(t.us,up),-1,1)),right=unit(cross(t.us,up)),top=cross(right,t.us),d=sub(t.um,t.us);
  const hidden=obscuration(t),R=Math.min(w,h)*.19,k=R/t.rs,cx=w/2,cy=h/2,mx=cx+dot(d,right)*k,my=cy-dot(d,top)*k,mr=(centralAt(t)?t.r2:t.r1)*k;
  const night=smooth(.9,1,hidden),total=hidden>=1;
  c.save();c.beginPath();c.rect(0,0,w,h);c.clip();
  // Sky colour (illustration): day blue, falling to deep twilight as the last of the Sun goes.
  const mix=(a,b,x)=>a.map((v,i)=>Math.round(v+(b[i]-v)*x)),sky=mix([56,110,185],[8,12,30],Math.max(night,smooth(-6,-18,0)));
  c.fillStyle=alt<-.015?'#070a16':'rgb('+sky+')';c.fillRect(0,0,w,h);
  if(total){
   // Corona (illustration): its real shape changes from one eclipse to the next and is not predicted here.
   const glow=c.createRadialGradient(cx,cy,R*.95,cx,cy,R*3.2);
   glow.addColorStop(0,'rgba(240,244,255,.92)');glow.addColorStop(.12,'rgba(205,215,245,.5)');glow.addColorStop(.45,'rgba(160,180,230,.14)');glow.addColorStop(1,'rgba(140,170,230,0)');
   c.fillStyle=glow;c.beginPath();c.arc(cx,cy,R*3.2,0,2*Math.PI);c.fill();
   // Streamers: stretched soft ellipses at uneven angles.
   c.save();c.translate(cx,cy);c.globalCompositeOperation='lighter';
   for(let i=0;i<13;i++){
    const g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,'rgba(205,216,250,.17)');g.addColorStop(.55,'rgba(195,208,250,.06)');g.addColorStop(1,'rgba(180,200,250,0)');
    c.save();c.rotate(i*2.399);c.translate(R*1.15,0);c.scale(R*(.9+((i*7)%5)*.28),R*(.22+((i*3)%4)*.08));
    c.fillStyle=g;c.beginPath();c.arc(0,0,1,0,2*Math.PI);c.fill();c.restore()
   }
   c.restore()
  }
  if(!total){
   const disc=c.createRadialGradient(cx,cy,0,cx,cy,R);
   disc.addColorStop(0,'#fff8dc');disc.addColorStop(.7,'#ffdf80');disc.addColorStop(1,'#ffb03c');
   c.fillStyle=disc;c.beginPath();c.arc(cx,cy,R,0,2*Math.PI);c.fill()
  }
  // The Moon: unlit side toward us, the colour of the sky around it.
  c.fillStyle=total?'#04060e':'rgb('+mix(sky,[8,11,20],.72)+')';c.beginPath();c.arc(mx,my,mr,0,2*Math.PI);c.fill();
  // Horizon, where it comes into the frame (one Sun radius is about 0.27 degrees).
  const horizon=cy+Math.tan(clamp(alt,-.3,.3))*k;
  if(horizon<h){c.fillStyle='#0b1210';c.fillRect(0,Math.max(0,horizon),w,h-Math.max(0,horizon));c.fillStyle='#6f8d86';c.fillRect(0,horizon,w,1)}
  c.restore();
  return {alt:alt/D,obscuration:hidden,magnitude:magnitude(t),total,central:centralAt(t)}
 }

 // ---- Drawing: the Moon and Earth's shadow ---------------------------------------------------------------------
 // Screen basis on the sky at the Moon, as seen from Earth: celestial north up, east to the left.
 function skyBasis(dir){const E=unit(cross([0,0,1],dir));return {E,N:cross(dir,E)}}
 const eclOf=(()=>{let m=null;return v=>{m??=A.Rotation_EQJ_ECL().rot;return [m[0][0]*v[0]+m[1][0]*v[1]+m[2][0]*v[2],m[0][1]*v[0]+m[1][1]*v[1]+m[2][1]*v[2],m[0][2]*v[0]+m[1][2]*v[1]+m[2][2]*v[2]]}})();
 // The Moon's disc with the shadow on it, rotated by `roll` (the parallactic angle for a view with the zenith up).
 function paintMoon(S,rec,ms,m,roll=0){
  const st=state(ms,rec.dT),q=shadow(st),{E,N}=skyBasis(q.um),cs=Math.cos(roll),sn=Math.sin(roll);
  // Shadow centre in the tangent plane at the Moon, radians: east and north of the Moon's centre.
  const east=dot(q.a,E),north=dot(q.a,N);
  // The map is laid on the globe with the IAU 2015 orientation (Sol.frame), all in ecliptic J2000.
  const F=Sol.frame('moon',(ms+.5-Sol.epoch)/864e5),side=cross(F.N,F.M),view=unit(eclOf(st.moonJ)),right=unit(cross(view,eclOf([0,0,1]))),up=cross(right,view);
  const cv=raster('moon',S),ctx=cv.getContext('2d'),img=ctx.createImageData(S,S),px=img.data,rad=S/2-1;
  for(let j=0;j<S;j++)for(let i=0;i<S;i++){
   const sx=(i+.5-S/2)/rad,sy=-(j+.5-S/2)/rad,r2=sx*sx+sy*sy,edgeA=clamp((1-Math.sqrt(r2))*rad+.5);
   if(!edgeA)continue;
   const u=sx*cs-sy*sn,v=sx*sn+sy*cs,z=Math.sqrt(Math.max(0,1-r2)),at=4*(j*S+i);
   const nx=u*right[0]+v*up[0]-z*view[0],ny=u*right[1]+v*up[1]-z*view[1],nz=u*right[2]+v*up[2]-z*view[2];
   if(m.px){
    const lat=Math.asin(clamp(nx*F.N[0]+ny*F.N[1]+nz*F.N[2],-1,1))/D,lon=Math.atan2(nx*side[0]+ny*side[1]+nz*side[2],nx*F.M[0]+ny*F.M[1]+nz*F.M[2])/D;
    sample(m,lon,lat,colour)
   }else colour[0]=colour[1]=colour[2]=.2;
   // Angle of this point of the disc from the shadow axis (screen u runs west, so east is -u).
   const sep=Math.hypot(-u*q.sm-east,v*q.sm-north);
   const open=smooth(q.ru-.0001,q.rp,sep),umbra=1-smooth(q.ru-.00006,q.ru+.00018,sep),deep=clamp((q.ru-sep)/q.ru*2.2);
   // In the umbra the only light is what Earth's air bends inward. Its colour and brightness are illustrative.
   const red=[.085-.055*deep,.021-.016*deep,.009-.007*deep],limb=.82+.18*z;
   for(let k=0;k<3;k++){
    const lit=(.1+.9*open**.8)*1.35*(1-umbra),v2=colour[k]*limb*lit+colour[k]*umbra*red[k]*4;
    px[at+k]=ENC[Math.min(4096,v2*4096)|0]
   }
   px[at+3]=255*edgeA
  }
  ctx.putImageData(img,0,0);return cv
 }
 // The whole passage through the shadow: penumbra, umbra and the Moon to scale, north up.
 function drawShadow(c,w,h,rec,times,ms,m,size){
  const q=shadow(state(ms,rec.dT)),top=shadow(state(times.max,rec.dT)),k=Math.min(w,h)*.47/(top.rp+2.1*top.sm);
  const cx=w/2,cy=h/2,at=x=>{const s=shadow(state(x,rec.dT)),{E,N}=skyBasis(s.a);return {x:cx-dot(s.um,E)*k,y:cy-dot(s.um,N)*k,s}};
  c.save();c.beginPath();c.rect(0,0,w,h);c.clip();c.fillStyle='#02050d';c.fillRect(0,0,w,h);
  const disc=(r,fill,stroke)=>{c.beginPath();c.arc(cx,cy,r*k,0,2*Math.PI);c.fillStyle=fill;c.fill();c.strokeStyle=stroke;c.lineWidth=1;c.stroke()};
  disc(q.rp,'rgba(120,130,170,.16)','#8fa3c080');disc(q.ru,'rgba(130,45,30,.5)','#ffb08aa0');
  c.beginPath();for(let i=0;i<=48;i++){const p=at(times.pen[0]+(times.pen[1]-times.pen[0])*i/48);i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y)}
  c.setLineDash([4,5]);c.strokeStyle='#dce8f888';c.stroke();c.setLineDash([]);
  const p=at(ms),r=p.s.sm*k;
  c.drawImage(paintMoon(Math.max(32,Math.min(512,Math.round(2*r*size/Math.min(w,h)))),rec,ms,m),p.x-r,p.y-r,2*r,2*r);
  c.font='500 '+Math.max(11,Math.min(w,h)*.032)+'px Inter, system-ui';c.textAlign='center';c.fillStyle='#cfdcf0';
  c.fillText('Penumbra',cx,cy-q.rp*k+16);c.fillStyle='#ffc4a8';c.fillText('Umbra',cx,cy-q.ru*k+16);
  c.fillStyle='#8fa3c0';c.fillText('N',cx,14);c.textAlign='left';c.fillText('E',6,cy);
  c.restore()
 }
 // The Moon as it hangs in the sky of a site: zenith up.
 function drawMoonAt(c,w,h,rec,ms,site,m,size){
  const st=state(ms,rec.dT),q=shadow(st),up=normal(site.lat,site.lon),{E,N}=skyBasis(q.um),alt=moonAltitude(rec,ms,site);
  // Parallactic angle: where the zenith lies, measured from celestial north toward east.
  const roll=Math.atan2(dot(up,E),dot(up,N));
  c.save();c.beginPath();c.rect(0,0,w,h);c.clip();c.fillStyle='#03060f';c.fillRect(0,0,w,h);
  const r=Math.min(w,h)*.36;
  // paintMoon turns the disc by that angle, so the zenith is at the top.
  c.drawImage(paintMoon(Math.max(64,Math.min(720,Math.round(2*r*size/Math.min(w,h)))),rec,ms,m,roll),w/2-r,h/2-r,2*r,2*r);
  if(alt<0){c.fillStyle='rgba(2,4,10,.72)';c.fillRect(0,0,w,h);c.fillStyle='#e7effc';c.textAlign='center';c.font='600 '+Math.max(13,Math.min(w,h)*.045)+'px Inter, system-ui';
   c.fillText('Below the horizon here',w/2,h/2)}
  c.restore();
  return {alt,umbral:umbralMag(q),penumbral:penumbralMag(q)}
 }
 // Model of one eclipse, computed once: this code's values, the path and the global span of the timeline.
 const models=new Map();
 function modelOf(rec){
  let v=models.get(rec.id);if(v)return v;
  const own=solve(rec),greatest=own.ms;
  if(rec.kind==='solar'){
   const track=own.central?path(rec,greatest,2*MIN):[],half=Math.round(3.2*HOUR);
   v={rec,own,greatest,track,from:greatest-half,to:greatest+half}
  }else{
   const t=own.times,half=Math.max(t.pen[1]-greatest,greatest-t.pen[0])+10*MIN;
   v={rec,own,greatest,times:t,track:[],from:greatest-Math.round(half),to:greatest+Math.round(half)}
  }
  if(models.size>12)models.clear();
  models.set(rec.id,v);return v
 }

 // ---- Site ---------------------------------------------------------------------------------------------------
 // {mode:'greatest'} | {mode:'path',offset:minutes from greatest} | {mode:'own',lat,lon}
 function place(model,site){
  if(site.mode==='own')return {lat:site.lat,lon:site.lon};
  if(model.rec.kind==='lunar'){const q=shadow(state(model.greatest,model.rec.dT));return geodetic(q.um)}
  if(site.mode==='path'&&model.track.length){const p=hit(axis(state(model.greatest+site.offset*MIN,model.rec.dT)));if(p)return geodetic(p)}
  return {lat:model.own.lat,lon:model.own.lon}
 }
 // Links follow the app's rule: a place of your own is rounded to whole degrees.
 const siteText=s=>s.mode==='path'?'path:'+s.offset:s.mode==='own'?Math.round(s.lat)+','+Math.round(s.lon):null;
 function siteFrom(text){
  if(!text)return {mode:'greatest'};
  const p=/^path:(-?\d{1,3})$/.exec(text);if(p)return {mode:'path',offset:+p[1]};
  const q=/^(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/.exec(text);
  return q&&Math.abs(+q[1])<=90&&Math.abs(+q[2])<=180?{mode:'own',lat:+q[1],lon:+q[2]}:{mode:'greatest'}
 }

 // ---- Dialog ---------------------------------------------------------------------------------------------------
 let dialog=null,view=null,memory=null,opening=false,held=false,token=0,playing=0;
 const reduced=()=>typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
 // The page rewrites the address every second or so from its own view and drops keys it does not know.
 function hold(){
  if(held||typeof ExplorerURL==='undefined')return;
  const sync=ExplorerURL.sync;held=true;ExplorerURL.sync=(...a)=>view||opening?undefined:sync(...a)
 }
 function mark(){
  if(!view?.model)return;
  try{
   const url=new URL(location.href),q=url.searchParams,before=url.search,v=view;
   q.set('eclipse',v.rec.id);
   const et=Math.round((v.ms-v.model.greatest)/MIN);if(et)q.set('et',et);else q.delete('et');
   const s=siteText(v.site);if(s)q.set('esite',s);else q.delete('esite');
   if(url.search!==before)history.replaceState(history.state,'',url.pathname+url.search+url.hash)
  }catch{}
 }
 function unmark(){
  try{
   const url=new URL(location.href),before=url.search;for(const p of PARAMS)url.searchParams.delete(p);
   if(url.search!==before)history.replaceState(history.state,'',url.pathname+url.search+url.hash)
  }catch{}
 }
 const fromURL=()=>{try{const q=new URLSearchParams(location.search),id=q.get('eclipse');return id?{id,et:q.get('et')==null?0:Number(q.get('et'))||0,site:siteFrom(q.get('esite'))}:null}catch{return null}};
 const shareURL=()=>{
  const q=new URLSearchParams({system:view.rec.kind==='solar'?'Earth':'Moon',eclipse:view.rec.id}),et=Math.round((view.ms-view.model.greatest)/MIN),s=siteText(view.site);
  if(et)q.set('et',et);if(s)q.set('esite',s);
  return location.origin+'/explorer/?'+q
 };
 function frame(){
  if(dialog)return dialog;
  document.head.append(make('style','',CSS));
  dialog=make('dialog');dialog.id='eclipseDialog';dialog.setAttribute('aria-labelledby','eclTitle');
  // close() fires its event later: clean up only if this close still stands.
  dialog.addEventListener('close',()=>{if(!dialog.open&&view)shut(true)});
  const head=make('div','ecl-head'),words=make('div'),title=make('h2','','Eclipses');title.id='eclTitle';
  words.append(make('span','ecl-over','Solar System · 1901 to 2100'),title);
  const x=button('ecl-close','Close',close);head.append(words,x);
  const body=make('div','ecl-body'),side=make('div','ecl-side'),main=make('div','ecl-main');side.setAttribute('role','group');side.setAttribute('aria-label','Choose an eclipse');
  body.append(side,main);dialog.append(head,body);document.body.append(dialog);
  dialog.parts={side,main,x};
  return dialog
 }
 function shut(forget){
  if(!view)return;
  stop();view.observer?.disconnect();
  memory={id:view.rec?.id,et:view.model?Math.round((view.ms-view.model.greatest)/MIN):0,site:view.site};
  view=null;token++;
  if(forget)unmark()
 }
 function close(){if(!dialog?.open)return;shut(true);dialog.close()}
 // While the viewer is open its keys stay here, ahead of the page's own shortcuts.
 addEventListener('keydown',e=>{
  if(!dialog?.open)return;
  e.stopImmediatePropagation();
  if(e.key==='Escape'){e.preventDefault();close()}
  else if(view?.globe&&e.target===view.globe&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&globeKey(e.key))e.preventDefault()
 },true);
 // Back from Studio reopens the eclipse the film was made from; Back with the viewer open closes it. The eclipse is kept
 // in the history entry itself, because the page rewrites a popped entry's address before this listener runs.
 addEventListener('popstate',e=>{
  const kept=e.state?.eclipse;
  if(view){shut(false);dialog.close()}
  if(kept){hold();setTimeout(()=>open({id:kept.id,et:kept.et,site:siteFrom(kept.site)}),350)}
 });
 async function open(want={}){
  const job=++token,d=frame();
  if(!view)view={site:{mode:'greatest'},zoom:1,turn:[0,0],filter:'solar',when:'next',shown:12,year:''};
  if(!d.open)d.showModal();
  d.parts.x.focus?.({preventScroll:true});
  if(!data){d.parts.main.replaceChildren(make('p','ecl-note','Loading the eclipse catalog…'));d.parts.side.replaceChildren()}
  try{await load()}catch{
   if(job!==token)return;
   d.parts.main.replaceChildren(make('p','ecl-note','The eclipse catalog did not load. Reconnect, or refresh your offline pack.'),button('ecl-do','Try again',()=>open(want)));return
  }
  if(job!==token||!view)return;
  hold();
  const from=want.id?want:memory?.id?memory:{};
  const rec=data.byId.get(from.id)||data.list.find(r=>r.kind==='solar'&&r.ms>Date.now()-6*HOUR)||data.list.at(-1);
  if(from.id&&!data.byId.get(from.id))view.missing=from.id;
  view.filter=rec.kind;view.when=rec.ms<Date.now()-12*HOUR?'past':'next';
  choose(rec,from.site,from.et);
 }

 // ---- List -----------------------------------------------------------------------------------------------------
 function matches(){
  const now=Date.now()-12*HOUR,all=data.list.filter(r=>r.kind===view.filter);
  if(view.year)return all.filter(r=>r.date.startsWith(view.year));
  return view.when==='past'?all.filter(r=>r.ms<now).reverse():all.filter(r=>r.ms>=now)
 }
 function list(){
  const side=dialog.parts.side,wrap=make('div','ecl-filters');
  const group=(label,items,key)=>{
   const g=make('div','ecl-seg');g.setAttribute('role','group');g.setAttribute('aria-label',label);
   for(const [value,text] of items){
    const b=button('',text,()=>{view[key]=value;view.shown=12;view.year='';list();side.querySelector('[data-k="'+value+'"]')?.focus({preventScroll:true})});
    b.dataset.k=value;b.setAttribute('aria-pressed',String(view[key]===value&&(key!=='when'||!view.year)));g.append(b)
   }
   return g
  };
  wrap.append(group('Kind',[['solar','Solar'],['lunar','Lunar']],'filter'),group('Time',[['next','Upcoming'],['past','Past']],'when'));
  const year=make('label','ecl-year','Year '),input=make('input');input.type='number';input.min=1901;input.max=2100;input.inputMode='numeric';input.placeholder='1901–2100';input.value=view.year;
  input.onchange=()=>{const y=input.value;view.year=/^(19|20|21)\d\d$/.test(y)?y:'';view.shown=12;list();dialog.querySelector('.ecl-year input')?.focus({preventScroll:true})};
  year.append(input);wrap.append(year);
  const all=matches(),items=make('ul','ecl-list');
  for(const r of all.slice(0,view.year?20:view.shown)){
   const li=make('li'),b=button('ecl-item','',()=>{choose(r);dialog.querySelector('.ecl-main h3')?.scrollIntoView({block:'start',behavior:reduced()?'auto':'smooth'})});
   b.dataset.id=r.id;b.setAttribute('aria-current',String(r.id===view.rec?.id));
   b.append(make('strong','',dayText(r.ms)),make('small','',r.name.replace(/ (solar|lunar) eclipse/,'')+(r.kind==='solar'&&r.duration?' · '+span(r.duration):r.kind==='lunar'&&r.durations.tot?' · totality '+Math.round(r.durations.tot)+' min':'')));
   li.append(b);items.append(li)
  }
  side.replaceChildren(wrap,items);
  if(!all.length)side.append(make('p','ecl-note',view.year?'No '+view.filter+' eclipse in '+view.year+' in this catalog (1901 to 2100).':'None in this catalog.'));
  if(!view.year&&all.length>view.shown)side.append(button('ecl-do','Show more',()=>{view.shown+=12;list()}))
 }

 // ---- Detail ---------------------------------------------------------------------------------------------------
 function choose(rec,site,et){
  stop();
  view.rec=rec;view.model=modelOf(rec);
  view.site=site?.mode&&(site.mode!=='path'||view.model.track.length)?site:{mode:'greatest'};
  const m=view.model,ms=m.greatest+(Number(et)||0)*MIN;view.ms=clamp(ms,m.from,m.to);view.zoom=1;view.turn=[0,0];
  view.local=null;
  list();build();paint();mark()
 }
 function fact(table,label,value,kind){
  const row=make('div','ecl-fact'),dt=make('dt','',label),dd=make('dd','',value);if(kind)dd.append(' ',badge(kind));row.append(dt,dd);table.append(row)
 }
 function figure(cls,caption,label){
  const f=make('figure',cls),cv=make('canvas'),cap=make('figcaption');cv.setAttribute('role','img');cv.setAttribute('aria-label',label);
  cap.append(make('strong','',caption),make('span','ecl-read'));f.append(cv,cap);return f
 }
 function build(){
  const {rec,model}=view,main=dialog.parts.main,solar=rec.kind==='solar';
  view.observer?.disconnect();
  const title=make('h3','',rec.name+' · '+dayText(rec.ms));
  const lead=make('p','ecl-note',solar?'The Moon’s shadow on the Earth, and the Sun and Moon seen from one place.':'The Moon crossing the Earth’s shadow, and the Moon seen from one place.');
  const stage=make('div','ecl-stage');
  const first=figure('ecl-fig ecl-space',solar?'From space':'Through Earth’s shadow',solar?'The Earth with the Moon’s shadow. Arrow keys turn it, plus and minus zoom.':'The Moon crossing Earth’s penumbra and umbra, north up.');
  const second=figure('ecl-fig ecl-ground',solar?'From the ground':'The Moon seen from the ground',solar?'The Sun and Moon as seen from the chosen place, zenith up.':'The Moon as seen from the chosen place, zenith up.');
  stage.append(first,second);
  const tools=make('div','ecl-globe-tools');
  if(solar){
   for(const [text,aria,f] of [['+','Zoom in',()=>zoom(1.6)],['−','Zoom out',()=>zoom(1/1.6)]]){const b=button('',text,f);b.setAttribute('aria-label',aria);tools.append(b)}
   tools.append(button('','Centre on my place',()=>{const s=place(view.model,view.site);view.turn=[s.lat-view.model.own.lat,s.lon-view.model.own.lon];view.zoom=Math.max(view.zoom,4);paint()}),
    button('','Whole Earth',()=>{view.zoom=1;view.turn=[0,0];paint()}));
   first.append(tools)
  }
  // Time
  const time=make('div','ecl-time'),play=button('ecl-play','Play',()=>playing?stop():start()),slider=make('input'),now=make('output');
  slider.type='range';slider.min=Math.round((model.from-model.greatest)/1000);slider.max=Math.round((model.to-model.greatest)/1000);slider.step=10;slider.setAttribute('aria-label','Time around greatest eclipse');
  slider.oninput=()=>{stop();view.ms=model.greatest+slider.value*1000;paint(true)};slider.onchange=()=>{paint();mark()};
  time.append(play,slider,now);
  const jumps=make('div','ecl-jumps');jumps.setAttribute('role','group');jumps.setAttribute('aria-label','Jump to a moment');
  view.jumps=jumps;view.slider=slider;view.now=now;view.play=play;
  // Place
  const at=make('div','ecl-place');
  const modes=make('div','ecl-seg');modes.setAttribute('role','group');modes.setAttribute('aria-label','Place to watch from');
  const pick=(mode,text,f)=>{const b=button('',text,f);b.dataset.mode=mode;modes.append(b);return b};
  pick('greatest',solar?'Greatest eclipse':'Moon overhead',()=>setSite({mode:'greatest'}));
  if(solar&&model.track.length)pick('path','Along the central path',()=>setSite({mode:'path',offset:0}));
  pick('own','My own place',()=>setSite({mode:'own',...(s=>({lat:Math.round(s.lat),lon:Math.round(s.lon)}))(place(model,view.site))}));
  const along=make('label','ecl-along','Point on the path '),range=make('input');range.type='range';range.step=1;
  if(model.track.length){range.min=Math.ceil((model.track[0].ms-model.greatest)/MIN);range.max=Math.floor((model.track.at(-1).ms-model.greatest)/MIN)}
  range.oninput=()=>setSite({mode:'path',offset:+range.value},true);range.onchange=()=>setSite({mode:'path',offset:+range.value});
  along.append(range);
  const own=make('div','ecl-own'),lat=make('input'),lon=make('input');
  for(const [e,label,max] of [[lat,'Latitude, north positive',90],[lon,'Longitude, east positive',180]]){
   e.type='number';e.step='any';e.min=-max;e.max=max;const l=make('label','',label.split(',')[0]+' ');e.setAttribute('aria-label',label);l.append(e);own.append(l);
   e.onchange=()=>{const a=Number(lat.value),b=Number(lon.value);if(lat.value!==''&&lon.value!==''&&Math.abs(a)<=90&&Math.abs(b)<=180)setSite({mode:'own',lat:a,lon:b})}
  }
  own.append(make('p','ecl-note',(solar?'Or tap the globe. ':'')+'Links round your own place to whole degrees.'));
  view.along=along;view.range=range;view.own=own;view.lat=lat;view.lon=lon;view.modes=modes;
  const where_=make('p','ecl-where');view.where=where_;
  at.append(make('h4','','Watch from'),modes,along,own,where_);
  const circ=make('dl','ecl-facts');view.circ=circ;
  at.append(circ);
  // Values
  const facts=make('div','ecl-values');facts.append(make('h4','','At greatest eclipse'));
  const table=make('div','ecl-table');facts.append(table);
  compare(table);
  const actions=make('div','ecl-actions');
  actions.append(button('ecl-do ecl-film','Film this eclipse',film));
  const copy=button('ecl-do','Copy link',async()=>{const link=shareURL();try{await navigator.clipboard.writeText(link);copy.textContent='Link copied'}catch{window.prompt?.('Copy this link',link)}});
  actions.append(copy);
  const sources=make('div','ecl-source');sources.append(make('h4','','Sources and limits'));
  const links=make('p','ecl-links');
  links.append(extern('Moon radius used (NASA GSFC) ↗','https://eclipse.gsfc.nasa.gov/SEmono/reference/radius.html'),extern((solar?'Solar':'Lunar')+' eclipse catalog · NASA GSFC ↗',data.pages[rec.kind][rec.date<'2001'?0:1]),
   extern('Five Millennium Catalog (NASA/TP-2009-'+(solar?'214174':'214173')+') ↗','https://eclipse.gsfc.nasa.gov/SEpubs/'+(solar?'5MKSE.html':'5MKLE.html')),
   extern('Astronomy Engine (ephemeris) ↗','https://github.com/cosinekitty/astronomy'));
  sources.append(links,make('p','ecl-note',data.source[rec.kind]+'. Catalog read '+data.accessed+'; reproduction is permitted with this acknowledgment.'),
   make('p','ecl-note',solar?'Path, shadow and local times are computed here from the ephemeris with the catalog’s ΔT and Moon radius. Mountains on the Moon’s edge, air refraction and weather are left out: near the edge of the path, seconds and even totality can differ. The corona, sky colour and horizon are illustrations.'
    :'Shadow sizes use Danjon’s rule, as the catalog does. The Moon’s colour and brightness inside the shadow are illustrations: they depend on Earth’s atmosphere on the day, which is not predicted.'));
  view.credit=make('p','ecl-note');sources.append(view.credit);
  if(solar)sources.append(make('p','ecl-safety','Never look at the Sun without certified eclipse glasses. Only the few minutes of totality, inside the path of a total eclipse, are safe to view bare-eyed.'));
  main.replaceChildren(title,lead,...(view.missing?[make('p','ecl-note','No eclipse “'+view.missing.slice(0,12)+'” in this catalog. Showing the next one.')]:[]),stage,time,jumps,at,facts,actions,sources);
  view.missing=null;
  view.globe=first.querySelector('canvas');view.ground=second.querySelector('canvas');
  view.reads=[first.querySelector('.ecl-read'),second.querySelector('.ecl-read')];
  wire(view.globe,solar);
  view.earthMap=map(solar?'earth':'moon',solar?2048:1024);
  const v=view;v.earthMap.wait.then(()=>{if(view===v&&v.earthMap.px){v.credit.textContent=v.earthMap.credit+'.';paint()}else if(view===v)v.credit.textContent='Map unavailable: the globe is drawn plain.'});
  if(typeof ResizeObserver!=='undefined'){view.observer=new ResizeObserver(()=>view&&paint());view.observer.observe(stage)}
  siteControls();circumstances()
 }
 // The catalog's value beside this code's own, so the check is visible.
 function compare(table){
  const {rec,model:{own}}=view,solar=rec.kind==='solar';
  const row=(label,canon,here,kind)=>{const r=make('div','ecl-row');r.append(make('span','',label),make('span','',canon),make('span','',here));if(kind)r.classList.add(kind);table.append(r)};
  row('','Catalog (NASA)','Computed here','ecl-headrow');
  row('Time',clock(rec.ms),clock(own.ms));
  row('Gamma',rec.gamma.toFixed(4),own.gamma.toFixed(4));
  if(solar){
   row('Magnitude',rec.mag.toFixed(4),own.mag.toFixed(4));
   row('Place',where(rec.lat,rec.lon).replace(/\.0/g,''),where(own.lat,own.lon));
   if(rec.width)row('Path width',rec.width+' km',own.width?Math.round(own.width)+' km':'—');
   if(rec.duration)row('Central duration',span(rec.duration),own.duration?span(own.duration):'—')
  }else{
   row('Umbral magnitude',rec.umbral.toFixed(4),own.umbral.toFixed(4));row('Penumbral magnitude',rec.penumbral.toFixed(4),own.penumbral.toFixed(4));
   for(const [k,l] of [['pen','Penumbral phase'],['par','Partial phase'],['tot','Totality']])if(rec.durations[k])row(l,rec.durations[k].toFixed(1)+' min',own.durations[k]?own.durations[k].toFixed(1)+' min':'—')
  }
  const note=make('p','ecl-note');
  note.append(badge('derived'),' Both columns are calculations, not observations. The catalog rounds places to whole degrees. ΔT '+rec.dT+' s ('+(rec.ms<Date.now()?'from the catalog':'the catalog’s forecast: Earth’s rotation is not predictable to the second')+'). Saros '+rec.saros+'.');
  table.after?table.after(note):table.parentNode.append(note)
 }
 function setSite(s,live){
  view.site=s;view.local=null;siteControls();paint(live);
  if(!live){circumstances();mark()}
 }
 function siteControls(){
  const s=view.site,p=place(view.model,s);
  for(const b of view.modes.children)b.setAttribute('aria-pressed',String(b.dataset.mode===s.mode));
  view.along.hidden=s.mode!=='path';view.own.hidden=s.mode!=='own';
  if(s.mode==='path')view.range.value=s.offset;
  if(s.mode==='own'){view.lat.value=+s.lat.toFixed(2);view.lon.value=+s.lon.toFixed(2)}
  view.where.textContent=where(p.lat,p.lon)+(s.mode==='greatest'?view.rec.kind==='lunar'?' · the Moon is overhead at greatest eclipse':view.model.own.central?' · centre of the path at greatest eclipse':' · where the Sun is most covered':s.mode==='path'?' · on the central line at '+clock(view.model.greatest+s.offset*MIN,false):'')
 }
 function circumstances(){
  const {rec,model,circ}=view,p=place(model,view.site);circ.replaceChildren();
  const moments=[['Greatest',model.greatest]];
  if(rec.kind==='solar'){
   const l=view.local=local(rec,model.greatest,p);
   if(!l.any)fact(circ,'From here',l.night?'No eclipse to see: the Sun is below the horizon while the Moon passes it.':'The Moon misses the Sun: no eclipse at this place.','derived');
   else{
    const t=(k,label,m)=>{if(m==null)return;const down=l.altitudes[k]<-.3;fact(circ,label,clock(m)+(down?' · Sun below the horizon':' · Sun '+Math.round(l.altitudes[k])+'° up'),'derived');moments.push([label,m])};
    moments.length=0;
    t('c1','Partial begins',l.c1);t('c2',l.total?'Totality begins':'Annularity begins',l.c2);t('max','Maximum',l.max);t('c3',l.total?'Totality ends':'Annularity ends',l.c3);t('c4','Partial ends',l.c4);
    fact(circ,'At maximum',(l.total?'Total':l.central?'Annular':'Partial')+' · magnitude '+l.magnitude.toFixed(3)+' · '+(100*l.obscuration).toFixed(l.obscuration>.99&&l.obscuration<1?2:0)+'% of the Sun’s disc covered',"derived");
    if(l.central)fact(circ,l.total?'Totality lasts':'Annularity lasts',span((l.c3-l.c2)/1000),'derived')
   }
  }else{
   moments.length=0;
   const t=model.times,names={pen:['Penumbral begins','Penumbral ends'],par:['Partial begins','Partial ends'],tot:['Totality begins','Totality ends']};
   const all=[];for(const k of ['pen','par','tot'])if(t[k])all.push([names[k][0],t[k][0]],[names[k][1],t[k][1]]);
   all.push(['Maximum',t.max]);all.sort((a,b)=>a[1]-b[1]);
   for(const [label,m] of all){const h=moonAltitude(rec,m,p);fact(circ,label,clock(m)+(h<0?' · Moon below the horizon':' · Moon '+Math.round(h)+'° up'),'derived');moments.push([label,m])}
  }
  view.jumps.replaceChildren(...moments.map(([label,m])=>button('',label,()=>{stop();view.ms=clamp(m,model.from,model.to);paint();mark()})))
 }

 function size(cv){
  const w=cv.clientWidth||300,h=cv.clientHeight||w,dpr=Math.min(2,window.devicePixelRatio||1);
  if(cv.width!==Math.round(w*dpr)||cv.height!==Math.round(h*dpr)){cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr)}
  const c=cv.getContext('2d');c.setTransform(dpr,0,0,dpr,0,0);return {c,w,h,dpr}
 }
 // `quick` draws the globe coarser, while something is moving.
 function paint(quick){
  if(!view?.model||!view.globe)return;
  const {rec,model,ms}=view,m=view.earthMap,p=place(model,view.site),a=size(view.globe),b=size(view.ground);
  const res=Math.min(Math.max(a.w,a.h)*a.dpr,quick||playing?400:900);
  if(rec.kind==='solar'){
   view.pick=drawGlobe(a.c,{w:a.w,h:a.h,lat:clamp(model.own.lat+view.turn[0],-89,89),lon:model.own.lon+view.turn[1],zoom:view.zoom,site:p,size:res},model,ms,m);
   const spot=hit(axis(state(ms,rec.dT))),g=spot&&geodetic(spot);
   view.reads[0].textContent=g?'Umbra over '+where(g.lat,g.lon):'Only the partial shadow is on Earth now, or none';
   const s=drawSite(b.c,b.w,b.h,rec,ms,p);
   view.reads[1].textContent=s.alt<-.3?'Sun below the horizon':s.total?'Totality':s.central?'Annular: a ring of Sun':s.obscuration>0?(100*s.obscuration).toFixed(0)+'% of the Sun covered':'No eclipse at this moment'
  }else{
   drawShadow(a.c,a.w,a.h,rec,model.times,ms,m,res);
   const s=drawMoonAt(b.c,b.w,b.h,rec,ms,p,m,res);
   const phase=s.umbral>=1?'Total: the Moon is inside the umbra':s.umbral>0?(100*s.umbral).toFixed(0)+'% of the Moon’s diameter in the umbra':s.penumbral>0?'In the penumbra only: a faint shading':'Outside the shadow';
   view.reads[0].textContent=phase;view.reads[1].textContent=s.alt<0?'Below the horizon':'Moon '+Math.round(s.alt)+'° above the horizon'
  }
  view.slider.value=Math.round((ms-model.greatest)/1000);view.slider.setAttribute('aria-valuetext',clock(ms));
  const off=Math.round((ms-model.greatest)/MIN);
  view.now.textContent=clock(ms)+(off?' · greatest '+(off>0?'+':'−')+Math.abs(off)+' min':' · greatest eclipse')
 }
 // The whole timeline takes 45 s. With reduced motion, Play steps ten minutes at a time instead of sweeping.
 function start(){
  if(!view?.model)return;
  const m=view.model;if(view.ms>=m.to-1000)view.ms=m.from;
  view.play.textContent='Pause';
  if(reduced()){
   playing=setInterval(()=>{view.ms=Math.min(m.to,view.ms+10*MIN);paint();if(view.ms>=m.to)stop()},1500);return
  }
  let last=performance.now();
  const step=now=>{
   if(!playing||!view)return;
   view.ms=Math.min(m.to,view.ms+Math.round(Math.min(100,now-last)*(m.to-m.from)/45000));last=now;paint(true);
   if(view.ms>=m.to)stop();else playing=requestAnimationFrame(step)
  };
  playing=requestAnimationFrame(step)
 }
 function stop(){
  if(!playing)return;
  cancelAnimationFrame(playing);clearInterval(playing);playing=0;
  if(view){view.play.textContent='Play';paint();mark()}
 }
 function zoom(f){view.zoom=clamp(view.zoom*f,1,24);paint()}
 function turn(dx,dy){view.turn=[clamp(view.turn[0]+dy,-180,180),view.turn[1]+dx]}
 function globeKey(k){
  if(view.rec.kind!=='solar')return false;
  const s=12/view.zoom;
  if(k==='ArrowLeft')turn(-s,0);else if(k==='ArrowRight')turn(s,0);else if(k==='ArrowUp')turn(0,s);else if(k==='ArrowDown')turn(0,-s);
  else if(k==='+'||k==='=')view.zoom=clamp(view.zoom*1.5,1,24);else if(k==='-')view.zoom=clamp(view.zoom/1.5,1,24);else if(k==='0'){view.zoom=1;view.turn=[0,0]}
  else return false;
  paint();return true
 }
 // Drag turns, pinch and wheel zoom, a tap sets the place.
 function wire(cv,solar){
  if(!solar)return;
  cv.tabIndex=0;cv.classList.add('ecl-grab');
  const down=new Map();let moved=0,gap=0;
  const at=e=>{const r=cv.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]};
  cv.onpointerdown=e=>{try{cv.setPointerCapture(e.pointerId)}catch{}down.set(e.pointerId,at(e));if(down.size===1)moved=0;else{const [a,b]=[...down.values()];gap=Math.hypot(a[0]-b[0],a[1]-b[1]);moved=99}};
  cv.onpointermove=e=>{
   const prev=down.get(e.pointerId);if(!prev)return;const now=at(e);down.set(e.pointerId,now);
   if(down.size===2){const [a,b]=[...down.values()],g=Math.hypot(a[0]-b[0],a[1]-b[1]);if(gap)view.zoom=clamp(view.zoom*g/gap,1,24);gap=g}
   else{const dx=now[0]-prev[0],dy=now[1]-prev[1];moved+=Math.abs(dx)+Math.abs(dy);if(moved>6){const k=120/(cv.clientWidth*view.zoom);turn(-dx*k,dy*k)}}
   paint(true)
  };
  cv.onpointerup=e=>{
   if(!down.delete(e.pointerId))return;
   if(!down.size){
    if(moved<=6&&view.pick){const p=view.pick(...at(e));if(p){setSite({mode:'own',lat:p.lat,lon:p.lon});return}}
    paint()
   }
  };
  cv.onpointercancel=e=>{down.delete(e.pointerId);if(!down.size)paint()};
  cv.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(-clamp(e.deltaY,-110,110)*.004))},{passive:false})
 }

 // ---- Films ----------------------------------------------------------------------------------------------------
 // A Studio film of an eclipse is a Sol film (task 039) with sol.eclipse; the frame is a pure function of
 // (project, t, size). sol.at is the middle of the filmed window, so changing the date in Studio films that moment.
 function project(rec,model,site,{portrait=false,square=false}={}){
  const k=Cinema.key;
  return {id:-3,name:rec.name+' · '+dayText(rec.ms),subject:rec.kind==='solar'?'Earth':'Moon',caption:'',
   sol:{kind:'body',body:rec.kind==='solar'?'earth':'moon',at:Math.round(model.greatest/MIN)*MIN,
    eclipse:{id:rec.id,kind:rec.kind,type:rec.type,name:rec.name,dT:rec.dT,greatest:model.greatest,lat:Math.round(site.lat*1000)/1000,lon:Math.round(site.lon*1000)/1000}},
   keys:[k(0,20,16,.2,50),k(1,60,16,.2,50)],duration:30,playhead:.3,portrait,square,titles:true,color:0,light:1,size:1,hosts:false,trails:false}
 }
 async function film(){
  if(!view?.model||typeof Explorer==='undefined'||typeof cinema==='undefined')return;
  const {rec,model}=view,site=place(model,view.site);
  const draft=cinema.active?Explorer.snapshot():Explorer.last.get('studio');
  if(draft&&typeof Journeys!=='undefined'&&!Journeys.protect(draft)){view.where.textContent='Save or export your current Studio draft first. The Library is unavailable or full.';return}
  mark();
  try{history.replaceState({...history.state,eclipse:{id:rec.id,et:Math.round((view.ms-model.greatest)/MIN),site:siteText(view.site)}},'',location.href)}catch{}
  shut(false);dialog.close();
  await Explorer.go('studio');cinema.openProject(project(rec,model,site))
 }
 const isFilm=s=>!!s?.eclipse&&typeof s.eclipse.id==='string'&&(s.eclipse.kind==='solar'||s.eclipse.kind==='lunar')&&
  [s.at,s.eclipse.dT,s.eclipse.lat,s.eclipse.lon,s.eclipse.greatest].every(Number.isFinite)&&Math.abs(s.at)<3e13;
 const filmCache=new Map();
 // The film's own model, rebuilt from the project alone (no catalog needed, so it replays offline and after reload).
 function filmModel(s){
  const e=s.eclipse,key=s.at+':'+e.id+':'+e.lat+','+e.lon+':'+e.dT;let v=filmCache.get(key);if(v)return v;
  const moved=Math.abs(s.at-e.greatest)>12*HOUR,rec={id:e.id,kind:e.kind,type:e.type,dT:e.dT,ms:s.at};
  if(e.kind==='solar'){
   const own=solve(rec),real=Math.abs(own.gamma)<1.6,greatest=real?own.ms:s.at;
   const l=local(rec,greatest,e);
   v={rec,real,greatest,own,moved,local:l,track:real&&own.central?path(rec,greatest,2*MIN):[],space:[greatest-1.5*HOUR,greatest+1.5*HOUR],ground:l.any?[l.c1-4*MIN,l.max,l.c4+4*MIN]:[greatest-HOUR,greatest,greatest+HOUR]}
  }else{
   const times=lunarTimes(s.at,e.dT),real=!!times.pen,greatest=real?times.max:s.at,q=real?times.par||times.pen:[s.at-HOUR,s.at+HOUR];
   const t=real?times:{...times,pen:[s.at-2*HOUR,s.at+2*HOUR]};
   v={rec,real,greatest,times:t,moved,space:[t.pen[0]-5*MIN,t.pen[1]+5*MIN],ground:[q[0]-10*MIN,greatest,q[1]+10*MIN]}
  }
  if(filmCache.size>6)filmCache.clear();
  filmCache.set(key,v);return v
 }
 const filmMaps=s=>[map(s.eclipse.kind==='solar'?'earth':'moon',s.eclipse.kind==='solar'?2048:1024)];
 const settled=s=>filmMaps(s).every(m=>m.done);
 function filmReady(s){
  return Promise.all(filmMaps(s).map(m=>m.wait.then(()=>{m.done=true}))).then(()=>{filmModel(s)})
 }
 // Time runs slowest around the maximum in the ground shot.
 const dwell=([a,mid,b],u)=>{const x=2*u-1;return Math.round(x<0?mid-(mid-a)*(-x)**1.7:mid+(b-mid)*x**1.7)};
 function beat(s,t){
  const f=filmModel(s),first=t<.55,u=clamp(first?t/.55:(t-.55)/.45);
  return {f,first,u,ms:first?Math.round(f.space[0]+(f.space[1]-f.space[0])*u):dwell(f.ground,u),cut:smooth(0,.035,first?.55-t:t-.55)}
 }
 const TONE={observed:'#9cecdc',derived:'#ffdf99',illustration:'#c9b8ff'};
 function filmRows(s,f,first,ms){
  const e=s.eclipse,site={lat:e.lat,lon:e.lon};
  if(!f.real)return {title:'No eclipse at this date',rows:[['derived','The ephemeris puts no eclipse here: '+dayText(ms)+', '+clock(ms,false)]]};
  const rows=[['derived',dayText(f.greatest)+' · '+clock(ms,false)+(first?' · greatest '+clock(f.greatest,false):' · from '+where(site.lat,site.lon))]];
  if(e.kind==='solar'){
   if(first){rows.push(['derived','Moon’s shadow and path from the ephemeris (ΔT '+e.dT+' s)'],['observed','Earth: NASA Blue Marble, July 2004; no clouds of the day'])}
   else{
    const l=f.local;
    rows.push(['derived',l.any?(l.central?(l.total?'Totality ':'Annularity ')+span((l.c3-l.c2)/1000)+' here':'At most '+Math.round(100*l.obscuration)+'% of the Sun covered here'):'No eclipse from this place'],['illustration','Sun, sky'+(l.total?', corona':'')+' and horizon drawn'])
   }
  }else rows.push(['derived','Earth’s shadow from the ephemeris (Danjon’s rule)'],['illustration','Colour of the Moon inside the umbra'],['observed','Moon surface: LRO colour mosaic']);
  // A date moved in Studio films whatever eclipse is there, not the one the project was made for.
  return {title:f.moved?(e.kind==='solar'?'Solar':'Lunar')+' eclipse':e.name,rows}
 }
 function render(c,w,h,film,t,titles){
  const s=film.sol,{f,first,ms,cut}=beat(s,t),e=s.eclipse,m=filmMaps(s)[0],tall=h>w,x=tall?44:54;
  // A still or preview drawn before the map arrived is drawn again when it does.
  if(!m.done)m.wait.then(()=>{if(!m.done){m.done=true;dirty=true}});
  c.save();c.globalAlpha=1;c.shadowBlur=0;c.fillStyle='#02050d';c.fillRect(0,0,w,h);
  if(first){
   // The globe (or the shadow) sits clear of the titles: to the right in wide frames, high in tall ones.
   const cx=w*(tall||h===w?.5:.6),cy=h*(tall?.4:h===w?.42:.5),short=Math.min(w,h);
   if(e.kind==='solar'){
    // A slow push toward the path as the shadow crosses.
    const zoomTo=1+.8*smooth(.2,1,clamp(t/.55));
    drawGlobe(c,{w,h,cx,cy,radius:short*.45,lat:f.real?f.own.lat:e.lat,lon:f.real?f.own.lon:e.lon,zoom:zoomTo,site:{lat:e.lat,lon:e.lon},size:Math.min(1280,Math.max(w,h))*.8},f,ms,m)
   }else{
    const side=tall?w:Math.min(h,w*.7);
    c.save();c.translate(cx-side/2,cy-side/2);drawShadow(c,side,side,f.rec,f.times,ms,m,Math.min(1000,side));c.restore()
   }
  }else if(e.kind==='solar')drawSite(c,w,h,f.rec,ms,e);
  else drawMoonAt(c,w,h,f.rec,ms,e,m,Math.min(1000,Math.min(w,h)));
  const g=c.createLinearGradient(0,h,0,h*.58);g.addColorStop(0,'rgba(1,4,12,.85)');g.addColorStop(1,'rgba(1,4,12,0)');c.fillStyle=g;c.fillRect(0,h*.58,w,h*.42);
  c.textAlign='left';c.textBaseline='alphabetic';
  if(titles){
   const {title,rows}=filmRows(s,f,first,ms),y=h-(tall?230:162);
   c.fillStyle='#f9fbff';c.font='700 '+(tall?38:36)+'px Inter, sans-serif';c.fillText(title,x,y,w-2*x);
   rows.forEach(([kind,text],i)=>{
    const yy=y+32+i*26,label=kind[0].toUpperCase()+kind.slice(1);
    c.font='700 15px Inter, sans-serif';c.fillStyle=TONE[kind];c.fillText(label,x,yy);
    c.font='16px Inter, sans-serif';c.fillStyle='#e4eef8';c.fillText(text,x+100,yy,w-2*x-100)
   })
  }
  c.font=(tall?12.5:12)+'px Inter, sans-serif';c.fillStyle='#b5c7da';
  c.fillText('Eclipse predictions: '+(e.kind==='solar'?'Fred Espenak':'Fred Espenak and Jean Meeus')+' (NASA’s GSFC)'+(m.px?' · Map: NASA':''),x,h-34,w-2*x);
  if(cut<1){c.globalAlpha=1-cut;c.fillStyle='#01040b';c.fillRect(0,0,w,h)}
  c.restore()
 }
 function provenance(film,t){
  const s=film.sol,{first}=beat(s,t),solar=s.eclipse.kind==='solar',m=filmMaps(s)[0];
  return {tag:solar?first?'Computed shadow · Spacecraft map · Illustration: light':'Computed view · Illustration: Sun, sky and horizon':'Computed shadow · Spacecraft map · Illustration: colour',
   observed:[solar?'Earth surface map (NASA Blue Marble, July 2004; not the day of the eclipse)':'Moon surface map (LRO)'],
   derived:[solar?'Shadow, path, local times and the positions of Sun and Moon, from the ephemeris with the catalog’s ΔT':'Positions of the Moon and of Earth’s shadow from the ephemeris; contact times'],
   hypothesis:[],
   illustrated:[solar?'Light on the globe, the Sun’s disc and corona, sky colour, horizon':'Colour and brightness of the Moon inside Earth’s shadow'],
   sources:[],credits:[['Eclipses',(solar?'Eclipse Predictions by Fred Espenak (NASA’s GSFC)':'Eclipse Predictions by Fred Espenak and Jean Meeus (NASA’s GSFC)')+', eclipse.gsfc.nasa.gov. Positions: Astronomy Engine, Don Cross, MIT licence.'],
    ...(m.credit?[['Spacecraft data',m.credit]]:[])]}
 }
 // Studio calls SolSpace for every Sol film; eclipse films are answered here and everything else passes through.
 function wrapStudio(){
  if(typeof SolSpace==='undefined')return;
  const base={valid:SolSpace.valid,render:SolSpace.render,filmReady:SolSpace.filmReady,isSettled:SolSpace.isSettled,provenance:SolSpace.provenance,release:SolSpace.release};
  SolSpace.release=()=>{if(!view){maps.clear();filmCache.clear();states.clear()}return base.release()};
  SolSpace.valid=s=>s?.eclipse?isFilm(s)&&base.valid(s):base.valid(s);
  SolSpace.render=(c,w,h,film,t,titles)=>film.sol.eclipse?render(c,w,h,film,t,titles):base.render(c,w,h,film,t,titles);
  SolSpace.filmReady=s=>s?.eclipse?filmReady(s):base.filmReady(s);
  SolSpace.isSettled=s=>s?.eclipse?settled(s):base.isSettled(s);
  SolSpace.provenance=(film,t)=>film.sol.eclipse?provenance(film,t):base.provenance(film,t)
 }

 // ---- Entry ----------------------------------------------------------------------------------------------------
 // The button on the Sun, Earth and Moon cards in the Solar System.
 function entry(){
  const b=button('earthWide','Solar and lunar eclipses',()=>open());b.id='sysEclipses';return b
 }
 const CSS=`
#eclipseDialog{box-sizing:border-box;width:min(97vw,1180px);max-width:97vw;height:min(94dvh,900px);max-height:94dvh;margin:auto;padding:0;overflow:auto;overscroll-behavior:contain;border:1px solid #435265;border-radius:20px;background:linear-gradient(145deg,#13253a,#080f1d 60%);color:#f2f6fc;font:14px/1.5 Inter,system-ui;box-shadow:0 20px 90px #010714aa;text-align:left}
#eclipseDialog::backdrop{background:#010715c4}
#eclipseDialog *{box-sizing:border-box}
#eclipseDialog [hidden]{display:none!important}
#eclipseDialog .ecl-head{position:sticky;top:0;z-index:2;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 18px;margin:0;width:auto;height:auto;inset:auto;top:0;background:#102035f5;border-bottom:1px solid #afc8e426}
#eclipseDialog h2{margin:0;font-size:22px;line-height:1.2;letter-spacing:-.5px}
#eclipseDialog .ecl-over{display:block;font-size:11px;font-weight:700;letter-spacing:1.6px;text-transform:uppercase;color:#a0f5df}
#eclipseDialog h3{margin:0 0 2px;font-size:20px;letter-spacing:-.3px;line-height:1.3;scroll-margin-top:76px}
#eclipseDialog h4{margin:20px 0 6px;font-size:15px;color:#a0f5df}
#eclipseDialog .ecl-body{display:grid;grid-template-columns:272px minmax(0,1fr);gap:18px;padding:14px 18px 26px;align-items:start}
#eclipseDialog button{min-height:44px;margin:0;padding:8px 14px;color:#b8fff4;background:#133439;border:1px solid #98ffe840;border-radius:12px;font:14px/1.3 Inter,system-ui;touch-action:manipulation;cursor:pointer}
#eclipseDialog button:hover{background:#215855}
#eclipseDialog :focus-visible{outline:2px solid #afffec;outline-offset:2px}
#eclipseDialog .ecl-seg{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 8px}
#eclipseDialog .ecl-seg button{flex:1 1 auto;background:#ffffff09;border-color:#c2def430;color:#dce8f8}
#eclipseDialog button[aria-pressed=true]{background:linear-gradient(155deg,#205156,#16383b);border-color:#96ffde99;color:#eafffb}
#eclipseDialog input[type=number]{min-height:44px;width:100%;padding:8px 10px;color:#fff;background:#030816a1;border:1px solid #beddee3b;border-radius:11px;font:16px Inter,system-ui;user-select:text;-webkit-user-select:text}
#eclipseDialog .ecl-year{display:flex;align-items:center;gap:8px;margin-bottom:8px;color:#a9bdd6;font-size:13px}
#eclipseDialog .ecl-list{list-style:none;margin:0 0 8px;padding:0;display:grid;gap:5px}
#eclipseDialog button.ecl-item{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:0 8px;width:100%;text-align:left;background:#0a1626cc;border-color:#c2def421;color:#f2f6fc}
#eclipseDialog button.ecl-item[aria-current=true]{border-color:#96ffde;background:#17383f}
#eclipseDialog button strong,#eclipseDialog button small,#eclipseDialog figcaption strong{display:block;float:none;margin:0;padding:0;border:0;background:none;border-radius:0;text-transform:none;letter-spacing:normal;white-space:normal;font-size:14px}
#eclipseDialog button.ecl-item small{font-size:12px;color:#a9bdd6;font-weight:400}
#eclipseDialog p{margin:8px 0;color:#c2d2e6}
#eclipseDialog .ecl-note{font-size:12px;color:#a9bdd6}
#eclipseDialog .ecl-stage{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-top:8px}
#eclipseDialog figure{margin:0;min-width:0}
#eclipseDialog canvas{display:block;position:static;width:100%;height:auto;aspect-ratio:1;border:1px solid #85bad530;border-radius:15px;background:#02050d;pointer-events:auto;touch-action:pan-y}
#eclipseDialog canvas.ecl-grab{touch-action:none;cursor:grab}
#eclipseDialog figcaption{display:flex;flex-wrap:wrap;gap:0 10px;justify-content:space-between;padding:6px 2px;font-size:12px}
#eclipseDialog figcaption strong{font-size:13px}
#eclipseDialog .ecl-read{color:#a9bdd6;font-variant-numeric:tabular-nums}
#eclipseDialog .ecl-globe-tools{display:flex;flex-wrap:wrap;gap:6px}
#eclipseDialog .ecl-globe-tools button{min-width:44px;font-size:13px;padding:6px 11px}
#eclipseDialog .ecl-time{display:grid;grid-template-columns:auto minmax(0,1fr);gap:4px 12px;align-items:center;margin-top:10px}
#eclipseDialog input[type=range]{width:100%;min-height:44px;margin:0;accent-color:#95efda;touch-action:manipulation}
#eclipseDialog output{grid-column:1/-1;text-align:center;font-variant-numeric:tabular-nums;color:#eafffb;font-size:13px}
#eclipseDialog .ecl-jumps{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
#eclipseDialog .ecl-jumps button{font-size:12px;background:#ffffff09;border-color:#c2def430;color:#dce8f8}
#eclipseDialog .ecl-along{display:block;font-size:12px;color:#a9bdd6}
#eclipseDialog .ecl-own{display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:12px;color:#a9bdd6}
#eclipseDialog .ecl-own p{grid-column:1/-1;margin:0}
#eclipseDialog .ecl-where{font-size:13px;color:#eafffb}
#eclipseDialog .ecl-facts{margin:0;display:grid;gap:0}
#eclipseDialog .ecl-fact{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,5fr);gap:10px;padding:6px 0;border-bottom:1px solid #afc8e41a;font-size:13px}
#eclipseDialog dt{color:#a9bdd6}
#eclipseDialog dd{margin:0;font-variant-numeric:tabular-nums}
#eclipseDialog .ecl-row{display:grid;grid-template-columns:minmax(0,4fr) minmax(0,5fr) minmax(0,5fr);gap:8px;padding:5px 0;border-bottom:1px solid #afc8e41a;font-size:12.5px;font-variant-numeric:tabular-nums}
#eclipseDialog .ecl-row span:first-child{color:#a9bdd6}
#eclipseDialog .ecl-headrow{font-weight:600;color:#cfdff5}
.ecl-badge{display:inline-block;font-style:normal;font-size:11px;line-height:1;padding:3px 7px;border-radius:999px;border:1px solid currentColor;white-space:nowrap;vertical-align:1px}
.ecl-observed{color:#8ff0d0}.ecl-derived{color:#ffd98a}.ecl-hypothesis{color:#ffb0a0;border-style:dashed}.ecl-illustration{color:#c9b8ff}
#eclipseDialog .ecl-actions{display:flex;flex-wrap:wrap;gap:8px;margin:16px 0 4px}
#eclipseDialog button.ecl-film{background:linear-gradient(105deg,#1d4a55,#1b2f55 55%,#43244b);border-color:#98ffe855;color:#eafffb}
#eclipseDialog .ecl-links{display:flex;flex-wrap:wrap;gap:0 18px}
#eclipseDialog a.ecl-link{display:inline-flex;align-items:center;min-height:44px;color:#98ecd9;background:none;border:0;padding:0;text-decoration:underline;text-underline-offset:3px;overflow-wrap:anywhere;white-space:normal}
#eclipseDialog .ecl-safety{padding:8px 12px;border-left:3px solid #ffd98a;background:#ffd98a12;color:#ffeac0;font-size:13px}
@media(max-width:900px){
 #eclipseDialog .ecl-body{grid-template-columns:minmax(0,1fr)}
 #eclipseDialog .ecl-list{max-height:196px;overflow:auto;overscroll-behavior:contain}
}
@media(max-width:560px){
 #eclipseDialog{width:100vw;max-width:100vw;height:100dvh;max-height:100dvh;border-radius:0;border:0}
 #eclipseDialog .ecl-head{padding-top:max(10px,env(safe-area-inset-top))}
 #eclipseDialog .ecl-body{padding-left:12px;padding-right:12px}
 #eclipseDialog .ecl-stage{grid-template-columns:minmax(0,1fr)}
 #eclipseDialog .ecl-fact{grid-template-columns:minmax(0,1fr);gap:1px}
}`;
 wrapStudio();
 // A link with ?eclipse= opens the viewer once the page has settled.
 // The page may already have rewritten the address: ask what the link said when it loaded.
 const q=typeof ExplorerURL!=='undefined'?ExplorerURL.launch.params:new URLSearchParams(location.search);
 const asked=q.get('eclipse')?{id:q.get('eclipse'),et:Number(q.get('et'))||0,site:siteFrom(q.get('esite'))}:null;
 if(asked){
  opening=true;hold();   // keep the address until the viewer has read it
  const go=()=>setTimeout(async()=>{try{await open(asked)}finally{opening=false}},250);
  if(document.readyState==='complete')go();else addEventListener('load',go,{once:true})
 }
 return {...core,load,open,close,entry,project,film,isFilm,filmReady,render,
  get state(){return view?.model&&{id:view.rec.id,ms:view.ms,et:Math.round((view.ms-view.model.greatest)/MIN),site:view.site,zoom:view.zoom}}}
})();
if(typeof window!=='undefined')window.Eclipses=Eclipses;
if(typeof module!=='undefined')module.exports=Eclipses;
