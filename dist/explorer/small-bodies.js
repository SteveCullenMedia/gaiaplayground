'use strict';
// Asteroids, comets and minor moons for Sol (task 066, sessions/066.md). Data: sol/small-bodies.json, loaded only when
// the layer is switched on or one of these bodies is asked for.
// Observed / measured: orbit elements, H, sizes and albedos (NASA/JPL Small-Body Database), moon radii and albedos
// (NSSDCA fact sheets), spacecraft maps of Ceres, Vesta and Bennu (sol-maps.js), IAU spin poles (pck00011.tpc) and
// Bennu's from the OSIRIS-REx kernel bennu_v17.tpc.
// Derived: positions. Asteroids and comets follow two-body paths about the Sun from the elements' epoch, so they drift
// from the truth away from it; moons follow mean ellipses fitted to JPL Horizons. Never an ephemeris.
// Illustration: point colours and sizes, comet tails, every surface without a map, the ellipsoid shapes.
// Coordinates are Sol's: ecliptic J2000, plane [x, -y, z]. Sol (sol.js) calls in here for any body with `small`.
const SmallBodies=window.SmallBodies=(()=>{
 const DATA='/explorer/sol/small-bodies.json',AU=149597870.7,EARTH_KM=6378.137,D=Math.PI/180,tau=Math.PI*2,K=.01720209895;
 const J2000=Date.UTC(2000,0,1,12),TT=69.184/86400,OB=23.4392911*D;
 const SBDB='https://ssd-api.jpl.nasa.gov/doc/sbdb_query.html',HORIZONS='https://ssd.jpl.nasa.gov/horizons/';
 const PCK='https://naif.jpl.nasa.gov/pub/naif/generic_kernels/pck/pck00011.tpc';
 const BENNU_PCK='https://naif.jpl.nasa.gov/pub/naif/pds/pds4/orex/orex_spice/spice_kernels/pck/bennu_v17.tpc';
 // Colours mark the group, not the surface.
 const GROUPS=[['mb','Main belt','#bfae8c'],['tj','Trojans','#8fc9a6'],['ne','Near-Earth','#ff9d7e'],['mc','Mars-crossers','#d9a36b'],
  ['ce','Centaurs','#b9a0ff'],['tn','Beyond Neptune','#84ace6'],['cm','Comets','#8ff0ff'],['mn','Small moons','#e2e9f4']];
 const COLOR=Object.fromEntries(GROUPS.map(g=>[g[0],g[2]]));
 const ONE={mb:'Main-belt asteroid',tj:'Jupiter trojan',ne:'Near-Earth asteroid',mc:'Mars-crossing asteroid',ce:'Centaur',tn:'Trans-Neptunian object'};
 const COMET={JFc:'Jupiter-family comet',JFC:'Jupiter-family comet',HTC:'Halley-type comet',ETc:'Encke-type comet',CTc:'Chiron-type comet',PAR:'Comet on a parabolic path',HYP:'Comet on a hyperbolic path',COM:'Long-period comet'};
 const PARENT={mars:'Mars',jupiter:'Jupiter',saturn:'Saturn',uranus:'Uranus',neptune:'Neptune',pluto:'Pluto'};
 // Spacecraft-visited bodies with a shape to draw. radii: km, semi-axes. pole: [RA, Dec, W0, W per day], degrees.
 const SHAPE={
  '1':{map:'ceres',radii:[487.3,487.3,446],pole:[291.418,66.764,170.65,952.1532],from:'IAU (pck00011)',url:PCK,mission:'Dawn (NASA), in orbit 2015-2018'},
  '4':{map:'vesta',radii:[289,280,229],pole:[309.031,42.235,285.39,1617.3329428],from:'IAU (pck00011)',url:PCK,mission:'Dawn (NASA), in orbit 2011-2012'},
  '101955':{map:'bennu',radii:[.283065,.271215,.24972],pole:[85.45864,-60.36468,150.48977,2011.143058731885],from:'OSIRIS-REx kernel bennu_v17',url:BENNU_PCK,mission:'OSIRIS-REx (NASA), sample returned 2023'},
  '433':{map:null,radii:[17,5.5,5.5],pole:[11.35,17.22,326.07,1639.38864745],from:'IAU (pck00011)',url:PCK,mission:'NEAR Shoemaker (NASA), landed 2001'}
 };
 const FAMOUS=['1','4','2','433','101955','2060','136199','136472','1P','2P','67P','2023 A3','2025 N1'];
 const APOPHIS='https://science.nasa.gov/solar-system/asteroids/apophis/';
 const params=new URLSearchParams(typeof location!=='undefined'?location.search:'');
 let saved={};try{saved=JSON.parse(localStorage.getItem('gaia.smallbodies'))||{}}catch{}
 let on=params.get('small')==='1'||!!saved.on;
 const off=new Set(Array.isArray(saved.off)?saved.off:[]);
 const keep=()=>{try{localStorage.setItem('gaia.smallbodies',JSON.stringify({on,off:[...off]}))}catch{}};
 let data=null,loading=null,failed=false,list=[],byId=new Map(),byName=new Map(),onChange=null,sol=false;
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 const clamp=(x,a,b)=>x<a?a:x>b?b:x;
 // Days since J2000 (TDB to about a minute) from Sol's day offset.
 const since=days=>(Sol.epoch+days*864e5-J2000)/864e5+TT;
 const dayText=jd=>new Date(J2000+(jd-2451545)*864e5).toISOString().slice(0,10);
 // ---- Kepler --------------------------------------------------------------------------------------------------
 function eccentric(e,M){
  M%=tau;if(M>Math.PI)M-=tau;else if(M<-Math.PI)M+=tau;
  let E=e<.8?M+e*Math.sin(M):M<0?-Math.PI:Math.PI;
  for(let k=0;k<40;k++){const d=(E-e*Math.sin(E)-M)/(1-e*Math.cos(E));E-=d;if(Math.abs(d)<1e-9)break}
  return E
 }
 function hyperbolic(e,M){
  let H=Math.asinh(M/e);
  for(let k=0;k<60;k++){const d=(e*Math.sinh(H)-H-M)/(e*Math.cosh(H)-1);H-=d;if(Math.abs(d)<1e-10)break}
  return H
 }
 // In-plane [x, y] (x toward periapsis), dt days after periapsis, periapsis distance q.
 function conic(e,q,dt){
  if(Math.abs(e-1)<1e-8){const W=1.5*K*Math.sqrt(1/(2*q*q*q))*dt,y=Math.cbrt(W+Math.sqrt(W*W+1)),s=y-1/y;return [q*(1-s*s),2*q*s]}
  const a=q/(1-e),n=K/Math.sqrt(Math.abs(a)**3);
  if(e<1){const E=eccentric(e,n*dt);return [a*(Math.cos(E)-e),a*Math.sqrt(1-e*e)*Math.sin(E)]}
  const H=hyperbolic(e,n*dt);return [a*(Math.cosh(H)-e),-a*Math.sqrt(e*e-1)*Math.sinh(H)]
 }
 // Unit vectors toward periapsis (P) and 90 degrees on (Q), ecliptic J2000.
 function basis(i,om,w){
  i*=D;om*=D;w*=D;const co=Math.cos(om),so=Math.sin(om),cw=Math.cos(w),sw=Math.sin(w),ci=Math.cos(i),si=Math.sin(i);
  return [[co*cw-so*sw*ci,so*cw+co*sw*ci,sw*si],[-co*sw-so*cw*ci,-so*sw+co*cw*ci,cw*si]]
 }
 // ---- Data ----------------------------------------------------------------------------------------------------
 function load(){
  if(loading)return loading;
  failed=false;
  return loading=fetch(DATA).then(r=>{if(!r.ok)throw Error(r.status);return r.json()}).then(j=>{index(j);note();onChange?.('data');return true})
   .catch(e=>{console.warn('Small bodies did not load',e);loading=null;failed=true;note();onChange?.('failed');return false})
 }
 function index(j){
  data=j;list=[];byId=new Map();byName=new Map();
  const add=o=>{list.push(o);byId.set(o.id,o);byName.set(o.name.toLowerCase(),o);for(const a of o.alias)if(!byName.has(a))byName.set(a,o)};
  for(const r of j.asteroids){
   const [pdes,label,group,H,epoch,a,e,i,om,w,ma,diam,albedo,rot,extent]=r,name=(label&&/^\d+$/.test(pdes)?pdes+' '+label:label||pdes),[P,Q]=basis(i,om,w),n=K/a**1.5;
   add(body({kind:'asteroid',pdes,name,group,H,epoch,a,e,i,om,w,diam,albedo,rot,extent,P,Q,n,M0:ma*D,t0:epoch-2451545,period:tau/n,
    alias:[label.toLowerCase(),pdes.toLowerCase()].filter(Boolean)},diam?diam/2:0))
  }
  for(const [pdes,label,cls,epoch,e,q,i,om,w,tp] of j.comets){
   const [P,Q]=basis(i,om,w),a=Math.abs(1-e)>1e-8?q/Math.abs(1-e):q*100;
   const alias=[pdes.toLowerCase()],paren=label.match(/\(([^)]+)\)/),slash=label.match(/^\d+P\/(.+)$/);
   if(slash)alias.push(slash[1].toLowerCase());if(paren)alias.push(paren[1].toLowerCase());
   add(body({kind:'comet',pdes,name:label,group:'cm',cls,epoch,e,q,a,i,om,w,tp,P,Q,period:e<1?tau*Math.sqrt(a*a*a)/K:0,alias},0))
  }
  for(const m of j.moons||[]){
   const size=m.radii.split('×').map(Number),km=Math.cbrt(size.length===3?size[0]*size[1]*size[2]:size[0]**3);
   add(body({kind:'moon',pdes:m.id,name:m.name,group:'mn',parent:m.parent,el:m.el,err:m.err,radii:m.radii,albedo:m.albedo,sheet:m.sheet,jpl:m.jpl,
    a:m.el[0],e:Math.hypot(m.el[1],m.el[2]),period:tau/Math.abs(m.el[6]),alias:[m.id]},km))
  }
 }
 // The shape observatory.js expects of a Sol body.
 function body(o,km){
  const e=o.e||0;
  return Object.assign(o,{id:'sb:'+(o.kind==='moon'?'moon:':'')+o.pdes,sol:true,small:true,moon:false,approx:true,radius:km/AU,r:km/EARTH_KM,km,ecc:e<1?e:0,mass:0})
 }
 const is=name=>{const n=String(name??'').toLowerCase().trim();return byName.has(n)};
 const find=name=>byName.get(String(name??'').toLowerCase().trim())||null;
 // ---- Position ------------------------------------------------------------------------------------------------
 function moonAt(o,t){
  const [a,h,k,p,q,L0,n,wd,Od,ra,dec]=o.el,dt=t-((data.moonEpoch||2451545)-2451545),e=Math.hypot(h,k),w=Math.atan2(h,k)+wd*dt,i=Math.hypot(p,q),O=Math.atan2(p,q)+Od*dt;
  const E=eccentric(e,L0+(n*dt)%tau-w),r=a*(1-e*Math.cos(E)),v=Math.atan2(Math.sqrt(1-e*e)*Math.sin(E),Math.cos(E)-e),u=v+w-O;
  const x=r*(Math.cos(O)*Math.cos(u)-Math.sin(O)*Math.sin(u)*Math.cos(i)),y=r*(Math.sin(O)*Math.cos(u)+Math.cos(O)*Math.sin(u)*Math.cos(i)),z=r*Math.sin(u)*Math.sin(i);
  // ra, dec here are the reference plane's pole in ecliptic coordinates (longitude, latitude, radians).
  const N=[Math.cos(dec)*Math.cos(ra),Math.cos(dec)*Math.sin(ra),Math.sin(dec)],Q=[-Math.sin(ra),Math.cos(ra),0],R=cross(N,Q);
  return [x*Q[0]+y*R[0]+z*N[0],x*Q[1]+y*R[1]+z*N[1],x*Q[2]+y*R[2]+z*N[2]]
 }
 // What the moon goes around: the planet, or for Nix and Hydra the Pluto-Charon barycentre (Charon 1.586e21 of
 // 14.616e21 kg, NASA Pluto Fact Sheet).
 function centre(o,days){
  const p=Sol.helio(o.parent,days);if(o.parent!=='pluto')return p;
  const c=Sol.helio('charon',days);return p.map((v,k)=>v+(c[k]-v)*.1085)
 }
 // Heliocentric ecliptic J2000, AU.
 function helio(id,days){
  const o=typeof id==='string'?byId.get(id):id;
  if(!o)return [0,0,0];
  const t=since(days);
  if(o.kind==='moon'){const c=centre(o,days),m=moonAt(o,t);return [c[0]+m[0],c[1]+m[1],c[2]+m[2]]}
  let x,y;
  if(o.kind==='asteroid'){const E=eccentric(o.e,o.M0+o.n*(t-o.t0));x=o.a*(Math.cos(E)-o.e);y=o.a*Math.sqrt(1-o.e*o.e)*Math.sin(E)}
  else [x,y]=conic(o.e,o.q,t-(o.tp-2451545));
  const {P,Q}=o;return [x*P[0]+y*Q[0],x*P[1]+y*Q[1],x*P[2]+y*Q[2]]
 }
 // The orbit for Sol.path, in plane coordinates: the whole ellipse, or the arc within about 150 AU of an open one.
 // Points crowd near periapsis, where an elongated orbit turns fastest, and toward the body itself, so that the line
 // still runs through it at any zoom (a chord of a 360-point ellipse passes thousands of km from an asteroid).
 function around(base,at,step){
  const u=[...base,at];for(let k=1;k<=20;k++){const d=step*.5**k;u.push(at-d,at+d)}
  return u.sort((a,b)=>a-b)
 }
 function orbit(o,days){
  const out=[],t=since(days),steps=n=>Array.from({length:n+1},(_,j)=>2*j/n-1);
  if(o.kind==='moon'){
   const c=centre(o,days);
   for(const dt of around(steps(180).map(u=>u*o.period/2),0,o.period/180)){const m=moonAt(o,t+dt);out.push([c[0]+m[0],-(c[1]+m[1]),c[2]+m[2]])}
   return out
  }
  const {P,Q,e}=o,q=o.kind==='comet'?o.q:o.a*(1-o.e),N=360;
  const put=(x,y)=>out.push([x*P[0]+y*Q[0],-(x*P[1]+y*Q[1]),x*P[2]+y*Q[2]]);
  const since0=o.kind==='comet'?t-(o.tp-2451545):null;
  if(e<.98){
   const a=q/(1-e),b=a*Math.sqrt(1-e*e),now=eccentric(e,o.kind==='comet'?K/Math.sqrt(a*a*a)*since0:o.M0+o.n*(t-o.t0));
   for(const E of around(steps(N).map(u=>Math.PI*(e>.6?u*Math.abs(u):u)),now,tau/N))put(a*(Math.cos(E)-e),b*Math.sin(E))
  }else{
   // True anomaly: r = p / (1 + e cos v), out to 150 AU or the far end of the ellipse.
   const p=q*(1+e),far=e<1?Math.min(150,q*(1+e)/(1-e)):150,edge=Math.acos(clamp((p/far-1)/e,-1,1));
   const [x0,y0]=conic(e,q,since0),now=Math.atan2(y0,x0),base=steps(N).map(u=>edge*u);
   for(const v of Math.abs(now)<edge?around(base,now,2*edge/N):base){const r=p/(1+e*Math.cos(v));put(r*Math.cos(v),r*Math.sin(v))}
  }
  return out
 }
 // ---- The field of points -------------------------------------------------------------------------------------
 // Positions are worked out once per time, not per frame: turning or zooming reuses them.
 let pos=null,posAt=null,posStamp='',drawn=[],drawnCount=0,stats={points:0,ms:0};
 function positions(days,span){
  const stamp=list.length+':'+[...off].join();
  if(pos&&posStamp===stamp&&Math.abs(days-posAt)<=span)return pos;
  if(!pos||pos.length!==3*list.length)pos=new Float32Array(3*list.length);
  for(let j=0;j<list.length;j++){
   const o=list[j];if(o.kind==='moon'||off.has(o.group))continue;
   const h=helio(o,days);pos[3*j]=h[0];pos[3*j+1]=-h[1];pos[3*j+2]=h[2]
  }
  posAt=days;posStamp=stamp;return pos
 }
 const dotSize=o=>o.kind==='comet'?2.4:o.kind==='moon'?2.6:clamp(3.4-(o.H-3)*.2,1.25,3.4);
 // Anti-sunward tail for a comet inside 2.5 AU: an illustration of where one would point, not a measured tail.
 function tail(c,x,y,sx,sy,hx,hy,hz){
  const r=Math.hypot(hx,hy,hz);if(!(r<2.5))return;
  const dx=x-sx,dy=y-sy,l=Math.hypot(dx,dy);if(l<1)return;
  const len=8+22*(1-r/2.5),ex=x+dx/l*len,ey=y+dy/l*len,g=c.createLinearGradient(x,y,ex,ey);
  g.addColorStop(0,'#bff6ffaa');g.addColorStop(1,'#bff6ff00');
  c.strokeStyle=g;c.lineWidth=2;c.beginPath();c.moveTo(x,y);c.lineTo(ex,ey);c.stroke()
 }
 // c: Systems' canvas. v: {xy, center, s, rotation, tilt, w, h, days, labels, selected, moving}. Under the bodies.
 function field(c,v){
  drawnCount=0;
  if(!on||!data)return 0;
  const t0=performance.now(),{center,s,rotation,tilt,w,h,days,selected}=v,[ox,oy]=v.xy(center),[sx,sy]=v.xy([0,0]);
  const cs=Math.cos(rotation),sn=Math.sin(rotation),ct=Math.cos(tilt),st=Math.sin(tilt),cx=center[0],cy=center[1],cz=center[2]||0;
  // Near-Earth objects and comets move fastest, about 0.05 AU a day at worst: stale by half a pixel at most.
  const p=positions(days,.5/(.05*s));
  if(drawn.length<list.length)drawn=new Array(list.length);
  const zoomed=clamp(Math.log10(s/12)*.35+1,1,1.7);
  c.save();
  const labels=[];
  for(const [group,,color] of GROUPS){
   if(off.has(group)||group==='mn')continue;
   c.fillStyle=color;c.globalAlpha=group==='cm'?.95:clamp(.55+.16*Math.log10(s/9),.5,.9);
   for(let j=0;j<list.length;j++){
    const o=list[j];if(o.group!==group)continue;
    const x=p[3*j]-cx,y=p[3*j+1]-cy,e=p[3*j+2]-cz,z=x*sn+y*cs,X=ox+s*(x*cs-y*sn),Y=oy+s*(z*ct-e*st);
    if(X<-30||Y<-30||X>w+30||Y>h+30||o===selected)continue;
    const d=dotSize(o)*zoomed;
    c.fillRect(X-d/2,Y-d/2,d,d);drawn[drawnCount++]={o,x:X,y:Y};
    if(group==='cm'&&s>25){tail(c,X,Y,sx,sy,p[3*j],p[3*j+1],p[3*j+2]);c.fillStyle=color;c.globalAlpha=.95}
    if(FAMOUS.includes(o.pdes))labels.push([o,X,Y])
   }
  }
  // Small moons: only once their planet is large enough on screen to tell them from it.
  if(!off.has('mn'))for(const o of list){
   if(o.kind!=='moon'||o===selected)continue;
   const parent=Sol.position({id:o.parent},days),m=moonAt(o,since(days));
   if(Math.hypot(...m)*s<22)continue;
   const q=Sol.position(o,days),x=q[0]-cx,y=q[1]-cy,e=q[2]-cz,z=x*sn+y*cs,X=ox+s*(x*cs-y*sn),Y=oy+s*(z*ct-e*st);
   if(parent&&X>-30&&Y>-30&&X<w+30&&Y<h+30){c.fillStyle=COLOR.mn;c.globalAlpha=.9;c.beginPath();c.arc(X,Y,1.8,0,tau);c.fill();drawn[drawnCount++]={o,x:X,y:Y};labels.push([o,X,Y])}
  }
  if(v.labels&&s>25){
   c.globalAlpha=.85;c.fillStyle='#b9c9dc';c.font='500 11px Inter, system-ui';c.textAlign='left';
   const used=[];
   for(const [o,X,Y] of labels){
    const t=o.kind==='comet'?o.name.replace(/^\d+P\//,'').replace(/ \(.*$/,''):o.name.replace(/^\d+ /,''),wide=t.length*6+8;
    if(X<0||Y<60||X>w-wide||Y>h-60||used.some(([a,b,l])=>Math.abs(b-Y)<13&&a<X+wide&&X<a+l))continue;
    c.fillText(t,X+5,Y-4);used.push([X,Y,wide])
   }
  }
  c.restore();
  stats={points:drawnCount,ms:performance.now()-t0};return drawnCount
 }
 // Nearest drawn point within a fingertip, brightest first on a tie.
 function pick(x,y,reach=14){
  let best=null,at=reach;
  for(let i=0;i<drawnCount;i++){const q=drawn[i],d=Math.hypot(q.x-x,q.y-y)+(q.o.H||0)*.05;if(d<at){at=d;best=q.o}}
  return best
 }
 // The same field in the Space view (sol-space.js): points only, no selection there.
 function space(c,v){
  if(!on||!sol&&!data){if(on)load();return}
  if(!data)return;
  const {eye,f,r,u,scale,w,h,ms,cx=w/2,cy=h/2}=v,days=(ms-Sol.epoch)/864e5,p=positions(days,.02);
  c.save();
  for(const [group,,color] of GROUPS){
   if(off.has(group)||group==='mn')continue;
   c.fillStyle=color;c.globalAlpha=.7;
   for(let j=0;j<list.length;j++){
    const o=list[j];if(o.group!==group)continue;
    // Local frame: x, ecliptic north, ecliptic y.
    const a=p[3*j]-eye[0],b=p[3*j+2]-eye[1],z=-p[3*j+1]-eye[2],depth=a*f[0]+b*f[1]+z*f[2];
    if(depth<=.02)continue;
    const X=cx+(a*r[0]+b*r[1]+z*r[2])*scale/depth,Y=cy-(a*u[0]+b*u[1]+z*u[2])*scale/depth;
    if(X<0||Y<0||X>w||Y>h)continue;
    const d=dotSize(o);c.fillRect(X-d/2,Y-d/2,d,d)
   }
  }
  // The Space HUD speaks only of the planets: say what these points are.
  c.globalAlpha=.8;c.fillStyle='#8fa3bd';c.font='500 11px Inter, system-ui';c.textAlign='right';
  c.fillText('Small bodies: approximate positions (two-body)',w-12,v.top??145);
  c.restore()
 }
 // ---- One body close up: a triaxial ellipsoid, ray cast, with its map where a spacecraft made one --------------
 const textures=new Map(),frames=new Map();
 function texture(shape){
  const id=shape.map;if(!id||typeof SolMaps==='undefined')return null;
  let t=textures.get(id);
  if(!t){
   textures.set(id,t={w:0});
   SolMaps.ready().then(()=>SolMaps.get(id,1024,{copy:1})).then(img=>{
    if(!img){textures.delete(id);return}
    const cv=document.createElement('canvas'),w=Math.min(1024,img.width),h=w/2;cv.width=w;cv.height=h;
    const g=cv.getContext('2d',{willReadFrequently:true});g.drawImage(img,0,0,w,h);
    const px=g.getImageData(0,0,w,h).data,grey=new Uint8Array(w*h);for(let i=0;i<grey.length;i++)grey[i]=px[4*i];
    Object.assign(t,{w,h,grey});SolMaps.settle?.(id,'color');frames.clear();onChange?.('map')
   }).catch(()=>textures.delete(id))
  }
  return t.w?t:null
 }
 const mapped=o=>!!textures.get(SHAPE[o.pdes]?.map)?.w;
 // Body axes in ecliptic coordinates: prime meridian M, 90 east E, pole N.
 function axes(o,t){
  const s=SHAPE[o.pdes];
  if(!s)return [[1,0,0],[0,1,0],[0,0,1]];
  const [ra,dec,w0,w1]=s.pole.map((v,k)=>k<2?v*D:v),W=((w0+w1*t)%360)*D,cd=Math.cos(dec);
  const pole=[cd*Math.cos(ra),cd*Math.sin(ra),Math.sin(dec)],Q=[-Math.sin(ra),Math.cos(ra),0],NQ=cross(pole,Q);
  const M=Q.map((q,k)=>q*Math.cos(W)+NQ[k]*Math.sin(W)),ecl=v=>[v[0],v[1]*Math.cos(OB)+v[2]*Math.sin(OB),v[2]*Math.cos(OB)-v[1]*Math.sin(OB)];
  return [ecl(M),ecl(cross(pole,M)),ecl(pole)]
 }
 const hash=(i,j,k)=>{let t=Math.imul(i,1274126177)^Math.imul(j,73428767)^Math.imul(k,912367);t=Math.imul(t^(t>>>16),0x45d9f3b);return ((t^(t>>>15))>>>0)/4294967296};
 function noise(x,y,z){
  const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z),u=x-i,v=y-j,w=z-k,a=u*u*(3-2*u),b=v*v*(3-2*v),g=w*w*(3-2*w);
  const l=(p,q,r)=>hash(i+p,j+q,k+r),x0=(l(0,0,0)*(1-a)+l(1,0,0)*a)*(1-b)+(l(0,1,0)*(1-a)+l(1,1,0)*a)*b,x1=(l(0,0,1)*(1-a)+l(1,0,1)*a)*(1-b)+(l(0,1,1)*(1-a)+l(1,1,1)*a)*b;
  return x0*(1-g)+x1*g
 }
 // Ray cast into a square canvas. cam: {R, Dn, V} from Sol.camera; L: unit vector to the Sun.
 function render(o,S,cam,L,t,tex){
  const s=SHAPE[o.pdes],r=s?s.radii:[o.km,o.km,o.km],big=Math.max(...r),[M,E,N]=axes(o,t),into=v=>[dot(v,M),dot(v,E),dot(v,N)];
  const R=into(cam.R),Dn=into(cam.Dn),V=into(cam.V),S0=into(L),sc=r.map(v=>big/v),cv=document.createElement('canvas');cv.width=cv.height=S;
  const g=cv.getContext('2d'),img=g.createImageData(S,S),px=img.data,seed=o.pdes.length*7+(o.H|0);
  const vx=V[0]*sc[0],vy=V[1]*sc[1],vz=V[2]*sc[2],A=vx*vx+vy*vy+vz*vz;
  for(let j=0;j<S;j++){
   const dy=(j+.5)/S*2-1;
   for(let i=0;i<S;i++){
    const dx=(i+.5)/S*2-1,ox=(dx*R[0]+dy*Dn[0])*sc[0],oy=(dx*R[1]+dy*Dn[1])*sc[1],oz=(dx*R[2]+dy*Dn[2])*sc[2];
    const B=ox*vx+oy*vy+oz*vz,C=ox*ox+oy*oy+oz*oz-1,disc=B*B-A*C;
    if(disc<0)continue;
    const k=(-B+Math.sqrt(disc))/A,hx=dx*R[0]+dy*Dn[0]+k*V[0],hy=dx*R[1]+dy*Dn[1]+k*V[1],hz=dx*R[2]+dy*Dn[2]+k*V[2];
    let nx=hx*sc[0]*sc[0],ny=hy*sc[1]*sc[1],nz=hz*sc[2]*sc[2];const nl=Math.hypot(nx,ny,nz);nx/=nl;ny/=nl;nz/=nl;
    const mu0=nx*S0[0]+ny*S0[1]+nz*S0[2],mu=Math.max(1e-3,nx*V[0]+ny*V[1]+nz*V[2]),len=Math.hypot(hx,hy,hz)||1;
    let tone;
    if(tex){
     const lon=Math.atan2(hy,hx),lat=Math.asin(clamp(hz/len,-1,1)),u=((lon/tau+.5)*tex.w)|0,q=clamp(((.5-lat/Math.PI)*tex.h)|0,0,tex.h-1);
     tone=tex.grey[q*tex.w+Math.min(tex.w-1,u)]/255*1.25
    }else{
     // Illustration: mottled grey rock, the same from any distance.
     const ux=hx/len,uy=hy/len,uz=hz/len;
     tone=.5+.34*noise(ux*3+seed,uy*3,uz*3)+.22*noise(ux*9,uy*9+seed,uz*9)+.12*noise(ux*27,uy*27,uz*27+seed)
    }
    // Lommel-Seeliger, the airless rule Sol's moons use.
    const light=mu0>0?2*mu0/(mu0+mu):0,v=255*clamp(tone*(.03+.97*light),0,1),q=4*(j*S+i);
    px[q]=v;px[q+1]=v*(tex?1:.96);px[q+2]=v*(tex?1:.91);px[q+3]=255
   }
  }
  g.putImageData(img,0,0);return cv
 }
 // Sol.draw for a small body. r is the radius on screen of its longest semi-axis (or of the marker).
 function draw(c,p,x,y,r,view,days){
  if(!(r>0))return;
  const h=helio(p,days),sun=Math.hypot(...h)||1,L=h.map(v=>-v/sun);
  if(r<3||p.kind==='comet'){
   if(p.kind==='comet'){
    // Coma and a dot: the nucleus size is not known here, so no surface is invented for it.
    const size=Math.max(10,Math.min(60,r*3)),g=c.createRadialGradient(x,y,0,x,y,size);
    g.addColorStop(0,'#d8fbffee');g.addColorStop(.25,'#9fe9ff66');g.addColorStop(1,'#9fe9ff00');
    c.fillStyle=g;c.beginPath();c.arc(x,y,size,0,tau);c.fill();return
   }
   c.fillStyle=COLOR[p.group];c.beginPath();c.arc(x,y,Math.max(1.6,r),0,tau);c.fill();return
  }
  const cam=Sol.camera(view),dpr=Math.min(2,c.getTransform?.().a||1),S=Math.max(8,Math.min(420,Math.ceil(2*r*dpr))),t=since(days);
  const s=SHAPE[p.pdes],tex=s?texture(s):null;
  if(c.canvas&&(x+r<0||y+r<0||x-r>c.canvas.width||y-r>c.canvas.height))return;
  const turn=s?((s.pole[3]*t)%360).toFixed(1):'',key=[p.id,S,cam.R,cam.V,L].flat().map(v=>typeof v==='number'?v.toFixed(3):v).join()+turn+!!tex;
  let cv=frames.get(p.id);
  if(!cv||cv.key!==key){cv=render(p,S,cam,L,t,tex);cv.key=key;frames.set(p.id,cv);if(frames.size>6)frames.delete(frames.keys().next().value)}
  c.drawImage(cv,x-r,y-r,2*r,2*r)
 }
 // ---- Card ----------------------------------------------------------------------------------------------------
 const nice=(v,d=4)=>Number(v.toPrecision(d)).toLocaleString('en-US',{maximumSignificantDigits:d});
 const kindOf=p=>p.kind==='moon'?'Small moon of '+PARENT[p.parent]:p.kind==='comet'?(p.e>1.5?'Interstellar comet (hyperbolic path)':COMET[p.cls]||'Comet'):ONE[p.group];
 function facts(p,days){
  const rows=[['Kind',kindOf(p)]],now=helio(p,days),s=SHAPE[p.pdes];
  if(p.kind==='moon'){
   const km=p.radii.split('×').length>1;
   rows.push([km?'Radii':'Radius',p.radii+' km'],['Visual geometric albedo',p.albedo],['Orbits',PARENT[p.parent]+(p.parent==='pluto'?' and Charon':'')],
    ['Orbital period',nice(p.period,5)+' days'+(p.el[6]<0?' · retrograde':'')],['Semimajor axis',nice(p.a*AU,5)+' km (fit)'],['Eccentricity',nice(p.e,2)+' (fit)'],['Position','Fit, within '+p.err+'°']);
   return rows
  }
  if(p.kind==='asteroid'){
   rows.push(['Diameter',p.diam?nice(p.diam,4)+' km':'Unknown']);
   if(!p.diam&&Number.isFinite(p.H))rows.push(['If albedo 0.05–0.25',nice(1329/Math.sqrt(.25)*10**(-p.H/5),2)+'–'+nice(1329/Math.sqrt(.05)*10**(-p.H/5),2)+' km (estimate)']);
   if(p.extent)rows.push(['Dimensions',p.extent.replace(/ ?x ?/g,' × ')+' km']);
   rows.push(['Geometric albedo',p.albedo!=null?String(p.albedo):'Unknown'],['Absolute magnitude H',p.H!=null?String(p.H):'Unknown'],['Rotation period',p.rot?nice(p.rot,5)+' h':'Unknown'],
    ['Semimajor axis',nice(p.a,5)+' AU'],['Eccentricity',nice(p.e,3)],['Inclination',nice(p.i,4)+'° to the ecliptic'],['Orbital period',p.period<3653?nice(p.period,4)+' days':nice(p.period/365.25,4)+' years (derived)'])
  }else{
   rows.push(['Nucleus size','Unknown here'],['Perihelion distance',nice(p.q,4)+' AU'],['Perihelion date',dayText(p.tp)],['Eccentricity',nice(p.e,5)],['Inclination',nice(p.i,4)+'° to the ecliptic'],
    ['Orbital period',p.e<1?nice(p.period/365.25,4)+' years (derived)':'Not bound to the Sun'])
  }
  rows.push(['Distance from the Sun',nice(Math.hypot(...now),4)+' AU (derived)'],['Elements epoch',dayText(p.epoch)]);
  const years=(since(days)-(p.epoch-2451545))/365.25,check=data.check?.[p.pdes];
  rows.push(['Position','Two-body, '+(Math.abs(years)<1?'under a year':Math.round(Math.abs(years))+' years')+' from epoch']);
  if(check?.length)rows.push(['Against JPL Horizons','within '+Math.max(...check.map(q=>q[1])).toFixed(1)+'° ('+check[0][0].slice(0,4)+'–'+check.at(-1)[0].slice(0,4)+')']);
  if(s)rows.push(['Visited by',s.mission.replace(/,.*$/,'')]);
  return rows
 }
 function caption(p){
  if(p.kind==='moon')return 'Measured: radii and albedo (NASA fact sheet). Position: a mean ellipse fitted to JPL Horizons over '+(data.moonSpan||'2016-2035')+', within '+p.err+'° of it as seen from '+PARENT[p.parent]+'; not an ephemeris. The surface is a procedural illustration: no map is packed for this moon.';
  const years=Math.abs(since(0)-(p.epoch-2451545))/365.25,s=SHAPE[p.pdes];
  let text='Measured: orbit elements'+(p.kind==='asteroid'?', H and, where given, size and albedo':'')+' (JPL Small-Body Database), for '+dayText(p.epoch)+'. Position: derived, a two-body path around the Sun from that date; planets and, for comets, outgassing are left out, so positions far from the epoch are approximate. ';
  if(!data.check?.[p.pdes])text+='In a sample checked against JPL Horizons over 2016–2031, two-body paths stayed within 2°; a body that passed close to a planet can be much further off. ';
  if(p.pdes==='99942')text+='Apophis passes close to Earth on 13 April 2029; this path ignores that encounter and is wrong afterwards. ';
  if(p.kind==='comet')return text+(years>10?'These elements are '+Math.round(years)+' years old. ':'')+'The glow and tail are illustrative: they mark a comet, not its brightness today.';
  if(s)return text+'Visited: '+s.mission+'. Shape: an ellipsoid with the measured axes, an approximation of the real shape. Spin: '+s.from+'. '+
   (s.map?(mapped(p)?'Surface: spacecraft map (grey); its brightness is set for display, not to the albedo. ':'Surface: the spacecraft map when you come close; an illustration until it loads. '):'Surface: procedural illustration; no global map is packed. ')+'Lighting follows the real Sun direction.';
  return text+'Surface, shape and point colour are illustrative.'
 }
 function sources(p){
  const look='https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html#/?sstr='+encodeURIComponent(p.pdes);
  if(p.kind==='moon')return [{label:'NASA satellite fact sheet',url:Sol.FACT+p.sheet+'.html'},{label:'Position fit: JPL Horizons vectors',url:HORIZONS}];
  const out=[{label:'JPL Small-Body Database: this object',url:look},{label:'Elements: JPL SBDB Query API, read '+data.retrieved,url:SBDB},{label:'Accuracy check: JPL Horizons',url:HORIZONS}];
  const s=SHAPE[p.pdes];
  if(s){
   out.push({label:'Shape and spin: '+s.from,url:s.url});
   const info=s.map&&typeof SolMaps!=='undefined'&&SolMaps.info?.(s.map,'color');
   if(info)out.push({label:'Map: '+info.credit,url:info.url})
  }
  if(p.pdes==='99942')out.push({label:'Apophis 2029: NASA',url:APOPHIS});
  return out
 }
 // ---- Panel ---------------------------------------------------------------------------------------------------
 const $=id=>typeof document!=='undefined'?document.getElementById(id):null;
 let choose=null;
 function note(){
  const el=$('smallNote');if(!el)return;
  el.textContent=failed?'The small-body list did not load. Check your connection and switch it on again.':!data?'Loading…':
   data.asteroids.length.toLocaleString('en-US')+' brightest asteroids, '+data.comets.length+' comets, '+(data.moons||[]).length+' small moons. Elements from JPL, read '+data.retrieved+'. Positions are approximate, most so far from each epoch. Colours mark the group; tails are illustrative.'
 }
 function search(q){
  q=q.toLowerCase().trim();if(!q||!data)return [];
  const starts=[],has=[];
  for(const o of list){
   const n=o.name.toLowerCase();
   if(o.alias.includes(q)||n===q)starts.unshift(o);else if(n.startsWith(q)||o.alias.some(a=>a.startsWith(q)))starts.push(o);else if(n.includes(q))has.push(o);
   if(starts.length>30)break
  }
  return [...starts,...has].slice(0,12)
 }
 function paintPanel(){
  const box=$('smallBox');if(!box)return;
  box.hidden=!sol;
  $('smallToggle').setAttribute('aria-pressed',String(on));$('smallPanel').hidden=!on;
  const groups=$('smallGroups');
  if(!groups.children.length)for(const [id,name,color] of GROUPS){
   const b=document.createElement('button');b.type='button';b.dataset.group=id;b.textContent=name;b.style.setProperty('--sb',color);
   b.onclick=()=>{off.has(id)?off.delete(id):off.add(id);keep();paintPanel();onChange?.('groups')};
   groups.append(b)
  }
  for(const b of groups.children)b.setAttribute('aria-pressed',String(!off.has(b.dataset.group)));
  note()
 }
 function set(v){on=!!v;keep();paintPanel();if(on)load();onChange?.('toggle')}
 function bind(){
  const toggle=$('smallToggle');if(!toggle)return;
  toggle.onclick=()=>set(!on);
  const input=$('smallQuery'),matches=$('smallMatches');
  const fill=()=>{
   matches.replaceChildren();matches.hidden=!input.value.trim();if(matches.hidden)return;
   if(!data){matches.textContent='Loading…';load().then(ok=>{if(ok)fill()});return}
   const found=search(input.value);
   if(!found.length)matches.textContent='No match among the listed bodies.';
   for(const o of found){
    const b=document.createElement('button');b.type='button';b.textContent=o.name+' · '+kindOf(o);
    b.onclick=()=>{input.value='';matches.hidden=true;choose?.(o)};matches.append(b)
   }
  };
  input.oninput=fill;
  input.onkeydown=e=>{if(e.key==='Enter'){const first=matches.querySelector('button');if(first){e.preventDefault();first.click()}}}
 }
 if(typeof document!=='undefined')bind();
 return {
  load,is,find,helio,orbit,field,pick,space,draw,mapped,facts,caption,sources,kindOf,search,conic,GROUPS,SHAPE,
  // Systems tells us which system is open, how to select a body and how to redraw.
  host(isSol,select,changed){sol=isSol;choose=select;onChange=changed;paintPanel();if(sol&&on)load()},
  // Select by name, loading the list first if need be.
  open(name,done){
   const hit=find(name);if(hit)return done(hit);
   if(data)return;
   load().then(ok=>{const o=ok&&find(name);if(o&&sol)done(o)})
  },
  show(){if(!on)set(true)},
  get on(){return on},set on(v){set(v)},get loaded(){return !!data},get count(){return list.length},get stats(){return stats}
 }
})();
