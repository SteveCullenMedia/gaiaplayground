'use strict';
// Milky Way context (task 067). Zooming out past the Space view opens a model of the Galaxy around the loaded Gaia
// sample, drawn to scale. The camera starts exactly where the Space camera is, so the Sun and the sample do not jump.
// Coordinates are those of the Space view: heliocentric Galactic pc (x to the Galactic centre, y to l = 90°, z north).

// MilkyModel begin
// Published numbers only (no figure or map is copied). Sources read 2026-12-26 from the authors' arXiv copies:
//   Reid et al. 2019, ApJ 885, 131, doi:10.3847/1538-4357/ab4a11 (arXiv:1910.03357): R0, Sun height, arm fits (Table 2).
//   Bland-Hawthorn & Gerhard 2016, ARA&A 54, 529, doi:10.1146/annurev-astro-081915-023441 (arXiv:1602.07702):
//   thin-disk scale length and height, box/peanut bulge and long bar.
// Units here are kpc and degrees. Scripts/galaxy-test.cjs checks the arm fits against the paper's arm tangencies.
const MilkyModel=(()=>{
 const R0=8.15,Zsun=.0055,rad=Math.PI/180;
 // [name, β of the parallax data from, to, kink β, R at kink, pitch below, pitch above, 1σ width at kink, tangency l or null]
 // β is Galactocentric azimuth: 0 toward the Sun, increasing with Galactic rotation.
 const arms=[
  ['3 kpc Arm',15,18,15,3.52,-4.2,-4.2,.18,337.0],
  ['Norma Arm',5,54,18,4.46,-1.0,19.5,.14,327.5],
  ['Scutum–Centaurus Arm',0,104,23,4.91,14.1,12.1,.23,306.1],
  ['Sagittarius–Carina Arm',2,97,24,6.04,17.1,1.0,.27,285.6],
  ['Local Arm',-8,34,9,8.26,11.4,11.4,.31,null],
  ['Perseus Arm',-23,115,40,8.87,10.3,8.7,.35,null],
  ['Outer Arm',-16,71,18,12.24,3.0,9.4,.65,null]
 ].map(([name,from,to,kink,rk,p1,p2,width,tangency])=>({name,from,to,kink,rk,p1,p2,width,tangency}));
 const radius=(a,b)=>a.rk*Math.exp(-(b-a.kink)*rad*Math.tan((b<=a.kink?a.p1:a.p2)*rad));
 // Gaussian width, growing with radius as the paper adopts (42 pc per kpc).
 const width=(a,R)=>Math.max(.05,a.width+.042*(R-a.rk));
 // Galactocentric (R, β) to heliocentric Galactic kpc.
 const place=(R,b)=>[R0-R*Math.cos(b*rad),R*Math.sin(b*rad),-Zsun];
 const armPoint=(a,b)=>place(radius(a,b),b);
 // Azimuth where the fitted spiral is tangent to the line of sight from the Sun (longitude quadrant 4).
 function tangent(a){
  let best=null;
  for(let b=-120;b<=a.from;b+=.1){
   const [x,y]=armPoint(a,b),l=(Math.atan2(y,x)/rad+360)%360;
   if(l>270&&radius(a,b)<R0&&(!best||l<best.l))best={l,b}
  }
  return best
 }
 for(const a of arms)a.reach=a.tangency==null?a.from:Math.min(a.from,tangent(a).b);
 return {R0,Zsun,arms,radius,width,place,armPoint,tangent,
  disk:{length:2.6,height:.3},
  bulge:{half:2,axisY:.5,axisZ:.26,angle:27},
  bar:{half:5,angle:30,height:.18}}
})();
// MilkyModel end

