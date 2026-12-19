'use strict';
// Pass stable catalog keys between views. A row in the bright-star file is
// not a Gaia index, and filtering out unknown distances leaves holes in HYG.
const StarLink=(()=>{
 const O=observatory,bar=$('sharedStar');
 function ref(o){
  if(o?.hyg)return {catalog:'hyg',key:o.hyg.h};
  if(o?.host)return {catalog:'host',key:o.host.name};
  if(o?.kind===1)return {catalog:'host',key:o.p[0]};
  if(o?.index!=null&&!previewStars)return {catalog:'gaia',key:o.index};
  return null
 }
 function source(){
  if(cinema.active)return null;
  if(O.active){
   const a=O.snapshot();
   if(a.kind==='systems'||a.pointing)return {catalog:'host',key:a.host||a.pointing};
   if(a.selected>=0)return {catalog:a.localGaia?'gaia':'hyg',key:a.selected};
   return null
  }
  return ref(picked)||(!picked&&mode?ref(anim?.target||center):null)
 }
 async function resolve(r){
  if(r.catalog==='host'){
   const host=(await Explorer.ready()).find(h=>h.name===r.key);
   if(host)return {host}
  }else if(r.catalog==='hyg'){
   await visibility.loadBright();
   const hyg=visibility.bright?.find(h=>h.h===r.key);
   if(hyg)return {hyg}
  }else if(r.catalog==='gaia'&&!previewStars&&r.key<starCount){
   return {index:r.key,id:starInfo(r.key).id}
  }
  return null
 }
 const same=(a,b)=>!!a&&a.catalog===b?.catalog&&a.key===b.key;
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
  if(!r||!live())return;
  if(k==='earth'){
   if(same(r,source()))return;
   if(r.catalog==='host'){
    const o=await resolve(r);if(live()&&o)O.aimHost(o.host)
   }else if(r.catalog==='gaia'&&r.key>=150000){
    note('Earth covers the first 150,000 local Gaia stars. This target is outside that sample.')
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
   const [x,y,z]=o.hyg?.p||o.host?.p||xyz(o.index,0);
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
 function draw(){
  bar.hidden=!picked?.linked||ui.hidden||record||stillShot||!$('inspector').hidden;
  if(!picked?.linked||ui.hidden||record||stillShot)return;
  const p=centerAt(picked),{project}=proj3(),[u,v]=project([0,0,0]),[x,y]=project(p);
  const distance=(Math.hypot(...p)*3.26156).toLocaleString('en-US',{maximumFractionDigits:1});
  const label=centerName(picked);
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
 $('sharedFly').onclick=()=>{if(picked?.linked)flyTo(picked)};
 $('sharedClear').onclick=()=>{clearPick();bar.hidden=true};
 return {source,ref,same,resolve,apply,draw}
})();
