// Keep the Gaia camera in parsecs. Resolve the short baseline from its host
// in AU in double precision before projection, even at a remote host.
window.SpaceFlight=(()=>{
 const AU=648000/Math.PI, zero=[0,0,0];
 const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
 const enabled=()=>mode&&!observatory?.active&&!cinema?.active&&!window.Desk?.researching&&document.body.dataset.scene==='space';
 const hostOf=o=>o?.host||(o?.index!=null&&!previewStars&&hostLookup.get(o.index))||
  (o?.gaia?.point?.id&&hostData.find(h=>h.id===o.gaia.point.id));
 const eph=SpaceEphemeris;
 let timingData;
 function loadErrors(){
  timingData||=get('explorer/research/targets.json').then(a=>{eph.timings(a);dirty=true}).catch(()=>{timingData=null})
 }
 const timing=p=>eph.info(p).period||p.period;
 const home=()=>SpaceOrbits.range(s.model);
 const at=p=>SpaceOrbits.position(p,s.days);
 const pivot=()=>s.focused?at(s.planet):zero;
 // A system's own frame is the view from Earth: x = right on the sky, y = Galactic north, z = away from us (Sol has
 // the ecliptic equivalent). It is left-handed, unlike the Galactic star positions, and SpaceOrbits, the spin axes
 // and recorded takes all use it. So the shared camera is mirrored in x on its way in (task 040): the same screen
 // image, with yaw and bank of opposite sign. Nothing else in Space may use look(), right() or proj3() directly.
 const mirror=v=>[-v[0],v[1],v[2]];
 const ahead=()=>mirror(look());
 const view3=()=>{const c=proj3();return {f:mirror(c.f),r:mirror(c.r),u:mirror(c.u),scale:c.scale}};
 const aim=()=>s.free?add(s.eye,ahead(),s.distance):add(pivot(),s.offset,1);
 const eyeAt=()=>s.free?s.eye:add(aim(),ahead(),-s.distance);
 function clearance(eye){
  let nearest=home();
  for(const p of [s.model.star,...s.model.plotted]){
   const d=Math.hypot(...add(eye,at(p),-1))-(p.radius||0);
   nearest=Math.min(nearest,d)
  }
  return Math.max(1e-9,nearest)
 }
 function drift(direction,amount){
  const step=clearance(s.eye)*clamp(amount,-.68,.68);
  s.eye=add(s.eye,direction,step);dirty=true
 }
 function release(){
  if(s.free){
   s.distance=Math.max(1e-8,Math.hypot(...s.eye));
   s.offset=add(s.eye,ahead(),s.distance);s.free=false;s.thrust=0
  }
  s.earth=false;s.aligned=false;s.star=false
 }
 function transit(){
  const p=s.planet,c=eph.curve(p,s.days);
  if(!c)return note('No supported transit geometry for this planet.');
  loadErrors();interrupt();release();s.focused=false;s.rings=false;s.earth=true;
  s.distance=home();s.offset=zero;yaw=pitch=bank=0;s.mid=eph.mid(p,s.days);s.span=c.span;
  s.days=s.mid-(reduced()?0:c.span*.45);s.playing=!reduced()
 }
 function command(value){
  if(value==='star'&&s.model.star.radius)move(null,'star');
  else if(value==='transit')transit();
  else if(value==='earth'){if(eph.info(s.planet).inclination!=null)move(null,'align');else note('No reliable inclination for this planet.')}
  else if(value==='tour')tour();
  else if(value==='focus')move(s.planet)
 }
 const radius=p=>p.radius>0?p.radius:Math.max(1e-8,(p.a||s.model.extent)*.009);
 const minimum=()=>2.45*radius(s.focused?s.planet:s.model.star);
 const mix=(a,b,t)=>a+(b-a)*t;
 // Turn the local +Z sightline into the actual galactic host direction. Local +X is
 // right on the sky from Earth, the direction in which Galactic longitude decreases.
 // Galactic north defines 'up' in the absence of a sky-plane node.
 function basis(host){
  const n=hostAt(host),d=Math.hypot(...n),xy=Math.hypot(n[0],n[1]);
  const f=d?n.map(x=>x/d):[0,0,1],r=xy?[n[1]/xy,-n[0]/xy,0]:[-1,0,0];
  const u=[f[2]*r[1],-f[2]*r[0],f[1]*r[0]-f[0]*r[1]];
  return [r,u,f]
 }
 const globalVector=a=>zero.map((_,i)=>s.axes.reduce((v,row,j)=>v+row[i]*a[j],0));
 const localVector=a=>s.axes.map(v=>dot(a,v));
 function orient(f,r){
  pitch=Math.asin(clamp(f[1],-1,1));yaw=Math.atan2(f[0],f[2]);
  bank=Math.atan2(-dot(r,up()),dot(r,right()))
 }
 const orientLocal=(f,r)=>orient(mirror(f),mirror(r));
 let s=null,hits=[],job=0;
 function leave(){
  ++job;
  if(!s)return;
  const {f,r}=view3();orient(globalVector(f),globalVector(r));bank=0;
  if(typeof FlightDirector!=='undefined')FlightDirector.finish();
  // The Sun is the star field's own pivot, not a catalog host.
  if(s.model.sol){SolSpace.release();center=null;base=[0,0,0]}
  s=null;hits=[];SpaceHUD.hide();dirty=true
 }
 function cancel(){
  s.motion=null;s.touring=false;s.queue=[];s.arc=0
 }
 function move(p,kind='move'){
  const origin=aim(),from=s.distance;
  release();
  s.star=kind==='star';s.aligned=kind==='align';
  if(p){if(p!==s.planet)s.rings=false;s.planet=p}
  s.focused=!!p;
  const end=pivot(),to=kind==='exit'?Math.max(.065*AU,home()*2):s.star?radius(s.model.star)*4.5:p?radius(p)*5.3:home();
  const heading=s.aligned?0:p?-Math.atan2(end[0],end[2])-.68:yaw-(s.touring ? .35 : 0);
  const turn=Math.atan2(Math.sin(heading-yaw),Math.cos(heading-yaw));
  s.offset=add(origin,end,-1);
  // Sol is seen from ecliptic north, so its planets run counterclockwise.
  s.motion={kind,bank,from,to,offset:s.offset,yaw,turn,pitch,tilt:s.model.sol?SolSpace.tilt(p,s.days,-heading,s.star):s.aligned?0:s.star ? .19 : p ? .32 : .79,t:0,
   duration:reduced()&&!s.touring?0:kind==='exit'?1.35:kind==='entry'?1.9:p?2.55:2};
  dirty=true
 }
 function next(){
  if(s.queue.length)move(s.queue.shift());
  else cancel()
 }
 function tour(){
  cancel();s.touring=true;
  const list=s.model.plotted,i=list.indexOf(s.planet);
  s.queue=list.slice(i).concat(list.slice(0,i));
  if(s.free||s.earth||s.focused||s.distance<home()*.45)move(null);
  else next()
 }
 function tick(dt){
  if(s.playing||s.touring||s.motion)s.seconds+=dt;
  if(s.earth){yaw=pitch=bank=0}
  if(s.free&&s.thrust)drift(ahead(),s.thrust*dt*.95);
  const m=s.motion;
  if(m){
   m.t+=dt;
   const v=m.duration?Math.min(1,m.t/m.duration):1,t=v*v*(3-2*v);
   s.distance=m.from*Math.pow(m.to/m.from,t);
   bank=m.bank*(1-t);yaw=m.yaw+m.turn*t;pitch=mix(m.pitch,m.tilt,t);
   // Approach in projection space. A linear pan here would lose a planet
   // thousands of radii before arriving at the close-up.
   const k=m.from>=m.to?(1-t)*s.distance/m.from:1-t*s.distance/m.to;
   s.offset=m.offset.map(x=>x*k);
   if(v===1){
    s.motion=null;s.offset=zero;
    if(m.kind==='exit'){leave();dist=1.4;dirty=true;return}
    if(s.touring){
     if(s.focused)s.arc=3.8;else next()
    }else if(s.pending){
     const action=s.pending;s.pending=null;
     command(action)
    }
   }
  }else{
   if(s.playing){
    if(s.earth){
     const x=(s.days-s.mid)/s.span+.5+dt*s.rate/20;
     s.days=s.mid+(x-Math.floor(x)-.5)*s.span
    }else s.days+=dt*s.rate*(s.model.sol?SolSpace.pace(s):(timing(s.planet)||s.fastest)/40)
   }
   if(s.arc>0){
    s.arc=Math.max(0,s.arc-dt);
    const t=1-s.arc/3.8;
    yaw-=dt*.42;pitch=(s.model.sol?-1:1)*(.32-.43*Math.sin(t*Math.PI));
    s.distance=radius(s.planet)*(5.3-1.6*Math.sin(t*Math.PI));
    if(!s.arc)move(null)
   }
  }
  dirty=true
 }
 function run(state){
  let last;
  function update(now){
   if(state!==s)return;
   // Advance by elapsed foreground time even on software-rendered frames.
   // Ignore background gaps and never catch up through a dialog or Research.
   const live=enabled()&&!document.hidden&&!ui.inert&&!document.querySelector('dialog[open]');
   const elapsed=(now-(last??now))*.001;last=live?now:null;
   if(live&&(s.motion||s.touring||s.playing||s.thrust))tick(elapsed>2?0:Math.min(.75,elapsed));
   if(typeof FlightDirector!=='undefined'&&FlightDirector.recording){
    if(!live||s!==state)FlightDirector.finish();
    else{FlightDirector.capture(s,eyeAt(),-yaw,pitch,-bank,now);dirty=true}
   }
   if(state===s)requestAnimationFrame(update)
  }
  requestAnimationFrame(update)
 }
 function enter(host,name,pass=false,saved=null,view=null){
  const model=host.sol?Sol.model():Tours.system(host.name),planet=host.sol?model.plotted.find(p=>p.name===name)||model.plotted[2]:model&&PlanetPhysics.focus(model,name);
  if(!planet){note('No usable orbital distances for this host.');return}
  eph.prepare(model);
  if(name&&planet.name!==name){
   note('No orbital distance for '+name+'. Showing the other mapped orbits.');name=null
  }
  leave();stop();pauseMotion();clearPick();resetFlight();
  if(!host.sol&&!hostSubset.includes(host)){
   hostMin=Math.min(hostMin,host.planets.length);
   if(host.d>hostRadius)hostRadius=ranges7.find(n=>n>=host.d)||ranges7.at(-1);
   updateHosts()
  }
  center={host};base=hostAt(host);dist=.065;bank=0;lens=1;
  $('layers').classList.add('closed');$('modeHint').hidden=true;PlanetScene.arrival(null);
  const periods=model.plotted.map(timing).filter(n=>n>0);
  s={model,host,axes:host.sol?SolSpace.axes():basis(host),planet,days:eph.today(host),seconds:0,star:false,earth:false,aligned:false,free:false,rings:false,thrust:0,playing:!host.sol&&!reduced(),fastest:periods.length?Math.min(...periods):0,
   distance:Math.max(dist*AU,SpaceOrbits.range(model)),rate:1,offset:zero,focused:false,
   touring:false,effects:true,labels:true,trueSize:false,act};
  if(saved&&saved.planet===planet.name){
   for(const key of ['days','distance','rate','focused','playing','effects','labels','trueSize','offset'])s[key]=saved[key];
   s.seconds=saved.seconds||0;s.star=!!saved.star;s.aligned=!!saved.aligned;s.rings=!!saved.rings;
   s.distance=clamp(s.distance,minimum(),home()*2);
   if(!saved.righthanded)yaw=-yaw;   // a view saved before task 040, when the shared camera was mirrored
   if(saved.eye){s.eye=saved.eye;s.free=true}
   else if(saved.earth&&eph.curve(planet,s.days)){
    transit();s.days=saved.days;s.playing=saved.playing
   }
  }else{
   orientLocal(localVector(look()),localVector(right()));
   s.pending=pass?'tour':view|| (name?'focus':null);
   move(null,'entry')
  }
  put('where',hostName(host)+' · Planetary system');dirty=true;run(s)
 }
 function save(){
  if(!s)return null;
  const {planet,days,distance,rate,focused,playing,effects,labels,trueSize,offset,motion}=s;
  return {righthanded:true,planet:planet.name,days,distance:motion?motion.to:distance,
   seconds:s.seconds,star:s.star,earth:s.earth,aligned:s.aligned,rings:s.rings,eye:s.free?[...s.eye]:null,
   rate,focused,playing,effects,labels,trueSize,offset:motion?zero:offset}
 }
 function interrupt(){
  s.pending=null;cancel();bank=0
 }
 function act(key,value){
  if(!s)return;
  if(key==='science')return s.model.sol?SpaceHUD.open():TargetInspector.open(s.planet.name);
  if(key==='play')s.playing=!s.playing;
  else if(key==='rings')s.rings=!s.rings;
  else if(key==='thrust')s.thrust=s.free?value:0;
  else if(key==='date'){
   const day=value==='today'?eph.today(s.host):eph.days(value);
   if(!Number.isFinite(day)||Math.abs(day)>365250)return note('Choose a valid date within 1,000 years of J2000.');
   if(s.earth||s.touring||s.motion){interrupt();move(null)}
   s.days=day;s.playing=false
  }
  else if(key==='scrub'&&s.earth){s.days=s.mid+(value-.5)*s.span;s.playing=false}
  else if(key==='free'&&!s.free&&!s.earth){
   const eye=eyeAt();interrupt();release();
   s.free=true;s.focused=false;s.eye=eye;s.offset=zero;
   note('Drag to steer. Hold Ahead or Back to fly. Tap a world to follow.')
  }
  else if(key==='rate')s.rate=Number(value);
  else if(key==='size')s.trueSize=!s.trueSize;
  else if(key==='labels')s.labels=!s.labels;
  else if(key==='effects')s.effects=!s.effects;
  else{
   const end=s.touring;interrupt();
   if(key==='select'){
    const p=s.model.plotted.find(p=>p.name===value);
    if(!p)return;
    s.rings=false;
    if(s.earth){s.planet=p;if(eph.curve(p,s.days))transit();else move(null)}
    else if(s.focused){move(null);s.planet=p;s.pending='focus'}
    else if(s.free||s.star){s.planet=p;move(null)}
    else{s.planet=p;if(s.distance>home()*1.5||s.distance<home()*.55)move(null)}
   }
   if(key==='star')move(null,s.star?'move':'star');
   if(key==='free')move(null);
   if(key==='earth')move(null,s.aligned?'move':'align');
   if(key==='transit'){if(s.earth)move(null);else transit()}
   if(key==='tour'&&!end)tour();
   if(key==='focus')move(s.planet);
   if(key==='overview')move(null);
   if(key==='exit')move(null,'exit')
  }
  dirty=true
 }
 const field=draw3;
 draw3=()=>{
  if(!s||!enabled())return field();
  if(s.earth)yaw=pitch=bank=0;
  const {f,r,u,scale}=view3(),target=aim(),eye=eyeAt();
  // Sol paints its own naked-eye sky over the whole canvas; the parsec field stays asleep underneath.
  if(s.model.sol){
   ctx.setTransform(dpr,0,0,dpr,0,0);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
   hits=SpaceOrbits.draw(ctx,s.model,{w:W,h:H,eye,f,r,u,scale,days:s.days,seconds:s.seconds,earth:s.earth,guides:!s.star,selected:s.planet.name,
    moving:!!(s.playing||s.motion||s.arc||s.thrust||fingers.size),labels:s.labels&&!ui.hidden&&!stillShot&&!record&&!s.star,trueSize:s.trueSize||s.star});
   SpaceHUD.show({...s,distance:Math.hypot(...add(eye,pivot(),-1))});return
  }
  // Keep the existing WebGL backdrop between orbital frames when our
  // direction is stationary. The CPU canvas and captures need a fresh field.
  const flying=!!(s.motion||s.arc||fingers.size);
  if(flying)gestureUntil=performance.now()+120;
  const key=[yaw,pitch,bank,W,H,dpr,starCount,tier,year,starMode,starSize,starLight,flying,ui.hidden].join('|');
  if(!gl||record||stillShot||key!==s.field){
   const before={base,dist,center,hostMode,trails,rings,cameraCaption,yaw,pitch,bank};
   ctx.save();
   try{
    orient(globalVector(f),globalVector(r));
    base=add(hostAt(s.host),globalVector(target),1/AU);dist=Math.min(.049,s.distance/AU);
    center={free:true};hostMode=trails=rings=false;cameraCaption=()=>{};
    // Feed guided moves to the same adaptive renderer used by manual flights.
    // Force a final full-sample frame once the camera settles.
    if(!flying){gestureUntil=0;perfLast=0}
    field();s.field=gl&&!stillShot&&!record?key:null
   }finally{
    ({base,dist,center,hostMode,trails,rings,cameraCaption,yaw,pitch,bank}=before);ctx.restore()
   }
  }
  // Reduce glare from the distant stars as the system resolves.
  ctx.save();ctx.fillStyle='rgba(2,6,16,'+(.44*Math.min(1,home()/s.distance))+')';
  ctx.fillRect(0,0,W,H);ctx.restore();
  hits=SpaceOrbits.draw(ctx,s.model,{w:W,h:H,eye,f,r,u,scale,days:s.days,seconds:s.seconds,earth:s.earth,rings:s.rings,guides:!s.star,selected:s.planet.name,
    labels:s.labels&&!ui.hidden&&!stillShot&&!record&&!s.star,effects:s.effects,trueSize:s.trueSize||s.star});
  SpaceHUD.show({...s,distance:Math.hypot(...add(eye,pivot(),-1))})
 };
 let pinchHost=null;
 // Capture only an intentional selection before the first contact dismisses
 // its inspector. The shared camera also consumes touches that close a panel.
 cv.addEventListener('pointerdown',e=>{
  if(!fingers.size)pinchHost=!s&&enabled()&&e.isPrimary!==false?hostOf(picked):null;
  else tap=null
 },true);
 cv.addEventListener('pointerup',e=>{
  if(e.isPrimary===false||fingers.size>1)tap=null
 },true);
 cv.addEventListener('lostpointercapture',e=>{
  if(fingers.has(e.pointerId))endTouch(e)
 },true);
 const zoom=zoomAt,select=pick,shift=pan,changePivot=changeCenter;
 changeCenter=o=>{if(s)leave();changePivot(o)};
 zoomAt=(factor,x=W/2,y=H/2)=>{
  if(!enabled()||record)return zoom(factor,x,y);
  if(!s){
   const h=hostOf(anim?.target||center);
   if(factor<1&&fingers.size>=2){
    // A pinch has no cursor. Its default (x,y) is the viewport center,
    // which can coincide with an unrelated star or label.
    if(pinchHost&&pinchHost!==h&&hostSubset.includes(pinchHost)){
     flyTo({host:pinchHost});return
    }
   }else if(factor<1){
    const target=hostOf(picked)||(!h&&hostMode&&hostOf(pickHost(x,y)));
    if(target&&target!==h){showHost(target);return}
   }
   zoom(h&&factor<1&&dist<=4?factor*factor:factor,x,y);
   // Zooming all the way in on the Sun opens the Solar System (task 039).
   if(!h&&!center&&!anim&&!picked&&factor<1&&dist<=.07&&typeof SolSpace!=='undefined'){enter(Sol.host);return}
   if(h&&factor<1&&dist<=.13){
    const id=++job;
    Tours.ready().then(()=>{
     if(id===job&&enabled()&&!s&&hostOf(center)===h&&dist<=.13)enter(h)
    }).catch(()=>note('Unable to load the orbital catalog.'))
   }
   return
  }
  if(s.earth){if(factor>1)act('overview');return}
  if(s.free)return drift(ahead(),-Math.log(factor));
  if((s.motion?.kind==='entry'&&factor<1)||(s.motion?.kind==='exit'&&factor>1))return;
  interrupt();
  s.distance=Math.max(minimum(),s.distance*factor);
  if(s.star&&s.distance>radius(s.model.star)*16)s.star=false;
  if(factor>1&&s.distance>home()*2)move(null,'exit');
  else if(s.focused&&factor>1&&s.distance>home()*.55)move(null);
  dirty=true
 };
 pick=(x,y)=>{
  if(!s||!enabled())return select(x,y);
  if(s.earth)return;
  const hit=hits.find(o=>Math.hypot(x-o.x,y-o.y)<=Math.max(15,o.r));
  if(!hit)return;
  interrupt();
  if(hit.p.star)move(null,!s.star&&s.model.star.radius?'star':'move');
  else if(s.focused&&hit.p!==s.planet)act('select',hit.p.name);
  else move(hit.p)
 };
 pan=(x,y)=>{
  if(!s||!enabled())return shift(x,y);
  if(s.earth)return;
  interrupt();const {r,u,scale}=view3();
  if(s.free){drift(r,-x/scale);drift(u,y/scale);return}
  s.offset=add(add(s.offset,r,-x*s.distance/scale),u,y*s.distance/scale);dirty=true
 };
 cv.addEventListener('pointermove',e=>{
  if(s&&s.motion?.kind!=='entry'&&fingers.has(e.pointerId)&&fingers.size===1&&enabled()&&(!tap||Math.hypot(e.clientX-tap[0],e.clientY-tap[1])>5)){interrupt();s.aligned=false}
 },true);
 window.addEventListener('keydown',e=>{
  if(!s||!enabled()||e.target.matches('input,select,textarea')||document.querySelector('dialog[open]')||e.ctrlKey||e.metaKey)return;
  const key=e.key.toLowerCase();
  if(key===' '&&e.target.matches('button'))return;
  if(key==='escape'&&document.querySelector('#spaceHudOptions:not([hidden])'))return;
  if(!['escape',' ','w','a','s','d'].includes(key))return;
  e.preventDefault();e.stopImmediatePropagation();
  if(key==='escape')act(s.touring?'tour':s.focused||s.free||s.earth||s.aligned||s.star?'overview':'exit');
  else if(key===' ')act('play');
  else if(key==='a'||key==='d')pan(key==='a'?25:-25,0);
  else zoomAt(key==='w' ? .8 : 1.25)
 },true);
 const link=ExplorerURL.launch;
 if(link.kind==='space')ExplorerURL.hold(Explorer.ready().then(list=>{
  const hit=ExplorerURL.resolve(list,link.name);
  if(!hit)return ExplorerURL.missing('planetary system',link.name);
  if(hit.host.sol)return SolSpace.open(hit.planet,{pass:link.pass,view:link.view,save:false});
  return Explorer.go('space',null,{host:hit.host.name,inside:true,planet:hit.planet||undefined,pass:link.pass,view:link.view},false)
 }).catch(()=>note('Unable to open that planetary system.')));
 // Apply the same galactic rotation to a Studio replay, then restore
 // the editor's authored keyframe camera even on a failed draw.
 function backdrop(shot,host,render){
  const previous={base,dist,yaw,pitch,bank,lens,hostMode,rings,trails};
  const axes=basis(host);
  const project=v=>zero.map((_,i)=>axes.reduce((sum,row,j)=>sum+row[i]*v[j],0));
  const a=shot.alpha;
  try{
   orient(project(shot.f),project(shot.r));
   const easeAngle=(x,y)=>x+Math.atan2(Math.sin(y-x),Math.cos(y-x))*a;
   yaw=easeAngle(previous.yaw,yaw);pitch=mix(previous.pitch,pitch,a);bank=easeAngle(previous.bank,bank);
   const b=add(hostAt(host),project(shot.eye),1/AU);
   base=base.map((v,i)=>mix(v,b[i],a));dist*=1-a;lens=mix(lens,1,a);
   if(a>.05)hostMode=rings=trails=false;
   render()
  }finally{({base,dist,yaw,pitch,bank,lens,hostMode,rings,trails}=previous)}
 }
 return {enter,leave,save,backdrop,get host(){return s?.host.name},camera:()=>s&&({state:s,eye:eyeAt()}),get planet(){return s?.planet}}
})();