const MilkyWay=window.MilkyWay=(()=>{
 const M=MilkyModel,rad=Math.PI/180,LY=3.26156,GC=[M.R0*1000,0,-M.Zsun*1000];
 // The framed view aims a little toward the Sun's side, where the mapped arms are.
 const FOCUS=[GC[0]-2600,0,GC[2]];
 const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
 const clamp01=x=>x<0?0:x>1?1:x,smooth=x=>{x=clamp01(x);return x*x*(3-2*x)};
 const dot3=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const unit=a=>{const n=Math.hypot(...a)||1;return a.map(v=>v/n)};
 // ---- orientation (quaternion of the camera basis: columns right, up, -forward) ---------------------------
 const qmul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],
  a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
 const qinv=q=>[-q[0],-q[1],-q[2],q[3]];
 const qaxis=(v,a)=>{const s=Math.sin(a/2);return [v[0]*s,v[1]*s,v[2]*s,Math.cos(a/2)]};
 function qbasis(r,u,f){
  const m=[[r[0],u[0],-f[0]],[r[1],u[1],-f[1]],[r[2],u[2],-f[2]]],t=m[0][0]+m[1][1]+m[2][2];let q;
  if(t>0){const s=.5/Math.sqrt(t+1);q=[(m[2][1]-m[1][2])*s,(m[0][2]-m[2][0])*s,(m[1][0]-m[0][1])*s,.25/s]}
  else{
   const i=m[0][0]>m[1][1]?(m[0][0]>m[2][2]?0:2):(m[1][1]>m[2][2]?1:2),j=(i+1)%3,k=(i+2)%3,s=Math.sqrt(1+m[i][i]-m[j][j]-m[k][k])*2;
   q=[0,0,0,(m[k][j]-m[j][k])/s];q[i]=s/4;q[j]=(m[j][i]+m[i][j])/s;q[k]=(m[k][i]+m[i][k])/s
  }
  return unit4(q)
 }
 const unit4=q=>{const n=Math.hypot(...q)||1;return q.map(v=>v/n)};
 function slerp(a,b,t){
  let d=a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3];if(d<0){b=b.map(v=>-v);d=-d}
  if(d>.9995)return unit4(a.map((v,i)=>v+(b[i]-v)*t));
  const th=Math.acos(d),s=Math.sin(th),x=Math.sin((1-t)*th)/s,y=Math.sin(t*th)/s;
  return a.map((v,i)=>v*x+b[i]*y)
 }
 const axes=([x,y,z,w])=>({r:[1-2*(y*y+z*z),2*(x*y+z*w),2*(x*z-y*w)],u:[2*(x*y-z*w),1-2*(x*x+z*z),2*(y*z+x*w)],
  f:[-2*(x*z+y*w),-2*(y*z-x*w),-(1-2*(x*x+y*y))]});
 // Framing view: north of the disk, looking from the Sun's side toward the centre, so the Sun is at the bottom.
 const TILT=58*rad,qGalaxy=qbasis([0,-1,0],[Math.sin(TILT),0,Math.cos(TILT)],[Math.cos(TILT),0,-Math.sin(TILT)]);

 // ---- state ----------------------------------------------------------------------------------------------
 let open=false,root,canvas,c,card,raf=0,timer=0,flight=null,seen='',fadeTimer=0;
 let D0=157,D=157,qEntry=qGalaxy,qUser=[0,0,0,1],pivot0=[0,0,0],lens0=1;
 let cloud=null,sampled=null,framed=false;
 const narrow=()=>innerWidth<751||innerHeight<530;
 // Room taken by the card, so the framed Galaxy is centred in what is left.
 const room=()=>H>W?{x:0,y:0,w:W,h:H-250}:H<530?{x:W*.08,y:6,w:W*.6,h:H-130}:{x:Math.min(170,W*.14),y:20,w:W-360,h:H-150};
 const galaxyD=()=>{const a=room();return 15000*.92*Math.min(W,H)/(.5*Math.max(200,Math.min(a.w,a.h*1.35)))};
 const maxD=()=>galaxyD()*2.2;
 function view(at=D,user=qUser){
  const Dg=Math.max(galaxyD(),D0*2),t=clamp01(Math.log(at/D0)/Math.log(Dg/D0)),w=smooth((t-.12)/.8);
  const q=qmul(user,slerp(qEntry,qGalaxy,w)),{r,u,f}=axes(q),g=clamp01((at-D0)/(Dg-D0));
  const P=pivot0.map((v,i)=>v+(FOCUS[i]-v)*g),eye=P.map((v,i)=>v-f[i]*at),a=room();
  return {r,u,f,eye,P,D:at,t,w,q,cx:W/2+a.x*w,cy:H/2+a.y*w,s:Math.min(W,H)*.92*(lens0+(1-lens0)*w),
   model:smooth((Math.log10(at)-3)/1)}
 }
 function project(v,p){
  const x=p[0]-v.eye[0],y=p[1]-v.eye[1],z=p[2]-v.eye[2],d=v.f[0]*x+v.f[1]*y+v.f[2]*z;
  if(d<v.D*.04)return null;
  return [v.cx+(v.r[0]*x+v.r[1]*y+v.r[2]*z)*v.s/d,v.cy-(v.u[0]*x+v.u[1]*y+v.u[2]*z)*v.s/d,d]
 }

 // ---- the illustrated grain of the model (not stars) ------------------------------------------------------
 function makeCloud(){
  let seed=0x67a1a5;
  const rnd=()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
  const gauss=()=>Math.sqrt(-2*Math.log(1-rnd()))*Math.cos(2*Math.PI*rnd());
  const sets=[],set=(color,alpha,size,pts)=>sets.push({color,alpha,size,pts:new Float32Array(pts)});
  const at=(p,x,y,z)=>p.push(x*1000,y*1000,z*1000);
  const disk=[],disk2=[];
  for(let i=0;i<13000;i++){
   const R=-M.disk.length*Math.log((1-rnd())*(1-rnd())),b=rnd()*360;if(R>19)continue;
   const [x,y,z]=M.place(R,b);at(i%4?disk:disk2,x,y,z+(rnd()<.5?-1:1)*M.disk.height*.5*Math.log(1/(1-rnd())))
  }
  set('#8ea6d8',.3,1.2,disk);set('#c9d8ff',.55,1.7,disk2);
  const solid=[],faint=[],knot=[];
  for(const a of M.arms){
   for(let b=a.reach;b<a.to;b+=.18){
    const measured=b>=a.from;if(!measured&&rnd()<.55)continue;
    const R=M.radius(a,b),n=Math.max(1,Math.round(R/6));
    for(let j=0;j<n;j++){
     const [x,y,z]=M.place(R+gauss()*M.width(a,R),b+gauss()*.7);
     at(!measured?faint:rnd()<.08?knot:solid,x,y,z+gauss()*.07)
    }
   }
  }
  set('#a9c8ff',.55,1.35,solid);set('#a9c8ff',.28,1.2,faint);set('#eaf2ff',.85,2.1,knot);
  const bulge=[],bar=[];
  const turned=(p,angle,X,Y,Z)=>{
   // X runs along the major axis from the centre; positive X is the near end, toward positive longitude.
   const co=Math.cos(angle*rad),si=Math.sin(angle*rad);at(p,M.R0-X*co+Y*si,X*si+Y*co,Z-M.Zsun)
  };
  for(let i=0;i<3200;i++){const h=M.bulge.half*.45;turned(bulge,M.bulge.angle,gauss()*h,gauss()*h*M.bulge.axisY,gauss()*h*M.bulge.axisZ*1.4)}
  for(let i=0;i<2800;i++){const X=(rnd()*2-1)*M.bar.half,fade=1-Math.pow(X/M.bar.half,4);turned(bar,M.bar.angle,X,gauss()*.42*(.4+.6*fade),gauss()*M.bar.height)}
  set('#ffd29c',.36,1.5,bulge);set('#ffc48d',.42,1.35,bar);
  return sets
 }
 // ---- observed stars of the loaded sample, at their measured positions ------------------------------------
 function sample(){
  const pages=typeof live!=='undefined'?live.filter(p=>p.v&&p.s):[],total=pages.reduce((n,p)=>n+p.n,0);
  const key=[pages.length,total,year].join(':');
  if(sampled?.key===key)return sampled;
  const stride=Math.max(1,Math.floor(total/7000)),out=[],t=year*1.022712e-8;
  for(const p of pages)for(let i=0;i<p.n;i+=stride){
   const k=i*7,j=k*2,a=t*p.s[j+13];
   out.push(p.v[k]+p.s[j+6]*a,p.v[k+1]+p.s[j+7]*a,p.v[k+2]+p.s[j+8]*a)
  }
  return sampled={key,pts:new Float32Array(out)}
 }
 const sphereLy=()=>tiers[tier].radius;
 const count=()=>previewStars?'4K preview':sampleTitle(starCount)+' stars';

 // ---- drawing --------------------------------------------------------------------------------------------
 function points(v,pts,color,alpha,size){
  if(alpha<.01)return;
  c.fillStyle=color;c.globalAlpha=alpha;
  const [ex,ey,ez]=v.eye,[fx,fy,fz]=v.f,[rx,ry,rz]=v.r,[ux,uy,uz]=v.u,near=v.D*.08,half=size/2;
  for(let i=0;i<pts.length;i+=3){
   const x=pts[i]-ex,y=pts[i+1]-ey,z=pts[i+2]-ez,d=fx*x+fy*y+fz*z;
   if(d<near)continue;
   const X=v.cx+(rx*x+ry*y+rz*z)*v.s/d,Y=v.cy-(ux*x+uy*y+uz*z)*v.s/d;
   if(X>-4&&Y>-4&&X<W+4&&Y<H+4)c.fillRect(X-half,Y-half,size,size)
  }
 }
 // A soft disc lying in a plane: affine about its centre, which is close enough for a glow.
 function glow(v,centre,ex,ey,reach,stops,alpha){
  const o=project(v,centre);if(!o||alpha<.01)return;
  const a=project(v,centre.map((n,i)=>n+ex[i]*1000)),b=project(v,centre.map((n,i)=>n+ey[i]*1000));if(!a||!b)return;
  c.save();c.globalAlpha=alpha;
  c.transform(a[0]-o[0],a[1]-o[1],b[0]-o[0],b[1]-o[1],o[0],o[1]);
  const g=c.createRadialGradient(0,0,0,0,0,reach);for(const [at,color] of stops)g.addColorStop(at,color);
  c.fillStyle=g;c.beginPath();c.arc(0,0,reach,0,7);c.fill();c.restore()
 }
 function path(v,list){
  let pen=false;c.beginPath();
  for(const p of list){const q=project(v,p);if(!q){pen=false;continue}if(pen)c.lineTo(q[0],q[1]);else c.moveTo(q[0],q[1]);pen=true}
 }
 const pc=p=>[p[0]*1000,p[1]*1000,p[2]*1000];
 function armLine(a,from,to,offset=0){
  const n=Math.max(2,Math.ceil((to-from)/2)),out=[];
  for(let i=0;i<=n;i++){const b=from+(to-from)*i/n,R=M.radius(a,b);out.push(pc(M.place(R+offset*M.width(a,R),b)))}
  return out
 }
 function arms(v,alpha){
  if(alpha<.01)return;
  c.lineJoin=c.lineCap='round';
  for(const a of M.arms){
   const local=a.name==='Local Arm';
   const band=[...armLine(a,a.from,a.to,1),...armLine(a,a.from,a.to,-1).reverse()].map(p=>project(v,p));
   if(band.every(Boolean)){
    c.globalAlpha=alpha*(local?.19:.13);c.fillStyle='#ffd59a';c.beginPath();band.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.fill()
   }
   c.strokeStyle='#ffd59a';c.globalAlpha=alpha*(local?.95:.72);c.lineWidth=local?2:1.5;c.setLineDash([]);path(v,armLine(a,a.from,a.to));c.stroke();
   if(a.reach<a.from){c.globalAlpha=alpha*.45;c.setLineDash([3,6]);c.lineWidth=1.3;path(v,armLine(a,a.reach,a.from));c.stroke()}
  }
  c.setLineDash([])
 }
 const circle=(centre,r,a,b,n=96)=>Array.from({length:n+1},(_,i)=>{const t=i/n*2*Math.PI;return centre.map((v,k)=>v+r*(Math.cos(t)*a[k]+Math.sin(t)*b[k]))});
 let boxes=[];
 function label(text,x,y,color,alpha,{size=12,bold=false,align='left',keep=false}={}){
  if(alpha<.05)return;
  c.font=(bold?'700 ':'400 ')+size+'px Inter,system-ui,sans-serif';
  const w=c.measureText(text).width;
  let left=align==='center'?x-w/2:align==='right'?x-w:x;
  left=Math.max(6,Math.min(W-w-6,left));
  const box=[left-3,y-size,left+w+3,y+4];
  if(!keep&&(box[1]<chromeTop()||box[3]>H-6||boxes.some(o=>box[0]<o[2]&&box[2]>o[0]&&box[1]<o[3]&&box[3]>o[1])))return;
  boxes.push(box);c.globalAlpha=alpha;c.textAlign='left';c.textBaseline='alphabetic';c.lineJoin='round';
  c.lineWidth=3.5;c.strokeStyle='#030714';c.strokeText(text,left,y);c.fillStyle=color;c.fillText(text,left,y)
 }
 let top=78;
 const chromeTop=()=>top;
 // Cards and controls are DOM above the canvas; labels keep clear of them.
 const reserve=()=>{for(const el of root.querySelectorAll('.mwHead,.mwCard,.mwBar')){const b=el.getBoundingClientRect?.();if(b?.width)boxes.push([b.left,b.top,b.right,b.bottom])}};
 function draw(){
  if(!open)return;
  const dpr2=Math.min(devicePixelRatio||1,2,3000/Math.max(W,H)),bw=Math.round(W*dpr2),bh=Math.round(H*dpr2);
  if(canvas.width!==bw||canvas.height!==bh){canvas.width=bw;canvas.height=bh}
  c.setTransform(dpr2,0,0,dpr2,0,0);c.globalCompositeOperation='source-over';c.globalAlpha=1;
  c.fillStyle='#030714';c.fillRect(0,0,W,H);
  const v=view(),m=v.model;boxes=[];top=root.querySelector?.('.mwHead')?.getBoundingClientRect?.().top||78;reserve();
  cloud||=makeCloud();
  // Disk and centre glow, then the grain.
  glow(v,GC,[1,0,0],[0,1,0],16,[[0,'#6c7fbb66'],[.16,'#5569a83d'],[.42,'#33477c22'],[1,'#10183800']],m);
  c.globalCompositeOperation='lighter';
  glow(v,GC,v.r,v.u,3.6,[[0,'#ffe2b472'],[.3,'#f0b57a30'],[1,'#00000000']],m);
  // On a small screen the same grain lands on fewer pixels: thin its light so the centre does not burn out.
  const fine=Math.max(.3,Math.min(1,15000*v.s/v.D/440));
  for(const s of cloud)points(v,s.pts,s.color,s.alpha*m*Math.pow(fine,.9),s.size*Math.sqrt(fine));
  c.globalCompositeOperation='source-over';
  arms(v,m);
  // The Gaia sample, to scale.
  const R=sphereLy()/LY,sun=project(v,[0,0,0]),px=sun?R*v.s/sun[2]:0;
  const stars=sample();
  points(v,stars.pts,'#d6f7ef',(.85-.3*m)*clamp01((px-3)/18),1.4);
  if(sun){
   if(px>2){
    const g=c.createRadialGradient(sun[0],sun[1],0,sun[0],sun[1],px);
    g.addColorStop(0,'#95efda14');g.addColorStop(.85,'#95efda12');g.addColorStop(1,'#95efda2e');
    c.fillStyle=g;c.globalAlpha=clamp01(2-px/Math.min(W,H)*2);c.beginPath();c.arc(sun[0],sun[1],px,0,7);c.fill()
   }
   c.strokeStyle='#95efda';c.lineWidth=1.4;c.setLineDash([]);
   for(const [a,b,al] of [[[1,0,0],[0,1,0],.9],[[1,0,0],[0,0,1],.35],[[0,1,0],[0,0,1],.35]]){
    c.globalAlpha=al;path(v,circle([0,0,0],R,a,b));c.stroke()
   }
  }
  const deepest=tiers[tiers.length-1],deep=deepest.radius/LY;
  if(sun&&tier<tiers.length-1&&deep*v.s/sun[2]>16){
   c.globalAlpha=.5*m;c.strokeStyle='#95efda';c.setLineDash([2,5]);path(v,circle([0,0,0],deep,[1,0,0],[0,1,0]));c.stroke();c.setLineDash([])
  }
  // Sun, with a ring when the whole sample is smaller than it.
  if(sun){
   c.globalAlpha=1;c.fillStyle='#ffe0a6';c.beginPath();c.arc(sun[0],sun[1],px<7?2.6:3.2,0,7);c.fill();
   if(px<7){c.strokeStyle='#95efda';c.globalAlpha=.85;c.lineWidth=1;c.beginPath();c.arc(sun[0],sun[1],9,0,7);c.stroke()}
   label('Sun',sun[0]+13,sun[1]+4,'#ffe0a6',1,{size:13,bold:true,keep:true});
   const text='Gaia sample · about '+fmtN(Math.round(sphereLy()))+' ly';
   if(px<34){
    const x=sun[0]-(narrow()?14:38),y=sun[1]+(narrow()?30:42);
    c.globalAlpha=.7;c.strokeStyle='#95efda';c.lineWidth=1;c.beginPath();c.moveTo(sun[0]-5,sun[1]+7);c.lineTo(x,y-12);c.stroke();
    label(text,x+22,y+2,'#95efda',1,{size:12,bold:true,align:'right',keep:true})
   }else label(text,sun[0],sun[1]-Math.min(px,H*.4)-8,'#95efda',1,{size:12,bold:true,align:'center'})
  }
  const centre=project(v,GC);
  if(centre&&m>.05){
   c.globalAlpha=m;c.strokeStyle='#fff4dd';c.lineWidth=1.2;c.beginPath();
   c.moveTo(centre[0]-6,centre[1]);c.lineTo(centre[0]+6,centre[1]);c.moveTo(centre[0],centre[1]-6);c.lineTo(centre[0],centre[1]+6);c.stroke();
   label('Galactic centre',centre[0],centre[1]-12,'#fff4dd',m,{size:13,bold:true,align:'center'})
  }
  // Arm names, nearest to the Sun first so they win the space.
  for(const [name,b] of [['Local Arm',24],['Sagittarius–Carina Arm',58],['Perseus Arm',-12],['Scutum–Centaurus Arm',80],['Outer Arm',48],['Norma Arm',40],['3 kpc Arm',-30]]){
   const a=M.arms.find(a=>a.name===name),q=project(v,pc(M.armPoint(a,b)));
   if(q)label(name,q[0],q[1]-4,'#ffd59a',m,{align:'center'})
  }
  const end=M.place(M.bar.half*.92,M.bar.angle),q=project(v,pc(end));
  if(q)label('Long bar',q[0],q[1]+16,'#ffc48d',m,{align:'center'});
  if(sun&&tier<tiers.length-1&&deep*v.s/sun[2]>40){
   const d=project(v,[0,deep,0]);if(d)label('Largest sample, 30M stars',d[0]-6,d[1],'#95efda',.75*m,{size:11,align:'right'})
  }
  scaleBar(v);
  c.globalAlpha=1
 }
 function scaleBar(v){
  const perLy=v.s/v.D/LY,limit=Math.min(170,W*.36);
  let ly=1;for(const n of [50,100,200,500,1000,2000,5000,10000,20000,50000,100000])if(n*perLy<=limit)ly=n;
  const len=ly*perLy;if(len<8)return;
  const head=root.querySelector?.('.mwHead')?.getBoundingClientRect?.(),x=(head?.left||16)+2,y=(head?.bottom||top+52)+24;
  c.globalAlpha=.9;c.strokeStyle='#dce9f7';c.lineWidth=1.5;c.beginPath();
  c.moveTo(x,y-5);c.lineTo(x,y);c.lineTo(x+len,y);c.lineTo(x+len,y-5);c.stroke();
  const kpc=ly/LY/1000;
  label(fmtN(ly)+' ly · '+(kpc>=1?kpc.toFixed(1)+' kpc':fmtN(Math.round(ly/LY))+' pc'),x,y+17,'#dce9f7',.9,{size:11,keep:true})
 }

 // ---- frame loop -----------------------------------------------------------------------------------------
 const request=()=>{if(open&&!raf)raf=requestAnimationFrame(frame)||0};
 function frame(now){
  raf=0;if(!open)return;
  if(flight){
   const k=clamp01((now-flight.t)/flight.ms),e=smooth(k);
   D=flight.from*Math.pow(flight.to/flight.from,e);qUser=slerp(flight.qa,flight.qb,e);
   if(k>=1){flight=null;sync()}else request()
  }
  draw()
 }
 function glide(to,q=[0,0,0,1],ms=3200){
  framed=true;
  to=Math.min(maxD(),Math.max(D0,to));
  if(reduced()){flight=null;D=to;qUser=q;request();sync();return}
  flight={t:performance.now(),ms,from:D,to,qa:qUser,qb:q};request()
 }
 function zoomBy(factor){
  if(!open||!(factor>0))return;
  flight=null;framed=false;
  const next=D*factor;
  if(factor<1&&next<D0*.985){hide();return}
  D=Math.min(maxD(),next);request();later()
 }
 function turn(dx,dy){
  flight=null;framed=false;const {r,u}=view(),k=Math.PI/Math.max(320,Math.min(W,H));
  qUser=unit4(qmul(qaxis(r,-dy*k),qmul(qaxis(u,-dx*k),qUser)));request();later()
 }
 let settle=0;
 const later=()=>{clearTimeout(settle);settle=setTimeout(sync,400)};
 function sync(){try{if(!Explorer.busy)ExplorerURL.sync(Explorer.snapshot(false))}catch{}}

 // ---- links: galaxy=1, or galaxy=<kpc>,<longitude>,<latitude>,<roll> of the view direction -------------------
 const reference=f=>{const z=Math.abs(f[2])>.999?[1,0,0]:[0,0,1],d=dot3(z,f),u=unit(z.map((v,i)=>v-f[i]*d));return {u,r:cross(f,u)}};
 function param(){
  const at=flight?flight.to:D,user=flight?flight.qb:qUser;
  if(Math.abs(at/galaxyD()-1)<.005&&Math.abs(user[3])>.99999)return '1';
  const {f,u}=view(at,user),ref=reference(f);
  const n=x=>String(Number(x.toFixed(1)));
  return [(at/1000).toFixed(2),n(Math.atan2(f[1],f[0])/rad),n(Math.asin(Math.max(-1,Math.min(1,f[2])))/rad),n(Math.atan2(dot3(u,ref.r),dot3(u,ref.u))/rad)].join(',')
 }
 function parse(text){
  const [k,l,b,roll]=String(text).split(',').map(Number);
  if(!(k>0)||![l,b,roll].every(Number.isFinite))return null;
  const at=Math.min(maxD(),Math.max(D0,k*1000));
  const f=[Math.cos(b*rad)*Math.cos(l*rad),Math.cos(b*rad)*Math.sin(l*rad),Math.sin(b*rad)],ref=reference(f);
  const u=ref.u.map((v,i)=>v*Math.cos(roll*rad)+ref.r[i]*Math.sin(roll*rad));
  const target=qbasis(cross(f,u),u,f),base=view(at,[0,0,0,1]).q;
  return {D:at,q:unit4(qmul(target,qinv(base)))}
 }

 // ---- page -----------------------------------------------------------------------------------------------
 const SPIRAL='<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="2.4" fill="currentColor" stroke="none"/><path d="M3 14.5c2.2 3.8 9.6 4.2 14 .8 3.200-2.600 2.200-6-1.800-6.300M21 9.500c-2.200-3.800-9.600-4.200-14-.8-3.200 2.600-2.200 6 1.800 6.300"/></svg>';
 const css=`
#milkyWay{position:fixed;inset:0;z-index:6;color:var(--ink,#faf9f6);opacity:0;transition:opacity .45s ease}
#milkyWay.on{opacity:1}
#milkyWay[hidden]{display:none}
#milkyWay canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none;cursor:grab}
#milkyWay canvas:active{cursor:grabbing}
#milkyWay canvas:focus-visible{outline:2px solid #96efde;outline-offset:-3px}
#milkyWay .mwHead{position:absolute;left:var(--pad);top:calc(var(--chrome) + 4px);pointer-events:none;text-shadow:0 1px 6px #000}
#milkyWay h2{margin:0;font-size:22px;letter-spacing:-.8px}
#milkyWay .mwHead p{margin:2px 0 0;font-size:12px;color:#b6c6da}
#milkyWay .mwCard,#milkyWay .mwBar{position:absolute;border:1px solid var(--edge);background:linear-gradient(130deg,#122134ee,#080f1df2 75%);box-shadow:0 12px 60px #0005;backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px)}
#milkyWay .mwCard{left:var(--pad);bottom:max(18px,env(safe-area-inset-bottom));width:min(330px,calc(100vw - 2*var(--pad)));border-radius:20px;overflow:hidden;display:flex;flex-direction:column;max-height:calc(100dvh - var(--chrome) - 130px)}
#milkyWay .mwToggle{min-height:48px;width:100%;justify-content:space-between;padding:0 17px;font-size:14px;font-weight:700;flex:none}
#milkyWay .mwToggle:after{content:'+';color:var(--a);font-size:20px;font-weight:400}
#milkyWay .mwToggle[aria-expanded="true"]:after{content:'−'}
#milkyWay .mwBody{overflow:auto;overscroll-behavior:contain;padding:0 17px 14px;user-select:text;-webkit-user-select:text}
#milkyWay .mwBody[hidden]{display:none}
#milkyWay .mwBody p{margin:0 0 10px;font-size:12.5px;line-height:1.5;color:#c6d3e4}
#milkyWay .mwBody b{display:inline-block;font-size:10px;letter-spacing:1.2px;text-transform:uppercase;margin-right:7px}
#milkyWay .mwBody a{color:var(--a)}
#milkyWay .Observed{color:#95efda}#milkyWay .Derived{color:#9fc8ff}#milkyWay .Model{color:#ffd59a}#milkyWay .Illustration{color:#c9b8ff}
#milkyWay .mwBar{right:var(--pad);bottom:max(18px,env(safe-area-inset-bottom));display:flex;gap:2px;padding:4px;border-radius:30px}
#milkyWay .mwBar button{min-width:44px;min-height:44px;border-radius:24px;justify-content:center;font-size:14px;padding:0 10px}
#milkyWay .mwBar button:hover{background:#ffffff15}
#milkyWay .mwBar .mwBack{color:#b4ffed;background:linear-gradient(155deg,#205156,#16383b);padding:0 17px}
#milkyWay button:focus-visible,#milkyWay a:focus-visible{outline:2px solid #96efde;outline-offset:-3px}
@media(max-width:750px),(max-height:529px){
 #milkyWay h2{font-size:18px}
 #milkyWay .mwBar{left:50%;right:auto;transform:translateX(-50%);white-space:nowrap}
 #milkyWay .mwCard{bottom:calc(max(18px,env(safe-area-inset-bottom)) + 62px);max-height:min(50dvh,calc(100dvh - var(--chrome) - 140px))}
}
@media(max-height:529px) and (min-width:751px){
 #milkyWay .mwBar{left:auto;right:var(--pad);transform:none}
 #milkyWay .mwCard{bottom:max(12px,env(safe-area-inset-bottom));max-height:calc(100dvh - var(--chrome) - 80px)}
}
@media(prefers-reduced-motion:reduce){#milkyWay{transition:none}}`;
 const source=(href,text)=>'<a href="'+href+'" target="_blank" rel="noopener">'+text+'</a>';
 function about(){
  const ly=fmtN(Math.round(sphereLy())),far=tiers[tier].reach,reid=source('https://doi.org/10.3847/1538-4357/ab4a11','Reid et al. 2019'),
   bhg=source('https://doi.org/10.1146/annurev-astro-081915-023441','Bland-Hawthorn &amp; Gerhard 2016');
  return '<p><b class="Observed">Observed</b>Teal dots are a subset of your '+count()+' from Gaia DR4, '+(year?'carried to '+Math.round(year).toLocaleString('en-US')+' years from J2017.5 by straight-line motion':'at their measured places')+'. The sphere, about '+ly+' ly in radius, is drawn to scale'+(far?'; a few named and planet-host stars are kept out to '+fmtN(far)+' ly':'')+'. It is not a complete census.</p>'+
   '<p><b class="Derived">Derived</b>The Sun is 26,600 ly (8.15 ± 0.15 kpc) from the Galactic centre and 18 ± 19 ly above the mid-plane. It sits about 1,200 ly inside the fitted centre line of the Local Arm. '+reid+'.</p>'+
   '<p><b class="Model">Model</b>Gold arms are spirals fitted to distances of young massive stars: solid across the measured range, dashed out to where gas marks the arm edge-on. Bands show the fitted width. '+reid+', Table 2.</p>'+
   '<p><b class="Model">Model</b>Long bar about 16,000 ly (5.0 ± 0.2 kpc) from centre to end, 28–33° from the Sun–centre line; central bulge at 27 ± 2°. Disk fading with a scale length of 2.6 ± 0.5 kpc; no sharp edge is established. '+bhg+'.</p>'+
   '<p><b class="Illustration">Illustration</b>The glow, grain and colours are artwork, not stars, and the bar’s width is chosen. Arms are not drawn where the fit does not reach, especially on the far side; that is not empty space.</p>'+
   '<p>Papers: '+source('https://arxiv.org/abs/1910.03357','arXiv:1910.03357')+', '+source('https://arxiv.org/abs/1602.07702','arXiv:1602.07702')+'. Numbers only; no figures or maps are copied.</p>'
 }
 function paintText(){
  const key=[tier,starCount,previewStars,year?Math.round(year):0].join(':');
  if(key===seen)return false;
  seen=key;card.querySelector('.mwBody').innerHTML=about();return true
 }
 function build(){
  if(root)return;
  const style=document.createElement('style');style.textContent=css;document.head.append(style);
  root=document.createElement('div');root.id='milkyWay';root.hidden=true;root.setAttribute('role','region');root.setAttribute('aria-label','Milky Way context');
  root.innerHTML='<canvas tabindex="0" role="application" aria-label="Model of the Milky Way around the Gaia sample. Drag or arrow keys turn it. Pinch, scroll or plus and minus zoom. Zoom all the way in to return to Space."></canvas>'+
   '<div class="mwHead"><h2>Milky Way</h2><p>Model view · Gaia sample to scale</p></div>'+
   '<aside class="mwCard"><button type="button" class="mwToggle" aria-expanded="false">What you are seeing</button><div class="mwBody" hidden></div></aside>'+
   '<div class="mwBar"><button type="button" class="mwIn" aria-label="Zoom in" title="Zoom in">+</button><button type="button" class="mwOut" aria-label="Zoom out" title="Zoom out">−</button>'+
   '<button type="button" class="mwReset" title="Frame the whole Galaxy">Whole Galaxy</button><button type="button" class="mwBack">Back to Space</button></div>';
  document.body.append(root);
  canvas=root.querySelector('canvas');c=canvas.getContext('2d');card=root.querySelector('.mwCard');
  const toggle=card.querySelector('.mwToggle'),body=card.querySelector('.mwBody');
  toggle.onclick=()=>{body.hidden=!body.hidden;toggle.setAttribute('aria-expanded',String(!body.hidden));request()};
  root.querySelector('.mwIn').onclick=()=>zoomBy(1/1.5);
  root.querySelector('.mwOut').onclick=()=>zoomBy(1.5);
  root.querySelector('.mwReset').onclick=()=>glide(galaxyD(),[0,0,0,1],900);
  root.querySelector('.mwBack').onclick=()=>dismiss();
  const held=new Map();
  canvas.onpointerdown=e=>{canvas.setPointerCapture?.(e.pointerId);held.set(e.pointerId,[e.clientX,e.clientY]);flight=null};
  canvas.onpointermove=e=>{
   const old=held.get(e.pointerId);if(!old)return;
   const now=[e.clientX,e.clientY];
   if(held.size===1)turn(now[0]-old[0],now[1]-old[1]);
   else if(held.size===2){
    const [,other]=[...held].find(([id])=>id!==e.pointerId);
    zoomBy(Math.max(6,Math.hypot(old[0]-other[0],old[1]-other[1]))/Math.max(6,Math.hypot(now[0]-other[0],now[1]-other[1])))
   }
   held.set(e.pointerId,now)
  };
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>held.delete(e.pointerId);
  root.addEventListener('wheel',e=>{
   if(e.target!==canvas)return;
   e.preventDefault();zoomBy(Math.exp(Math.max(-120,Math.min(120,e.deltaY))*.0031))
  },{passive:false});
 }
 // The title sits under the destination tabs, whose height differs by screen.
 function seat(){
  const tabs=$('destinations').getBoundingClientRect?.();
  if(tabs?.bottom)root.querySelector('.mwHead').style.top=Math.round(tabs.bottom+8)+'px'
 }
 function show(at,{fly=false}={}){
  if(open||!mode||record||cinema?.active||observatory?.active)return false;
  build();
  window.SpaceFlight?.leave();
  // A flight in progress is finished first, so the model starts from where the camera is going.
  if(anim?.target)arrive();
  stop();pauseMotion();pop();
  const cam=proj3();
  qEntry=qbasis(cam.r,cam.u,cam.f);pivot0=base.slice();D0=D=Math.max(.05,dist);lens0=lens;qUser=[0,0,0,1];flight=null;framed=false;sampled=null;seen='';
  open=true;clearTimeout(fadeTimer);root.hidden=false;document.body.dataset.galaxy='1';
  ui.inert=true;$('space').inert=true;
  paintText();seat();
  requestAnimationFrame(()=>root.classList.add('on'));
  const restored=typeof at==='string'&&at!=='1'?parse(at):null;
  if(restored){D=restored.D;qUser=restored.q}
  else if(at==='1'){framed=true;D=Math.max(D0,galaxyD())}
  else if(fly)glide(galaxyD());
  // Stars keep arriving after a link opens; repaint the text and dots when they do.
  clearInterval(timer);timer=setInterval(()=>{if(paintText()||sampled?.key!==sample().key)request()},700);
  draw();request();
  return true
 }
 function hide(){
  if(!open)return;
  open=false;flight=null;clearInterval(timer);clearTimeout(settle);
  if(raf)cancelAnimationFrame(raf);raf=0;
  root.classList.remove('on');delete document.body.dataset.galaxy;
  if(document.body.dataset.desk!=='research')ui.inert=$('space').inert=false;
  const gone=()=>{if(!open){root.hidden=true;canvas.width=canvas.height=0}};
  if(reduced())gone();else fadeTimer=setTimeout(gone,460);
  dirty=true;later()
 }
 // Deliberate open and close are places to come back to; zooming across the edge is just zooming.
 const move=fn=>{if(window.Desk)Desk.move(fn);else fn()};
 function enter(){
  if(open)return;
  move(()=>show(null,{fly:true}));
  if(open)canvas.focus?.({preventScroll:true})
 }
 function dismiss(){if(open){move(hide);$('galaxyOpen')?.focus?.({preventScroll:true})}}

 // ---- entry: the rail button and zooming out past the Space view -----------------------------------------
 const button=$('galaxyOpen');
 if(button){button.innerHTML=SPIRAL;button.onclick=enter}
 const hidden=document.createElement('style');hidden.textContent='#galaxyOpen{display:none}body[data-scene="space"][data-desk="explore"] #chrome:not(.inSystem) #galaxyOpen{display:flex}';
 document.head?.append(hidden);
 const eligible=()=>mode===1&&!record&&!cinema?.active&&!observatory?.active&&document.body.dataset.scene==='space'&&!window.SpaceFlight?.save();
 let push=1,pushed=0;
 const priorZoom=zoomAt;
 zoomAt=(factor,...rest)=>{
  // A pinch that began on the Space canvas keeps going here after the model appears.
  if(open)return zoomBy(factor);
  const before=dist,was=eligible()&&factor>1,lensBefore=lens;
  priorZoom(factor,...rest);
  if(!was||!eligible()||dist>before*1.0005||lens!==lensBefore){push=1;return}
  const now=performance.now();if(now-pushed>700)push=1;pushed=now;
  if((push*=factor)>1.3){push=1;show()}
 };
 // app.js shortcuts act on the hidden Space view, so they stop here while the model is open.
 addEventListener('keydown',e=>{
  if(!open||e.metaKey||e.ctrlKey||e.altKey||e.key==='Tab'||$('drawer').open||$('targetInspector')?.open)return;
  e.stopImmediatePropagation();
  const k=e.key;
  if(e.target?.closest?.('button,a,input,select,textarea')&&(k==='Enter'||k===' '))return;
  const act=k==='Escape'?dismiss:k==='+'||k==='='||k==='w'?()=>zoomBy(1/1.4):k==='-'||k==='_'||k==='s'?()=>zoomBy(1.4):
   k==='Home'?()=>glide(galaxyD(),[0,0,0,1],900):k==='ArrowLeft'?()=>turn(-60,0):k==='ArrowRight'?()=>turn(60,0):k==='ArrowUp'?()=>turn(0,-60):k==='ArrowDown'?()=>turn(0,60):null;
  if(act){e.preventDefault();act()}
 },true);
 addEventListener('resize',()=>{if(open)requestAnimationFrame(()=>{
  if(!open)return;
  if(framed){if(flight)flight.to=galaxyD();else D=Math.max(D0,galaxyD())}
  seat();request()
 })});
 // Another workspace opening by any route closes the model. Research only covers it, so it comes back after.
 let parked=null;
 if(typeof MutationObserver!=='undefined'&&document.body)try{
  new MutationObserver(()=>{
   const {scene,desk}=document.body.dataset;
   if(open&&(scene!=='space'||desk==='research'||desk==='studio')){parked=desk==='research'&&scene==='space'?param():null;hide()}
   else if(parked&&(scene!=='space'||desk!=='research')){const back=parked;parked=null;if(scene==='space'&&desk==='explore'&&!open)show(back)}
  })
   .observe(document.body,{attributes:true,attributeFilter:['data-scene','data-desk']})
 }catch{}

 const launch=ExplorerURL.launch;
 if(launch.kind==='galaxy')ExplorerURL.hold((async()=>{
  const pause=ms=>new Promise(r=>setTimeout(r,ms));
  await Explorer.ready().catch(()=>{});await pause(0);
  for(let i=0;i<200&&Explorer.busy;i++)await pause(50);
  if(!open&&(Explorer.top()!=='space'||launch.ref))await Explorer.go('space',null,launch.ref?{target:launch.ref}:null,false);
  if(!open)show(launch.view||'1')
 })().catch(e=>console.warn(e)));

 return {open:enter,show,hide,dismiss,zoomBy,param,get isOpen(){return open},
  get camera(){const v=view();return open?{D,D0,w:v.w,sun:project(v,[0,0,0]),centre:project(v,GC),s:v.s,r:v.r,u:v.u,f:v.f}:null}}
})();
