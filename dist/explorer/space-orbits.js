// The same camera basis as Space, translated to the host before projection.
// Coordinates in AU retain small displacements even thousands of ly from home.
// Ephemeris provides the same orbital basis for the planet, path and trail.
// Older standalone builds retain the undated common-plane illustration.
const SpaceOrbits=(()=>{
 const {hypot,min,max,sqrt,abs,atan2}=Math, tau=2*Math.PI;
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
 const ramp=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
 function position(p,days){
  if(p.star)return typeof Binary!=='undefined'?Binary.offset(p,days):[0,0,0];
  if(!(p.a>0))return [0,0,0];
  if(typeof SpaceEphemeris!=='undefined')return SpaceEphemeris.position(p,days);
  const [x,z]=Orbits.position(p,p.period>0?(days%p.period+p.period)%p.period:0);
  return [x,0,z]
 }
 function range(model){return model.sol?3*model.extent:3.5*(model.extent>0?model.extent:1)}
 const period=p=>typeof SpaceEphemeris!=='undefined'?SpaceEphemeris.info(p).period:p.period;
 function ellipse(p,E){
  if(typeof SpaceEphemeris!=='undefined')return SpaceEphemeris.ellipse(p,E);
  const [x,z]=Orbits.ellipse(p,E);
  return [x,0,z]
 }
 // At interstellar distance the Earth projection is orthographic. Use the
 // exact center separation and size ratio of the selected light-curve model.
 // No marker enlargement or unmodeled rings, gas, labels or companion shadows.
 function transit(c,model,p,days,seconds,w,h,alpha){
  const pt=SpaceEphemeris.sky(p,days);
  if(!pt||pt.flux==null||!(pt.k>0))return null;
  const radius=min(w,h)*.22,x=w*.5,y=h*.5;
  const star={p:model.star,x,y,r:radius};
  const planet={p,x:x+pt.x*radius,y:y-pt.y*radius,r:radius*pt.k};
  c.save();c.globalCompositeOperation='source-over';c.globalAlpha=min(1,alpha);
  Tours.sun(c,star.p,x,y,radius,seconds);
  const hits=[star];
  if(pt.front&&planet.x+planet.r>=0&&planet.x-planet.r<=w&&planet.y+planet.r>=0&&planet.y-planet.r<=h){
   c.beginPath();c.arc(planet.x,planet.y,planet.r,0,tau);
   c.fillStyle='#030613';c.fill();
   hits.unshift(planet)
  }
  c.restore();
  return hits
 }
 // A planet's spin axis lies on its own orbit normal (zero obliquity assumed),
 // read from the ephemeris that draws the orbit: the inclination, with the node
 // horizontal (Ω is not measured, so it is assumed). Body +Y is minus the
 // angular momentum (tours.js starFrame), so an edge-on orbit keeps world +Y.
 // Returns {a,b,n}: the equatorial plane (n = body +Y) turned from world axes
 // by the shortest arc, as starFrame turns a star with a pole.
 const LEVEL={a:[1,0,0],b:[0,0,1],n:[0,1,0]},tilts=new WeakMap();
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 function equator(p){
  if(typeof SpaceEphemeris==='undefined'||!(p.a>0))return LEVEL;
  const L=cross(SpaceEphemeris.ellipse(p,0),SpaceEphemeris.ellipse(p,Math.PI/2));
  const size=hypot(...L);
  if(!(size>0))return LEVEL;
  const n=L.map(x=>-x/size),held=tilts.get(p);
  if(held&&held.n.every((v,i)=>v===n[i]))return held;
  // Rodrigues turn of world +Y onto n about their common perpendicular.
  const k=cross(LEVEL.n,n),s=hypot(...k),c=n[1];
  let eq={...LEVEL,n};
  if(s>1e-12){
   const axis=k.map(x=>x/s);
   const turn=v=>{const x=cross(axis,v),d=dot(axis,v)*(1-c);return v.map((q,i)=>q*c+x[i]*s+axis[i]*d)};
   eq={a:turn(LEVEL.a),b:turn(LEVEL.b),n}
  }
  tilts.set(p,eq);return eq
 }
 // The camera as tours.js should see it: starFrame puts the spin axis on world
 // +Y, so hand it the basis expressed in the body's own axes (a, n, b).
 function bodyView(eq,eye,f,r,u){
  if(eq.n===LEVEL.n)return {eye,f,r,u};
  const local=v=>[dot(v,eq.a),dot(v,eq.n),dot(v,eq.b)];
  return {eye:local(eye),f:local(f),r:local(r),u:local(u)}
 }
 // Project a physical ring plane, including foreshortening and the body's
 // cast shadow. Only the optional Sight hypotheses supply dimensions; the
 // plane is the planet's equator, as for the planet's own frame (tasks 034, 043).
 // The bands, opacity and near side are artistic choices.
 function ringLayer(c,o,rad,study,cam,scale,front,eq){
  if(rad<.35||rad*study.outer>=scale*.99)return;
  const {cos,sin,PI,acos}=Math,{a,b}=eq;
  const A=cam(a),B=cam(b),q=o.q;
  // Start on the line where the ring crosses the plane perpendicular to
  // the observer's ray. Near half overlaps the disk, far half goes behind.
  const view=atan2(dot(B,q),dot(A,q));
  const start=view+(front ? .5 : -.5)*PI,end=start+PI;
  const light=atan2(dot(b,o.xyz),dot(a,o.xyz));
  const inPlane=min(1,hypot(dot(a,o.xyz),dot(b,o.xyz))/hypot(...o.xyz));
  const ratio=rad/scale,xs=q[0]/q[2],ys=q[1]/q[2];
  // Keep one set of unit vectors per half, shared by the concentric bands.
  const n=min(144,max(20,Math.ceil(PI*sqrt(rad*study.outer))));
  function unit(t){
   const ct=cos(t),st=sin(t),dz=ct*A[2]+st*B[2];
   return [ct*A[0]+st*B[0]-xs*dz,ct*A[1]+st*B[1]-ys*dz,dz]
  }
  const points=Array.from({length:n+1},(_,i)=>unit(start+PI*i/n));
  const xy=(v,r,move)=>{
   const k=rad*r/(1+ratio*r*v[2]);
   const x=o.x+k*v[0],y=o.y+k*v[1];
   if(move)c.moveTo(x,y);else c.lineTo(x,y)
  };
  const size=f=>study.inner+(study.outer-study.inner)*f;
  function band(inner,outer,color){
   c.beginPath();
   for(let i=0;i<=n;i++)xy(points[i],size(inner),i===0);
   for(let i=n;i>=0;i--)xy(points[i],size(outer),false);
   c.closePath();c.fillStyle=color;c.fill()
  }
  c.save();
  c.globalAlpha*=.56+.44*sqrt(1-inPlane*inPlane);
  band(0,.65,'#c7ac84d9');band(.69,.99,'#ad977fd9');
  band(.025,.105,'#2c263599');band(.13,.32,'#ffe9c2b5');
  band(.45,.62,'#f5e5c480');band(.7,.74,'#ffe1b6cb');
  band(.785,.808,'#241f34ab');band(.95,1,'#dbc19a96');
  if(rad>5)for(let j=0;j<32;j++){
   const f=(j+.26*sin(j*2.7))/32;
   if(f<.65||f>.7)band(f,f+.003+.009*(.5+.5*cos(j*11.3)),j%3?'#37283877':'#fff7dc8a')
  }
  // At distance r (in body radii) the shadow's angular half-width follows
  // from the perpendicular distance of the ray to the planet's center.
  if(inPlane>0&&inPlane*inPlane>1-1/study.inner**2){
   const mid=view+(front?PI:0);
   const dir=mid+atan2(sin(light-mid),cos(light-mid));
   const shadow=[];
   for(let j=0;j<=28;j++){
    const r=size(j/28),width=acos(min(1,sqrt(1-1/(r*r))/inPlane));
    const lo=max(start,dir-width),hi=min(end,dir+width);
    if(lo<=hi)shadow.push({r,lo,hi})
   }
   if(shadow.length>1){
    c.beginPath();
    shadow.forEach(({r,lo},i)=>xy(unit(lo),r,i===0));
    shadow.reverse().forEach(({r,hi})=>xy(unit(hi),r,false));
    c.closePath();c.fillStyle='#040922bc';c.fill()
   }
  }
  c.restore()
 }
 function draw(c,model,{w,h,eye,f,r,u,scale,days=0,seconds=days/24,selected,earth=false,rings=false,guides=true,labels=true,effects=true,trueSize=false,moving=false,alpha=1}){
  if(!model||!(w>0&&h>0&&scale>0&&alpha>0))return [];
  const extent=model.extent||1,near=extent*1e-9,short=min(w,h),cx=w/2,cy=h/2;
  const focus=model.plotted.find(p=>p.name===selected);
  if(earth&&focus&&typeof SpaceEphemeris!=='undefined'){
   const hits=transit(c,model,focus,days,seconds,w,h,alpha);
   if(hits)return hits
  }
  // Our Solar System has its own bodies, maps, rings, moons and sky (task 039).
  if(model.sol)return SolSpace.draw(c,model,{w,h,eye,f,r,u,scale,ms:SolSpace.msOf(days),seconds,selected,guides,labels,trueSize,moving});
  const ring=!earth&&rings&&focus&&typeof Sight!=='undefined'&&Sight.ringFor(focus);
  const cam=v=>[dot(v,r),-dot(v,u),dot(v,f)],sun=cam(eye.map(x=>-x));
  const distance=hypot(...eye),span=scale*extent/max(distance,near);
  const detail=ramp((span-1)/max(16,short*.07));
  // Project an infinitesimal vector in the tangent plane, including when
  // the star is behind the camera. The shader expects the outward angle.
  const angle=(q,v)=>atan2(v[1]*q[2]-q[1]*v[2],v[0]*q[2]-q[0]*v[2]);
  const objects=[];
  // A measured companion star (binary.js) joins the host; planets are unchanged.
  const suns=typeof Binary!=='undefined'?Binary.stars(model):[model.star];
  for(const p of [...(suns.length?suns:[model.star]),...model.plotted]){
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
  const pathOpacity=guides&&detail*(1-.83*ramp(((objects.find(o=>o.p===focus)?.r||0)/short-.05)/.15));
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
    const [x,y,z]=cam(ellipse(p,E));
    return [sun[0]+x,sun[1]+y,sun[2]+z]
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
   const cycle=period(p);
   if(cycle>0){
    prev=cam(sub(position(p,days),eye));
    for(let j=1;j<=24;j++){
     const frac=j/24;
     const next=cam(sub(position(p,days-.045*cycle*frac*frac),eye));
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
   const {p,xyz,q,x,y}=o;
   const study=ring&&p===focus&&p.r>0?ring:null;
   const rad=study?o.r*study.radius/p.r:o.r;
   if(!p.radius&&trueSize)return;
   if(rad<.12||rad>8*max(w,h))return;
   if(x+rad*5<0||x-rad*5>w||y+rad*5<0||y-rad*5>h)return;
   // A star off the barycentre (binary.js) is seen along its own line of
   // sight, so its frame takes the eye relative to that star (task 043).
   if(p.star){(p.companion?Binary.sun:Tours.sun)(c,p,x,y,rad,seconds,{eye:sub(eye,xyz),f,r,u,model});return}
   const phase=max(-1,min(1,dot(xyz,sub(xyz,eye))/(o.depth*hypot(...xyz))));
   const light=angle(q,cam(xyz)),cycle=period(p),t=cycle>0?days/cycle:0;
   const local=PlanetPhysics.local(p,xyz);
   if(effects&&p===focus&&rad>=2&&PlanetPhysics.profile(p).mode){
    const prior=position(p,days-(cycle||0)*.00005);
    const back=angle(q,cam(sub(prior,xyz)));
    PlanetPhysics.trace(c,p,x,y,rad,light,back,t,local.ratio,phase)
   }
   const eq=equator(p);
   if(study)ringLayer(c,o,rad,study,cam,scale,false,eq);
   // Same camera as the star, seen from the planet: its spin axis lies on its
   // own orbit normal and follows the view (tasks 032, 034, 043). starFrame takes
   // the eye relative to the body, not the eye relative to the star.
   Tours.world(c,p,x,y,rad,t,phase,light,local.temp,model.star,hypot(...xyz),bodyView(eq,sub(eye,xyz),f,r,u));
   if(study)ringLayer(c,o,rad,study,cam,scale,true,eq);
   if(rad<14){
    c.save();c.globalAlpha*=.43*(1-ramp((rad-4)/10));
    circle(x,y,rad);c.strokeStyle='#bddeff';c.lineWidth=1;c.stroke();c.restore()
   }
  }
  // Imaged dust disk (disk.js, task 030), faint, at its sky inclination.
  const dust=effects&&typeof Disk!=='undefined'&&Disk.space(c,model.star.name,{cam,eye,scale,cx,cy,near,temp:model.star.temp,alpha:.8,days});
  if(dust)dust(false);
  let layer=cuts.length;
  paths(layer);
  for(let j=objects.length-1;j>=0;j--){
   const item=objects[j];body(item);
   if(visible[layer-1]===item)paths(--layer)
  }
  if(dust)dust(true);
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
 return {position,range,draw,equator}
})();
