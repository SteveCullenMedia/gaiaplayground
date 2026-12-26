'use strict';
// Sol in the Space view and in Studio films (task 039, docs in sessions/039.md). Reads the public Sol (sol.js) and
// SolMaps (sol-maps.js) APIs only. Positions, poles and radii are Sol's: nothing physical is defined here except the
// Sun's IAU pole (WGCCRE 2015, doi:10.1007/s10569-017-9805-5, pck00011 BODY10_POLE_RA/DEC).
//
// Local frame (AU): x = ecliptic J2000 x, y = ecliptic north, z = ecliptic J2000 y. The camera that
// SpaceFlight and the films hand over has right x up = +forward (left-handed), so only this ordering shows the system the right way round: from the north the planets
// orbit counterclockwise. The same frame carries the naked-eye stars behind the planets (HYG 4.1 directions).
const SolSpace=(()=>{
 const {abs,acos,asin,atan2,cos,sin,exp,log,hypot,max,min,floor,round,sqrt,PI}=Math;
 const tau=2*PI,rad=PI/180,DAY=864e5,START=Date.UTC(2000,0,1,12);
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],add=(a,b,k=1)=>[a[0]+k*b[0],a[1]+k*b[1],a[2]+k*b[2]];
 const unit=a=>{const l=hypot(...a)||1;return a.map(x=>x/l)},mix=(a,b,t)=>a+(b-a)*t;
 const clamp01=x=>x<0?0:x>1?1:x,ease=x=>{x=clamp01(x);return x*x*(3-2*x)};
 const local=e=>[e[0],e[2],e[1]];           // ecliptic <-> local (its own inverse)
 const row=id=>Sol.BODY[id]||Sol.MOON[id];
 // ---- Clock. Space counts days from J2000; Sol counts days from Sol.epoch. Both meet in whole milliseconds, and the
 // half millisecond keeps Date's truncation from depending on the epoch a visitor happened to open.
 const msOf=t=>round(START+t*DAY),daysOf=ms=>(ms+.5-Sol.epoch)/DAY;
 const memo=new Map();
 function where(id,ms){
  const hit=memo.get(id);if(hit&&hit.ms===ms)return hit.v;
  const v=local(Sol.helio(id,daysOf(ms)));memo.set(id,{ms,v});return v
 }
 const position=(p,t)=>p.star?[0,0,0]:where(p.id,msOf(t)).slice();
 // IAU north pole and prime meridian in the local frame.
 const pole=(id,t)=>local(Sol.frame(id,daysOf(msOf(t))).N);
 // Solar equator as a pseudo orbit: Tours.spinOf takes the star's axis from its reference orbit.
 const SUN=(()=>{
  const a=286.13*rad,d=63.87*rad,ob=23.4392911*rad;
  const q=[cos(d)*cos(a),cos(d)*sin(a),sin(d)],n=[q[0],q[1]*cos(ob)+q[2]*sin(ob),q[2]*cos(ob)-q[1]*sin(ob)];
  const A=unit([-n[1],n[0],0]),B=[n[1]*A[2]-n[2]*A[1],n[2]*A[0]-n[0]*A[2],n[0]*A[1]-n[1]*A[0]];
  return {pole:local(n),model:{star:null,plotted:[{sol:true,name:'Solar equator',axes:[local(A),local(B)]}]}}
 })();
 function ellipse(p,E){
  if(p.axes)return add(p.axes[0].map(x=>x*cos(E)),p.axes[1],sin(E));
  return p.star||!p.period?[0,0,0]:orbit(p.id,START)[round((E/tau%1+1)%1*N)%N].slice()
 }
 // ---- Orbits: ephemeris samples over one period, anchored to whole periods so they never depend on viewing history.
 const N=180,orbits=new Map();
 function orbit(id,ms){
  const P=row(id).period*DAY,k=floor(ms/P),key=id+k;
  if(!orbits.has(key)){
   if(orbits.size>40)orbits.clear();
   orbits.set(key,Array.from({length:N+1},(_,j)=>local(Sol.helio(id,daysOf(round((k+j/N)*P))))))
  }
  return orbits.get(key)
 }
 // The cached polyline misses a planet by up to 1.5e-4 of its orbit, several radii. Around the body itself the path
 // follows position, velocity and solar gravity (third-order error below 1e-5 of the orbit) and ends on the samples.
 function path(id,ms){
  const pts=orbit(id,ms),P=row(id).period*DAY,x=ms/P*N,j=floor(x-floor(ms/P)*N),frac=x-floor(x),step=row(id).period/N;
  const q=where(id,ms),r=hypot(...q),h=.02,a=local(Sol.helio(id,daysOf(ms+h*DAY))),b=local(Sol.helio(id,daysOf(ms-h*DAY)));
  const v=a.map((s,k)=>(s-b[k])/(2*h)),g=q.map(s=>-2.9591220828559e-4*s/r**3);
  const near=dt=>q.map((s,k)=>s+v[k]*dt+.5*g[k]*dt*dt),out=pts.slice(j+1,N+1).concat(pts.slice(1,j+1));
  for(let k=1;k<=16;k++)out.push(near(-frac*step*.5**k));
  out.push(q);
  for(let k=16;k>=1;k--)out.push(near((1-frac)*step*.5**k));
  out.push(pts[min(N,j+1)]);return out
 }
 const MONTH={moon:27.321661,io:1.769138,europa:3.551181,ganymede:7.154553,callisto:16.689017};
 const moons=new Map();
 function moonPath(id,ms){
  const n=72,P=(MONTH[id]??row(id).el[3])*DAY,k=floor(ms/P*n),hit=moons.get(id);if(hit&&hit.k===k)return hit.pts;
  const parent=row(id).parent,pts=Array.from({length:n+1},(_,j)=>{const d=daysOf(round((k+j)*P/n));return add(local(Sol.helio(id,d)),local(Sol.helio(parent,d)),-1)});
  moons.set(id,{k,pts});return pts
 }
 // ---- Naked-eye sky: HYG 4.1 directions and V magnitudes (already shipped), rotated from Galactic to the local frame.
 let sky=null,skyWait=null;
 function stars(){
  if(sky||typeof visibility==='undefined'||typeof Astronomy==='undefined')return sky;
  if(!visibility.bright){skyWait??=Promise.resolve(visibility.loadBright()).then(()=>{dirty=true;stars()});return null}
  const A=Astronomy,m=A.CombineRotation(A.Rotation_GAL_EQJ(),A.Rotation_EQJ_ECL()),at=A.MakeTime(new Date(START));
  sky=visibility.bright.filter(s=>s.mag<6.2&&s.mag>-2).map(s=>{
   const u=unit(s.p),e=A.RotateVector(m,new A.Vector(u[0],u[1],u[2],at)),b=Number.isFinite(s.color)?s.color:.6,k=clamp01((b+.3)/2);
   return {d:local([e.x,e.y,e.z]),size:max(.8,3.2-.42*s.mag),a:min(1,max(.26,1.1-.14*s.mag)),
    css:'rgb('+round(mix(172,255,min(1,k*1.8)))+','+round(k<.45?mix(200,248,k/.45):mix(248,190,(k-.45)/.55))+','+round(mix(255,140,max(0,k-.2)/.8))+')'}
  }).sort((a,b)=>a.css<b.css?-1:a.css>b.css?1:0);
  return sky
 }
 function backdrop(c,w,h,v,cx,cy,dim=1){
  c.fillStyle='#02040c';c.fillRect(0,0,w,h);
  const list=stars();if(!list)return;
  const {f,r,u,scale}=v,k=max(.75,min(w,h)/760);let css='';
  c.save();
  for(const s of list){
   const z=dot(s.d,f);if(z<.05)continue;
   const x=cx+dot(s.d,r)*scale/z,y=cy-dot(s.d,u)*scale/z;if(x<-3||y<-3||x>w+3||y>h+3)continue;
   if(css!==s.css)c.fillStyle=css=s.css;
   const q=s.size*k;c.globalAlpha=s.a*dim;
   if(q>2){c.beginPath();c.arc(x,y,q*.5,0,tau);c.fill()}else c.fillRect(x-q/2,y-q/2,q,q)
  }
  c.restore()
 }
 // ---- Map sizes. The followed body takes what its size on screen needs; every other body holds 1024. In a film the
 // tiers are fixed before it plays (tierOf). Sol.want keeps the copy it has until a larger one is ready.
 const held=new Map(),SUBJECT=4096;             // SUBJECT: no cap here; Sol and SolMaps cap by layer, device and budget
 const mapsOn=typeof location==='undefined'||new URLSearchParams(location.search).get('maps')!=='0';
 const maps=()=>mapsOn&&typeof SolMaps!=='undefined'?SolMaps:null;
 // One size request larger than any later draw at this tier, so a growing disc never reloads. Asked every frame: it is
 // a no-op when the map is in place, and brings back a body whose copy was released to make room.
 function prime(id,tier=1024){
  const M=maps();if(!M)return;
  if(!M.has(id,id==='titan'&&Sol.infrared?'infrared':'color')){if(!M.manifest)M.ready().then(()=>{dirty=true});return}
  Sol.onMap=()=>{dirty=true};Sol.want(id,tier*2,tier);
  if((held.get(id)||0)<tier)held.set(id,tier)
 }
 function release(){if(!held.size)return;held.clear();settled='';Sol.release()}
 // ---- Drawing. Returns Space's hit list. v: {w,h,eye,f,r,u,scale,ms,seconds,selected,guides,labels,trueSize,moving,...}
 function view(id,eye,at){
  // Sol.draw takes {rotation, tilt}: the direction from the body to the eye, with ecliptic north up.
  const e=unit(local(add(eye,at,-1)));
  return {rotation:atan2(e[0],-e[1]),tilt:acos(max(-1,min(1,e[2])))}
 }
 function draw(c,model,v){
  const {w,h,eye,f,r,u,scale,ms,seconds=0,selected,guides=true,labels=true,trueSize=false,moving=false,exact=false,locked=false,tier=1024,lights,cx=w/2,cy=h/2}=v;
  const dpr=max(.25,min(2,abs(c.getTransform?.().a)||1)),short=min(w,h);
  const cam=a=>[dot(a,r),-dot(a,u),dot(a,f)],see=a=>cam(add(a,eye,-1));
  backdrop(c,w,h,v,cx,cy);
  const objects=[];let focus=null;
  const put=(p,xyz,extra)=>{
   const q=see(xyz),depth=hypot(...q);if(q[2]<=depth*.02)return null;
   const R=p.radius,o={p,xyz,q,x:cx+q[0]*scale/q[2],y:cy+q[1]*scale/q[2],z:q[2],depth,actual:R*scale/sqrt(max(R*R*.02,depth*depth-R*R)),...extra};
   o.r=o.actual;objects.push(o);if(p.name===selected||p.id===selected)focus=o;return o
  };
  const star=put(model.star,[0,0,0]);
  for(const p of model.plotted)put(p,where(p.id,ms));
  // Enlarged bodies: a floor in pixels that grows slowly with true size, never covering a neighbour.
  if(!trueSize)for(const o of objects){
   let floorPx=(o.p.star?9:1.7*o.p.r**.36)*max(.8,short/760)*(o===focus?1.25:1);
   for(const other of objects)if(other!==o)floorPx=min(floorPx,max(o.p.star?2.6:1.1,.36*hypot(o.x-other.x,o.y-other.y)));
   o.r=hypot(o.actual,floorPx);o.enlarged=o.r>o.actual*1.05
  }
  for(const m of model.moons||[]){
   // The followed moon is drawn wherever its planet is, even behind the camera.
   const hero=m.name===selected,parent=objects.find(o=>o.p.id===m.parent);if(!parent&&!hero)continue;
   const xyz=where(m.id,ms),sep=parent?hypot(...add(xyz,parent.xyz,-1))*scale/parent.z:Infinity;if(!hero&&sep<max(14,parent.r*1.4))continue;
   const o=put(m,xyz,{moon:true,parent});if(o&&!trueSize){o.r=hypot(o.actual,max(1.1,min(2.4,sep*.05)));o.enlarged=o.r>o.actual*1.05}
  }
  // Orbits under the bodies. Homogeneous clipping keeps every coordinate on the canvas next to the camera.
  function line(pts,rel,style,width,dash){
   const near=1e-7,L=max(cx,w-cx)+4,T=max(cy,h-cy)+4;c.beginPath();let last=null,pen=null;
   for(const s of pts){
    const b=see(rel?add(s,rel):s);
    if(last){
     const a=last,d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]];let t0=0,t1=1;
     const clip=(q,k)=>{if(k>0)t0=max(t0,-q/k);else if(k<0)t1=min(t1,-q/k);else if(q<0)t1=-1};
     clip(a[2]-near,d[2]);
     for(const g of [-1,1]){clip(L*a[2]+g*scale*a[0],L*d[2]+g*scale*d[0]);clip(T*a[2]+g*scale*a[1],T*d[2]+g*scale*d[1])}
     if(t0<t1){
      const at=t=>{const z=a[2]+d[2]*t;return [cx+(a[0]+d[0]*t)*scale/z,cy+(a[1]+d[1]*t)*scale/z]};
      if(t0>0||pen!==a)c.moveTo(...at(t0));c.lineTo(...at(t1));pen=t1===1?b:null
     }else pen=null
    }
    last=b
   }
   c.lineWidth=width;c.strokeStyle=style;if(dash)c.setLineDash(dash);c.stroke();if(dash)c.setLineDash([])
  }
  const big=focus&&!focus.p.star?focus.actual/short:0,fade=1-.8*ease((big-.04)/.14);
  if(guides){
   c.save();c.lineJoin='round';c.globalAlpha*=fade;
   for(const p of model.plotted){
    if(p.a*scale/max(1e-9,hypot(...eye))<2)continue;
    const hero=focus?.p===p;line(path(p.id,ms),null,hero?'#7fe9ddcc':p.dwarf?'#8fa3c066':'#8fb4dc80',(hero?1.6:1.05)*max(1,short/900),p.dwarf?[4,5]:null)
   }
   for(const o of objects)if(o.moon&&o.parent===focus)line(moonPath(o.p.id,ms),o.parent.xyz,'#a9c6e84d',.9*max(1,short/900));
   c.restore()
  }
  if(typeof SmallBodies!=='undefined'&&!exact)SmallBodies.space(c,v);   // task 066: not in films
  objects.sort((a,b)=>b.depth-a.depth);
  const seen=[];
  for(const o of objects){
   const {p,x,y}=o,R=o.r;
   if(x+R*3<0||x-R*3>w||y+R*3<0||y-R*3>h||R>8*max(w,h))continue;
   if(p.star){if(R>.12)Tours.sun(c,p,x,y,R,seconds,{eye,f,r,u,model:SUN.model});seen.push(o);continue}
   if(R<.12){seen.push(o);continue}   // too small to draw at real scale: keep its label and its tap target
   // Only the subject takes the close-up tier (tierOf): raising another body here reloaded its map mid-export. A film
   // whose maps are ready (`locked`) asks for none while drawing, so no frame depends on what arrives when.
   // In Space the followed body grows with the zoom: 1024 far away, its full tier once it is large.
   if(!locked)prime(p.id,focus?.p===p?(tier===1024&&!exact&&o.actual*dpr>150?SUBJECT:tier):1024);
   const pose=view(p.id,eye,o.xyz),day=daysOf(ms),marker=o.enlarged&&!o.moon&&o.actual<.6;
   if(R<1.6)Sol.draw(c,p,x,y,R,pose,day);
   else{
    // Screen direction of Sol's right vector (it lies in the ecliptic), so banks and off-axis bodies stay true.
    const n=cam(local([cos(pose.rotation),sin(pose.rotation),0])),turn=atan2(n[1]*o.q[2]-o.q[1]*n[2],n[0]*o.q[2]-o.q[0]*n[2]);
    if(exact){const kept=Sol.canvas(p.id);if(kept)kept.key=''}
    c.save();c.translate(x,y);c.rotate(turn);
    // The screen in the turned axes of this body, so a disc larger than the view only draws what shows. A film draws no
    // zoom tiles: they arrive when they like, and a frame must not depend on that.
    const cs=cos(turn),sn=sin(turn),X=[],Y=[];
    for(const [px,py] of [[0,0],[w,0],[0,h],[w,h]]){const dx=px-x,dy=py-y;X.push(dx*cs+dy*sn);Y.push(dy*cs-dx*sn)}
    Sol.draw({getTransform:()=>({a:dpr}),drawImage:(...a)=>c.drawImage(...a)},p,0,0,R,pose,day,{moving,load:false,front:marker,lights,detail:!exact,box:[min(...X),min(...Y),max(...X),max(...Y)]});
    c.restore()
   }
   seen.push(o)
  }
  const hits=seen.slice().reverse().filter((o,i,list)=>!o.moon&&!list.slice(0,i).some(a=>hypot(a.x-o.x,a.y-o.y)+o.r<=a.r));
  if(labels)names(c,w,h,seen.filter(o=>o.moon?o===focus||o.parent===focus:hits.includes(o)),focus,short,v.top??145,v.bottom??h-150);
  return hits.map(({p,x,y,r})=>({p,x,y,r}))
 }
 function names(c,w,h,list,focus,short,top,bottom){
  const used=[];c.save();c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';
  const rank=o=>o===focus?0:o.p.star?1:o.moon?9:2+['earth','jupiter','saturn','uranus','neptune','mars','venus','mercury','pluto'].indexOf(o.p.id)/10;
  for(const o of list.slice().sort((a,b)=>rank(a)-rank(b))){
   const hero=o===focus,{x,y,r}=o;if(x<0||x>w||y<0||y>h||r>short*.22)continue;
   if(hero&&r<short*.05){c.beginPath();c.arc(x,y,max(9,r+5),0,tau);c.lineWidth=1.2;c.strokeStyle='#8bfbe3';c.stroke()}
   c.font=(hero?'600 14':o.moon?'400 12':'500 13')+'px Inter, system-ui';
   const wide=c.measureText(o.p.name).width+12,off=max(r,hero?9:0)+9;
   for(const [tx,ty] of [[x,y-off-6],[x,y+off+6],[x+off+wide/2,y],[x-off-wide/2,y]]){
    const l=tx-wide/2,t=ty-10;
    if(l<6||l+wide>w-6||t<top||t+20>bottom||used.some(b=>l<b[0]+b[2]&&l+wide>b[0]&&t<b[1]+20&&t+20>b[1])||list.some(a=>a!==o&&hypot(max(l-a.x,0,a.x-l-wide),max(t-a.y,0,a.y-t-20))<a.r))continue;
    used.push([l,t,wide]);c.lineWidth=3.5;c.strokeStyle='#030a18dd';c.strokeText(o.p.name,tx,ty);
    c.fillStyle=hero?'#a7ffec':o.p.star?'#ffdfb1':'#deecff';c.fillText(o.p.name,tx,ty);break
   }
  }
  c.restore()
 }
 // ---- Space view adapters ------------------------------------------------------------------------------------------
 // Where a body's position comes from. Only Saturn's moons (sol.js `el`) are not an ephemeris.
 const positions=p=>p.approx?'Position: mean-element approximation (JPL SSD elements, phases fitted to JPL Horizons), not an ephemeris.':
  p.id==='saturn'?'Saturn: ephemeris (astro.js). Its moons: mean-element approximation.':
  p.id==='pluto'||p.id==='neptune'?p.name+': ephemeris (astro.js). '+(p.id==='pluto'?'Charon':'Triton')+': mean-element approximation.':'Position: ephemeris (astro.js).';
 function info(p){
  return {inclination:null,catalogInclination:null,derived:false,omega:null,epoch:0,period:p.period||0,transit:!!p.period,duration:0,span:0,
   source:positions(p),note:'Spin axes are the measured IAU poles.',geometry:null}
 }
 // At 1x ten days pass each second. Beside a planet it turns once in 40 seconds (IAU rotation rate).
 function pace(s){return s.focused&&s.planet.id?min(10,360/abs(row(s.planet.id).pole[5])/40):10}
 // Default height over a body: 18 degrees north of the ecliptic, or south of it where only that side shows Saturn's lit
 // ring face (the Sun crossed to the southern face in 2025).
 function tilt(p,t,heading,star){
  if(!p)return star?-.19:-.79;if(p.id!=='saturn')return -.32;
  const n=pole(p.id,t),sun=dot(n,where(p.id,msOf(t)))<0?1:-1,lit=a=>-sun*(sin(heading)*cos(a)*n[0]+sin(a)*n[1]+cos(heading)*cos(a)*n[2]);
  return lit(-.32)>.12?-.32:lit(.12)>.12?.12:.42
 }
 const nice=(x,d=3)=>Number(x.toPrecision(d)).toLocaleString('en-US',{maximumSignificantDigits:d});
 const turn=b=>{const hours=b.rot?abs(b.rot):360/abs(b.pole[5])*24;return hours<72?nice(hours)+' h':nice(hours/24)+' days'};
 function hud(s){
  const p=s.planet,b=row(p.id),map=surface(p.id),au=hypot(...position(p,s.days));
  const body=s.star?'Sun  ·  695,700 km radius  ·  5772 K':p.name+'  ·  '+round(b.eq).toLocaleString('en-US')+' km radius  ·  turns in '+turn(b)+(b.rot<0?' (retrograde)':'')+'  ·  '+nice(au,3)+' AU from Sun'+(p.approx?'  ·  mean-element position':'');
  return {fact:s.earth?p.name+' crossing the Sun, seen from a distant star in its orbital plane':body,
   scale:s.earth?'Derived: measured radii and ephemeris motion · quiet Sun':(s.trueSize?'Real scale':s.focused?'Real scale here, others enlarged':'Enlarged bodies, true distances')+' · '+
    (s.star?'illustrated surface · IAU pole':(map?mapName(p.id):'illustrated surface')+' · IAU pole'),
   motion:s.earth?'At 1× the crossing window takes 20 seconds. Positions come from the real ephemeris, radii from the NASA fact sheets, limb darkening from Claret (2017).':
    s.focused?'At 1×, '+p.name+' turns once in about 40 seconds.':'At 1×, ten days pass each second.'}
 }
 const surface=id=>Sol.surface(id).kind==='map';
 const HUBBLE=id=>id==='uranus'||id==='neptune';
 const mapName=id=>HUBBLE(id)?'Hubble telescope map':id==='titan'?'infrared map (938 nm)':'spacecraft map';
 // Facts, credits and provenance for the options panel; everything is Sol's own wording.
 function panel(p,t){
  const box=document.createElement('div'),d=daysOf(msOf(t)),line=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;return n};
  const list=document.createElement('dl');list.style.cssText='display:grid;grid-template-columns:minmax(0,2fr) minmax(0,3fr);gap:5px 12px;margin:0 0 12px;font-size:13px';
  for(const [k,v] of Sol.facts(p,d)){const q=line('dd',v.replace(/ ?([MR])⊕/g,'\u00a0$1\u2009Earth'));q.style.margin='0';list.append(line('dt',k),q)}
  box.append(list,line('p',Sol.caption(p)));
  const links=document.createElement('p');
  for(const s of [...Sol.sources(p),{label:'Background stars: HYG 4.1 · David Nash · CC BY-SA 4.0',url:'https://github.com/astronexus/HYG-Database'}]){
   const a=document.createElement('a');a.href=s.url;a.target='_blank';a.rel='noopener';a.textContent=s.label+' ↗';links.append(a,document.createElement('br'))
  }
  box.append(links);
  if(p.id==='earth'){
   const b=document.createElement('button');b.type='button';b.id='solLights';b.style.cssText='min-height:44px;padding:6px 14px;margin:8px 0';
   const say=()=>{b.setAttribute('aria-pressed',String(Sol.lights));b.textContent='City lights: '+(Sol.lights?'on':'off')};
   b.onclick=()=>{Sol.lights=!Sol.lights;say();dirty=true};say();box.append(b)
  }
  return box
 }
 // ---- Transit from afar: a distant observer fixed on the line Sun -> planet at the chosen moment (b = 0 there by
 // construction). Real radii, real ephemeris motion, Claret (2017) limb law for 5772 K.
 let watch=null;
 function observer(p,t){
  const P=row(p.id).period;
  if(!watch||watch.id!==p.id||abs(t-watch.t)>P/2){
   const mid=msOf(t),D=unit(where(p.id,mid)),q=local(Sol.helio(p.id,daysOf(mid+36e5))),m=add(q,D,-dot(q,D)),X=unit(m),Rs=695700/Sol.AU;
   const k=p.radius/Rs,half=(1+k)*Rs/(hypot(...m)*24);
   watch={id:p.id,t,D,X,Y:[X[1]*D[2]-X[2]*D[1],X[2]*D[0]-X[0]*D[2],X[0]*D[1]-X[1]*D[0]],k,Rs,half,span:3.2*half,table:undefined}
  }
  return watch
 }
 const limb=()=>Photometry.limb({star:{temp:5772,rs:1,ms:1}});
 function offset(p,o,t){const q=where(p.id,msOf(t));return [dot(q,o.X)/o.Rs,dot(q,o.Y)/o.Rs,dot(q,o.D)]}
 const light=(o,d)=>d>=1+o.k?1:1-Photometry.blocked(o.k,d,limb());
 function transitSky(p,t){
  const o=observer(p,t),[x,y,z]=offset(p,o,t);
  return {x,y,z:-z,k:o.k,scale:1/o.Rs,front:z>0,flux:light(o,z>0?hypot(x,y):Infinity)}
 }
 function curve(p,t){
  const o=observer(p,t),table=Photometry.limbs();
  if(!o.points||o.table!==table){
   o.table=table;o.points=Array.from({length:201},(_,i)=>{const [x,y]=offset(p,o,o.t+o.span*(i-100)/200);return light(o,hypot(x,y))});o.depth=1-min(...o.points)
  }
  const dt=t-o.t;
  return {points:o.points,duration:2*o.half,span:o.span,offset:dt,phase:dt/row(p.id).period,cursor:abs(dt)<=o.span/2?dt/o.span+.5:null,depth:o.depth,
   limb:limb(),flux:transitSky(p,t).flux,cycle:null,minutesError:null,first:-o.half,last:o.half}
 }
 // ---- Films -------------------------------------------------------------------------------------------------------
 // film.sol = {kind:'tour'|'body', body, at}. `at` is the film's own date in milliseconds, saved with the project;
 // the frame is a pure function of (project, t, format). Nothing reads the wall clock.
 const TOUR=['mercury','venus','earth','mars','jupiter','saturn','uranus','neptune'];
 const MONTHS=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
 const date=ms=>{const d=new Date(ms);return d.getUTCDate()+' '+MONTHS[d.getUTCMonth()]+' '+d.getUTCFullYear()};
 function target(name){
  const hit=typeof Sol!=='undefined'?Sol.match(name):null;if(!hit)return null;
  if(!hit.planet||hit.planet==='Sun')return {kind:'tour',body:null};
  return {kind:'body',body:Object.keys({...Sol.BODY,...Sol.MOON}).find(k=>row(k).name===hit.planet)}
 }
 const valid=s=>!!s&&(s.kind==='tour'||s.kind==='body'&&typeof s.body==='string'&&!!row(s.body))&&Number.isFinite(s.at)&&abs(s.at)<3e13;
 function sequence(want,{portrait=false,square=false,at=Date.now()}={}){
  const tour=want.kind==='tour',name=tour?'Solar System':row(want.body).name,k=Cinema.key;
  return {id:-3,name:tour?'Tour of the Solar System':name+' · Close-up',subject:name,caption:'',sol:{kind:want.kind,body:want.body,at:floor(at/6e4)*6e4,...(Sol.lights?{lights:true}:{})},
   keys:[k(0,20,16,.2,50),k(1,60,16,.2,50)],duration:tour?60:20,playhead:tour?.7:.6,portrait,square,titles:true,color:0,light:1,size:1,hosts:false,trails:false}
 }
 const cast=s=>s.kind==='tour'?[...TOUR,'moon','io','europa','ganymede','callisto','triton']:[s.body,...Object.keys(Sol.MOON).filter(m=>Sol.MOON[m].parent===s.body),...(Sol.MOON[s.body]?[Sol.MOON[s.body].parent]:[])];
 const tierOf=(s,id)=>s.kind==='body'&&id===s.body?SUBJECT:1024;
 let settled='';
 const token=s=>s.kind+':'+s.body+(s.lights?':lights':''),isSettled=s=>settled===token(s);
 // Everything that changes pixels: the naked-eye sky and one fixed map tier for every body the film can draw. Its wide
 // shots draw every planet, not only the film's own; a map that arrived during an export changed the frames drawn then.
 async function filmReady(s){
  if(!valid(s)||isSettled(s))return;
  stars();await skyWait;
  // The film's own bodies, every planet, and every moon of the film's own planets (beside Io, Europa is on screen).
  const M=maps(),own=cast(s),ids=[...new Set([...own,...model().plotted.map(p=>p.id),...model().moons.filter(m=>own.includes(m.parent)).map(m=>m.id)])];
  if(M){
   await M.ready();
   if([...held].some(([id,t])=>!ids.includes(id)||t!==tierOf(s,id)))release();
   Sol.onMap=()=>{dirty=true};
   if(s.lights)Sol.needLights();
   for(const id of ids)prime(id,tierOf(s,id));
   await Promise.all(ids.map(id=>Sol.ready(id)))
  }
  settled=token(s);dirty=true
 }
 // One camera pose. The camera always aims at its subject; distance runs in log space from the whole system to the disc.
 function shot(s,t,portrait=false){
  const n=s.kind==='tour'?TOUR.length+1:1,i=min(n-1,floor(clamp01(t)*n)),u=clamp01(clamp01(t)*n-i),id=s.kind==='tour'?i?TOUR[i-1]:null:s.body;
  const cut=n>1?ease(min(i?u:1,i<n-1?1-u:1)/.07):1,out={i,n,u,id,cut};
  let ms=s.at,aim=[0,0,0],dir,d;
  if(!id){
   const lift=mix(68,30,ease(u))*rad,a=(-70+55*u)*rad;
   dir=[cos(lift)*cos(a),sin(lift),cos(lift)*sin(a)];d=exp(mix(log(105),log(5.2),ease((u-.12)/.88)))
  }else{
   const b=row(id),R=b.eq/Sol.AU,lone=n===1,hours=360/abs(b.pole[5])*24;
   ms=round(s.at+min(48,hours*(lone?.62:.3))*36e5*u);
   aim=where(id,ms);const sun=unit(aim.map(x=>-x)),come=ease(u/(lone?.46:.42));
   const phi=mix(lone?-38:-30,lone?72:48,lone?ease((u-.2)/.8):u)*rad;
   // Beside Saturn the camera rises from the ring plane on the sunlit side, so the lit face is what it sees.
   const N=id==='saturn'?pole(id,(ms-START)/DAY):[0,1,0],side=id==='saturn'&&dot(N,sun)<0?-1:1;
   const flat=unit(add(sun,N,-dot(sun,N))),q=[N[1]*flat[2]-N[2]*flat[1],N[2]*flat[0]-N[0]*flat[2],N[0]*flat[1]-N[1]*flat[0]];
   const low=(id==='saturn'?mix(21,9,u):mix(16,-6,u))*rad,lift=lone?mix(52*rad,low,come):low;
   dir=add(flat.map((x,k)=>cos(lift)*(x*cos(phi)+q[k]*sin(phi))),N,side*sin(lift));
   const ring=id==='saturn'?1.9:1,tall=portrait?1.12:1,close=3.35*ring*tall*(1-.1*ease((u-.5)*2));
   const far=lone?log(2.6*max(1,hypot(...aim))):log(R*(id==='earth'||id==='jupiter'?150:45));
   d=exp(mix(far,log(R*close),come))
  }
  const f=dir.map(x=>-x),a=atan2(f[0],f[2]),b=asin(max(-1,min(1,f[1])));
  return {...out,ms,d,eye:add(aim,dir,d),f:[sin(a)*cos(b),sin(b),cos(a)*cos(b)],r:[cos(a),0,-sin(a)],u:[-sin(a)*sin(b),cos(b),-cos(a)*sin(b)],up:u}
 }
 let system=null;
 const model=()=>system??=Sol.model();
 const TONE={measured:'#9cecdc',derived:'#ffdf99',illustration:'#c9b8ff'};
 function facts(q){
  if(!q.id)return {title:'The Solar System',rows:[['derived','Positions on '+date(q.ms)+' from the ephemeris (astro.js)'],['illustration','Bodies enlarged. Distances and orbits to scale']]};
  const b=row(q.id),map=surface(q.id),au=hypot(...where(q.id,q.ms));
  const rings=HUBBLE(q.id)?'. Rings at measured radii, brightened ×25':'';
  const note={earth:'; clouds of 22 Sep 2026, not of this date',mercury:' (colour enhanced)',venus:': cloud deck, no visible-light map here',uranus:', 19 Oct 2026',neptune:', 31 Aug 2026'}[q.id]||'';
  return {title:b.name,rows:[
   ['measured',(b.eq===b.polar?'Radius ':'Equatorial radius ')+nice(b.eq,6)+' km · turns in '+turn(b)+(b.rot<0?', retrograde':'')+(b.obl!=null?' · axis tilt '+nice(b.obl,3)+'°':'')],
   ['derived',nice(au,4)+' AU from the Sun on '+date(q.ms)+(b.el?' (mean-element approximation)':' (ephemeris)')],
   map?['measured','Surface: '+mapName(q.id)+note+rings]:['illustration','Surface'+(HUBBLE(q.id)?': procedural'+rings:note||': procedural, no spacecraft map here')]]}
 }
 // "Europa: X" and "Callisto: X" share one entry on the closing card.
 function grouped(list){
  const by=new Map();for(const s of new Set(list)){const i=s.indexOf(': '),k=s.slice(i+2);by.set(k,[...(by.get(k)||[]),s.slice(0,i)])}
  return [...by].map(([k,v])=>v.join(', ')+': '+k).join('; ')
 }
 // Maps in use, then a measured ring profile (Saturn), which is drawn with or without a map.
 function credits(id){if(!id)return [];const q=Sol.surface(id);return [...(q.kind==='map'?q.credit:[]),...q.rings]}
 function render(c,w,h,film,t,titles){
  const s=film.sol;if(!valid(s))return;
  // Films always show Venus's cloud deck; the radar switch belongs to Systems.
  const radar=Sol.radar,infrared=Sol.infrared;if(radar)Sol.radar=false;if(infrared)Sol.infrared=false;
  try{
   const tall=h>w,square=h===w,q=shot(s,t,tall),k=h/720*(tall?.5625*1.15:1),cx=w*(tall||square?.5:.57),cy=h*(tall?.42:square?.44:.47),x=tall?44:54;
   c.save();c.globalAlpha=1;c.shadowBlur=0;
   const wide=!q.id||q.d>row(q.id).eq/Sol.AU*400;
   const hits=draw(c,model(),{w,h,cx,cy,eye:q.eye,f:q.f,r:q.r,u:q.u,scale:min(w,h)*.92,ms:q.ms,seconds:t*(film.duration||20),selected:q.id||'Sun',
    guides:true,labels:titles,top:70,bottom:h-190*k,moving:false,exact:true,locked:isSettled(s),lights:!!s.lights,tier:q.id&&s.kind==='body'?SUBJECT:1024});
   const g=c.createLinearGradient(0,h,0,h*.6);g.addColorStop(0,'rgba(1,4,12,.8)');g.addColorStop(1,'rgba(1,4,12,0)');c.fillStyle=g;c.fillRect(0,h*.6,w,h*.4);
   c.textAlign='left';c.textBaseline='alphabetic';
   const {title,rows}=facts(q),credit=credits(q.id);
   c.font=(tall?13:12.5)+'px Inter, sans-serif';const small=credit.length?lines(c,'Map: '+credit.join('; '),w-2*x):[];
   if(titles){
    const on=q.id&&s.kind==='body'?ease((q.up-.04)/.08):ease((q.up-.05)/.12),y=h-(tall?250:158)-max(0,small.length-1)*16;
    c.globalAlpha=on;c.fillStyle='#f9fbff';c.font='700 '+(tall?40:38)+'px Inter, sans-serif';c.fillText(title,x,y,w-2*x);
    rows.forEach(([kind,text],i)=>{
     const yy=y+32+i*27,label=kind[0].toUpperCase()+kind.slice(1);
     c.font='700 16px Inter, sans-serif';c.fillStyle=TONE[kind];c.fillText(label,x,yy);
     c.font='17px Inter, sans-serif';c.fillStyle='#e4eef8';c.fillText(text+(i===rows.length-1&&!wide&&q.id==='saturn'?Sol.RINGS.saturn.measured?'; rings measured by Cassini':'; rings at measured radii':''),x+104,yy,w-2*x-104)
    })
   }
   // The credit of a map on screen stays with Titles off.
   if(small.length){c.globalAlpha=1;c.font=(tall?13:12.5)+'px Inter, sans-serif';c.fillStyle='#b5c7da';small.forEach((l,i,all)=>c.fillText(l,x,h-36-(all.length-1-i)*16,w-2*x))}
   if(q.cut<1){c.globalAlpha=1-q.cut;c.fillStyle='#01040b';c.fillRect(0,0,w,h)}
   c.restore();return hits
  }finally{if(radar)Sol.radar=true;if(infrared)Sol.infrared=true}
 }
 function lines(c,text,room){
  const out=[];let line='';
  for(const word of text.split(' ')){const next=line?line+' '+word:word;if(line&&c.measureText(next).width>room){out.push(line);line=word}else line=next}
  out.push(line);return out
 }
 const SOURCES=['Ephemeris, body data and stars','Positions: Astronomy Engine, Don Cross, MIT licence (github.com/cosinekitty/astronomy). Radii, rotation, rings: NASA NSSDCA Planetary Fact Sheets (nssdc.gsfc.nasa.gov/planetary/factsheet). '+
  'Spin poles: IAU WGCCRE 2015, Archinal et al. 2018 (doi:10.1007/s10569-017-9805-5). Stars: HYG 4.1, David Nash, CC BY-SA 4.0 (github.com/astronexus/HYG-Database).'];
 // Saturn's moons are drawn beside Saturn and in their own films; their positions are not astro.js. The credit joins the
 // sources paragraph: a block of its own pushed the map credits off the closing card.
 const moonSources=list=>list.length?[SOURCES[0],SOURCES[1]+list.join('')]:SOURCES;
 const SATURN_SOURCE=' Saturn\u2019s moons: JPL SSD mean elements (SAT441), fitted to JPL Horizons.';
 const OUTER_SOURCE={charon:' Charon: orbit fitted to JPL Horizons (PLU060).',triton:' Triton: orbit fitted to JPL Horizons (NEP098).'};
 function provenance(film,t){
  const s=film.sol,q=shot(s,t),ids=cast(s),mapped=ids.filter(surface),plain=(s.kind==='tour'?TOUR:[s.body]).filter(id=>!surface(id)).map(id=>row(id).name);
  const saturn=ids.some(id=>id==='saturn'||Sol.MOON[id]?.parent==='saturn'),outer=['charon','triton'].filter(id=>ids.includes(id)),shown=ids.flatMap(credits),rings=ids.includes('saturn')&&Sol.RINGS.saturn.measured;
  return {tag:!q.id?'Ephemeris positions · Bodies enlarged · Illustration':surface(q.id)?(HUBBLE(q.id)?'Hubble telescope map':'Spacecraft map')+' · Ephemeris position · Illustration: light':'Illustration: surface · '+(row(q.id).el?'Mean-element':'Ephemeris')+' position',
   observed:['Radii, oblateness, rotation and spin poles'+(mapped.length?mapped.some(HUBBLE)?'; spacecraft and Hubble telescope maps':'; spacecraft surface maps':'')+(rings?'; how much light Saturn\u2019s rings block':'')+'; naked-eye star positions'],
   derived:['Positions, spin and sunlight direction from '+date(s.at)+', time-lapse'+(mapped.includes('earth')?'; Earth\u2019s clouds, from one day of satellite images (22 Sep 2026)':'')+(saturn?'; Saturn\u2019s moons: mean-element approximation':'')+(outer.length?'; '+outer.map(id=>row(id).name).join(' and ')+': mean-element approximation':'')],
   illustrated:['Light and shading, atmospheres, the Sun\u2019s surface, enlarged bodies in wide shots'+(plain.length?'; surface of '+plain.join(', '):'')+(mapped.includes('earth')?'; Earth\u2019s air and Sun glint (calculated, not photographed), drift of its clouds'+(s.lights?'; city lights brightened':''):'')],
   sources:[],credits:[moonSources([...(saturn?[SATURN_SOURCE]:[]),...outer.map(id=>OUTER_SOURCE[id])]),...(shown.length?[['Spacecraft data',grouped(shown)]]:[])]}
 }
 // ---- Entry points ------------------------------------------------------------------------------------------------
 function enter(name,pass=false,saved=null,view=null){
  const want=saved?saved.planet:name,moon=Sol.model().moons.find(m=>m.name===want);
  if(want==='Sun')return SpaceFlight.enter(Sol.host,null,pass,saved,view||'star');
  if(!moon)return SpaceFlight.enter(Sol.host,name||null,pass,saved,view);
  // With no name SpaceFlight starts on its third planet, Earth.
  SpaceFlight.enter(Sol.host,null,pass,saved&&{...saved,planet:Sol.BODY.earth.name},view);
  const state=SpaceFlight.camera()?.state;if(!state)return;
  state.planet=state.model.moons.find(m=>m.name===moon.name);
  // A moon has no crossing view (no orbit period of its own in the model), so it is followed instead.
  if(saved)state.distance=saved.distance;else state.pending=pass?'tour':view==='transit'?'focus':view||'focus'
 }
 async function open(name,opt={}){
  await Explorer.go('space',null,{sun:true},opt.save!==false);
  enter(name||null,!!opt.pass,opt.saved||null,opt.view||null)
 }
 function openFilm(name){
  const draft=cinema.active?Explorer.snapshot():Explorer.last.get('studio');
  if(draft&&!Journeys.protect(draft)){note('Save or export your current draft first. The Library is unavailable or full.');return}
  return Explorer.go('studio',null,{film:name||'Solar System'})
 }
 // Where Sol is on screen: {name, planet} in Systems or Space, else null.
 function here(){
  if(cinema?.active)return null;
  if(observatory?.active){const a=observatory.snapshot();return a.kind==='systems'&&a.host===Sol.host.name?{name:a.body==='Sun'||window.SmallBodies?.is(a.body)?null:a.body,view:'systems'}:null}
  return window.SpaceFlight?.host===Sol.host.name?{name:SpaceFlight.planet?.name||null,view:'space'}:null
 }
 function wire(){
  // observatory.js (035) hides the Space and Film buttons for Sol; show them again whenever it does.
  const both=['filmObject','sysLocal'].map(id=>$(id)).filter(Boolean);
  const show=()=>{if(here()?.view==='systems')for(const b of both)if(b.style.display==='none')b.style.display=''};
  const eyes=new MutationObserver(show);for(const b of both)eyes.observe(b,{attributes:true,attributeFilter:['style']});
  show();   // a fast catalog can open Sol in Systems before this file has loaded
  // These buttons and tabs look the host up in the exoplanet catalog, where the Sun is not listed.
  const stay=e=>{e.preventDefault();e.stopImmediatePropagation()};
  document.addEventListener('click',e=>{
   const id=e.target.closest?.('button,a')?.id;if(!id||record)return;
   if(id==='sysLocal'||id==='filmObject'||id==='studioTab'){
    const at=here();if(!at)return;
    const draft=id==='studioTab'&&Explorer.last.get('studio');
    if(id==='studioTab'&&window.Desk?.researching)return;
    stay(e);
    if(id==='sysLocal')open(at.name);
    else if(draft&&draft.project.subject!==(at.name||Sol.host.name))Desk.offer('Open Studio',[['Resume '+draft.project.name,()=>Explorer.go('studio',draft)],['Film '+(at.name||'the Solar System'),()=>openFilm(at.name)]]);
    else if(draft)Explorer.go('studio',draft);else openFilm(at.name)
   }else if(id==='filmInSpace'&&cinema.active&&cinema.project(false)?.sol){stay(e);const s=cinema.project(false).sol;open(row(s.body)?.name)}
   else if(id==='dest-space'&&Explorer.top()!=='space'){const a=Explorer.last.get('space');if(a?.localSystem&&a.pivot===Sol.host.name){stay(e);Explorer.go('space',a)}}
  },true);
  // City lights belong to the link while Earth's system is on screen (observatory.js saves them with the view).
  const mark=()=>{
   const q=new URLSearchParams(location.search),film=cinema?.active&&cinema.project(false)?.sol,on=film?!!film.lights:!!here()&&Sol.lights;
   if(on===(q.get('lights')==='1'))return;
   on?q.set('lights','1'):q.delete('lights');history.replaceState(history.state,'',location.pathname+(q.size?'?'+q:'')+location.hash)
  };
  const sync=ExplorerURL?.sync;if(sync)ExplorerURL.sync=(...a)=>{const out=sync(...a);try{mark()}catch{}return out};
  // Studio: the same switch for a film with Earth in it, next to Titles. The film keeps it (film.sol.lights).
  const titles=$('csTitles');
  if(titles&&!$('csLights')){
   const b=document.createElement('button');b.id='csLights';b.type='button';b.className=titles.className;b.hidden=true;b.textContent='City lights';titles.after(b);
   const paint=()=>{const s=cinema?.active&&cinema.project(false)?.sol;b.hidden=!(s&&cast(s).includes('earth'));b.setAttribute('aria-pressed',String(!!s?.lights));b.classList.toggle('on',!!s?.lights)};
   b.onclick=()=>{const s=cinema.project(false)?.sol;if(!s)return;const p=cinema.project();cinema.openProject({...p,sol:{...p.sol,lights:!s.lights}});paint()};
   new MutationObserver(paint).observe($('studio')||document.body,{attributes:true,attributeFilter:['hidden','class']});setInterval(()=>{if(cinema?.active)paint()},1000);paint()
  }
  // Back, Forward, reload and the Library restore a view by its host name; finish the restore for Sol.
  const go=Explorer.go;
  Explorer.go=async(k,a,...rest)=>{
   const out=await go(k,a,...rest);
   if(k==='space'&&a?.localSystem&&a.pivot===Sol.host.name&&Explorer.top()==='space'&&!SpaceFlight.host)enter(a.localSystem.planet,false,a.localSystem);
   return out
  }
 }
 if(typeof Sol!=='undefined'&&typeof Explorer!=='undefined'&&typeof MutationObserver!=='undefined')wire();
 return {position,ellipse,info,pace,tilt,pole,hud,panel,transitSky,curve,mid:(p,t)=>observer(p,t).t,draw,msOf,daysOf,release,SUN,TOUR,
  target,valid,sequence,shot,render,filmReady,isSettled,provenance,facts,open,openFilm,here,stars,
  axes(){const A=Astronomy,m=A.Rotation_ECL_GAL?.()||A.CombineRotation(A.Rotation_ECL_EQJ(),A.Rotation_EQJ_GAL()),t=A.MakeTime(new Date(START));
   return [[1,0,0],[0,0,1],[0,1,0]].map(v=>{const q=A.RotateVector(m,new A.Vector(...v,t));return [q.x,q.y,q.z]})},
  get held(){return Object.fromEntries(held)}}
})();
if(typeof window!=='undefined')window.SolSpace=SolSpace;
