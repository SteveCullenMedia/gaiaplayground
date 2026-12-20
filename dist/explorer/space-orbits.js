// The same camera basis as Space, translated to the host before projection.
// Coordinates in AU retain small displacements even thousands of ly from home.
// The unknown orbital nodes and phases use the Systems illustration convention.
const SpaceOrbits=(()=>{
 const {hypot,min,max,sqrt,abs,atan2}=Math, tau=2*Math.PI;
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
 const ramp=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
 function position(p,days){
  if(p.star||!(p.a>0))return [0,0,0];
  const [x,z]=Orbits.position(p,p.period>0?(days%p.period+p.period)%p.period:0);
  return [x,0,z]
 }
 function range(model){return 3.5*(model.extent>0?model.extent:1)}
 function draw(c,model,{w,h,eye,f,r,u,scale,days=0,selected,labels=true,effects=true,trueSize=false,alpha=1}){
  if(!model||!(w>0&&h>0&&scale>0&&alpha>0))return [];
  const extent=model.extent||1,near=extent*1e-9,short=min(w,h),cx=w/2,cy=h/2;
  const focus=model.plotted.find(p=>p.name===selected);
  const cam=v=>[dot(v,r),-dot(v,u),dot(v,f)],sun=cam(eye.map(x=>-x));
  const distance=hypot(...eye),span=scale*extent/max(distance,near);
  const detail=ramp((span-1)/max(16,short*.07));
  // Project an infinitesimal vector in the tangent plane, including when
  // the star is behind the camera. The shader expects the outward angle.
  const angle=(q,v)=>atan2(v[1]*q[2]-q[1]*v[2],v[0]*q[2]-q[0]*v[2]);
  const objects=[];
  for(const p of [model.star,...model.plotted]){
   const xyz=position(p,days),v=sub(xyz,eye),q=cam(v),z=q[2];
   if(z<=near)continue;
   const x=cx+q[0]*scale/z,y=cy+q[1]*scale/z;
   const actual=p.radius>0?p.radius*scale/z:0;
   const size=min(1.35,max(.76,short/760));
   const minimum=p.star?3+detail*(22*size-3):
     detail*(p===focus?13:6.5)*size*(.84+.16*min(3,sqrt(p.r||1)));
   const radius=trueSize?actual:hypot(actual,minimum);
   objects.push({p,xyz,q,x,y,z,actual,r:radius,depth:hypot(...v)})
  }
  objects.sort((a,b)=>a.z-b.z);
  // Compress only decorative enlargement in a tight conjunction. Distances,
  // semimajor axes and the lower bound set by the catalog radius are untouched.
  for(const item of objects){
   if(trueSize)continue;
   if(item.p===focus){
    const host=objects.find(o=>o.p.star);
    if(host){
     const gap=hypot(host.x-item.x,host.y-item.y);
     item.r=max(item.actual,min(item.r,max(2,.41*gap)))
    }
    continue
   }
   for(const other of objects){
    if(item===other)continue;
    const gap=hypot(item.x-other.x,item.y-other.y);
    const allowance=other.p===focus?max(0,gap-other.r-2):gap*(item.p.star?.62:.35);
    item.r=max(item.actual,min(item.r,max(item.p.star?3+detail*5:1.6,allowance)))
   }
  }
  const visible=objects.filter(o=>{
   const rad=max(2,o.r);
   return o.x+rad>=0&&o.x-rad<=w&&o.y+rad>=0&&o.y-rad<=h
  });
  const pathOpacity=detail*(1-.83*ramp(((objects.find(o=>o.p===focus)?.r||0)/short-.05)/.15));
  c.save();c.globalCompositeOperation='source-over';c.globalAlpha=min(1,alpha);
  c.lineJoin='round';c.lineCap='round';c.shadowBlur=0;
  // Split strokes at each visible disk's depth. This also handles edge-on
  // orbits that cross the front of the stellar disk in projection.
  const cuts=visible.map(o=>o.z);
  const layers=Array.from({length:cuts.length+1},()=>Array.from({length:4},()=>[]));
  // An orbit passes through its own body's center. Keep that guide behind
  // the full disk even where the near half of the orbit points at the viewer.
  let owner=0;
  function line(a,b,style){
   if(a[2]>b[2])[a,b]=[b,a];
   if(b[2]<=near)return;
   const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
   let start=0,end=1;
   // Homogeneous clipping bounds every canvas coordinate, even when a
   // segment passes through the camera during a close encounter.
   function clip(d,rate){
    if(rate>0)start=max(start,-d/rate);
    else if(rate<0)end=min(end,-d/rate);
    else if(d<0)return false;
    return end>start
   }
   if(!clip(a[2]-near,dz))return;
   for(const sign of [-1,1]){
    if(!clip((cx+3)*a[2]+sign*scale*a[0],(cx+3)*dz+sign*scale*dx)||
       !clip((cy+3)*a[2]+sign*scale*a[1],(cy+3)*dz+sign*scale*dy))return
   }
   const X=t=>cx+(a[0]+dx*t)*scale/(a[2]+dz*t);
   const Y=t=>cy+(a[1]+dy*t)*scale/(a[2]+dz*t);
   for(let j=0;j<layers.length&&start<end;j++){
    if(j<cuts.length&&cuts[j]<=a[2]+dz*start)continue;
    const stop=j<cuts.length&&dz>0?min(end,(cuts[j]-a[2])/dz):end;
    if(stop>start){
     const x=X(start),y=Y(start),x1=X(stop),y1=Y(stop);
     let layer=j;
     if(j<owner){
      const o=visible[owner-1],vx=x1-x,vy=y1-y;
      const t=min(1,max(0,((o.x-x)*vx+(o.y-y)*vy)/(vx*vx+vy*vy||1)));
      if(hypot(o.x-x-vx*t,o.y-y-vy*t)<o.r+1.5)layer=owner
     }
     layers[layer][style].push(x,y,x1,y1)
    }
    start=stop
   }
  }
  if(pathOpacity>.001)for(const p of model.plotted){
   if(p.a*scale/max(near,distance)<1.4)continue;
   owner=visible.findIndex(o=>o.p===p)+1;
   const style=p===focus?1:0;
   const point=E=>{
    const [x,z]=Orbits.ellipse(p,E);
    return [sun[0]+r[0]*x+r[2]*z,sun[1]-u[0]*x-u[2]*z,sun[2]+f[0]*x+f[2]*z]
   };
   // Bound perspective error near a low pass without oversampling the far side.
   function arc(t,a,s,b,level){
    const bound=(s-t)*p.a;
    const far=max(a[2],b[2])+bound;
    if(far<near||abs(a[0])-bound>(cx+3)*far/scale||abs(a[1])-bound>(cy+3)*far/scale)return;
    if(level<9&&bound*(s-t)*scale>1.5*max(near,min(a[2],b[2]))){
     const m=(t+s)*.5,mid=point(m);
     arc(t,a,m,mid,level+1);arc(m,mid,s,b,level+1)
    }else line(a,b,style)
   }
   let prev=point(0);
   for(let j=1;j<=96;j++){
    const next=point(tau*j/96);arc(tau*(j-1)/96,prev,tau*j/96,next,0);prev=next
   }
   if(p.period>0){
    prev=cam(sub(position(p,days),eye));
    for(let j=1;j<=24;j++){
     const frac=j/24;
     const next=cam(sub(position(p,days-.045*p.period*frac*frac),eye));
     line(prev,next,style+2);prev=next
    }
   }
  }
  function paths(i){
   c.save();c.globalAlpha*=pathOpacity;
   layers[i].forEach((coords,k)=>{
    if(!coords.length)return;
    c.beginPath();
    for(let j=0;j<coords.length;j+=4){
     c.moveTo(coords[j],coords[j+1]);c.lineTo(coords[j+2],coords[j+3])
    }
    c.lineWidth=[1,1.45,1.75,2.25][k];
    c.strokeStyle=['#aecbec68','#77e9deac','#98cbf488','#bcfff5dd'][k];c.stroke()
   });
   c.restore()
  }
  function circle(x,y,rad){c.beginPath();c.arc(x,y,rad,0,tau)}
  function body(o){
   const {p,xyz,q,x,y,r:rad}=o;
   if(!p.radius&&trueSize)return;
   if(rad<.12||rad>8*max(w,h))return;
   if(x+rad*5<0||x-rad*5>w||y+rad*5<0||y-rad*5>h)return;
   if(p.star){Tours.sun(c,p,x,y,rad,days/24);return}
   const phase=max(-1,min(1,dot(xyz,sub(xyz,eye))/(o.depth*hypot(...xyz))));
   const light=angle(q,cam(xyz)),t=p.period>0?days/p.period:0;
   const local=PlanetPhysics.local(p,xyz);
   if(effects&&p===focus&&rad>=2&&PlanetPhysics.profile(p).mode){
    const prior=position(p,days-(p.period||0)*.00005);
    const back=angle(q,cam(sub(prior,xyz)));
    PlanetPhysics.trace(c,p,x,y,rad,light,back,t,local.ratio)
   }
   Tours.world(c,p,x,y,rad,t,phase,light,local.temp);
   if(rad<14){
    c.save();c.globalAlpha*=.43*(1-ramp((rad-4)/10));
    circle(x,y,rad);c.strokeStyle='#bddeff';c.lineWidth=1;c.stroke();c.restore()
   }
  }
  let layer=cuts.length;
  paths(layer);
  for(let j=objects.length-1;j>=0;j--){
   const item=objects[j];body(item);
   if(visible[layer-1]===item)paths(--layer)
  }
  const hits=visible.filter((o,i)=>!visible.slice(0,i).some(front=>
   hypot(front.x-o.x,front.y-o.y)+o.r<=front.r));
  // The marker of a very close-in planet may be lost inside an enlarged
  // stellar symbol. Keep it reachable unless the physical star eclipses it.
  if(!trueSize&&focus&&labels){
   const o=visible.find(v=>v.p===focus),star=visible.find(v=>v.p.star);
   if(o&&star&&star.z<o.z&&!hits.includes(o)){
    const gap=hypot(star.x-o.x,star.y-o.y);
    if(gap+o.r<=star.r&&gap+o.actual>star.actual)hits.unshift(o)
   }
  }
  if(labels&&detail>.1){
   c.save();c.globalAlpha*=detail;c.textBaseline='middle';c.textAlign='center';
   const occupied=[],top=145,bottom=h-150;
   const priority=o=>o.p===focus?0:o.p.star?2:1;
   for(const o of hits.slice().sort((a,b)=>priority(a)-priority(b))){
    const {x,y,r:rad,p}=o,hero=p===focus;
    if(x<0||x>w||y<0||y>h)continue;
    if((hero&&rad<short*.095)||rad<2){
     circle(x,y,max(hero?9:4,rad+(hero?5:2)));
     c.lineWidth=1.2;c.strokeStyle=hero?'#8bfbe3':'#cce5ffb0';c.stroke()
    }
    if(rad>short*.24||bottom-top<26)continue;
    const name=p.star||hero||model.plotted.length===1?p.name:p.name.split(' ').at(-1);
    const font=(hero?'600 14':'500 13')+'px Inter, system-ui';
    c.font=font;
    const width=c.measureText(name).width+16,height=22;
    const clear=(l,t,bw,bh)=>l>8&&l+bw<w-8&&t>top&&t+bh<bottom&&
      !occupied.some(([a,b,s,d])=>l<a+s+3&&l+bw>a-3&&t<b+d+3&&t+bh>b-3)&&
      !hits.some(a=>hypot(max(l-a.x,0,a.x-l-bw),max(t-a.y,0,a.y-t-bh))<a.r+3);
    const offset=rad+(hero?15:8);
    const positions=[[x,y-offset-height/2],[x,y+offset+height/2],
     [x+offset+width/2,y],[x-offset-width/2,y]];
    for(const [tx,ty] of positions){
     const l=tx-width/2,t=ty-height/2;
     if(!clear(l,t,width,height))continue;
     occupied.push([l,t,width,height]);
     c.lineWidth=3.5;c.strokeStyle='#030a18dd';c.strokeText(name,tx,ty);
     c.fillStyle=hero?'#a7ffec':p.star?'#ffdfb1':'#deecff';c.fillText(name,tx,ty);
     break
    }
   }
   c.restore()
  }
  c.restore();
  return hits.map(({p,x,y,r})=>({p,x,y,r}))
 }
 return {position,range,draw}
})();
