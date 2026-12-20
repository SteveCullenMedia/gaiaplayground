// Keep the Gaia camera in parsecs. Resolve the short baseline from its host
// in AU in double precision before projection, even at a remote host.
window.SpaceFlight=(()=>{
 const AU=648000/Math.PI, zero=[0,0,0];
 const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
 const enabled=()=>mode&&!observatory?.active&&!cinema?.active&&!window.Desk?.researching&&document.body.dataset.scene==='space';
 const hostOf=o=>o?.host||(o?.index!=null&&!previewStars&&hostLookup.get(o.index))||
  (o?.gaia?.point?.id&&hostData.find(h=>h.id===o.gaia.point.id));
 const home=()=>SpaceOrbits.range(s.model);
 const at=p=>SpaceOrbits.position(p,s.days);
 const pivot=()=>s.focused?at(s.planet):zero;
 const aim=()=>add(pivot(),s.offset,1);
 const radius=p=>p.radius>0?p.radius:Math.max(1e-8,(p.a||s.model.extent)*.009);
 const minimum=()=>2.45*radius(s.focused?s.planet:s.model.star);
 const mix=(a,b,t)=>a+(b-a)*t;
 let s=null,hits=[],job=0;
 function leave(){
  ++job;
  if(!s)return;
  s=null;hits=[];SpaceHUD.hide();dirty=true
 }
 function cancel(){
  s.motion=null;s.touring=false;s.queue=[];s.arc=0
 }
 function move(p,kind='move'){
  const origin=aim(),from=s.distance;
  if(p)s.planet=p;
  s.focused=!!p;
  const end=pivot(),to=kind==='exit'?Math.max(.065*AU,home()*2):p?radius(p)*5.3:home();
  const heading=p?Math.atan2(end[0],end[2])+.68:yaw+(s.touring ? .35 : 0);
  const turn=Math.atan2(Math.sin(heading-yaw),Math.cos(heading-yaw));
  s.offset=add(origin,end,-1);
  s.motion={kind,from,to,offset:s.offset,yaw,turn,pitch,tilt:p ? .32 : .79,t:0,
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
  if(s.focused||s.distance<home()*.45)move(null);
  else next()
 }
 function tick(dt){
  const m=s.motion;
  if(m){
   m.t+=dt;
   const v=m.duration?Math.min(1,m.t/m.duration):1,t=v*v*(3-2*v);
   s.distance=m.from*Math.pow(m.to/m.from,t);
   yaw=m.yaw+m.turn*t;pitch=mix(m.pitch,m.tilt,t);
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
     if(action==='tour')tour();else move(s.planet)
    }
   }
  }else{
   if(s.playing)s.days+=dt*s.rate*(s.planet.period||s.fastest)/40;
   if(s.arc>0){
    s.arc=Math.max(0,s.arc-dt);
    const t=1-s.arc/3.8;
    yaw+=dt*.42;pitch=.32-.43*Math.sin(t*Math.PI);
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
   if(live&&(s.motion||s.touring||s.playing))tick(elapsed>2?0:Math.min(.75,elapsed));
   if(state===s)requestAnimationFrame(update)
  }
  requestAnimationFrame(update)
 }
 function enter(host,name,pass=false,saved=null){
  const model=Tours.system(host.name),planet=model&&PlanetPhysics.focus(model,name);
  if(!planet){note('No usable orbital distances for this host.');return}
  if(name&&planet.name!==name){
   note('No orbital distance for '+name+'. Showing the other mapped orbits.');name=null
  }
  leave();stop();pauseMotion();clearPick();resetFlight();
  if(!hostSubset.includes(host)){
   hostMin=Math.min(hostMin,host.planets.length);
   if(host.d>hostRadius)hostRadius=ranges7.find(n=>n>=host.d)||ranges7.at(-1);
   updateHosts()
  }
  center={host};base=hostAt(host);dist=.065;bank=0;lens=1;
  $('layers').classList.add('closed');$('modeHint').hidden=true;PlanetScene.arrival(null);
  const periods=model.plotted.map(p=>p.period).filter(n=>n>0);
  s={model,host,planet,days:0,playing:!reduced()&&!!periods.length,fastest:periods.length?Math.min(...periods):0,
   distance:Math.max(dist*AU,SpaceOrbits.range(model)),rate:1,offset:zero,focused:false,
   touring:false,effects:true,labels:true,trueSize:false,act};
  if(saved&&saved.planet===planet.name){
   for(const key of ['days','distance','rate','focused','playing','effects','labels','trueSize','offset'])s[key]=saved[key];
   s.distance=clamp(s.distance,minimum(),home()*2)
  }else{
   s.pending=pass?'tour':name?'focus':null;
   move(null,'entry')
  }
  put('where',hostName(host)+' · Planetary system');dirty=true;run(s)
 }
 function save(){
  if(!s)return null;
  const {planet,days,distance,rate,focused,playing,effects,labels,trueSize,offset,motion}=s;
  return {planet:planet.name,days,distance:motion?(focused?radius(planet)*5.3:home()):distance,
   rate,focused,playing,effects,labels,trueSize,offset:motion?zero:offset}
 }
 function interrupt(){
  s.pending=null;cancel()
 }
 function act(key,value){
  if(!s)return;
  if(key==='science')return TargetInspector.open(s.planet.name);
  if(key==='play')s.playing=!s.playing;
  else if(key==='rate')s.rate=Number(value);
  else if(key==='size')s.trueSize=!s.trueSize;
  else if(key==='labels')s.labels=!s.labels;
  else if(key==='effects')s.effects=!s.effects;
  else{
   const end=s.touring;interrupt();
   if(key==='select'){
    const p=s.model.plotted.find(p=>p.name===value);
    if(!p)return;
    if(s.focused){move(null);s.planet=p;s.pending='focus'}
    else{s.planet=p;if(s.distance>home()*1.5||s.distance<home()*.55)move(null)}
   }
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
  const {f,r,u,scale}=proj3(),target=aim(),eye=add(target,f,-s.distance);
  // Keep the existing WebGL backdrop between orbital frames when our
  // direction is stationary. The CPU canvas and captures need a fresh field.
  const flying=!!(s.motion||s.arc||fingers.size);
  if(flying)gestureUntil=performance.now()+120;
  const key=[yaw,pitch,W,H,dpr,starCount,tier,year,starMode,starSize,starLight,flying,ui.hidden].join('|');
  if(!gl||record||stillShot||key!==s.field){
   const before={base,dist,center,hostMode,trails,rings,cameraCaption};
   ctx.save();
   try{
    base=add(hostAt(s.host),target,1/AU);dist=Math.min(.049,s.distance/AU);
    center={free:true};hostMode=trails=rings=false;cameraCaption=()=>{};
    // Feed guided moves to the same adaptive renderer used by manual flights.
    // Force a final full-sample frame once the camera settles.
    if(!flying){gestureUntil=0;perfLast=0}
    field();s.field=gl&&!stillShot&&!record?key:null
   }finally{
    ({base,dist,center,hostMode,trails,rings,cameraCaption}=before);ctx.restore()
   }
  }
  // Reduce glare from the distant stars as the system resolves.
  ctx.save();ctx.fillStyle='rgba(2,6,16,'+(.44*Math.min(1,home()/s.distance))+')';
  ctx.fillRect(0,0,W,H);ctx.restore();
  hits=SpaceOrbits.draw(ctx,s.model,{w:W,h:H,eye,f,r,u,scale,days:s.days,selected:s.planet.name,
    labels:s.labels&&!ui.hidden&&!stillShot&&!record,effects:s.effects,trueSize:s.trueSize});
  SpaceHUD.show({...s,distance:Math.hypot(...add(eye,pivot(),-1))})
 };
 let pinchHost=null;
 cv.addEventListener('pointerdown',()=>{
  if(!fingers.size)pinchHost=!s&&enabled()?hostOf(picked):null
 },true);
 const zoom=zoomAt,select=pick,shift=pan,changePivot=changeCenter;
 changeCenter=o=>{if(s)leave();changePivot(o)};
 zoomAt=(factor,x=W/2,y=H/2)=>{
  if(!enabled()||record)return zoom(factor,x,y);
  if(!s){
   const h=hostOf(anim?.target||center);
   if(factor<1){
    const target=hostOf(picked)||(fingers.size===2&&pinchHost)||(!h&&hostMode&&hostOf(pickHost(x,y)));
    if(target&&target!==h){showHost(target);return}
   }
   zoom(h&&factor<1&&dist<=4?factor*factor:factor,x,y);
   if(h&&factor<1&&dist<=.13){
    const id=++job;
    Tours.ready().then(()=>{
     if(id===job&&enabled()&&!s&&hostOf(center)===h&&dist<=.13)enter(h)
    }).catch(()=>note('Unable to load the orbital catalog.'))
   }
   return
  }
  if((s.motion?.kind==='entry'&&factor<1)||(s.motion?.kind==='exit'&&factor>1))return;
  interrupt();
  s.distance=Math.max(minimum(),s.distance*factor);
  if(factor>1&&s.distance>home()*2)move(null,'exit');
  else if(s.focused&&factor>1&&s.distance>home()*.55)move(null);
  dirty=true
 };
 pick=(x,y)=>{
  if(!s||!enabled())return select(x,y);
  const hit=hits.find(o=>Math.hypot(x-o.x,y-o.y)<=Math.max(15,o.r));
  if(!hit)return;
  interrupt();
  if(hit.p.star)move(null);
  else if(s.focused&&hit.p!==s.planet)act('select',hit.p.name);
  else move(hit.p)
 };
 pan=(x,y)=>{
  if(!s||!enabled())return shift(x,y);
  interrupt();const {r,u,scale}=proj3();
  s.offset=add(add(s.offset,r,-x*s.distance/scale),u,y*s.distance/scale);dirty=true
 };
 cv.addEventListener('pointermove',e=>{
  if(s&&s.motion?.kind!=='entry'&&fingers.has(e.pointerId)&&fingers.size===1&&enabled()&&(!tap||Math.hypot(e.clientX-tap[0],e.clientY-tap[1])>5))interrupt()
 },true);
 window.addEventListener('keydown',e=>{
  if(!s||!enabled()||e.target.matches('input,select,textarea')||document.querySelector('dialog[open]')||e.ctrlKey||e.metaKey)return;
  const key=e.key.toLowerCase();
  if(key===' '&&e.target.matches('button'))return;
  if(key==='escape'&&document.querySelector('#spaceHudOptions:not([hidden])'))return;
  if(!['escape',' ','w','a','s','d'].includes(key))return;
  e.preventDefault();e.stopImmediatePropagation();
  if(key==='escape')act(s.touring?'tour':s.focused?'overview':'exit');
  else if(key===' ')act('play');
  else if(key==='a'||key==='d')pan(key==='a'?25:-25,0);
  else zoomAt(key==='w' ? .8 : 1.25)
 },true);
 const q=new URLSearchParams(location.search),n=q.get('space')?.trim().toLowerCase();
 if(n&&!location.hash)Explorer.ready().then(list=>{
  const host=list.find(h=>[h.name,...h.planets].some(a=>a.toLowerCase()===n));
  if(!host)return note('No matching host in the local planet catalog.');
  const planet=host.planets.find(a=>a.toLowerCase()===n);
  return Explorer.go('space',null,{host:host.name,inside:true,planet,pass:q.get('pass')==='1'},false)
 }).catch(()=>note('Unable to open that planetary system.'));
 return {enter,leave,save,get planet(){return s?.planet}}
})();
