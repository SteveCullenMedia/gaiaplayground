'use strict';
// Single-star shots use the selected star's catalog position. They never
// manufacture planets, stellar radii, orbital periods or surface observations.
const FlightStory=(()=>{
 const finiteVector=a=>Array.isArray(a)&&a.length===3&&a.every(x=>Number.isFinite(x)&&Math.abs(x)<1e6);
 function valid(f){
  return !!f&&(f.colorIndex==null||Number.isFinite(f.colorIndex))&&StarLink.valid(f.ref)&&typeof f.name==='string'&&f.name.length>0&&f.name.length<=180&&
   Number.isFinite(f.temp)&&f.temp>=0&&f.temp<1e7&&finiteVector(f.p)&&finiteVector(f.v)
 }
 async function create(ref){
  const o=await StarLink.resolve(ref);
  if(!o)return null;
  const a=o.hyg||ref.point||o.host;
  if(!a)return null;
  const point={ref,name:centerName(o),p:a.p.slice(),v:(a.v||[0,0,0]).map(x=>o.host?x*1.022712e-6:x),temp:Math.max(0,a.temp||0)};
  if(o.hyg&&Number.isFinite(o.hyg.color))point.colorIndex=o.hyg.color;
  if(!valid(point))return null;
  const p=point.p,d=Math.hypot(...p),angle=Math.atan2(-p[2],p[0])*180/Math.PI;
  if(!(d>0))return null;
  const keys=[Cinema.key(0,angle,0,d*1.8,55,0,0,p.map(x=>x*.5)),
   Cinema.key(.32,angle+15,5,d*.61,52,-3,0,p),
   Cinema.key(.59,angle+48,12,Math.min(1.5,d*.18),46,1,0,p),
   Cinema.key(.77,angle+88,17,.18,45,0,0,p),
   Cinema.key(1,angle+136,8,Math.min(12,d*.65),55,0,0,p)];
  return {id:-3,name:point.name+' · From the Sun',caption:(d*3.26156).toLocaleString('en-US',{maximumFractionDigits:1})+' light-years from the Sun at J2017.5',
   point,keys,duration:15,playhead:.68,portrait:false,square:false,titles:true,color:0,light:.92,size:1,hosts:false,trails:false}
 }
 function render(c,w,h,point,t,titles){
  // Project on every frame, including when users edit camera keys.
  const p=add(point.p,point.v,year),{project,eye}=proj3(),[x,y]=project(p);
  if(x< -w||y< -h||x>2*w||y>2*h)return;
  const d=Math.hypot(...add(p,eye,-1)),r=clamp(.058*Math.min(w,h)/Math.max(.05,d),3,Math.min(w,h)*.197);
  c.save();c.globalAlpha=1;c.shadowBlur=0;
  // Map HYG B-V to an illustrative shader palette. Only catalog
  // temperatures are shown as numerical readings in titles.
  const color=point.colorIndex;
  const palette=color==null?0:color<0?18000:color<.4?9000:color<.9?5700:color<1.4?4400:3200;
  if(r>7)Tours.sun(c,{star:true,name:point.name,temp:point.temp||palette},x,y,r,t);
  else{
   c.fillStyle='#fff';c.shadowBlur=14;c.shadowColor='#a2dcff';c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()
  }
  if(titles&&t>.32){
   c.globalAlpha=clamp((t-.32)*12,0,1);c.textAlign='left';c.fillStyle='#efffff';c.shadowColor='#000';c.shadowBlur=9;
   c.font='bold 27px Inter, system-ui';c.fillText(point.name,46,h-123,w-92);
   c.font='17px Inter, system-ui';c.fillStyle='#bae8e5';
   c.fillText((point.temp?Math.round(point.temp).toLocaleString('en-US')+' K  ·  ':'')+'Illustrated surface  ·  Radius enlarged',46,h-93,w-92)
  }
  if(point.ref.catalog==='hyg'){
   c.globalAlpha=1;c.fillStyle='#cadaee';c.font='14px Inter,system-ui';c.textAlign='right';
   c.fillText('HYG 4.1 · David Nash · CC BY-SA 4.0',w-28,31,w-56)
  }
  c.restore()
 }
 return {valid,create,render}
})();
