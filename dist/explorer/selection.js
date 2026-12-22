'use strict';
// Pass stable catalog keys between views. A row in the bright-star file is
// not a Gaia index, and filtering out unknown distances leaves holes in HYG.
const StarLink=(()=>{
 const O=observatory,bar=$('sharedStar');
 // A saved Gaia row can be projected even after its GPU page is unloaded.
 // Coordinates are Galactic pc at J2017.5, velocities pc/year. Keep the source
 // ID as a string: Gaia identifiers exceed Number's integer precision.
 const vec=(v,max)=>Array.isArray(v)&&v.length===3&&v.every(x=>Number.isFinite(x)&&Math.abs(x)<=max);
 function valid(r){
  if(!r)return false;
  const {catalog,key,point}=r;
  if(catalog==='host')return typeof key==='string'&&key.length>0&&key.length<=256;
  if(!Number.isInteger(key)||key<0)return false;
  if(catalog==='hyg')return key<25570;
  if(catalog!=='gaia'||key>=30000000)return false;
  if(point==null)return true; // old saved views contain only the catalog key
  return typeof point.id==='string'&&/^[0-9]{1,20}$/.test(point.id)&&
   vec(point.p,1e5)&&Math.hypot(...point.p)>0&&vec(point.v,1)&&
   [point.mag,point.bp,point.rv,point.temp].every(Number.isFinite)&&
   Math.abs(point.mag)<=35&&Math.abs(point.bp)<=35&&Math.abs(point.rv)<2e7&&point.temp>=0&&point.temp<=65535
 }
 function gaiaRef(key){
  if(!Number.isInteger(key)||key<0||previewStars||key>=starCount)return null;
  const {id,x,y,z,vx,vy,vz,mag,bp,rv,temp}=starInfo(key);
  const point={id,p:[x,y,z],v:[vx,vy,vz].map(a=>a*1.022712e-6),mag,bp,rv,temp};
  return {catalog:'gaia',key,point}
 }
 function ref(o){
  if(o?.gaia)return o.gaia;
  if(o?.hyg)return {catalog:'hyg',key:o.hyg.h};
  if(o?.host)return {catalog:'host',key:o.host.name};
  if(o?.kind===1)return {catalog:'host',key:o.p[0]};
  if(o?.index!=null)return gaiaRef(o.index);
  return null
 }
 function source(){
  if(cinema.active)return null;
  if(O.active){
   const a=O.snapshot();
   if(a.kind==='systems'||a.pointing)return {catalog:'host',key:a.host||a.pointing};
   if(a.target?.catalog==='gaia')return a.target;
   if(a.selected>=0)return (a.localGaia&&O.earthGaiaRef?.())||{catalog:a.localGaia?'gaia':'hyg',key:a.selected};
   return null
  }
  return ref(picked)||(!picked&&mode?ref(anim?.target||center):null)
 }
 async function resolve(r){
  if(!valid(r))return null;
  if(r.catalog==='host'){
   const host=(await Explorer.ready()).find(h=>h.name===r.key);
   if(host)return {host}
  }else if(r.catalog==='hyg'){
   await visibility.loadBright();
   const hyg=visibility.bright?.find(h=>h.h===r.key);
   if(hyg)return {hyg}
  }else if(r.catalog==='gaia'){
   if(!previewStars&&r.key<starCount){
    const id=starInfo(r.key).id;
    if(!r.point||r.point.id===id)return {index:r.key,id}
   }
   if(r.point)return {gaia:r}
  }
  return null
 }
 const same=(a,b)=>!!a&&a.catalog===b?.catalog&&a.key===b.key&&
  (!a.point||!b.point||a.point.id===b.point.id);
 // This supplemental marker has its own type. Never treat its row as an
 // index into a smaller live page or its G magnitude as a visual V.
 const position=centerAt,labelFor=centerName,flight=flyTo,inspect=details;
 centerAt=o=>o.gaia?add(o.gaia.point.p,o.gaia.point.v,year):position(o);
 centerName=o=>o.gaia?'Gaia '+o.gaia.point.id:labelFor(o);
 flyTo=o=>{
  if(!o.gaia)return flight(o);
  stop();resetFlight();wideOrbit=false;on('orbitAll',false);changeCenter({free:true});
  anim={t:performance.now(),start:[...base,dist],target:{gaia:o.gaia},radius:3};
  $('modeHint').hidden=true;
  if(W<=750){$('inspector').hidden=true;$('layers').classList.add('closed')}
 };
 details=o=>{
  if(!o.gaia)return inspect(o);
  stop();picked=o;pop();$('inspector').hidden=false;
  $('focus').innerHTML=icon('focus')+'Fly to target';
  const a=o.gaia.point;
  put('iname',centerName(o));
  const rows=['Saved Gaia position · outside the loaded sample',
   (Math.hypot(...a.p)*3.26156).toFixed(2)+' ly at J2017.5','G magnitude · '+a.mag.toFixed(2),
   'Radial velocity · '+a.rv.toFixed(2)+' km/s',a.temp?'Temperature · '+a.temp+' K':'Temperature unavailable'];
  $('idata').replaceChildren(...rows.map(t=>{const el=document.createElement('p');el.textContent=t;return el}));
  dirty=true
 };
 for(const name of ['magTarget','magHere']){
  const select=$(name).onclick;
  $(name).onclick=()=>{
   const o=picked||anim?.target||center;
   if(!o?.gaia)return select();
   const {p,v}=o.gaia.point;
   if(hostsAlone()){hostSolo=false;updateHosts()}
   visibility.restore({...visibility.save(),enabled:true,origin:{name:centerName(o),p,v,idx:o.gaia.key}});
   note('Brightness from '+centerName(o))
  }
 }
 function frame(o){
  stop();pauseMotion();resetFlight();changeCenter({free:true});
  wideOrbit=false;on('orbitAll',false);
  // View the Sun-star baseline broadside. Scale against the short viewport
  // dimension so both endpoints stay visible on portrait displays.
  const p=centerAt(o);
  base=p.map(x=>x/2);yaw=Math.atan2(-p[2],p[0]);pitch=bank=0;lens=1;
  dist=Math.max(.2,Math.hypot(...p)*(H<560?2.85:2.1));
  $('layers').classList.add('closed');$('modeHint').hidden=true;dirty=true
 }
 async function apply(k,r,keep,live){
  if(!valid(r)||!live())return;
  // Our Solar System (task 037) is the origin of Space and Sky: there is no star to select, and nothing is missing.
  if(r.catalog==='host'&&typeof Sol!=='undefined'&&r.key===Sol.host.name)return;
  if(k==='earth'){
   if(same(r,source()))return;
   if(r.catalog==='host'){
    const o=await resolve(r);if(live()&&o)O.aimHost(o.host)
   }else if(r.catalog==='gaia'&&r.key>=150000){
    const loaded=gaiaRef(r.key),row=same(loaded,r)?loaded:r;
    if(row.point)O.pointGaia(row);
    else note('This old view has no saved position. Load the original sample in Space first.')
   }else await O.point(r.key,r.catalog==='gaia');
   return
  }
  if(!['space','sky','discover'].includes(k))return;
  const o=await resolve(r);
  if(!live())return;
  if(!o){
   note(r.catalog==='hyg'&&visibility.bright?'No reliable distance for this star. Cannot place it in Space.':'Star unavailable in this sample. Check the catalog or load a larger sample.');
   return
  }
  if(k==='sky'){
   const [x,y,z]=o.hyg?.p||o.host?.p||o.gaia?.point.p||xyz(o.index,0);
   const l=Math.atan2(y,x)*180/Math.PI,b=Math.atan2(z,Math.hypot(x,y))*180/Math.PI;
   if(!keep){stop();lon=l;lat=b;fov=Math.min(18,Math.max(.5,2*(90-Math.abs(b))));roll=0;$('layers').classList.add('closed')}
   picked={...o,skyLink:[l,b]};$('inspector').hidden=true;dirty=true;
   return
  }
  if(o.host){
   if(year&&!o.host.v){year=0;note('Showing catalog epoch. Motion is unavailable for this host.')}
   hostMode=true;hostMin=Math.min(hostMin,o.host.planets.length);
   if(o.host.d>hostRadius)hostRadius=ranges7.find(n=>n>=o.host.d)||ranges7.at(-1);
   updateHosts()
  }
  if(!keep)frame(o);
  picked={...o,linked:true};$('inspector').hidden=true;dirty=true
 }
 // Keep the star label out of the path of the right-hand navigation rail.
 const ring=reticle;
 reticle=(x,y,label)=>{
  if(!mode||!picked?.linked||x+24+label.length*8<W-78)return ring(x,y,label);
  ring(x,y,'');
  ctx.save();ctx.font='13px Inter,system-ui';ctx.fillStyle='#fff';ctx.shadowColor='#000';ctx.shadowBlur=5;
  ctx.textAlign='right';ctx.fillText(label,Math.min(x+12,W-80),y+32);ctx.restore()
 };
 const sky=drawSky;
 drawSky=()=>{
  sky();
  if(!picked?.skyLink||ui.hidden||record||stillShot)return;
  const [l,b]=picked.skyLink,k=Math.max(W,H)/fov,x=wrap(lon-l)*k,y=(lat-b)*k;
  reticle(W/2+Math.cos(roll)*x-Math.sin(roll)*y,H/2+Math.sin(roll)*x+Math.cos(roll)*y,centerName(picked))
 };
 // A sample can finish loading after a saved view is shown. Only adopt the
 // full row when its source ID agrees, even if a different row has that key.
 function rejoin(o){
  const r=o?.gaia;
  if(!r||previewStars||r.key>=starCount)return;
  const id=starInfo(r.key).id;
  if(id!==r.point.id)return;
  delete o.gaia;o.index=r.key;o.id=id;dirty=true
 }
 function draw(){
  rejoin(picked);rejoin(anim?.target);rejoin(center);
  const extra=picked||anim?.target||center;
  if(extra?.gaia){
   $('magTarget').disabled=false;
   $('magHere').hidden=!picked?.gaia;
   if(!ui.hidden&&!record&&!stillShot){
    const [x,y]=proj3().project(centerAt(extra));
    reticle(x,y,centerName(extra))
   }
  }
  bar.hidden=!picked?.linked||ui.hidden||record||stillShot||!$('inspector').hidden;
  if(!picked?.linked||ui.hidden||record||stillShot)return;
  const p=centerAt(picked),{project}=proj3(),[u,v]=project([0,0,0]),[x,y]=project(p);
  const distance=(Math.hypot(...p)*3.26156).toLocaleString('en-US',{maximumFractionDigits:1});
  const label=centerName(picked);
  const action=anim?.target?'Arrive':same(ref(center),ref(picked))?'Show distance':'Fly there';
  if($('sharedFly').textContent!==action)put('sharedFly',action);
  if($('sharedName').textContent!==label)put('sharedName',label);
  const subtitle=distance+' ly from Sun';
  if($('sharedDistance').textContent!==subtitle)put('sharedDistance',subtitle);
  ctx.save();
  if(u>=0&&u<W&&v>=0&&v<H){
   if(!hostMode){ctx.font='bold 13px Inter,system-ui';ctx.fillStyle='#ffe0a6';ctx.fillText('Sun',u-37,v+4)}
   if(x>=0&&x<W&&y>=0&&y<H){
    ctx.strokeStyle='#adffec99';ctx.lineWidth=1.25;ctx.setLineDash([4,5]);
    ctx.beginPath();ctx.moveTo(u,v);ctx.lineTo(x,y);ctx.stroke()
   }
  }
  if(x>=0&&x<W&&y>=0&&y<H){
   ctx.fillStyle='#fff';ctx.shadowColor='#87ddff';ctx.shadowBlur=10;
   ctx.beginPath();ctx.arc(x,y,3.2,0,Math.PI*2);ctx.fill()
  }
  ctx.restore()
 }
 $('sharedInfo').onclick=()=>{if(picked?.linked)details(picked)};
 $('sharedFly').onclick=()=>{
  if(!picked?.linked)return;
  if(anim?.target){arrive();dirty=true;return}
  Desk.move(()=>{
   if(same(ref(center),ref(picked)))frame(picked);
   else{flyTo(picked);if(matchMedia('(prefers-reduced-motion: reduce)').matches)arrive()}
  })
 };
 $('sharedClear').onclick=()=>{clearPick();bar.hidden=true};
 return {source,ref,same,resolve,apply,draw,valid}
})();
