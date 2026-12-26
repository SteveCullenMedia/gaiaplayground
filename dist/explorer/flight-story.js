'use strict';
// Single-star shots use the selected star's catalog position. They never
// manufacture planets, stellar radii, orbital periods or surface observations.
const FlightStory=(()=>{
 const finiteVector=a=>Array.isArray(a)&&a.length===3&&a.every(x=>Number.isFinite(x)&&Math.abs(x)<1e6);
 function valid(f){
  return !!f&&(f.colorIndex==null||Number.isFinite(f.colorIndex))&&StarLink.valid(f.ref)&&typeof f.name==='string'&&f.name.length>0&&f.name.length<=180&&
   Number.isFinite(f.temp)&&f.temp>=0&&f.temp<1e7&&finiteVector(f.p)&&finiteVector(f.v)
 }
 // The level opening for Vega looked into a sparse patch of the 150,000-star
 // sample (task 040 measured it; task 043 turned the camera 70°).
 const TURN={Vega:70};
 // Yaw, pitch and bank (degrees) of the level opening camera rolled `turn`
 // degrees around the line from the Sun to the star at p.
 function openingCamera(p,yaw,bank,turn){
  if(!turn)return {yaw,pitch:0,bank};
  const rad=Math.PI/180,len=Math.hypot(...p),n=p.map(x=>x/len),c=Math.cos(turn*rad),s=Math.sin(turn*rad);
  const rot=v=>{const k=(n[0]*v[0]+n[1]*v[1]+n[2]*v[2])*(1-c),x=[n[1]*v[2]-n[2]*v[1],n[2]*v[0]-n[0]*v[2],n[0]*v[1]-n[1]*v[0]];return v.map((q,i)=>q*c+x[i]*s+n[i]*k)};
  // The camera axes at (yaw, pitch 0, bank), as app.js look/right/up build them.
  const y=yaw*rad,b=bank*rad,f=rot([Math.sin(y),0,Math.cos(y)]),r=rot([-Math.cos(y)*Math.cos(b),-Math.sin(b),Math.sin(y)*Math.cos(b)]);
  const ny=Math.atan2(f[0],f[2]),np=Math.asin(clamp(f[1],-1,1));
  const right=[-Math.cos(ny),0,Math.sin(ny)],up=[-Math.sin(ny)*Math.sin(np),Math.cos(np),-Math.cos(ny)*Math.sin(np)];
  const dot=(a,v)=>a[0]*v[0]+a[1]*v[1]+a[2]*v[2];
  // Cinema keys interpolate raw angles: keep the yaw on the branch near the next key.
  const deg=ny/rad;
  return {yaw:deg+360*Math.round((yaw-deg)/360),pitch:np/rad,bank:Math.atan2(-dot(r,up),dot(r,right))/rad}
 }
 async function create(ref){
  const o=await StarLink.resolve(ref);
  if(!o)return null;
  const a=o.hyg||ref.point||o.host;
  if(!a)return null;
  const point={ref,name:centerName(o),p:a.p.slice(),v:(a.v||[0,0,0]).map(x=>o.host?x*1.022712e-6:x),temp:Math.max(0,a.temp||0)};
  if(o.hyg&&Number.isFinite(o.hyg.color))point.colorIndex=o.hyg.color;
  if(!valid(point))return null;
  const p=point.p,d=Math.hypot(...p),angle=Math.atan2(p[2],-p[0])*180/Math.PI;
  if(!(d>0))return null;
  // Roll the opening baseline toward the horizontal even for stars near
  // a Galactic pole. This keeps the Sun out of the lower title area.
  const roll=-clamp(Math.atan2(p[1],Math.hypot(p[0],p[2]))*180/Math.PI-10,-86,86);
  // Offset the camera pivot, never the star. Projecting the same position
  // through the edited camera keeps the shot registered to the catalog.
  function arc(t,delta,pitch,distance,fov,bank,right,up){
   const degree=Math.PI/180,y=(angle+delta)*degree,b=pitch*degree,r=bank*degree;
   const x=distance*(right*Math.cos(r)+up*Math.sin(r)),z=distance*(up*Math.cos(r)-right*Math.sin(r));
   const drift=[-x*Math.cos(y)-z*Math.sin(y)*Math.sin(b),z*Math.cos(b),x*Math.sin(y)-z*Math.cos(y)*Math.sin(b)];
   return Cinema.key(t,angle+delta,pitch,distance,fov,bank,0,p.map((v,i)=>v-drift[i]))
  }
  // Opening view turned about the Sun–star line, which moves neither of them on
  // screen (Sun left, star right) and changes only the stars behind. Degrees.
  const first=openingCamera(p,angle,roll,ref.catalog==='hyg'?TURN[point.name]||0:0);
  const keys=[Cinema.key(0,first.yaw,first.pitch,d*1.84,56,first.bank,0,p.map(x=>x*.5)),
   Cinema.key(.31,angle-15,4,d*.66,54,roll+2,0,p),
   arc(.555,-48,11,clamp(d*.12,.6,1.95),48,roll,.039,.022),
   arc(.704,-78,15,.26,44,roll-3,.086,.039),
   arc(.818,-115,11,.175,46,roll-2,-.035,.041),
   arc(1,-151,4,clamp(d*.58,.75,3.6),55,roll,0,0)];
  return {id:-3,name:point.name+' · From the Sun',caption:(d*3.26156).toLocaleString('en-US',{maximumFractionDigits:1})+' light-years from the Sun at J2017.5',
   point,keys,duration:15,playhead:.72,portrait:false,square:false,titles:true,color:0,light:.92,size:1,hosts:false,trails:false}
 }
 const ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
 // Soft sensor bloom at the unresolved end of the shot. Both this and
 // the surface shader use the same projected center and illustrative tint.
 function pointLight(c,x,y,r,band){
  const color=band==='blue'?'156,205,255':band==='red'?'255,157,92':'255,226,191';
  const size=6*r+7,g=c.createRadialGradient(x,y,0,x,y,size);
  for(const [at,a] of [[0,1],[.12,.82],[.24,.26],[.5,.08],[1,0]])g.addColorStop(at,'rgba('+color+','+a+')');
  c.save();c.globalCompositeOperation='lighter';
  c.fillStyle=g;c.fillRect(x-size,y-size,2*size,2*size);
  c.fillStyle='#fff';c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();c.restore()
 }
 function opening(c,w,h,p,name,opacity){
  const [x,y]=p;
  if(x<24||x>w-24||y<86||y>h-200)return;
  c.save();c.globalAlpha=opacity;c.font='600 17px Inter,system-ui';
  c.textAlign='center';c.shadowColor='#010512';c.shadowBlur=7;c.fillStyle='#e4f8ff';
  const width=Math.min(c.measureText(name).width+24,w*.34);
  c.fillText(name,clamp(x,width/2+16,w-width/2-16),y-44,width);
  c.strokeStyle='#cdf8ffaf';c.lineWidth=1;c.beginPath();c.moveTo(x,y-34);c.lineTo(x,y-14);c.stroke();
  c.restore()
 }
 function render(c,w,h,point,t,titles){
  const p=add(point.p,point.v,year),{project,eye,scale,f,r:right,u}=proj3(),[x,y]=project(p);
  const d=Math.hypot(...add(p,eye,-1)),short=Math.min(w,h);
  // A smooth angular-size limit keeps the surface legible even on close
  // custom passes. The radius is explicitly illustrative, not a measurement.
  const radius=Math.hypot(2.8,.049*scale/Math.max(.05,d));
  const r=radius/Math.hypot(1,radius/(.292*short)),resolved=ease((r-5)/9);
  c.save();c.globalAlpha=1;c.shadowBlur=0;
  if(x>=-5*r&&y>=-5*r&&x<=w+5*r&&y<=h+5*r){
   // HYG B-V selects an illustrative palette only. Temperatures printed
   // in the film always come from the catalog.
   const palette=StellarClass.fromColourIndex(point.colorIndex);
   const body=point.temp?{star:true,name:point.name,temp:point.temp}:palette?{star:true,name:point.name,temp:palette,tempFrom:'B-V colour'}:{star:true,name:point.name};
   const kind=StellarClass.of(body);
   if(resolved<1){
    c.globalAlpha=1-resolved;
    pointLight(c,x,y,r,kind.colourBand)
   }
   if(resolved>0){
    c.globalAlpha=resolved;
    // The surface frame in tours.js is left-handed: mirror the Galactic camera in x.
    const flip=v=>[-v[0],v[1],v[2]];
    Tours.sun(c,body,x,y,r,t*15,{eye:flip(add(eye,p,-1)),f:flip(f),r:flip(right),u:flip(u)})
   }
   if(titles&&t<.25){
    const alpha=1-ease((t-.13)/.12),sol=project([0,0,0]);
    if(Math.hypot(sol[0]-x,sol[1]-y)>w*.24)opening(c,w,h,sol,'Sun',alpha);
    opening(c,w,h,[x,y],point.name,alpha)
   }
   if(titles&&t>.32){
    c.globalAlpha=ease((t-.32)/.085);c.textAlign='left';c.fillStyle='#efffff';c.shadowColor='#000';c.shadowBlur=9;
    c.font='bold 27px Inter,system-ui';c.fillText(point.name,46,h-123,w-92);
    c.font='17px Inter,system-ui';c.fillStyle='#bae8e5';
    c.fillText(kind.regime==='pulsar'?'Neutron star  ·  Marker, not to scale':kind.regime==='unknown'?'Temperature unknown  ·  Neutral placeholder disk  ·  Radius enlarged':
     (point.temp?Math.round(point.temp).toLocaleString('en-US')+' K  ·  ':kind.tempEstimated?'Colour from B−V  ·  ':'')+'Illustration: surface  ·  Radius enlarged',46,h-93,w-92)
   }
  }
  if(point.ref.catalog==='hyg'){
   c.globalAlpha=1;c.fillStyle='#cadaee';c.font='14px Inter,system-ui';c.textAlign='right';
   c.fillText('HYG 4.1 · David Nash · CC BY-SA 4.0',w-28,31,w-56)
  }
  c.restore()
 }
 return {valid,create,render}
})();
