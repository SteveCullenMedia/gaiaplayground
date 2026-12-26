'use strict';
// Sky from another world (task 064). A full-screen view: stand on a planet or moon and look around.
// Observed: catalog star positions and magnitudes (Gaia local sample, HYG 4.1), host radius / temperature / V
// (NASA Exoplanet Archive, planets.json), Solar System radii and poles (sol.js). Derived: every direction, distance,
// apparent size, brightness and phase computed from those. Hypothesis: orbit phase without a transit epoch, sky
// orientation of exoplanet orbits (SpaceEphemeris). Illustration: ground, horizon, glare, colours, where you stand.
// Nothing here changes a catalog value, a position, an orbit time or a flux; it only reads them.
// Zero points: apparent bolometric magnitude of the Sun at 1 au, IAU 2015 Resolution B2 (arXiv:1510.06262);
// T_eff Sun 5772 K, IAU 2015 Resolution B3 (arXiv:1510.07674); Sun M_V 4.83 (V = -26.74 at 1 au, NSSDCA
// https://nssdc.gsfc.nasa.gov/planetary/factsheet/sunfact.html, as in app.js).
// Frame: Galactic J2000 axes, pc for stars, au for planets. Screen right = look × up (task 040).
const SkyFrom=window.SkyFrom=(()=>{
 const {PI,sin,cos,tan,asin,acos,atan,atan2,hypot,sqrt,log10,log2,max,min,abs,round,floor}=Math;
 const rad=PI/180,tau=2*PI,PC_AU=648000/PI,LY=3.26156,AU_KM=149597870.7,RSUN_AU=695700/AU_KM;
 const SUN_MV=4.83,SUN_MBOL=-26.832,SUN_V=-26.74,TSUN=5772;
 const J2000=Date.UTC(2000,0,1,12),DAY=864e5,MAX_V=9,EYE_V=6.5,MIN_FOV=.2,MAX_FOV=110;
 const clamp=(x,a,b)=>x<a?a:x>b?b:x;
 // ---- vectors ----------------------------------------------------------------------------------------------------
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 const add=(a,b,k=1)=>[a[0]+k*b[0],a[1]+k*b[1],a[2]+k*b[2]];
 const scale=(a,k)=>[a[0]*k,a[1]*k,a[2]*k];
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const unit=a=>{const l=hypot(...a);return l?scale(a,1/l):[1,0,0]};
 // ---- science ----------------------------------------------------------------------------------------------------
 // The system frame of Space (space-flight.js basis): x = right on the sky from Earth, y = toward Galactic north,
 // z = away from us, written in Galactic components. p is the host position (pc).
 function basis(n){
  const d=hypot(...n),xy=hypot(n[0],n[1]);
  const f=d?scale(n,1/d):[0,0,1],r=xy?[n[1]/xy,-n[0]/xy,0]:[-1,0,0];
  return [r,[f[2]*r[1],-f[2]*r[0],f[1]*r[0]-f[0]*r[1]],f]
 }
 const toWorld=(axes,v)=>[0,1,2].map(i=>axes[0][i]*v[0]+axes[1][i]*v[1]+axes[2][i]*v[2]);
 const toLocal=(axes,v)=>axes.map(a=>dot(a,v));
 // Apparent magnitude of a source seen from a new distance, from its magnitude at its old distance.
 const moved=(m,dOld,dNew)=>m+5*log10(dNew/dOld);
 const angle=(radiusAU,dAU)=>radiusAU>0&&dAU>radiusAU?2*asin(radiusAU/dAU):null;   // rad
 const luminosity=(rs,teff)=>rs>0&&teff>0?rs*rs*Math.pow(teff/TSUN,4):null;          // Lsun
 const flux=(L,dAU)=>L>0&&dAU>0?L/(dAU*dAU):null;                                    // x sunlight at Earth
 const bolometric=s=>s>0?SUN_MBOL-2.5*log10(s):null;
 // Phase angle at the body between the star and the observer: 0 = fully lit.
 function litFraction(body,star,observer){
  const a=unit(add(star,body,-1)),b=unit(add(observer,body,-1));
  return (1+clamp(dot(a,b),-1,1))/2
 }
 // Horizon frame for an observer who keeps the star at altitude `alt` (radians): up, "north" (the reference for
 // azimuth 0, toward `hint` as far as the ground allows) and east. Where you stand is a choice, not a datum.
 function horizon(star,hint,alt){
  const s=unit(star);
  let t=add(hint,s,-dot(hint,s));
  if(hypot(...t)<1e-6)t=cross(s,abs(s[0])<.9?[1,0,0]:[0,1,0]);
  t=unit(t);
  const up=unit(add(scale(s,sin(alt)),t,cos(alt)));
  let north=add(t,up,-dot(t,up));north=unit(north);
  return {up,north,east:cross(north,up)}
 }
 // Camera basis from azimuth (from north, through east) and altitude of the view centre.
 function view(h,az,alt){
  const level=add(scale(h.north,cos(az)),h.east,sin(az));
  const f=unit(add(scale(level,cos(alt)),h.up,sin(alt)));
  const u=unit(add(scale(h.up,cos(alt)),level,-sin(alt)));
  return {f,r:cross(f,u),u}
 }
 function altaz(h,v){
  const d=unit(v);
  return [atan2(dot(d,h.east),dot(d,h.north)),asin(clamp(dot(d,h.up),-1,1))]
 }
 // ---- star field -------------------------------------------------------------------------------------------------
 // Stars as seen from `o` (pc): every HYG star, plus Gaia stars HYG does not already hold (20 arcsec, 20% distance,
 // the same rule app.js uses). The host itself is left out. Returns packed [x,y,z,V,colour] rows.
 const CELL=1e-4,key=(x,y,z)=>(x*25000+y)*25000+z;
 function match(bins,p,d){
  const x=p[0]/d,y=p[1]/d,z=p[2]/d,a=floor(x/CELL),b=floor(y/CELL),c=floor(z/CELL);
  const near=(20*rad/3600)**2;
  for(let i=a-1;i<=a+1;i++)for(let j=b-1;j<=b+1;j++)for(let k=c-1;k<=c+1;k++){
   const list=bins.get(key(i,j,k));if(!list)continue;
   for(const o of list)if((x-o.x)**2+(y-o.y)**2+(z-o.z)**2<near&&abs(d-o.d)<d*.2)return true
  }
  return false
 }
 function put(bins,p){
  const d=hypot(...p),x=p[0]/d,y=p[1]/d,z=p[2]/d,k=key(floor(x/CELL),floor(y/CELL),floor(z/CELL));
  if(!bins.has(k))bins.set(k,[]);
  bins.get(k).push({x,y,z,d})
 }
 // Colour is display only, from B-V (HYG) or BP-RP (Gaia): the two scales differ, so Gaia is converted roughly.
 const tint=b=>b<.1?'#b9cdff':b<.45?'#e3ecff':b<.75?'#fff4dc':b<1.15?'#ffdfae':'#ffbf8e';
 function field(o,sources,host,hole=.02){
  const bins=new Map(),out=[];
  const hostD=host?hypot(...host):0,hostBins=new Map();
  if(hostD>0)put(hostBins,host);
  const skip=(p,d,rel)=>rel<hole||hostD>0&&match(hostBins,p,d);
  for(const h of sources.hyg||[]){
   const p=h.p,d=hypot(...p);
   if(!(d>0))continue;
   put(bins,p);
   const rel=hypot(p[0]-o[0],p[1]-o[1],p[2]-o[2]);
   if(skip(p,d,rel))continue;
   const m=moved(h.mag,d,rel);
   if(m<=MAX_V)out.push({d:[(p[0]-o[0])/rel,(p[1]-o[1])/rel,(p[2]-o[2])/rel],m,c:tint(h.color),name:h.name,dist:rel,far:d,gaia:false})
  }
  let gaia=0;
  for(const page of sources.pages||[]){
   const {v,s,n}=page;if(!v||!s)continue;
   for(let i=0;i<n;i++){
    const j=i*14,k=i*7,x=v[k],y=v[k+1],z=v[k+2],d=sqrt(x*x+y*y+z*z);
    const dx=x-o[0],dy=y-o[1],dz=z-o[2],rel=sqrt(dx*dx+dy*dy+dz*dz);
    const g=s[j+10]*.001,c=s[j+11]*.001,V=sources.visual?sources.visual(g,c):g,base=Number.isFinite(V)?V:g;
    const m=moved(base,d,rel);
    if(!(m<=MAX_V)||match(bins,[x,y,z],d)||skip([x,y,z],d,rel))continue;
    gaia++;
    out.push({d:[dx/rel,dy/rel,dz/rel],m,c:tint(c*.8),dist:rel,far:d,gaia:true})
   }
  }
  out.sort((a,b)=>a.m-b.m);
  return {stars:out,gaia}
 }
 // The Sun from `o` (pc from the Sun).
 function solar(o){
  const d=hypot(...o);
  return d>0?{d:scale(o,-1/d),m:SUN_MV+5*log10(d/10),dist:d}:null
 }
 // ---- the scene: bodies as seen from one world -------------------------------------------------------------------
 // Exoplanet systems use the Space view's model and ephemeris. `star` numbers may come from HostParams.
 function exoScene(model,planet,days,extra={}){
  const axes=basis(extra.host),stars=(typeof Binary!=='undefined'?Binary.stars(model):[model.star]);
  const at=b=>SpaceOrbits.position(b,days);
  const me=at(planet);
  const rel=b=>toWorld(axes,add(at(b),me,-1));
  const suns=stars.map((s,i)=>{
   const v=rel(s),d=hypot(...v),rs=s.rs||(i===0?extra.rs:null),teff=s.temp||(i===0?extra.teff:null);
   const L=(i===0&&extra.lum)||luminosity(rs,teff),S=flux(L,d);
   // Visible brightness needs a catalog V from Earth and the host distance; never guessed from temperature.
   const Mv=i===0&&extra.vmag>0&&extra.dist>0?extra.vmag-5*log10(extra.dist/10):null;
   return {name:s.name,body:s,dir:unit(v),dist:d,radius:rs?rs*RSUN_AU:null,teff,
    size:angle(rs?rs*RSUN_AU:0,d),flux:S,mbol:bolometric(S),V:Mv!=null?Mv+5*log10(d/PC_AU/10):null,
    lum:L,lumFrom:i===0&&extra.lum?'catalog':L?'R and Teff':null}
  });
  const worlds=model.plotted.filter(p=>p!==planet).map(p=>{
   const v=rel(p),d=hypot(...v),R=p.radius||0;
   return {name:p.name,body:p,dir:unit(v),dist:d,size:angle(R,d),radiusEstimated:!!p.estimated,
    lit:litFraction(toWorld(axes,at(p)),toWorld(axes,at(stars[0])),toWorld(axes,me))}
  });
  const info=SpaceEphemeris.info(planet);
  // "North" for azimuth: along the planet's orbit normal (the Space frame's assumed orientation).
  const E=add(at(planet),at(model.star),-1),nxt=add(SpaceOrbits.position(planet,days+(info.period||1)*.01),at(model.star),-1);
  const normal=toWorld(axes,unit(cross(E,nxt)));
  return {sol:false,axes,suns,worlds,me,hint:normal,dated:info.epoch!=null,period:info.period,
   primary:suns[0],starLocal:b=>toLocal(axes,b)}
 }
 // Solar System: astro.js positions through sol.js, rotated into Galactic axes.
 let ecl=null;
 function eclGal(){
  if(ecl)return ecl;
  const A=Astronomy,m=A.CombineRotation(A.Rotation_ECL_EQJ(),A.Rotation_EQJ_GAL()),at=A.MakeTime(new Date(J2000));
  const col=a=>{const q=A.RotateVector(m,new A.Vector(a[0],a[1],a[2],at));return [q.x,q.y,q.z]};
  return ecl=[col([1,0,0]),col([0,1,0]),col([0,0,1])]
 }
 const galactic=v=>{const m=eclGal();return [0,1,2].map(i=>m[0][i]*v[0]+m[1][i]*v[1]+m[2][i]*v[2])};
 const ecliptic=v=>eclGal().map(c=>dot(c,v));
 const solRow=id=>Sol.BODY[id]||Sol.MOON[id];
 function solScene(model,id,ms){
  const days=(ms-Sol.epoch)/DAY,me=Sol.helio(id,days);
  const rel=v=>galactic(add(v,me,-1));
  const sunV=rel([0,0,0]),d=hypot(...sunV);
  const suns=[{name:'Sun',body:model.star,dir:unit(sunV),dist:d,radius:RSUN_AU,teff:TSUN,size:angle(RSUN_AU,d),flux:flux(1,d),mbol:bolometric(flux(1,d)),V:SUN_V+5*log10(d),lum:1,lumFrom:'catalog'}];
  const parent=Sol.MOON[id]?.parent;
  const all=[...model.planets,...(model.moons||[]).map(m=>({...m,isMoon:true}))];
  const worlds=all.filter(p=>p.id!==id&&(!p.isMoon||p.parent===id||p.parent===parent)).map(p=>{
   const at=Sol.helio(p.id,days),v=rel(at),dist=hypot(...v);
   return {name:p.name,body:p,dir:unit(v),dist,size:angle(solRow(p.id).eq/AU_KM,dist),moon:!!p.isMoon,approx:!!p.approx,lit:litFraction(at,[0,0,0],me)}
  });
  const F=Sol.frame(id,days);
  return {sol:true,id,suns,worlds,me,hint:galactic(F.N),frame:F,days,primary:suns[0],dated:true}
 }
 // Latitude and longitude the chosen stand point corresponds to (Solar System only, IAU frame).
 function place(scene,h){
  const up=ecliptic(h.up),F=scene.frame,E=cross(F.N,F.M);
  return {lat:asin(clamp(dot(up,F.N),-1,1))/rad,lon:atan2(dot(up,E),dot(up,F.M))/rad}
 }
 // ---- state and names --------------------------------------------------------------------------------------------
 const STANDS={day:35,dusk:1,night:-25};
 function resolveSol(name){
  if(typeof Sol==='undefined')return null;
  const n=String(name||'').toLowerCase().replace(/\s+/g,'');
  const hit=Object.entries({...Sol.BODY,...Sol.MOON}).find(([id,b])=>id===n||b.name.toLowerCase().replace(/\s+/g,'')===n);
  return hit?hit[0]:null
 }
 let S=null,dialog=null,canvas=null,ctx=null,raf=0,els={},fieldCache=null,restoreOnMap=null,opener=null,token=0;
 const reduced=()=>typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
 // ---- labels -----------------------------------------------------------------------------------------------------
 const num=(x,n=3)=>Number(x.toPrecision(n)).toLocaleString('en-US',{maximumFractionDigits:6});
 const mag=m=>(m>0?'+':'−')+abs(m).toFixed(1);
 function arc(a){
  const d=a/rad;
  if(d>=1)return num(d)+'°';
  if(d*60>=1)return num(d*60)+'′';
  return num(d*3600)+'″'
 }
 const sunDeg=angle(RSUN_AU,1)/rad;
 function sizeText(a){
  if(a==null)return 'Unknown (no catalog radius)';
  const k=a/rad/sunDeg;
  return arc(a)+' wide · '+(k>=.5?num(k,2)+'× the Sun as seen from Earth':'1/'+num(1/k,2)+' of the Sun as seen from Earth')
 }
 function factRows(s){
  const {scene}=s,p=scene.primary,R=(badge,label,text,ref)=>({badge,label,text,ref});
  const out=[],arch=scene.sol?['NASA NSSDCA fact sheets','https://nssdc.gsfc.nasa.gov/planetary/factsheet/']:['NASA Exoplanet Archive','https://exoplanetarchive.ipac.caltech.edu/'];
  const eph=['Astronomy Engine ephemeris','https://github.com/cosinekitty/astronomy'];
  out.push(R('Derived',p.name+' in the sky',sizeText(p.size),arch));
  out.push(R('Derived','Distance to '+p.name,num(p.dist)+' au',scene.sol?eph:arch));
  out.push(R('Derived','Energy received',p.flux!=null?num(p.flux,3)+'× what Earth gets (all wavelengths'+(p.lumFrom==='R and Teff'?', from radius and temperature':'')+')':'Unknown (no luminosity)',['IAU 2015 B2 zero point','https://arxiv.org/abs/1510.06262']));
  out.push(R('Derived','Visible brightness',p.V!=null?'V '+mag(p.V)+' · '+num(Math.pow(10,-.4*(p.V-SUN_V)),2)+'× full sunlight on Earth':'Unknown (no visual magnitude)',arch));
  for(const b of scene.suns.slice(1))out.push(R('Derived',b.name,(b.size!=null?arc(b.size)+' wide · ':'')+num(b.dist)+' au away (companion star)',arch));
  if(scene.sol){
   const where=place(scene,s.h);
   out.push(R('Derived','Where you stand',num(abs(where.lat),2)+'° '+(where.lat<0?'S':'N')+', '+num(abs(where.lon),3)+'° '+(where.lon<0?'W':'E')+' at this date (IAU frame)',['IAU WGCCRE 2015','https://doi.org/10.1007/s10569-017-9805-5']));
   if(scene.worlds.some(w=>w.approx))out.push(R('Model','Saturn’s moons','Positions are a mean-element approximation, not an ephemeris',['JPL SSD mean elements','https://ssd.jpl.nasa.gov/sats/elem/']));
  }else{
   out.push(R(scene.dated?'Derived':'Hypothesis','Planet positions',scene.dated?'Timed from a transit epoch where one exists; other planets may have illustrative phases':'No transit epoch: where each planet is on its orbit is illustrative',arch));
   out.push(R('Hypothesis','Orbit orientation','Orbit planes are assumed to line up as seen from Earth; their rotation on the sky is not measured'));
   const far=typeof StarDistance==='function'&&StarDistance(s.host);
   out.push(R('Observed','Host distance from the Sun',far?far.text:num(s.host.d,4)+' ly · archive distance',arch));
  }
  const sun=s.sunMark;
  if(sun)out.push(R('Derived','Our Sun',(sun.m<=EYE_V?'V '+mag(sun.m)+' · visible to the naked eye':'V '+mag(sun.m)+' · too faint to see without a telescope')+', '+num(sun.dist*LY,3)+' ly away',['Solar M_V, NSSDCA','https://nssdc.gsfc.nasa.gov/planetary/factsheet/sunfact.html']));
  const n=s.field.stars.filter(x=>x.m<=EYE_V).length+(sun&&sun.m<=EYE_V?1:0);
  out.push(R('Derived','Catalog stars to V 6.5',num(n,6)+' · earthbound catalogs only: a faint star near this world can be missing',['HYG 4.1 (CC BY-SA 4.0) and Gaia DR4','https://codeberg.org/astronexus/hyg']));
  if(scene.suns.length>1){
   const rec=typeof Binary!=='undefined'?Binary.of(s.host.name):null;
   out.push(R('Model','Companion stars','Drawn from the measured orbit or separation; which way it lies on the sky is assumed',rec?.url?[rec.cite||'Source',rec.url]:arch))
  }
  if(!scene.sol&&s.host.d>300)out.push(R('Model','Coverage','This world is far from the Sun: the Gaia sample used here reaches only a few hundred light years, so the field is mostly the brightest stars',arch));
  out.push(R('Illustration','Ground, horizon, glare','Drawn to give you a place to stand. Terrain, colour, atmosphere and whether there is any air are unknown'+(scene.sol?'':'; spin and rotation are unknown')));
  out.push(R('Illustration','Where you stand','You choose the star’s height. The ground is turned with it, so real spin would move the whole sky'));
  return out
 }
 // ---- drawing ----------------------------------------------------------------------------------------------------
 const rnd=i=>{const n=sin(i*127.1+311.7)*43758.5453;return n-floor(n)};
 const hash=t=>[...t].reduce((h,c)=>(h*31+c.charCodeAt(0))%9973,7);
 function ridge(seed,az){
  let h=0;for(let k=1;k<=4;k++)h+=sin(az*(3*k+floor(rnd(seed+k)*3))+rnd(seed+k*9)*tau)*(1.3/k);
  return (h*.55+.5)*rad
 }
 function groundColour(s){
  const g=s.tone,day=clamp((STANDS[s.stand]+8)/38,0,1);
  return 'rgb('+g.map(v=>round(v*(.16+.84*day))).join(',')+')'
 }
 function groundFor(scene,planet,temp){
  if(scene.sol){
   const k=Sol.BODY[planet]?.kind||Sol.MOON[planet]?.kind;
   return {jupiter:[190,150,115],saturn:[200,180,135],uranus:[140,190,200],neptune:[90,130,200],earth:[70,100,80],mars:[170,100,70],veil:[190,160,100],titan:[160,120,60],moon:[125,122,118],rock:[120,112,104],io:[190,170,80],europa:[190,190,185],enceladus:[220,225,230]}[k]||[130,126,122]
  }
  return planet.r>=6?[190,160,130]:planet.r>2?[105,150,170]:temp>1500?[120,62,40]:temp&&temp<220?[170,185,200]:[112,98,88]
 }
 const gas=s=>s.scene.sol?['jupiter','saturn','uranus','neptune'].includes(s.id):s.planet.r>=6||s.planet.r>2;
 function size(){
  const dpr=min(devicePixelRatio||1,2),w=canvas.clientWidth||innerWidth,h=canvas.clientHeight||innerHeight;
  if(canvas.width!==round(w*dpr)||canvas.height!==round(h*dpr)){canvas.width=round(w*dpr);canvas.height=round(h*dpr)}
  return {dpr,w,h}
 }
 function camera(w,h){
  const v=view(S.h,S.az,S.alt),sc=min(w,h)/2/tan(S.fov*rad/2);
  const project=d=>{const z=dot(d,v.f);if(z<=.05)return null;return [w/2+dot(d,v.r)*sc/z,h/2-dot(d,v.u)*sc/z,z]};
  return {...v,sc,w,h,project}
 }
 function above(d){
  if(!S.ground)return true;
  const [az,alt]=altaz(S.h,d);
  return alt>ridge(S.seed,az)
 }
 function paintStars(c,cam){
  const limit=min(MAX_V,EYE_V+max(0,log2(70/S.fov))*.7),boost=clamp(min(cam.w,cam.h)/760,.75,1.5);
  let colour='';
  for(const s of S.field.stars){
   if(s.m>limit)break;
   const p=cam.project(s.d);if(!p)continue;
   const [x,y]=p;if(x<-4||y<-4||x>cam.w+4||y>cam.h+4)continue;
   if(colour!==s.c)c.fillStyle=colour=s.c;
   const q=clamp(.9+(limit-s.m)*.55,.9,7)*boost;
   c.globalAlpha=clamp(.35+(limit-s.m)*.2,.3,1);
   if(q<2.4)c.fillRect(x-q/2,y-q/2,q,q);
   else{c.beginPath();c.arc(x,y,q/2,0,tau);c.fill()}
  }
  c.globalAlpha=1
 }
 const starColour=t=>!t?'255,244,230':t<3500?'255,150,90':t<4500?'255,190,130':t<5400?'255,224,180':t<6500?'255,246,232':t<8000?'232,238,255':'180,204,255';
 function glare(c,x,y,r,colour,strength){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,'rgba('+colour+','+strength+')');g.addColorStop(.2,'rgba('+colour+','+strength*.35+')');g.addColorStop(1,'rgba('+colour+',0)');
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
 }
 function paintStar(c,cam,s,sun){
  const p=cam.project(sun.dir);if(!p)return null;
  const [x,y,z]=p,R=sun.size!=null?tan(sun.size/2)*cam.sc/z:0;
  if(x<-4*R-300||y<-4*R-300||x>cam.w+4*R+300||y>cam.h+4*R+300||R>6*max(cam.w,cam.h))return {x,y,R};
  // Glare: an effect of eye or camera, not a measurement. It grows slowly with brightness.
  const bright=sun.V??sun.mbol??0;
  c.save();c.globalCompositeOperation='lighter';
  glare(c,x,y,clamp(70-bright*4,40,cam.h*.55)+R,starColour(sun.teff),.55);
  c.restore();
  if(R>1.6&&typeof Tours!=='undefined'&&S.toursReady&&sun.body){
   // The app's own star renderer: class, spots and activity are its illustrations.
   const local=S.scene.sol?v=>{const e=ecliptic(v);return [e[0],e[2],e[1]]}:v=>toLocal(S.scene.axes,v);
   const model=S.scene.sol?SolSpace.SUN.model:S.model;
   c.save();
   Tours.sun(c,sun.body,x,y,R,S.seconds,{eye:local(scale(sun.dir,-sun.dist)),f:local(cam.f),r:local(cam.r),u:local(cam.u),model});
   c.restore()
  }else{
   c.fillStyle='rgb('+starColour(sun.teff)+')';c.beginPath();c.arc(x,y,max(R,3),0,tau);c.fill()
  }
  return {x,y,R}
 }
 // A lit sphere for another world. Phase is computed; surface colour is illustration.
 function paintWorld(c,cam,w){
  const p=cam.project(w.dir);if(!p)return null;
  const [x,y,z]=p,R=w.size!=null?tan(w.size/2)*cam.sc/z:0;
  if(x<-R-40||y<-R-40||x>cam.w+R+40||y>cam.h+R+40||R>6*max(cam.w,cam.h))return {x,y,R};
  const sun=S.scene.primary.dir,n=add(sun,w.dir,-dot(sun,w.dir));
  // screen angle toward the star (the lit side)
  const turn=atan2(-dot(n,cam.u),dot(n,cam.r));
  if(S.scene.sol&&R>=1.5){
   const F=S.scene.days,e=unit(scale(ecliptic(w.dir),-1)),pose={rotation:atan2(e[0],-e[1]),tilt:acos(clamp(e[2],-1,1))};
   // Screen direction of Sol's right vector, so the disc is not rolled against the sky.
   const right=galactic([cos(pose.rotation),sin(pose.rotation),0]);
   c.save();c.translate(x,y);c.rotate(atan2(-dot(right,cam.u),dot(right,cam.r)));
   // A film frame draws with the maps already in place and its own globe canvas: nothing that arrives late, or that was
   // drawn for another frame, may change it (as sol-space.js does).
   if(S.film){const kept=Sol.canvas?.(w.body.id);if(kept)kept.key=''}
   Sol.draw(c,w.body,0,0,R,pose,F,{box:[-cam.w,-cam.h,cam.w,cam.h],...(S.film?{load:false,detail:false}:{})});
   c.restore()
  }else if(R>=2){
   c.save();c.translate(x,y);c.rotate(turn);
   c.fillStyle='#0b0f18';c.beginPath();c.arc(0,0,R,0,tau);c.fill();
   // Lit part: half circle toward the star plus a half ellipse of width (2·lit − 1)·R.
   const k=2*w.lit-1;
   c.fillStyle=S.scene.sol?'#c9bca8':w.body.r>=6?'#d8b48c':w.body.r>2?'#8fc0d8':'#b8a494';
   c.beginPath();c.arc(0,0,R,-PI/2,PI/2,false);c.ellipse(0,0,abs(k)*R,R,0,PI/2,-PI/2,k<0);c.fill();
   c.restore()
  }else{
   c.fillStyle='#e9ddc8';c.beginPath();c.arc(x,y,2,0,tau);c.fill()
  }
  return {x,y,R}
 }
 function paintGround(c,cam){
  const {w,h,f,r,u,sc}=cam,step=max(3,w/360);
  const under=(x,y)=>{const d=unit(add(add(f,r,(x-w/2)/sc),u,-(y-h/2)/sc));const [az,alt]=altaz(S.h,d);return alt<ridge(S.seed,az)};
  c.beginPath();
  const tops=[];
  for(let x=0;x<=w+step;x+=step){
   const xx=min(x,w);
   let top;
   if(under(xx,0))top=0;
   else if(!under(xx,h))top=h+2;
   else{let lo=0,hi=h;for(let i=0;i<11;i++){const m=(lo+hi)/2;if(under(xx,m))hi=m;else lo=m}top=hi}
   tops.push([xx,top])
  }
  S.horizonY=tops[tops.length>>1][1];
  c.moveTo(0,h+2);for(const [x,y] of tops)c.lineTo(x,y);c.lineTo(w,h+2);c.closePath();
  c.fillStyle=groundColour(S);c.fill();
  const lowest=min(...tops.map(t=>t[1]));
  if(lowest<h){
   c.save();c.clip();
   const g=c.createLinearGradient(0,max(0,lowest),0,h);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,.66)');
   c.fillStyle=g;c.fillRect(0,0,w,h);
   if(gas(S)){ // cloud bands for a world with no solid surface
    c.globalAlpha=.09;c.fillStyle='#fff';
    for(let i=1;i<7;i++){const y=lowest+(h-lowest)*(i/7)**1.6;c.fillRect(0,y,w,2+i*1.7)}
   }else{ // boulders: seeded, fixed to the ground by azimuth
    c.fillStyle='rgba(0,0,0,.35)';
    for(let i=0;i<150;i++){
     const az=rnd(S.seed+i)*tau,alt=-(2+rnd(S.seed+i*3)*38)*rad;
     const d=add(scale(add(scale(S.h.north,cos(az)),S.h.east,sin(az)),cos(alt)),S.h.up,sin(alt)),p=cam.project(d);
     if(!p)continue;const q=(1+rnd(i*7+1)*5)*sc/900*(1-alt/(40*rad))*.6;
     c.beginPath();c.ellipse(p[0],p[1],max(1,q),max(.6,q*.45),0,0,tau);c.fill()
    }
   }
   c.restore()
  }
 }
 const placed=[];
 function label(c,cam,x,y,text,sub,colour='#eaf6ff'){
  if(x<-20||y<-20||x>cam.w+20||y>cam.h+20)return;
  c.font='bold 13px Inter,system-ui,sans-serif';
  const width=max(c.measureText(text).width,sub?c.measureText(sub).width*.9:0);
  let X=clamp(x+12,6,cam.w-width-6),Y=clamp(y-8,64,cam.h-20);
  for(let i=0;i<8&&placed.some(p=>abs(p.y-Y)<(sub?32:18)&&X<p.x+p.w&&p.x<X+width);i++)Y+=sub?32:18;
  placed.push({x:X,y:Y,w:width});
  c.lineWidth=3.5;c.strokeStyle='#02040ce6';c.lineJoin='round';
  c.fillStyle=colour;c.strokeText(text,X,Y);c.fillText(text,X,Y);
  if(sub){c.font='12px Inter,system-ui,sans-serif';c.fillStyle='#b8c8da';c.strokeText(sub,X,Y+15);c.fillText(sub,X,Y+15)}
 }
 function draw(){
  raf=0;if(!S)return;
  const {dpr,w,h}=size(),c=ctx;
  c.setTransform(dpr,0,0,dpr,0,0);
  paint(c,w,h)
 }
 // The picture of state S on any context, w x h: the screen view, its saved image and Studio films all use it.
 function paint(c,w,h){
  c.globalCompositeOperation='source-over';c.globalAlpha=1;
  c.fillStyle='#02040c';c.fillRect(0,0,w,h);
  const cam=camera(w,h);
  paintStars(c,cam);
  const marks=[];
  const sun=S.sunMark;
  if(sun){
   const p=cam.project(sun.d);
   if(p&&above(sun.d)){
    const q=clamp(3+(EYE_V-sun.m)*.5,2.5,8);
    c.fillStyle='#fff0c8';c.beginPath();c.arc(p[0],p[1],q/2,0,tau);c.fill();
    c.strokeStyle='#ffdd80';c.lineWidth=1.3;c.beginPath();c.arc(p[0],p[1],11,0,tau);c.stroke();
    marks.push([p[0],p[1],'Our Sun','V '+mag(sun.m)+(sun.m>EYE_V?' · telescope only':''),'#ffdd80'])
   }
  }
  // Bodies, far to near, so a nearer one covers a farther one.
  const bodies=[...S.scene.suns.map(s=>({...s,star:true})),...S.scene.worlds].sort((a,b)=>b.dist-a.dist);
  S.hits=[];
  for(const b of bodies){
   const at=b.star?paintStar(c,cam,S,b):paintWorld(c,cam,b);
   if(!at)continue;
   S.hits.push({...at,name:b.name,dir:b.dir,size:b.size});
   if(!above(b.dir))continue;
   marks.push([at.x+(at.R>18?at.R*.72:0),at.y-(at.R>18?at.R*.72:0),b.name,b.star?(b.size!=null?arc(b.size)+' wide':'size unknown'):(b.size!=null?arc(b.size):'size unknown')+(at.R>5?' · '+round(b.lit*100)+'% lit':''),b.star?'#ffe2a8':'#9ff0e0'])
  }
  // A Sun-as-seen-from-Earth ring beside the host star: the same scale, for comparison.
  const main=S.scene.primary,mp=cam.project(main.dir);
  if(mp&&S.compare&&above(main.dir)&&main.size!=null&&!(S.scene.sol&&S.id==='earth')){
   const Rm=tan(main.size/2)*cam.sc/mp[2],Rs=tan(sunDeg*rad/2)*cam.sc/mp[2];
   if(Rs>5&&Rs<max(w,h)){
    const x=mp[0]+Rm+Rs+18,y=mp[1];
    c.save();c.setLineDash([4,4]);c.strokeStyle='#cfe0ff';c.lineWidth=1.4;c.beginPath();c.arc(x,y,Rs,0,tau);c.stroke();c.restore();
    marks.push([x-Rs-8,y+Rs+22,'Sun from Earth, same scale','','#cfe0ff'])
   }
  }
  if(S.ground)paintGround(c,cam);
  placed.length=0;
  for(const [x,y,t,sub,colour] of marks)label(c,cam,x,y,t,sub,colour);
  // The brightest catalog stars carry names.
  let named=0;
  for(const s of S.field.stars){
   if(named>=6||s.m>2)break;if(!s.name||s.name.startsWith('HYG '))continue;
   const p=cam.project(s.d);if(!p||!above(s.d)||p[0]<0||p[1]<0||p[0]>w||p[1]>h)continue;
   label(c,cam,p[0],p[1],s.name,'V '+mag(s.m),'#cfd9ea');named++
  }
  // Compass along the horizon, labelled as your own frame.
  for(const [az,t] of [[0,'N'],[90,'E'],[180,'S'],[270,'W']]){
   // Only where north is real: the IAU pole of a Solar System body. Exoplanet spin is unknown.
   if(!S.ground||!S.scene.sol)break;
   const d=add(scale(S.h.north,cos(az*rad)),S.h.east,sin(az*rad)),p=cam.project(add(scale(d,cos(2.4*rad)),S.h.up,sin(2.4*rad)));
   if(p&&p[0]>0&&p[0]<w&&p[1]>60&&p[1]<h){c.fillStyle='#ffffffb0';c.font='12px Inter';c.fillText(t,p[0]-4,p[1])}
  }
  if(S.stamp){
   c.font='12px Inter,system-ui,sans-serif';c.fillStyle='#e8eef8';c.lineWidth=3;c.strokeStyle='#000c';
   const lines=['Sky from '+S.title+' · '+S.when,'Stars: Gaia DR4 (ESA/Gaia/DPAC), HYG 4.1 (CC BY-SA 4.0) · '+(S.scene.sol?'Solar System: NASA, IAU, Astronomy Engine':'NASA Exoplanet Archive'),'Ground, glare and colours are illustration; directions and sizes are derived.'];
   lines.forEach((t,i)=>{const y=h-14-(lines.length-1-i)*16;c.strokeText(t,12,y);c.fillText(t,12,y)})
  }
  c.globalAlpha=1
 }
 function redraw(){if(!raf&&S)raf=requestAnimationFrame(draw)}
 // ---- panel and controls -----------------------------------------------------------------------------------------
 const CSS=`
#skyFrom{position:fixed;inset:0;width:100%;height:100%;height:100dvh;max-width:none;max-height:none;margin:0;padding:0;border:0;background:#02040c;color:var(--ink,#faf9f6);font:14px Inter,system-ui,sans-serif;overflow:hidden}
#skyFrom canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none;cursor:grab;display:block}
#skyFrom button,#skyFrom select{min-height:44px;min-width:44px;border-radius:22px;border:1px solid var(--edge,#c2def424);background:linear-gradient(130deg,#122134ee,#080f1ddd);color:inherit;font:inherit;padding:0 14px;cursor:pointer;touch-action:manipulation}
#skyFrom button[aria-pressed=true]{color:#b4ffed;background:linear-gradient(155deg,#205156,#16383b);box-shadow:inset 0 0 0 1px #96ffde36}
#skyFrom button:focus-visible,#skyFrom select:focus-visible,#skyFrom canvas:focus-visible{outline:2px solid var(--a,#95efda);outline-offset:2px}
#sfHead{position:absolute;top:env(safe-area-inset-top,0px);left:0;right:0;display:flex;gap:8px;align-items:center;padding:8px max(12px,env(safe-area-inset-left)) 8px max(12px,env(safe-area-inset-left));background:linear-gradient(180deg,#030713ee,transparent);pointer-events:none}
#sfHead>*{pointer-events:auto}#sfTitle{margin:0;font-size:17px;letter-spacing:-.4px;flex:1;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;pointer-events:none}
#sfTitle span{display:block;font-size:12px;font-weight:400;color:#b8c8da;letter-spacing:0;overflow:hidden;text-overflow:ellipsis}
#sfFoot{position:absolute;left:0;right:0;bottom:env(safe-area-inset-bottom,0px);display:flex;flex-direction:column;gap:6px;padding:8px 12px;background:linear-gradient(0deg,#030713ee 30%,transparent);pointer-events:none}
#sfFoot .sfRow{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;pointer-events:auto;justify-content:safe center;padding:2px}
#sfFoot .sfRow>*{flex:0 0 auto}#sfWhen{align-self:center;font-size:12px;color:#c8d6e8;white-space:nowrap;padding:0 4px}
#sfFacts{position:absolute;top:calc(64px + env(safe-area-inset-top,0px));right:max(10px,env(safe-area-inset-right));width:min(330px,calc(100% - 20px));max-height:calc(100% - 215px - env(safe-area-inset-top,0px));overflow:auto;border-radius:18px;border:1px solid var(--edge,#c2def424);background:#0a1524ee;padding:4px 14px 12px;overscroll-behavior:contain}
#sfFacts[hidden]{display:none}#sfFacts .sfRow2{border-bottom:1px solid var(--line,#bddeff21);padding:8px 0}
#sfFacts .sfK{display:flex;justify-content:space-between;gap:8px;color:#b8c8da;font-size:12px}#sfFacts .sfV{margin-top:2px;line-height:1.35}
#sfFacts a{color:var(--a,#95efda);font-size:12px}
.sfBadge{font-style:normal;font-size:11px;border-radius:9px;padding:1px 7px;border:1px solid currentColor;white-space:nowrap}
.sfBadge.Observed{color:#95efda}.sfBadge.Derived{color:#9fc8ff}.sfBadge.Model{color:#ffd59a}.sfBadge.Hypothesis{color:#ffb0c4}.sfBadge.Illustration{color:#c9b8ff}
.sfOpen{width:100%}
@media(max-width:700px){#sfFacts{left:10px;right:10px;width:auto;top:auto;bottom:calc(232px + env(safe-area-inset-bottom,0px));max-height:45%}#sfHead button,#sfFoot button{padding:0 10px}
#sfFoot{padding:6px 6px}#sfFoot .sfRow:not(:first-child){flex-wrap:wrap}#sfWhen{flex-basis:100%!important;text-align:center;order:-1}}`;
 function button(text,fn,attrs={}){
  const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=fn;
  for(const [k,v] of Object.entries(attrs))b.setAttribute(k,v);return b
 }
 function build(){
  if(dialog)return;
  const style=document.createElement('style');style.textContent=CSS;document.head.append(style);
  dialog=document.createElement('dialog');dialog.id='skyFrom';dialog.setAttribute('aria-labelledby','sfTitle');
  canvas=document.createElement('canvas');canvas.tabIndex=0;canvas.setAttribute('aria-label','Sky from this world. Drag or use arrow keys to look, pinch, scroll or use plus and minus to zoom.');
  ctx=canvas.getContext('2d');
  const head=document.createElement('div');head.id='sfHead';
  els.title=document.createElement('h2');els.title.id='sfTitle';
  els.info=button('Facts',()=>showFacts(els.facts.hidden),{'aria-controls':'sfFacts','aria-expanded':'false'});
  head.append(els.title,els.info,button('✕',()=>dialog.close(),{'aria-label':'Close the sky view'}));
  els.facts=document.createElement('aside');els.facts.id='sfFacts';els.facts.hidden=true;els.facts.setAttribute('aria-label','What is measured, derived and imagined');
  const foot=document.createElement('div');foot.id='sfFoot';
  els.targets=document.createElement('div');els.targets.className='sfRow';els.targets.setAttribute('role','group');els.targets.setAttribute('aria-label','Look at');
  const stand=document.createElement('div');stand.className='sfRow';stand.setAttribute('role','group');stand.setAttribute('aria-label','Time of day and ground');
  els.stands={};
  for(const [k,t] of [['day','Day'],['dusk','Dusk'],['night','Night']]){els.stands[k]=button(t,()=>setStand(k),{'aria-pressed':'false'});stand.append(els.stands[k])}
  els.ground=button('Ground',()=>{S.ground=!S.ground;sync();redraw()},{'aria-pressed':'true'});
  els.compare=button('Sun size',()=>{S.compare=!S.compare;sync();redraw()},{'aria-pressed':'true'});
  stand.append(els.ground,els.compare);
  const time=document.createElement('div');time.className='sfRow';time.setAttribute('role','group');time.setAttribute('aria-label','Time');
  els.back=button('−',()=>step(-1),{'aria-label':'Earlier'});els.play=button('Play',()=>play(!S.playing),{'aria-pressed':'false'});
  els.forward=button('+',()=>step(1),{'aria-label':'Later'});els.when=document.createElement('span');els.when.id='sfWhen';
  els.save=button('Save image',save);els.film=button('Film',film,{'aria-label':'Film this sky in Studio'});
  time.append(els.back,els.play,els.forward,els.when,els.save,els.film);
  foot.append(els.targets,stand,time);
  dialog.append(canvas,head,els.facts,foot);document.body.append(dialog);
  dialog.addEventListener('close',closed);
  window.addEventListener('resize',redraw);
  wire()
 }
 function showFacts(open){
  els.facts.hidden=!open;els.info.setAttribute('aria-expanded',String(open));
  if(open)renderFacts()
 }
 function renderFacts(){
  if(!S||els.facts.hidden)return;
  els.facts.replaceChildren(...factRows(S).map(r=>{
   const d=document.createElement('div'),k=document.createElement('div'),v=document.createElement('div');
   d.className='sfRow2';k.className='sfK';v.className='sfV';v.textContent=r.text;
   const b=document.createElement('i');b.className='sfBadge '+r.badge;b.textContent=r.badge;
   const l=document.createElement('span');l.textContent=r.label;k.append(l,b);d.append(k,v);
   if(r.ref){const a=document.createElement('a');a.href=r.ref[1];a.target='_blank';a.rel='noopener noreferrer';a.textContent=r.ref[0]+' ↗';d.append(a)}
   return d
  }))
 }
 function when(){
  const ms=S.scene.sol?S.ms:J2000+S.days*DAY,d=new Date(ms);
  return Number.isFinite(d.getTime())?d.toISOString().slice(0,16).replace('T',' ')+(S.scene.sol?' UTC':' BJD (model)'):''
 }
 function sync(){
  if(!S)return;
  S.when=when();els.when.textContent=S.when;
  for(const [k,b] of Object.entries(els.stands))b.setAttribute('aria-pressed',String(k===S.stand));
  els.ground.setAttribute('aria-pressed',String(S.ground));els.compare.setAttribute('aria-pressed',String(S.compare));
  els.play.setAttribute('aria-pressed',String(S.playing));els.play.textContent=S.playing?'Pause':'Play';
  write()
 }
 // The address bar holds only choices: the world, where you look, the date. ExplorerURL writes it.
 function write(){
  if(!S||typeof ExplorerURL==='undefined'||!ExplorerURL.sky)return;
  ExplorerURL.sky({world:S.title,az:S.az/rad,alt:S.alt/rad,fov:S.fov,stand:S.stand,ground:S.ground,
   at:S.scene.sol?S.ms:S.days})
 }
 // Where each thing sits for the chosen stand point. Recomputed after any time change.
 function compute(){
  S.scene=S.sol?solScene(S.model,S.id,S.ms):exoScene(S.model,S.planet,S.days,S.extra);
  S.h=horizon(S.scene.primary.dir,S.scene.hint,STANDS[S.stand]*rad)
 }
 // First view for a stand: facing the star, a little above the horizon (up into the dark at night).
 function frameStar(){
  S.az=altaz(S.h,S.scene.primary.dir)[0];
  S.alt=S.stand==='night'?25*rad:clamp(STANDS[S.stand]*rad*.55,8*rad,35*rad)
 }
 function setStand(k){
  S.stand=k;compute();frameStar();sync();renderFacts();redraw()
 }
 function targets(){
  const list=S.scene.suns.map((s,i)=>[s.name,()=>face(S.scene.suns[i],true)]);
  if(S.sunMark)list.push(['Our Sun',()=>{aim(S.sunMark.d);S.fov=min(S.fov,40);sync();redraw()}]);
  for(const w of [...S.scene.worlds].sort((a,b)=>(b.size||0)-(a.size||0)).slice(0,12))list.push([w.name,()=>face(S.scene.worlds.find(o=>o.name===w.name),true)]);
  list.push(['Wide',()=>{S.fov=70;sync();redraw()}]);
  els.targets.replaceChildren(...list.map(([t,fn],i)=>button(t,fn,{'aria-label':t==='Wide'?'Widen the view':'Look at '+t})))
 }
 function aim(d){
  const [az,alt]=altaz(S.h,d);S.az=az;S.alt=clamp(alt,-89*rad,89*rad);
  if(S.ground&&alt<ridge(S.seed,az)+3*rad){S.ground=false;hint('It is below your horizon: ground hidden.')}
 }
 function hint(t){els.when.textContent=t;clearTimeout(S.noteTimer);const s=S;s.noteTimer=setTimeout(()=>{if(S===s)els.when.textContent=s.when},2600)}
 // zoom=true frames the thing about a fifth of the view tall (never wider than the view's own limits).
 function face(b,zoom){
  if(!b)return;
  aim(b.dir);
  if(zoom)S.fov=clamp(b.size!=null?b.size/rad*5:25,MIN_FOV,MAX_FOV);
  sync();redraw()
 }
 function step(dir){
  play(false);
  if(S.sol)S.ms+=dir*S.step*DAY;else S.days+=dir*S.step;
  compute();sync();renderFacts();redraw()
 }
 function play(on){
  if(!S)return;
  S.playing=on;S.last=null;sync();
  if(on)requestAnimationFrame(tick)
 }
 function tick(now){
  if(!S?.playing||!dialog.open)return;
  const dt=min(.1,S.last==null?0:(now-S.last)/1000);S.last=now;
  // One step per second of real time.
  const d=dt*S.step;if(S.sol)S.ms+=d*DAY;else S.days+=d;
  S.seconds+=dt;compute();S.when=when();els.when.textContent=S.when;draw();
  requestAnimationFrame(tick)
 }
 function wire(){
  const points=new Map();let pinch=0;
  canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture?.(e.pointerId);points.set(e.pointerId,[e.clientX,e.clientY]);pinch=0});
  canvas.addEventListener('pointermove',e=>{
   const prev=points.get(e.pointerId);if(!prev||!S)return;
   points.set(e.pointerId,[e.clientX,e.clientY]);
   if(points.size===1){
    const sc=min(canvas.clientWidth,canvas.clientHeight)/2/tan(S.fov*rad/2);
    S.az-=(e.clientX-prev[0])/sc;S.alt=clamp(S.alt+(e.clientY-prev[1])/sc,-89*rad,89*rad)
   }else if(points.size===2){
    const [a,b]=[...points.values()],d=hypot(a[0]-b[0],a[1]-b[1]);
    if(pinch>0&&d>0)S.fov=clamp(S.fov*pinch/d,MIN_FOV,MAX_FOV);
    pinch=d
   }
   redraw()
  });
  const up=e=>{if(!points.delete(e.pointerId))return;pinch=0;if(!points.size)write()};
  canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);
  canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(e.deltaY*.0015))},{passive:false});
  dialog.addEventListener('keydown',e=>{
   // The app's own shortcuts stay out of this view; Escape still closes the dialog.
   e.stopPropagation();
   if(!S||e.target.matches('select,input')||e.metaKey||e.ctrlKey)return;
   const k=e.key,pan=S.fov*rad*.08;
   if(k==='ArrowLeft'||k==='ArrowRight'){S.az+=k==='ArrowLeft'?-pan:pan}
   else if(k==='ArrowUp'||k==='ArrowDown'){S.alt=clamp(S.alt+(k==='ArrowUp'?pan:-pan),-89*rad,89*rad)}
   else if(k==='+'||k==='=')return zoom(.8),e.preventDefault();
   else if(k==='-'||k==='_')return zoom(1.25),e.preventDefault();
   else return;
   e.preventDefault();write();redraw()
  })
 }
 function zoom(f){if(!S)return;S.fov=clamp(S.fov*f,MIN_FOV,MAX_FOV);clearTimeout(S.zoomTimer);S.zoomTimer=setTimeout(write,300);redraw()}
 function save(){
  if(!S)return;
  S.stamp=true;draw();
  const name='Gaia-sky-from-'+S.title.replace(/[^\w-]+/g,'-')+'.png';
  canvas.toBlob(blob=>{
   if(!blob)return;
   const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();
   setTimeout(()=>URL.revokeObjectURL(a.href),1000)
  },'image/png');
  S.stamp=false;redraw()
 }
 // ---- Studio films (task 075) ------------------------------------------------------------------------------------
 // A sky shot is {world, time, look direction}: the world is the featured planet of a route-film stop (shot type
 // 'sky'), or film.sol.sky.world for a Solar System body; the time is shot.at (model days) or film.sol.at (ms); the look
 // is az, alt, fov (degrees, az/alt null = facing the star), stand and ground. A frame is a pure function of these, the
 // loaded star sample and t: preview, playback and export agree.
 const finiteIn=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b;
 const validLook=s=>!!s&&(s.az==null||finiteIn(s.az,-360,360))&&(s.alt==null||finiteIn(s.alt,-89,89))&&
  finiteIn(s.fov,MIN_FOV,MAX_FOV)&&Object.hasOwn(STANDS,s.stand)&&typeof s.ground==='boolean';
 const validShot=s=>validLook(s)&&s.type==='sky'&&finiteIn(s.at,-1e14,1e14);
 const solShot=film=>{const s=film?.sol?.sky;return validLook(s)&&resolveSol(s.world)&&Number.isFinite(film.sol.at)?s:null};
 const has=film=>!!(solShot(film)||film?.route&&film.shots?.some(validShot));
 // The sky shot on screen at film time t, or null.
 function shotAt(film,t){
  const s=solShot(film);
  if(s)return {shot:s,world:s.world,at:film.sol.at,u:clamp(t,0,1),i:0};
  if(!film?.route||!film.shots)return null;
  const n=film.route.length,i=clamp(floor(t*n),0,n-1),shot=film.shots[i];
  if(!validShot(shot))return null;
  const world=Tours.featured(film,i)?.name;
  return world?{shot,world,at:shot.at,u:clamp(t*n-i,0,1),i}:null
 }
 const worlds=film=>solShot(film)?[film.sol.sky.world]:film.shots.map((s,i)=>validShot(s)?Tours.featured(film,i)?.name:null).filter(Boolean);
 // Can a route stop show the sky from this planet: it needs a place on its orbit and a distance to its star.
 const canShot=(hostName,planet)=>!!(planet&&Tours.system(hostName)?.plotted.some(p=>p.name===planet.name)&&hypot(...(Tours.host(hostName)?.p||[]))>0);
 function defaultShot(hostName){
  const host=Tours.host(hostName);
  return {type:'sky',at:SpaceEphemeris.today(host),az:null,alt:null,fov:70,stand:'day',ground:true}
 }
 const prepared=new Map(),loadingWorlds=new Map();
 // A catalog or a world that cannot load must not leave Play waiting for ever: it settles as failed, the frame says so,
 // and the next filmReady tries again.
 let starsFailed=false;
 const starsReady=()=>starsFailed||!!(typeof visibility==='undefined'||visibility.bright)&&!(typeof previewStars!=='undefined'&&previewStars);
 const isSettled=film=>starsReady()&&worlds(film).every(w=>prepared.has(w));
 // Never rejects.
 async function filmReady(film){
  if(!has(film))return;
  starsFailed=false;
  try{
   if(typeof Explorer!=='undefined')await Explorer.ready();
   await Tours.ready();
   for(const name of new Set(worlds(film))){
    if(prepared.get(name)?.error)prepared.delete(name);
    if(prepared.has(name))continue;
    if(!loadingWorlds.has(name))loadingWorlds.set(name,prepare(name).catch(e=>({error:e.message})).then(base=>prepared.set(name,base)).finally(()=>loadingWorlds.delete(name)));
    await loadingWorlds.get(name)
   }
  }catch(e){console.warn(e)}
  await loadStars().catch(e=>console.warn(e));
  if(!starsReady())starsFailed=true;
  if(typeof dirty!=='undefined')dirty=true
 }
 const CREDIT_STARS='Stars: Gaia DR4 (ESA/Gaia/DPAC), HYG 4.1 (CC BY-SA 4.0)';
 const stampText=(sol,ms,days)=>new Date(sol?ms:J2000+days*DAY).toISOString().slice(0,16).replace('T',' ')+(sol?' UTC':' BJD (model)');
 function creditsFor(ids){
  const out=new Set();
  for(const id of ids){const q=id&&Sol.surface?.(id);if(q?.kind==='map')for(const line of q.credit||[])out.add(line)}
  return [...out]
 }
 // The sources card credits every body the sky shows as a disc (about 3 px or more at 720 lines).
 function mapCredits(world,at,fov){
  if(!resolveSol(world))return [];
  return creditsFor(solScene(Sol.model(),resolveSol(world),at).worlds.filter(w=>w.size/rad/fov*720>3).map(w=>w.body.id))
 }
 // Draw one film frame, W x H, over the whole context. `seconds` is the film's length (the star's surface moves by it).
 // `bare` (a share card's picture): no lines of text along the foot, which the card's crop could cut in half; the card
 // prints the labels and credits itself.
 function render(c,w,h,film,t,titles,seconds=film.duration||20,bare=false){
  const q=shotAt(film,t);if(!q)return false;
  const base=prepared.get(q.world),x=w*.054;
  if(!base||base.error||!starsReady()){
   c.fillStyle='#02040c';c.fillRect(0,0,w,h);
   c.fillStyle='#cedce9';c.font='17px Inter, sans-serif';c.fillText(base?.error?'No sky from '+q.world+': '+base.error:'Loading the sky from '+q.world+'…',x,h/2,w-2*x);
   return false
  }
  const shot=q.shot,keep=S,ease=q.u*q.u*(3-2*q.u);
  // A slow push-in along the saved look direction; time stands still.
  S={...base,film:true,stand:shot.stand,ground:shot.ground,compare:true,seconds:t*seconds,toursReady:true,
   fov:clamp(shot.fov*(1.08-.08*ease),MIN_FOV,MAX_FOV)};
  try{
   if(S.sol)S.ms=q.at;else S.days=q.at;
   compute();buildField();frameStar();
   if(shot.az!=null)S.az=shot.az*rad;
   if(shot.alt!=null)S.alt=shot.alt*rad;
   c.save();c.textAlign='left';c.textBaseline='alphabetic';
   paint(c,w,h);
   const route=!!film.route,text=!bare&&(route?titles&&film.fx?.Text!==false:titles);
   c.lineJoin='round';c.strokeStyle='#02040ccc';c.lineWidth=3.5;
   const line=(t,px,py,font,colour)=>{c.font=font;c.fillStyle=colour;c.strokeText(t,px,py,w-px-x);c.fillText(t,px,py,w-px-x)};
   const top=h*.8;
   if(text){
    line(shot.caption||'Sky from '+S.title,x,top,'bold 32px Inter, sans-serif','#f5fbff');
    line(stampText(S.sol,S.ms,S.days)+'  ·  Derived directions and sizes',x,top+29,'17px Inter, sans-serif','#9cf1df')
   }
   if(!bare){
    // Credit the maps of the discs that are in this frame; narrow formats wrap them.
    const maps=S.sol?creditsFor(S.hits.filter(d=>d.R>=1.5&&d.x>-d.R&&d.x<w+d.R&&d.y>-d.R&&d.y<h+d.R).map(d=>S.scene.worlds.find(o=>o.name===d.name)?.body.id)):[];
    c.font='11px Inter, sans-serif';
    const rows=maps.length?wrap(c,'Map: '+maps.join('; '),w-2*x):[],up=max(0,rows.length-1)*14;
    // The illustration label sits on the ground, under the horizon. It and the credits stay with Titles off.
    const seen=S.ground&&S.horizonY<h-12,foot=h-64-up;
    let y=seen?clamp(S.horizonY+22,h*.12,foot):foot;
    if(text&&y>top-48&&y<top+48)y=top-48;
    line(seen?'Illustration: ground and horizon, glare and colours':'Illustration: glare and colours',x,y,'600 14px Inter, sans-serif','#d8ccff');
    line(CREDIT_STARS+' · '+(S.sol?'Solar System: NASA, IAU, Astronomy Engine':'NASA Exoplanet Archive'),x,h-43-up,'12px Inter, sans-serif','#cedce9');
    rows.forEach((t,i)=>line(t,x,h-28-up+i*14,'11px Inter, sans-serif','#b5c7da'))
   }
   // Between systems a travelling route film has no flight to cross-fade with here: dip to black.
   if(route&&(!film.transition||film.transition==='travel')&&film.route.length>1){
    const a=min(1,q.u/.1,(1-q.u)/.1);
    if(a<1){c.fillStyle='rgba(1,4,11,'+(1-a)+')';c.fillRect(0,0,w,h)}
   }
   c.restore()
  }finally{S=keep}
  return true
 }
 function wrap(c,text,room){
  const out=[];let row='';
  for(const word of text.split(' ')){const next=row?row+' '+word:word;if(row&&c.measureText(next).width>room){out.push(row);row=word}else row=next}
  if(row)out.push(row);return out
 }
 // Facts for a share card of a sky frame (share-card.js). The film's own values; a missing one is Unknown.
 function cardFacts(film,t){
  const q=shotAt(film,t),base=q&&prepared.get(q.world);
  if(!base||base.error)return null;
  const scene=base.sol?solScene(base.model,base.id,q.at):exoScene(base.model,base.planet,q.at,base.extra),p=scene.primary;
  const row=(kind,name,value)=>({kind,name,value}),unknown=name=>row('unknown',name,'Unknown');
  return {title:'Sky from '+base.title,subtitle:base.sol?'Solar System':'Planet of '+hostName(base.host),rows:[
   row('derived','Date of the view',stampText(base.sol,q.at,q.at)),
   p.size!=null?row('derived',p.name+' in the sky',arc(p.size)+' wide'):unknown(p.name+' in the sky'),
   row('derived','Distance to '+p.name,num(p.dist)+' au'),
   row('measured','Stars','Catalog positions and magnitudes, Gaia DR4 sample and HYG 4.1'),
   row('illustration','Picture','Ground, horizon, glare and colours')]}
 }
 // What the sources card and the frame's tag say about sky shots.
 function provenance(film,t=0){
  const sol=solShot(film),names=worlds(film);
  const m={tag:'Derived sky · Illustration: ground · '+(sol?'NASA, IAU':'NASA Exoplanet Archive')+' · Gaia DR4 · HYG 4.1',
   observed:['Catalog star positions and magnitudes (Gaia DR4 sample, HYG 4.1); '+(sol?'measured radii and spin poles':'catalog host radius, temperature and magnitude')],
   derived:['Sky from '+[...new Set(names)].join(', ')+': directions, distances, apparent sizes, brightness and phases'],
   hypothesis:sol?[]:['Orbit orientation on the sky, and any orbit phase without a transit epoch'],
   illustrated:['Ground, horizon, glare and colours in the sky views; where you stand is chosen, not measured'],
   sources:['gaia','hyg',...(sol?[]:['nea'])],credits:[]};
  if(sol){
   m.credits.push(['Ephemeris and body data','Positions: Astronomy Engine, Don Cross, MIT licence (github.com/cosinekitty/astronomy). Radii and poles: NASA NSSDCA fact sheets; IAU WGCCRE 2015 (doi:10.1007/s10569-017-9805-5).']);
   const maps=mapCredits(sol.world,film.sol.at,sol.fov);
   if(maps.length)m.credits.push(['Spacecraft maps',maps.join('; ')])
  }
  return m
 }
 // The view as it stands, as shot fields.
 const lookNow=()=>({az:+(((S.az/rad)%360+540)%360-180).toFixed(5),alt:+(S.alt/rad).toFixed(5),fov:+S.fov.toFixed(4),stand:S.stand,ground:S.ground});
 async function film(){
  if(!S||!window.Desk)return;
  const state=S,look=lookNow();
  dialog.close();
  await new Promise(done=>setTimeout(done,0));   // the dialog's close event restores the address first
  try{
   await Tours.ready();
   let project;
   if(state.sol){
    project=SolSpace.sequence(SolSpace.target(state.title),{at:state.ms});
    project.sol.sky={world:state.title,...look}
   }else{
    project=Tours.create([state.host.name],false,false,undefined,state.planet.name);
    project.featured=[state.planet.name];
    project.shots=[{type:'sky',at:state.days,...look}]
   }
   Object.assign(project,{name:'Sky from '+state.title,duration:10,playhead:.3});
   const draft=Explorer.last.get('studio');
   if(draft&&!Journeys.protect(draft))return say('Save or export your Studio draft first.');
   await Explorer.go('studio',{kind:'studio',tier,project,title:project.name})
  }catch(e){console.warn(e);say('Could not start the film.')}
 }
 function closed(){
  if(!S)return;
  S.playing=false;cancelAnimationFrame(raf);raf=0;
  if(restoreOnMap){Sol.onMap=restoreOnMap.fn;restoreOnMap=null}
  clearTimeout(S.noteTimer);clearTimeout(S.zoomTimer);
  S=null;fieldCache=null;
  ExplorerURL.sky?.(null);
  if(opener?.isConnected)opener.focus?.();
  opener=null;
  if(typeof dirty!=='undefined')dirty=true
 }
 // ---- opening ----------------------------------------------------------------------------------------------------
 const sources=()=>({
  hyg:typeof visibility!=='undefined'?visibility.bright:null,
  pages:typeof live!=='undefined'&&!(typeof previewStars!=='undefined'&&previewStars)?live:[],
  visual:typeof visibility!=='undefined'?visibility.visual:null
 });
 const wait=(test,ms=60000)=>new Promise(done=>{const end=Date.now()+ms;(function look(){if(test()||Date.now()>end)done();else setTimeout(look,150)})()});
 function buildField(){
  const src=sources(),host=S.sol?null:S.host.p,hole=S.scene.suns.length>1?.3:.02;
  const id=(src.hyg?.length||0)+'|'+src.pages.reduce((n,p)=>n+p.n,0)+'|'+(host?host.join():'sun')+'|'+hole;
  if(fieldCache?.id!==id)fieldCache={id,value:field(host||[0,0,0],src,host,hole)};
  S.field=fieldCache.value;S.sunMark=S.sol?null:solar(S.host.p)
 }
 const say=t=>window.note?.(t);
 // Everything about one world that does not depend on the date or the look.
 async function prepare(world){
  const solId=resolveSol(world);
  if(solId){
   const model=Sol.model(),planet=[...model.planets,...model.moons].find(p=>p.id===solId);
   return {sol:true,id:solId,model,planet,title:planet.name,seed:hash(solId),step:Sol.MOON[solId]?.05:1,host:{name:'Solar System',p:[0,0,0],d:0},tone:groundFor({sol:true},solId,0)}
  }
  const hit=ExplorerURL.resolve(hostData.filter(h=>h.name!=='Solar System'),world);
  if(!hit||!hit.planet)throw Error('No world named “'+String(world).slice(0,60)+'”.');
  const host=hit.host,model=Tours.system(host.name),planet=model?.plotted.find(p=>p.name===hit.planet);
  if(!planet)throw Error('No orbital distance for '+hit.planet+', so its sky cannot be placed.');
  if(!(hypot(...(host.p||[]))>0))throw Error('No distance to '+host.name+', so its sky cannot be drawn.');
  SpaceEphemeris.prepare(model);
  // HostParams values arrive if the file does; otherwise the catalog values stand.
  const extra={host:host.p,dist:hypot(...host.p),vmag:planet.sy_vmag};
  const par=await Promise.resolve(typeof HostParams!=='undefined'?HostParams.load('hosts').then(()=>HostParams.host(host.name)):null).catch(()=>null);
  if(par){extra.rs=par.rs?.v;extra.teff=par.teff?.v;extra.lum=par.lum?Math.pow(10,par.lum.v):undefined}
  const P=SpaceEphemeris.info(planet).period;
  return {sol:false,model,planet,host,extra,title:planet.name,seed:hash(planet.name),step:P>0?P/60:1,tone:groundFor({sol:false},planet,planet.temp)}
 }
 async function loadStars(){
  if(typeof visibility!=='undefined'&&!visibility.bright)await visibility.loadBright();
  if(typeof getLocal==='function'&&typeof previewStars!=='undefined'&&previewStars){getLocal();await wait(()=>!previewStars||!loading,20000)}
 }
 // world: a planet or moon name. opts: az/alt (deg), fov, stand, ground, at (ms for the Solar System, else days).
 async function open(world,opts={}){
  const mine=++token;
  const stale=()=>mine!==token;
  const from=document.activeElement;
  let state;
  try{
   if(typeof Explorer!=='undefined')await Explorer.ready();
   await Tours.ready().catch(()=>null);
   state=await prepare(world);
   if(state.sol)state.ms=Number.isFinite(opts.at)?opts.at:Date.now();
   else state.days=Number.isFinite(opts.at)?opts.at:SpaceEphemeris.today(state.host);
   await loadStars()
  }catch(e){
   if(!stale()){say(e.message||'Could not open that sky.');ExplorerURL.sky?.(null)}
   return false
  }
  if(stale())return false;
  build();
  Object.assign(state,{stand:STANDS[opts.stand]!=null?opts.stand:'day',ground:opts.ground!==false,compare:true,playing:false,seconds:0,
   fov:clamp(opts.fov||70,MIN_FOV,MAX_FOV),toursReady:typeof Tours!=='undefined'});
  opener=dialog.open?opener:from;
  S=state;
  // Sol redraws us when a map arrives; the old hook returns on close.
  if(S.sol&&!restoreOnMap){restoreOnMap={fn:Sol.onMap};Sol.onMap=()=>redraw()}
  compute();buildField();
  frameStar();
  if(Number.isFinite(opts.az))S.az=opts.az*rad;
  if(Number.isFinite(opts.alt))S.alt=clamp(opts.alt*rad,-89*rad,89*rad);
  els.title.textContent='Sky from '+S.title;
  const sub=document.createElement('span');sub.textContent=S.sol?'Solar System · derived from measured positions':hostName(S.host)+' · '+num(S.host.d,3)+' ly from the Sun';els.title.append(sub);
  els.film.hidden=!window.Desk;
  targets();
  if(!dialog.open)dialog.showModal();
  showFacts(innerWidth>=1180);
  canvas.focus();
  sync();draw();
  return true
 }
 // Entry points that belong to other files: a button in the Space HUD, and a shared link.
 function inSpace(){
  if(typeof SpaceHUD==='undefined'||!SpaceHUD.show)return;
  const show=SpaceHUD.show;let made=null;
  SpaceHUD.show=state=>{
   show(state);
   if(made?.isConnected)return;
   const nav=document.querySelector('#spaceHUD .sh-nav');
   if(!nav)return;
   made=document.createElement('button');made.type='button';made.id='sfFromSpace';made.textContent='Sky from here';
   made.title='Stand on the selected planet and look around';
   made.onclick=()=>{
    const c=window.SpaceFlight?.camera();if(!c)return;
    const {planet,days,model}=c.state;
    open(planet.name,{at:model.sol?J2000+days*DAY:days})
   };
   nav.append(made)
  }
 }
 function launch(){
  inSpace();
  const link=typeof ExplorerURL!=='undefined'&&ExplorerURL.launch;
  if(link?.kind==='skyfrom')ExplorerURL.hold(open(link.name,{az:link.az,alt:link.alt,fov:link.fov,stand:link.stand,ground:link.ground,at:link.at}))
 }
 if(typeof FlightDirector!=='undefined'){
  const check=FlightDirector.validate;
  FlightDirector.validate=f=>Array.isArray(f.shots)&&f.shots.some(s=>s?.type==='sky')?
   check({...f,shots:f.shots.map(s=>validShot(s)?{type:'auto',caption:s.caption}:s)}):check(f)
 }
 if(typeof document!=='undefined'&&document.addEventListener)document.readyState==='loading'?document.addEventListener('DOMContentLoaded',launch):launch();
 return {open,close:()=>dialog?.close(),get isOpen(){return !!dialog?.open},get state(){return S},
  // pure functions, for tests
  validShot,has,shotAt,canShot,defaultShot,filmReady,isSettled,render,provenance,cardFacts,
  basis,toWorld,toLocal,moved,angle,luminosity,flux,bolometric,litFraction,horizon,view,altaz,field,solar,exoScene,solScene,place,resolveSol,factRows,STANDS,SUN_MV,SUN_MBOL}
})();
