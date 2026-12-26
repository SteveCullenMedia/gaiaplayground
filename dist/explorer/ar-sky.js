'use strict';
// Point at the sky (task 069). The Earth view follows where the device points.
// Observed: the phone's or iPad's motion sensors and compass. Model: magnetic declination (WMM2025).
// Derived: the sky for your site and time, from earth.js. Illustration: sky colour and ground.
// earth.js owns the sky and the clock; this file owns the sensors, the camera matrix and the controls.
const ArSky=window.ArSky=(()=>{
 const D=Math.PI/180;
 const wrap=a=>(a%360+360)%360,signed=a=>wrap(a+180)-180;
 /*wmm:start (scripts/pack-wmm.py; NOAA NCEI/BGS WMM2025, doi 10.25921/aqfd-sd83, public domain)*/
 const WMM={epoch:2025,c:[-29351.8,0,12,0,-1410.8,4545.4,9.7,-21.5,-2556.6,0,-11.6,0,2951.1,-3133.6,-5.2,-27.7,1649.3,-815.1,-8,-12.1,1361,0,-1.3,0,-2404.1,-56.6,-4.2,4,1243.8,237.5,.4,-.3,453.6,-549.5,-15.6,-4.1,895,0,-1.6,0,799.5,278.6,-2.4,-1.1,55.7,-133.9,-6,4.1,-281.1,212,5.6,1.6,12.1,-375.6,-7,-4.4,-233.2,0,.6,0,368.9,45.4,1.4,-.5,187.2,220.2,0,2.2,-138.7,-122.9,.6,.4,-142,43,2.2,1.7,20.9,106.1,.9,1.9,64.4,0,-.2,0,63.8,-18.4,-.4,.3,76.9,16.8,.9,-1.6,-115.7,48.8,1.2,-.4,-40.9,-59.8,-.9,.9,14.9,10.9,.3,.7,-60.7,72.7,.9,.9,79.5,0,0,0,-77,-48.9,-.1,.6,-8.8,-14.4,-.1,.5,59.3,-1,.5,-.8,15.8,23.4,-.1,0,2.5,-7.4,-.8,-1,-11.1,-25.1,-.8,.6,14.2,-2.3,.8,-.2,23.2,0,-.1,0,10.8,7.1,.2,-.2,-17.5,-12.6,0,.5,2,11.4,.5,-.4,-21.7,-9.7,-.1,.4,16.9,12.7,.3,-.5,15,.7,.2,-.6,-16.8,-5.2,0,.3,.9,3.9,.2,.2,4.6,0,0,0,7.8,-24.8,-.1,-.3,3,12.2,.1,.3,-.2,8.3,.3,-.3,-2.5,-3.3,-.3,.3,-13.1,-5.2,0,.2,2.4,7.2,.3,-.1,8.6,-.6,-.1,-.2,-8.7,.8,.1,.4,-12.9,10,-.1,.1,-1.3,0,.1,0,-6.4,3.3,0,0,.2,0,.1,0,2,2.4,.1,-.2,-1,5.3,0,.1,-.6,-9.1,-.3,-.1,-.9,.4,0,.1,1.5,-4.2,-.1,0,.9,-3.8,-.1,-.1,-2.7,.9,0,.2,-3.9,-9.1,0,0,2.9,0,0,0,-1.5,0,0,0,-2.5,2.9,0,.1,2.4,-.6,0,0,-.6,.2,0,.1,-.1,.5,-.1,0,-.6,-.3,0,0,-.1,-1.2,0,.1,1.1,-1.7,-.1,0,-1,-2.9,-.1,0,-.2,-1.8,-.1,0,2.6,-2.3,-.1,0,-2,0,0,0,-.2,-1.3,0,0,.3,.7,0,0,1.2,1,0,-.1,-1.3,-1.4,0,.1,.6,0,0,0,.6,.6,.1,0,.5,-.1,0,0,-.1,.8,0,0,-.4,.1,0,0,-.2,-1,-.1,0,-1.3,.1,0,0,-.7,.2,-.1,-.1]};
 /*wmm:end*/

 // ---- World Magnetic Model 2025 (valid 2025.0 to 2030.0) ------------------------------------------------------
 // Spherical harmonics to degree 12 on the WGS84 ellipsoid (WMM2025 technical report equations).
 // Returns declination (deg, east positive) and horizontal field H (nT), or null outside the model's years.
 function magnetic(lat,lon,heightKm,year){
  if(!(year>=WMM.epoch&&year<WMM.epoch+5))return null;
  const a=6378.137,f=1/298.257223563,e2=f*(2-f),p=Math.max(-89.9999,Math.min(89.9999,lat))*D,l=lon*D;
  const rc=a/Math.sqrt(1-e2*Math.sin(p)**2),x0=(rc+heightKm)*Math.cos(p),z0=(rc*(1-e2)+heightKm)*Math.sin(p);
  const r=Math.hypot(x0,z0),pc=Math.asin(z0/r),x=Math.sin(pc),s=Math.cos(pc),dt=year-WMM.epoch;
  // Associated Legendre functions (no Condon-Shortley phase), then Schmidt semi-normalisation.
  const P=[];for(let n=0;n<=12;n++)P[n]=new Array(n+1).fill(0);
  for(let m=0,pmm=1;m<=12;m++){
   P[m][m]=pmm;pmm*=(2*m+1)*s;
   if(m<12)P[m+1][m]=(2*m+1)*x*P[m][m];
   for(let n=m+2;n<=12;n++)P[n][m]=((2*n-1)*x*P[n-1][m]-(n+m-1)*P[n-2][m])/(n-m)
  }
  let X=0,Y=0,Z=0,k=0;
  for(let n=1;n<=12;n++){
   const q=(6371.2/r)**(n+2);
   for(let m=0;m<=n;m++,k+=4){
    let norm=1;if(m){let ratio=1;for(let j=n-m+1;j<=n+m;j++)ratio/=j;norm=Math.sqrt(2*ratio)}
    const g=WMM.c[k]+dt*WMM.c[k+2],h=WMM.c[k+1]+dt*WMM.c[k+3],C=Math.cos(m*l),S=Math.sin(m*l);
    const value=norm*P[n][m],slope=norm*((n+m)*(n>m?P[n-1][m]:0)-n*x*P[n][m])/s;
    X-=q*(g*C+h*S)*slope;Y+=q*m*(g*S-h*C)*value/s;Z-=q*(n+1)*(g*C+h*S)*value
   }
  }
  const tilt=pc-p,north=X*Math.cos(tilt)-Z*Math.sin(tilt),H=Math.hypot(north,Y);
  return {dec:Math.atan2(Y,north)/D,H}
 }
 const yearOf=ms=>{const y=new Date(ms).getUTCFullYear(),a=Date.UTC(y,0,1);return y+(ms-a)/(Date.UTC(y+1,0,1)-a)};

 // ---- Device orientation --------------------------------------------------------------------------------------
 // W3C DeviceOrientation: R = Rz(alpha) Rx(beta) Ry(gamma) maps device axes (x right, y top, z out of the
 // screen, in the natural orientation) to east, north, up. The view looks out of the back of the device and the
 // screen's own "up" turns with the screen orientation angle. Returns unit vectors r (right), u (up), f (forward).
 function axes(alpha,beta,gamma,screen=0){
  const ca=Math.cos(alpha*D),sa=Math.sin(alpha*D),cb=Math.cos(beta*D),sb=Math.sin(beta*D),cg=Math.cos(gamma*D),sg=Math.sin(gamma*D);
  const x=[ca*cg-sa*sb*sg,sa*cg+ca*sb*sg,-cb*sg],y=[-sa*cb,ca*cb,sb],z=[ca*sg+sa*sb*cg,sa*sg-ca*sb*cg,cb*cg];
  const c=Math.cos(screen*D),s=Math.sin(screen*D);
  return {r:x.map((v,i)=>v*c-y[i]*s),u:x.map((v,i)=>v*s+y[i]*c),f:z.map(v=>-v)}
 }
 // Turn a direction clockwise (seen from above) by deg: a north vector turned by 90 points east.
 const turn=([e,n,up],deg)=>{const c=Math.cos(deg*D),s=Math.sin(deg*D);return [e*c+n*s,n*c-e*s,up]};
 // iOS gives a relative alpha plus the compass heading of the device's top edge. The top edge's relative heading
 // is -alpha while |beta| < 90, so the offset that makes the frame north-referenced is heading + alpha. It is
 // only read while the device is reasonably flat: tilted past vertical the top edge points behind the user and
 // the compass may describe either end.
 const FLAT_BETA=70,FLAT_GAMMA=50;
 const compassOffset=(heading,alpha,beta,gamma)=>Math.abs(beta)<=FLAT_BETA&&Math.abs(gamma)<=FLAT_GAMMA?wrap(heading+alpha):null;
 const screenAngle=()=>wrap(Number(window.orientation??globalThis.screen?.orientation?.angle)||0);

 // ---- State ---------------------------------------------------------------------------------------------------
 let on=false,live=true,asking=false,angles=null,source=null,offset=0,aligned=false,accuracy=null,nudged=0,
     smooth=null,stamp=0,timer=0,model=null,modelKey='';
 const inEarth=()=>observatory.active&&observatory.kind()==='earth'&&!$('earthPane').hidden;
 const host=()=>observatory.earthAr;
 function declination(){
  const {lat,lon}=host().site(),now=Date.now(),key=[lat.toFixed(2),lon.toFixed(2),Math.floor(now/864e5)].join();
  if(key!==modelKey){modelKey=key;model=magnetic(lat,lon,0,yearOf(now))}
  return model
 }
 const usesNorth=()=>source==='compass'||source==='absolute';
 const heading=()=>offset+(usesNorth()&&aligned?declination()?.dec||0:0)+nudged;
 function reading(e){
  if(!on||![e.alpha,e.beta,e.gamma].every(Number.isFinite))return;
  const compass=Number.isFinite(e.webkitCompassHeading);
  const next=compass?'compass':e.type==='deviceorientationabsolute'||e.absolute===true?'absolute':'relative';
  // Some browsers send both a relative and an absolute stream: keep the absolute one.
  if(source==='absolute'&&next==='relative')return;
  const first=!angles||source!==next;
  angles=[e.alpha,e.beta,e.gamma];source=next;
  if(first){
   // Start where the view already looks, until a compass says where north is.
   const f=axes(...angles,screenAngle()).f;
   offset=next==='absolute'?0:wrap(host().site().az-Math.atan2(f[0],f[1])/D);
   aligned=next==='absolute';smooth=null
  }
  if(compass){
   accuracy=e.webkitCompassAccuracy;
   const want=accuracy<0?null:compassOffset(e.webkitCompassHeading,...angles);
   if(want!=null){offset=aligned?wrap(offset+signed(want-offset)*.1):want;aligned=true}
  }
  observatory.invalidate();
  report()
 }
 const unit=v=>{const n=Math.hypot(...v)||1;return v.map(x=>x/n)};
 // The camera for this frame, or null. az and alt are where the back of the device points (degrees).
 function view(){
  if(!on||!angles||!inEarth())return null;
  const now=performance.now(),k=smooth?1-Math.exp(-Math.min(.5,(now-stamp)/1000)/.08):1;stamp=now;
  const a=axes(...angles,screenAngle()),deg=heading(),want={f:turn(a.f,deg),u:turn(a.u,deg)};
  // Low-pass the sensor jitter, then keep the three axes square.
  const mix=(p,q)=>unit(p.map((x,i)=>x+(q[i]-x)*k));
  const f=smooth?mix(smooth.f,want.f):want.f,raw=smooth?mix(smooth.u,want.u):want.u;
  const dot=raw[0]*f[0]+raw[1]*f[1]+raw[2]*f[2],u=unit(raw.map((x,i)=>x-dot*f[i]));
  const r=[f[1]*u[2]-f[2]*u[1],f[2]*u[0]-f[0]*u[2],f[0]*u[1]-f[1]*u[0]];
  smooth={f,u};
  // Draw again until the view has caught up, even if the sensor goes quiet.
  if(Math.hypot(...f.map((x,i)=>x-want.f[i]),...u.map((x,i)=>x-want.u[i]))>1e-4)observatory.invalidate();
  return {az:wrap(Math.atan2(f[0],f[1])/D),alt:Math.asin(Math.max(-1,Math.min(1,f[2])))/D,rot:[...r,...u,...f]}
 }
 // An arrow toward a chosen target that is off screen. goal: {name, v:[east,north,up]}.
 function overlay(c,w,h,rot,goal){
  if(!on||!goal)return;
  const [x,y,z]=[0,3,6].map(i=>rot[i]*goal.v[0]+rot[i+1]*goal.v[1]+rot[i+2]*goal.v[2]);
  const scale=host().scale(w,h),X=w/2+scale*x/Math.max(.001,1+z),Y=h/2-scale*y/Math.max(.001,1+z);
  if(z>-.9&&X>24&&X<w-24&&Y>90&&Y<h-50)return;
  const angle=Math.atan2(-y,x),R=Math.min(w,h)*.3,px=w/2+R*Math.cos(angle),py=h/2+R*Math.sin(angle);
  const away=Math.round(Math.acos(Math.max(-1,Math.min(1,z)))/D);
  c.save();c.translate(px,py);c.rotate(angle);c.fillStyle='#8df2e3';c.shadowColor='#000';c.shadowBlur=5;
  c.beginPath();c.moveTo(20,0);c.lineTo(-10,-13);c.lineTo(-4,0);c.lineTo(-10,13);c.closePath();c.fill();c.restore();
  c.save();c.font='600 13px Inter, sans-serif';c.textAlign='center';c.fillStyle='#b2ffed';c.shadowColor='#000';c.shadowBlur=4;
  c.fillText(goal.name+' · '+away+'° away'+(goal.v[2]<0?' · below horizon':''),px,py+32);c.restore()
 }

 // ---- Controls ------------------------------------------------------------------------------------------------
 const style=document.createElement('style');
 style.textContent='#arUi{position:absolute;right:14px;bottom:46px;z-index:2;display:flex;flex-direction:column;align-items:flex-end;gap:8px;max-width:min(330px,calc(100% - 28px));pointer-events:none}#arUi[hidden],#arCard[hidden],#arHere[hidden]{display:none!important}#arUi>*{pointer-events:auto}#observatory #arUi button{min-height:44px;border-radius:24px;padding:0 18px;border:1px solid #91e6dc85;background:#0d222df5;color:#affbe8;touch-action:manipulation}#observatory #arUi button[aria-pressed=true]{background:#95efda;color:#092126;font-weight:700}#arCard{margin-right:58px;padding:9px 12px;border-radius:14px;border:1px solid #9ae8e442;background:#081224e8;color:#dbe8f7;font-size:12.5px;line-height:1.45;text-align:left}#arCard p{margin:0 0 3px}#arCard .arNote{margin:3px 0 0;color:#9fb3c9;font-size:11.5px}#arRow{display:flex;align-items:center;gap:8px;margin:2px 0}#observatory #arUi #arHere{flex:none;padding:0 12px;font-size:12.5px}#observatory #arCard i{display:inline;position:static;width:auto;height:auto;background:none;border:0;font-style:normal;font-weight:700;font-size:10px;text-transform:uppercase;letter-spacing:.8px;margin-right:5px;color:#95efda}#arCard i.model{color:#ffd59a}#obScene:has(#tripLaunch:not([hidden])) #arUi{bottom:134px}@media(max-width:860px){#arUi{right:12px}}@media(max-height:560px){#arUi{right:72px;bottom:38px;max-width:300px;gap:6px}#arCard{margin-right:0;max-height:88px;overflow:auto}#arCard .arNote{display:none}}@media(max-height:560px) and (min-width:600px){#arUi{flex-direction:row;align-items:flex-end;max-width:min(460px,calc(100% - 90px))}#arCard{flex:1;max-height:136px}#arCard p{margin:0}}';
 document.head.append(style);
 const ui=document.createElement('div');ui.id='arUi';ui.hidden=true;
 ui.innerHTML='<div id="arCard" hidden><p id="arTime"></p><p id="arCompass" role="status"></p><div id="arRow"><p id="arSite"></p><button type="button" id="arHere">Use my location</button></div><p class="arNote">Sensors can be off by several degrees: drag sideways to line up. Sky colour and ground are illustration.</p></div><button type="button" id="arToggle" aria-pressed="false">Point at the sky</button>';
 $('obScene').append(ui);
 const tag=(cls,label)=>'<i class="'+cls+'">'+label+'</i>';
 let shown='';
 function compassText(){
  if(!angles)return 'Waiting for the motion sensors…';
  if(source==='relative')return 'This device gives no compass. Drag sideways until a known star or planet lines up.';
  if(!aligned)return tag('','Compass')+'Hold the device flat for a moment so the compass can find north, then raise it.';
  const m=declination(),bad=source==='compass'&&(accuracy<0||accuracy>25);
  const north=m?tag('model','Model')+'True north: WMM2025 declination '+(m.dec<0?'−':'+')+Math.abs(m.dec).toFixed(1)+'°':'Magnetic north only: the WMM2025 model does not cover this date';
  return tag('','Observed')+(bad?'Compass needs calibrating: move the device in a figure 8, away from metal and magnets.':source==='compass'&&accuracy>=0?'Compass ±'+Math.round(accuracy)+'°':'Device orientation')+'<br>'+north+
   (m&&m.H<2000?'<br>Near a magnetic pole: the compass cannot be trusted here.':m&&m.H<6000?'<br>Weak horizontal field here: check against a known star.':'')
 }
 function report(){
  if(!on)return;
  const site=host().site(),preset=site.city!=='device'&&site.city!=='custom';
  const next=[live,compassText(),site.place,preset].join('|');
  if(next===shown)return;shown=next;
  $('arTime').textContent=live?'Live sky · now':'Your chosen time · press Now for live';
  $('arCompass').innerHTML=compassText();
  $('arSite').textContent='Sky for '+site.place;
  $('arHere').hidden=!preset
 }
 function paint(){
  $('arToggle').setAttribute('aria-pressed',String(on));
  $('arToggle').textContent=on?'Stop pointing':'Point at the sky';
  $('arCard').hidden=!on
 }
 const listen=(add)=>{for(const k of ['deviceorientationabsolute','deviceorientation'])window[add?'addEventListener':'removeEventListener']?.(k,reading)};
 async function start(){
  if(on||asking)return;
  const Sensor=window.DeviceOrientationEvent;
  if(!Sensor){note('This device has no motion sensors. Drag to look around instead.');return}
  // iOS asks only from a tap, so this call comes before anything that waits.
  if(typeof Sensor.requestPermission==='function'){
   asking=true;let answer;
   try{answer=await Sensor.requestPermission()}catch(e){console.warn(e)}
   asking=false;
   // Chromium can answer 'prompt': listen anyway, and the no-data timeout below covers a silent sensor.
   if(answer!=='granted'&&answer!=='prompt'){note('Motion access was not allowed. Reload the page to be asked again, or drag to look around.');return}
  }
  if(!inEarth())return;
  on=true;live=true;angles=null;source=null;offset=0;aligned=false;accuracy=null;nudged=0;smooth=null;modelKey='';shown='';
  host().enter();listen(true);paint();report();
  timer=setTimeout(()=>{if(on&&!angles){stop();note('No motion sensor data on this device. Drag to look around instead.')}},2500)
 }
 function stop(){
  if(!on)return;
  on=false;clearTimeout(timer);listen(false);angles=smooth=null;paint();host().leave()
 }
 $('arToggle').onclick=()=>{if(on)stop();else start()};
 $('arHere').onclick=()=>$('earthHere').onclick?.();
 // The button belongs to the Earth view only. Leaving that view, or covering it with Research, ends pointing.
 const sync=()=>{const root=$('observatory'),here=!root.hidden&&!$('earthPane').hidden;ui.hidden=!here;if(!here||root.inert)stop()};
 if(window.MutationObserver){
  const watch=new window.MutationObserver(sync);
  for(const id of ['observatory','earthPane'])watch.observe($(id),{attributes:true,attributeFilter:['hidden','inert']})
 }
 sync();
 window.addEventListener('keydown',e=>{if(on&&e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();stop()}},true);

 return {
  start,stop,view,overlay,report,sync,
  get active(){return on},
  get live(){return on&&live},
  // The user chose a time (or played one): keep pointing, stop following the clock.
  hold(){live=false;report()},
  resume(){live=true;report()},
  // Drag sideways while pointing: the sky follows the finger and stays turned by that much.
  nudge(deg){nudged=wrap(nudged+deg);observatory.invalidate()},
  recenter(){nudged=0;observatory.invalidate()},
  math:{magnetic,axes,turn,compassOffset,yearOf}
 }
})();
