// Shared by Playground and Explorer. Units are stellar radii and days.
// Foreground conjunction at phase zero. The sky-plane node is unconstrained.
const Sight=(()=>{
 const tau=Math.PI*2,rad=Math.PI/180;
 const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
 const ringStudies={
  'HIP 41378 f':{url:'https://arxiv.org/abs/2002.11422',author:'Akinsanmi et al. (2020)',radius:3.74,inner:1.05,outer:2.59,tilt:24.85,angle:94.91},
  'WASP-107 b':{url:'https://arxiv.org/abs/2606.11330',author:'Marston et al. (2026)'},
  'TOI-1420 b':{url:'https://arxiv.org/abs/2606.11330',author:'Marston et al. (2026)'}
 };
 function ringFor(p){
  const study=ringStudies[p.name];
  if(!study)return null;
  if(study.radius)return study;
  // Illustrative opaque annulus chosen to match the catalog disk area when fully in front.
  const inner=1.4,outer=2.3,tilt=40,angle=23;
  return {...study,inner,outer,tilt,angle,radius:p.r/Math.sqrt(1+(outer**2-inner**2)*Math.cos(tilt*rad)),demo:true}
 }
 // The one transit parameter set for Photometry and SpaceEphemeris: a/R★,
 // Rp/R★, impact parameter, e and ω, all catalog values. Rp/R★ sets the depth
 // and comes from the archive transit fit when listed. PSCompPars mixes
 // references per column: the archive transit columns come first, and when
 // their implied T14 (Winn 2010, arXiv:1001.2010, eqs. 14 and 16) is more than
 // 3 % from the archive duration, the a/R★ and impact-parameter (or
 // inclination) pair whose T14 is closest to it is used instead.
 // `src` records which column supplied each value and `misfit` how far the
 // implied T14 is from the catalog one.
 function transit(star,p){
  const t=Sightlines[p.name]||{},rs=(p.rs||star.rs)*Orbits.solar;
  const w=typeof OrbitData!=='undefined'?OrbitData.angles[p.name]:undefined,inc=!t.limit&&Number.isFinite(p.i)&&p.i>=0&&p.i<=180?p.i:null;
  const scales=[[t.a>1?t.a:null,'archive a/R★'],[p.a>0&&rs>0?p.a/rs:null,'catalog a and R★']].filter(v=>Number.isFinite(v[0])&&v[0]>1);
  const disks=[[t.k,'archive Rp/R★'],[p.radius>0&&rs>0?p.radius/rs:null,'catalog Rp and R★']].filter(v=>v[0]>0&&v[0]<=1).slice(0,1);
  const sets=[];
  for(const [a,aSrc] of scales.length?scales:[[NaN,'none']])for(const [k,kSrc] of disks.length?disks:[[null,'none']]){
   const e=Number.isFinite(w)&&a*(1-p.ecc)>1?p.ecc:0,sw=e?Math.sin(w*rad):0;
   const r=a*(1-e*e)/(1+e*sw);
   const tilts=[];
   if(t.transit&&t.b!=null&&t.b<=1+(k||1))tilts.push([t.b,true,'archive impact parameter']);
   if(inc!=null&&Number.isFinite(a))tilts.push([Math.abs(Math.cos(inc*rad))*a,false,'catalog inclination']);
   if(!tilts.length)tilts.push([null,false,'none']);
   for(const [b,known,bSrc] of tilts){
    // b is at conjunction when known; from inclination Photometry scales |cos i| by r.
    const bc=b==null?null:known?b:b/a*r;
    const hours=k&&bc!=null&&bc<1+k&&bc<r?24*p.period/Math.PI*Math.asin(Math.min(1,Math.sqrt((1+k)**2-bc*bc)/Math.sqrt(a*a-(bc*a/r)**2)))*Math.sqrt(1-e*e)/(1+e*sw):0;
    const misfit=t.transit&&t.hours>0&&hours>0?Math.abs(hours/t.hours-1):null;
    sets.push({a,k,b,known,e,w:e?w:null,inc,bc,hours,misfit,ref:t.ref||null,src:{a:aSrc,k:kSrc,b:bSrc}})
   }
  }
  const first=sets.find(s=>s.hours>0)||sets[0];
  return first.misfit==null||first.misfit<=.03?first:
   sets.reduce((best,s)=>s.misfit!=null&&(best.misfit==null||s.misfit<best.misfit-1e-9)?s:best,first)
 }
 function geometry(star,p,ring=false,assume=false){
  const t=Sightlines[p.name]||{},set=transit(star,p);
  const a=set.a,k=set.k,inc=set.inc,known=set.known;
  const b=assume?0:set.b;
  const valid=Number.isFinite(a)&&a>1&&p.period>0&&b!=null&&b<=a;
  const study=ring&&ringFor(p);
  const radius=study&&k?study.radius/p.r*k:k;
  const through=valid&&k!=null&&b<1+k;
  const angle=through?Math.asin(Math.sqrt(clamp(((1+k)**2-b*b)/(a*a-b*b),0,1))):0;
  const unit=through?2*angle/tau*p.period:0;
  // Show the archive duration only where this geometry implies it within 3 %.
  const measured=through&&set.misfit!=null&&set.misfit<=.03&&t.hours<p.period*12;
  const duration=measured?t.hours/24:unit;
  const span=Math.min(p.period||1,duration*1.65)||p.period||1;
  return {p,a,b,inc,valid,through,assume,known,measured,duration,unit,span,period:p.period,t,k:radius,disk:k,study,set,star,estimated:!t.k&&!!p.estimated}
 }
 function at(g,t,wide){
  if(g.M!=null)return Photometry.at(g,t,wide);
  const phase=wide?t/g.period:t/g.period*(g.duration?g.unit/g.duration:1);
  const a=tau*phase;
  return {x:g.a*Math.sin(a),y:-g.b*Math.cos(a),front:Math.cos(a)>0}
 }
 // Exact intersection of a uniformly bright unit disk with a circular occultor.
 function overlap(r,d){
  if(!(r>0)||d>=1+r)return 0;
  if(d<=Math.abs(1-r))return Math.min(1,r*r);
  const arc=x=>Math.acos(clamp(x,-1,1));
  return clamp((arc((d*d+1-r*r)/(2*d))+r*r*arc((d*d+r*r-1)/(2*d*r))-.5*Math.sqrt(Math.max(0,((1+r)**2-d*d)*(d*d-(1-r)**2))))/Math.PI,0,1)
 }
 function loss(g,q){
  if(!g.valid||!g.k)return null;
  if(!q.front)return 0;
  const d=Math.hypot(q.x,q.y),r=g.k,ring=g.study;
  if(!ring)return overlap(r,d);
  if(d>=1+r*ring.outer)return 0;
  // Integrate along the projected major axis, excluding any area behind the planet.
  const a=ring.angle*rad,x=-(q.x*Math.cos(a)+q.y*Math.sin(a)),y=q.x*Math.sin(a)-q.y*Math.cos(a);
  const n=320,ro=r*ring.outer,ri=r*ring.inner,dx=2*ro/n,f=Math.cos(ring.tilt*rad);
  let area=0;
  for(let i=0;i<n;i++){
   const u=(i+.5)*dx-ro,u2=u*u,v=Math.sqrt(Math.max(0,1-(x-u)**2));
   if(!v)continue;
   const outside=f*Math.sqrt(Math.max(0,ro*ro-u2));
   const inside=Math.max(Math.sqrt(Math.max(0,r*r-u2)),f*Math.sqrt(Math.max(0,ri*ri-u2)));
   const length=h=>Math.max(0,Math.min(h,y+v)-Math.max(-h,y-v));
   area+=Math.max(0,length(outside)-length(inside))
  }
  return clamp(overlap(r,d)+area*dx/Math.PI,0,1)
 }
 function percent(x){return x==null?'Unknown':(100*x).toFixed(x===0||x>=.01?2:x<.0001?4:3)+'%'}
 function path(c,p,project,sunZ,front,selected){
  // Split at the line of nodes in camera coordinates, even while following a planet.
  c.beginPath();let last=null;
  for(let j=0;j<=240;j++){
   const [x,y,z]=project(Orbits.ellipse(p,j*tau/240)),depth=z-sunZ;
   const use=(depth>=0)===front;
   if(last&&use!==last.use){
    const f=last.depth/(last.depth-depth),cx=last.x+(x-last.x)*f,cy=last.y+(y-last.y)*f;
    if(use)c.moveTo(cx,cy);else c.lineTo(cx,cy)
   }
   if(use){if(!last)c.moveTo(x,y);else c.lineTo(x,y)}
   last={x,y,depth,use}
  }
  c.lineWidth=selected?1.7:1;
  if(front){c.strokeStyle='#041327ab';c.lineWidth+=2;c.stroke();c.lineWidth-=2}
  c.strokeStyle=selected?(front?'#9dfff1':'#80d6cfa3'):(front?'#b3cef0b0':'#9abce675');c.stroke()
 }
 function rings(c,x,y,r,model,front,silhouette=false){
  const f=Math.cos(rad*model.tilt);
  c.save();c.translate(x,y);c.rotate(model.angle*rad);c.scale(1,f);
  const ri=model.inner*r,ro=model.outer*r;
  const g=c.createRadialGradient(0,0,ri,0,0,ro);
  for(const [v,tone] of [[0,'#897863'],[.13,'#ffe5bd'],[.22,'#907969'],[.4,'#ead4ac'],[.65,'#ab977c'],[.68,'#71665a'],[.7,'#cfb994'],[1,'#9c8e7b']])g.addColorStop(v,tone);
  const start=front?0:Math.PI;
  c.fillStyle=silhouette?'#070910':g;c.beginPath();c.arc(0,0,ro,start,start+Math.PI);c.arc(0,0,ri,start+Math.PI,start,true);c.closePath();c.fill();c.restore()
 }

 function draw(c,w,h,g,scene,wide,t,zoom,labels,drawStar,drawBody){
  const small=h<440;
  const graphH=small?Math.min(72,h*.32):Math.min(158,h*.22);
  const left=w<500?15:24,right=w-left,top=h-graphH-(small?25:44),bw=right-left;
  const y0=top+(small?22:36),y1=top+graphH-(small?8:24);
  const duration=wide?g.period:g.span,progress=clamp(t/duration+.5,0,1);
  const head=small?55:w<500?121:128,cy=(head+top)*.5;
  const R=Math.max(9,Math.min((top-head)*.455,(w-95)*.29))*zoom;
  const cx=w<500?w*.455:w*.49;
  if(!g.valid){
   drawStar(cx,cy,Math.min(R,100));
   c.fillStyle='#e3f6ff';c.textAlign='center';c.font='15px Inter, sans-serif';
   c.fillText('Earth geometry unavailable',cx,top+18,bw);
   c.fillStyle='#b6c8db';c.font='13px Inter, sans-serif';
   c.fillText('Check the planet details for missing data.',cx,top+42,bw);
   return
  }
  const q=at(g,t,wide),current=Photometry.loss(g,q,t,wide),mid=Photometry.forceModel(g,0,wide);
  const second=!wide&&Photometry.companion(g,t);
  const scale=wide?Math.min(w*.41,Math.max(16,(top-head)*.41)*g.a/Math.max(1,g.b))/g.a*zoom:R;
  const x=cx+scale*q.x,y=cy+scale*q.y,radPx=scale*(g.k||0);
  const drawPath=(item,front,active)=>{
   c.beginPath();
   const n=wide?480:64;let pen=false;
   for(let j=0;j<=n;j++){
    const pt=at(item,wide?item.period*(j/n-.5):g.span*(j/n-.5),wide);
    const u=cx+pt.x*scale,v=cy+pt.y*scale;
    if(wide&&pt.front!==front){pen=false;continue}
    if(!pen)c.moveTo(u,v);else c.lineTo(u,v);pen=true
   }
   c.setLineDash(active&&front?[]:[3,5]);
   if(front&&active){c.lineWidth=3;c.strokeStyle='#06121d80';c.stroke()}
   c.lineWidth=active?1.35:1;c.strokeStyle=active?(front?'#83f6e7db':'#b3caff80'):'#88a4c14d';c.stroke();c.setLineDash([])
  };
  c.save();c.beginPath();c.rect(0,0,w,top-6);c.clip();
  const others=wide?scene.filter(m=>m.valid&&m.p!==g.p):[];
  if(wide){for(const a of others)drawPath(a,false,false);drawPath(g,false,true)}
  if(!q.front&&radPx)drawBody(g.p,x,y,scale*g.disk);
  drawStar(cx,cy,scale);
  if(g.u&&!g.study&&scale>.1){
   const shade=c.createRadialGradient(cx,cy,0,cx,cy,scale);
   for(let j=0;j<=32;j++){let f=j/32;shade.addColorStop(f,'rgba(8,7,15,'+(g.u*(1-Math.sqrt(1-f*f)))+')')}
   c.fillStyle=shade;c.beginPath();c.arc(cx,cy,scale,0,tau);c.fill()
  }
  if(second&&second.front){
   const X=cx+second.x*scale,Y=cy+second.y*scale;
   c.beginPath();c.arc(X,Y,second.k*scale,0,tau);c.fillStyle='#10091f';c.fill();
   if(labels){c.strokeStyle='#c299ff';c.lineWidth=2;c.beginPath();c.arc(X,Y,second.k*scale+4,0,tau);c.stroke();
    c.fillStyle='#261747';c.fillRect(X-53,Y+second.k*scale+10,106,21);
    c.textAlign='center';c.fillStyle='#ebddff';c.font='bold 12px Inter';c.fillText(second.name,X,Y+second.k*scale+25,101)}
  }
  if(wide)for(const a of others)drawPath(a,true,false);
  if(labels||wide)drawPath(g,true,true);
  if(q.front&&radPx){
   if(g.study)rings(c,x,y,radPx,g.study,false,true);
   c.beginPath();c.arc(x,y,radPx,0,tau);c.fillStyle='#050813';c.fill();
   if(g.study)rings(c,x,y,radPx,g.study,true,true)
  }
  const hidden=!q.front&&Math.hypot(q.x,q.y)+g.k*(g.study?.outer||1)<=1;
  if(!hidden&&x>-8&&x<w+8&&y>0&&y<top){
   const marker=Math.max(8,radPx*(g.study?.outer||1)+5);
   if(wide||labels){
    c.save();c.strokeStyle='#061527b5';c.beginPath();c.arc(x,y,marker,0,tau);c.lineWidth=3;c.stroke();
    c.strokeStyle='#8efbec';c.lineWidth=1.4;c.stroke();
    if(labels){
     const a=y<120?1:-1,bx=clamp(x,80,Math.max(81,w-80)),by=y+a*(marker+29);
     c.beginPath();c.moveTo(x,y+a*marker);c.lineTo(bx,by-a*12);c.stroke();
     c.font='bold 13px Inter, sans-serif';c.textAlign='center';c.textBaseline='middle';
     const text=g.p.name+(g.study?' · rings?':'');
     const tw=Math.min(c.measureText(text).width+16,160);
     c.fillStyle='#081622ed';c.beginPath();c.roundRect(bx-tw/2,by-12,tw,24,7);c.fill();c.fillStyle='#affff3';c.fillText(text,bx,by,tw-8)
    }
    c.restore()
   }
  }
  c.restore();
  // Compress long baselines without losing either contact between display pixels.
  const key=wide?'orbitPlot':'crossingPlot';
  if(!g[key]){
   const u=new Set([0,.5,1]);
   for(let i=0;i<=240;i++){
    u.add(i/240);
    if(wide&&g.shadow!=null)u.add((1.5+g.shadow/g.period+(i/240-.5)*Math.min(1,2*g.unit/g.period))%1);
    if(wide&&g.through)u.add(.5+(i/240-.5)*Math.min(1,1.7*g.unit/g.period))
   }
   g[key]=Array.from(u).sort((a,b)=>a-b).map(f=>[f,Photometry.forceModel(g,(f-.5)*duration,wide)||0])
  }
  const samples=g[key],points=!wide&&g.obs||[],depth=Math.max(.000001,...samples.map(v=>v[1]));
  const baseline=points.length?-.36*depth:0,range=points.length?1.85*depth:depth;
  const xAt=u=>left+13+u*(bw-26),yAt=v=>y0+(y1-y0)*.82*(v-baseline)/range;
  const px=xAt(progress),py=yAt(current||0);
  c.save();c.fillStyle='#07111feb';c.beginPath();c.roundRect(left,top,bw,graphH,13);c.fill();
  c.fillStyle='#e4edfc';c.font='bold '+(small?11:13)+'px Inter, sans-serif';
  c.textAlign='left';c.fillText(points.length?'Model + TESS':w<510?'Light curve':g.pair?'Two planets · model':'Modeled light curve',left+13,top+(small?15:22));
  c.fillStyle='#99f2e2';c.textAlign='right';
  const remaining=w>=610&&current!=null?((1-current)*100).toFixed(current>0&&current<.001?4:2)+'% light  ·  ':'';
  c.fillText(current==null?'Radius unknown':remaining+percent(current)+' blocked',right-13,top+(small?15:22),bw*.57);
  if(!small){
   const unit=duration>2?'d':duration>.12?'h':'min',half=duration*(unit==='d'?.5:unit==='h'?12:720);
   const label=Number(half.toPrecision(3))+' '+unit;
   c.font='12px Inter, sans-serif';c.fillStyle='#aabbcf';
   c.textAlign='left';c.fillText('−'+label,xAt(0),top+graphH-8);
   c.textAlign='center';c.fillText(g.through?'Mid-transit':'Conjunction',xAt(.5),top+graphH-8);
   c.textAlign='right';c.fillText('+'+label,xAt(1),top+graphH-8)
  }
  c.strokeStyle='#7692aa45';c.lineWidth=1;
  for(let i=0;i<5;i++){c.beginPath();c.moveTo(xAt(i/4),y0-4);c.lineTo(xAt(i/4),y1+1);c.stroke()}
  if(current!=null){
   function trace(color){
    c.beginPath();
    for(let j=0;j<samples.length;j++){
     const [u,v]=samples[j];if(j)c.lineTo(xAt(u),yAt(v));else c.moveTo(xAt(u),yAt(v))
    }
    c.strokeStyle=color;c.lineWidth=2.2;c.lineJoin='round';c.stroke()
   }
   for(const [minutes,flux] of points){
    const f=.5+minutes/1440/duration,yp=yAt(1-flux/100);
    if(f<0||f>1||yp<y0-2||yp>y1)continue;
    c.fillStyle='#c0acffb0';c.beginPath();c.arc(xAt(f),yp,small?1.35:2,0,tau);c.fill()
   }
   if(!wide)for(const [i,contact] of g.contacts.entries()){
    if(contact==null)continue;
    const xx=xAt(.5+contact*g.duration/g.unit/duration);
    c.fillStyle='#a6c7dd';c.fillRect(xx-.5,y0-4,1,5);
    if(w>600&&!small&&i!==2){c.font='10px Inter';c.textAlign='center';c.fillText(String(i>2?i:i+1),xx,y1+1)}
   }
   trace('#547b92');c.save();c.beginPath();c.rect(left,top,px-left,graphH);c.clip();trace('#8beedb');c.restore();
   c.strokeStyle='#f9cd80b3';c.lineWidth=1;c.beginPath();c.moveTo(px,y0-6);c.lineTo(px,y1+2);c.stroke();
   c.beginPath();c.arc(px,py,4.7,0,tau);c.fillStyle='#ffd38c';c.fill();c.strokeStyle='#201a14';c.stroke();
  }
  c.restore();
  return {left:left+13,width:bw-26,top,bottom:top+graphH,mid,current,hidden,secondary:!q.front&&current>0}
 }
 return {transit,geometry,loss,at,path,draw,rings,ringFor,overlap,percent}
})();
