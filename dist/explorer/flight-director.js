// Store camera samples in host-relative AU. Only numbers, host names and
// visual settings enter projects. Local audio never enters the camera roll.
const FlightDirector=(()=>{
 const rollKey='gaia.space.roll.1',max=20,interval=.12;
 const {sin,cos,atan2,abs,PI}=Math;
 const clamp01=x=>Math.min(1,Math.max(0,x));
 const ease=x=>{x=clamp01(x);return x*x*(3-2*x)};
 const mix=(a,b,t)=>a+(b-a)*t;
 const blend=(a,b,t)=>a+t*atan2(sin(b-a),cos(b-a));
 const add=(a,b,k=1)=>a.map((v,i)=>v+k*b[i]);
 const vec=(a,b)=>[cos(b)*sin(a),sin(b),cos(a)*cos(b)];
 const mask={relative:1};
 const types=['auto','star','sweep','transit','recording'];
 const transitions=['travel','fade','cut'];
 const finite=(x,limit)=>Number.isFinite(x)&&abs(x)<=limit;
 function valid(clip){
  if(!clip||typeof clip.name!=='string'||clip.name.length>128||!Array.isArray(clip.frames)||clip.frames.length<2||clip.frames.length>172)return false;
  return clip.frames.every((a,j,list)=>Array.isArray(a)&&a.length===11&&a.every(x=>finite(x,1e9))&&
   (j?a[0]>list[j-1][0]:a[0]===0)&&a[0]<=max&&Number.isInteger(a[9])&&a[9]>=0&&a[9]<64&&
   Number.isInteger(a[10])&&a[10]>=0&&a[10]<128&&abs(a[5])<=1.58)
 }
 function validate(f){
  return (!f.transition||transitions.includes(f.transition))&&(!f.shots||Array.isArray(f.shots)&&
   f.route?.length===f.shots.length&&f.shots.every((a,i)=>a&&types.includes(a.type)&&
    (a.caption==null||typeof a.caption==='string'&&a.caption.length<=64)&&(!a.clip?a.type!=='recording':valid(a.clip)&&a.clip.name===f.route[i])))
 }
 let roll=[],taking=null,dlg;
 try{const a=JSON.parse(localStorage.getItem(rollKey));if(Array.isArray(a))roll=a.filter(valid).slice(0,6)}catch{}
 function save(){
  try{localStorage.setItem(rollKey,JSON.stringify(roll))}
  catch{note('Camera roll kept in this tab only. Save your project in Studio.')}
 }
 const rounded=x=>+x.toPrecision(12);
 function frame(s,eye,a,b,bank,t){
  const relative=s.focused&&!s.free;
  const xyz=relative?add(eye,SpaceOrbits.position(s.planet,s.days),-1):eye;
  const bits=(relative?1:0)|(s.earth?2:0)|(s.rings?4:0)|(s.trueSize?8:0)|(s.star?16:0)|(s.effects?32:0)|(s.labels?64:0);
  return [t,...xyz,a,b,bank,s.days,s.seconds,s.model.plotted.indexOf(s.planet),bits].map(rounded)
 }
 function capture(s,eye,a,b,bank,now){
  if(!taking)return;
  const t=Math.min(max,(now-taking.start)/1000);
  if(t-taking.last>=interval||t>=max){
   taking.frames.push(frame(s,eye,a,b,bank,t));taking.last=t
  }
  if(t>=max)finish(true)
 }
 function finish(show=false){
  if(!taking)return;
  const {name,frames}=taking;taking=null;
  if(valid({name,frames})){roll.push({name,frames});save()}
  else note('Hold a shot for at least a moment before stopping.');
  dirty=true;if(show)menu()
 }
 function build(clips){
  const names=clips.map(c=>c.name);
  if(!names.length||names.some(n=>!Tours.system(n)))return null;
  const film=Tours.create(names,false,false);
  film.name=names.length===1?names[0]+' · My flight':'My journey · '+names.length+' shots';
  film.shots=clips.map(clip=>({type:'recording',clip}));
  film.transition='fade';
  film.featured=clips.map(c=>Tours.system(c.name).plotted[c.frames[Math.floor(c.frames.length/2)][9]]?.name||null);
  film.playhead=.1/names.length;
  const length=clips.reduce((a,c)=>a+c.frames.at(-1)[0],0);
  film.duration=[6,10,15,20,30,45,60].reduce((a,b)=>abs(b-length)<abs(a-length)?b:a);
  return film
 }
 async function open(clips){
  const project=build(clips);
  if(!project)return note('The original systems are unavailable. Reconnect to open this flight.');
  const draft=Explorer.last.get('studio');
  if(draft&&!Journeys.protect(draft))return note('Save or export your Studio draft first. Your camera roll is safe.');
  dlg.close();
  await Explorer.go('studio',{kind:'studio',tier,project,title:project.name})
 }
 function button(label,action){
  const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=action;return b
 }
 function menu(){
  if(taking)return finish(true);
  if(!dlg){
   dlg=document.createElement('dialog');dlg.id='cameraRoll';dlg.setAttribute('aria-label','Space camera roll');document.body.append(dlg)
  }
  const host=SpaceFlight.host;
  dlg.innerHTML='<header><strong>Space camera</strong></header><p>Record up to 20 seconds of camera movement per shot. Drag, zoom or start a fly-through. Studio can replay the scene in any aspect ratio.</p>';
  dlg.querySelector('header').append(button('Close',()=>dlg.close()));
  if(host&&roll.length<6){
   const start=button('Record in '+host,()=>{
    dlg.close();taking={name:host,start:performance.now(),last:-1,frames:[]};
    const current=SpaceFlight.camera();
    if(current)taking.frames.push(frame(current.state,current.eye,-yaw,pitch,-bank,0));
    taking.last=0;dirty=true
   });
   start.className='primary';dlg.append(start)
  }
  if(roll.length){
   const p=document.createElement('p');p.textContent=roll.length+' of 6 shots · Stored on this device. Tap a shot to edit it in Studio.';dlg.append(p);
   for(const [i,c] of roll.entries()){
    const row=document.createElement('div');
    row.append(button((i+1)+'  ·  '+c.name+'  ·  '+c.frames.at(-1)[0].toFixed(1)+' s',()=>open([c])),
      button('Remove',()=>{roll.splice(i,1);save();menu()}));dlg.append(row)
   }
   if(roll.length>1)dlg.append(button('Open all shots in Studio',()=>open(roll)))
  }
  if(!dlg.open)dlg.showModal()
 }
 // Interpolate orbital offsets before adding the moving body. This prevents
 // drift and chordal motion during a close-up of a fast-moving planet.
 function replay(m,clip,u){
  const f=clip.frames,t=clamp01(u)*f.at(-1)[0];
  let j=1;while(j+1<f.length&&f[j][0]<t)j++;
  const a=f[j-1],b=f[j],v=clamp01((t-a[0])/(b[0]-a[0])),q=v<.5?a:b;
  const p=m.plotted[q[9]];if(!p)return null;
  const flags=q[10],days=abs(b[7]-a[7])>(p.period||1)*.25?q[7]:mix(a[7],b[7],v);
  const pos=k=>k[10]&mask.relative?add(k.slice(1,4),SpaceOrbits.position(m.plotted[k[9]]||p,days)):k.slice(1,4);
  const l=pos(a),r=pos(b);
  return {p,days,seconds:mix(a[8],b[8],v),eye:l.map((x,i)=>mix(x,r[i],v)),
   a:blend(a[4],b[4],v),b:mix(a[5],b[5],v),roll:blend(a[6],b[6],v),
   earth:!!(flags&2),rings:!!(flags&4),trueSize:!!(flags&24),star:!!(flags&16),effects:!!(flags&32),labels:!!(flags&64)}
 }
 function planned(m,p,type,u,seconds){
  const info=SpaceEphemeris.info(p),star=type==='star',earth=type==='transit'&&info.transit;
  const days=earth?SpaceEphemeris.mid(p,0)+info.span*(u-.5):(info.period||0)*(.13+.15*u);
  const center=star||earth?[0,0,0]:SpaceOrbits.position(p,days);
  const a=earth?0:atan2(center[0],center[2])+.18+1.85*ease(u),b=earth?0:.33-.5*sin(PI*u);
  const r=star?m.star.radius:p.radius,near=r>0?r:Math.max(1e-8,m.extent*.002);
  const range=near*(star?4.7+4*(1-sin(PI*u)):4.25+22*(1-sin(PI*u)));
  return {p,days,seconds,eye:add(center,vec(a,b),-range),a,b,roll:0,star,earth,trueSize:true,effects:true,labels:false}
 }
 function showcase(vertical=false){
  const f=Tours.create(['TRAPPIST-1','WASP-121','HD 189733'],vertical,false);
  f.name='Light of other suns';f.transition='fade';f.duration=vertical?15:30;
  f.shots=[{type:'star'},{type:'sweep'},{type:'transit'}];
  f.featured=['TRAPPIST-1 b','WASP-121 b','HD 189733 b'];
  f.sound={score:'dawn',music:48,voice:90,offset:0};
  f.playhead=.12;return f
 }
 function scene(film,t,seconds){
  if(!film.route||!film.shots)return null;
  const n=film.route.length,i=Math.min(n-1,Math.floor(t*n)),shot=film.shots[i];
  if(!shot||shot.type==='auto')return null;
  const model=Tours.system(film.route[i]);if(!model)return null;
  SpaceEphemeris.prepare(model);
  const u=clamp01(t*n-i),p=Tours.featured(film,i);
  if(!p)return null;
  const a=shot.type==='recording'?replay(model,shot.clip,u):planned(model,p,shot.type,u,t*seconds);
  if(!a)return null;
  const travel=film.transition==='travel';
  a.alpha=travel?ease(u/.24)*ease((1-u)/.22):1;
  a.model=model;a.i=i;a.u=u;
  a.f=vec(a.a,a.b);
  const right=[cos(a.a),0,-sin(a.a)],up=vec(a.a,a.b+PI/2);
  a.r=add(right.map(x=>x*cos(a.roll)),up,sin(a.roll));
  a.uvec=add(up.map(x=>x*cos(a.roll)),right,-sin(a.roll));
  return a
 }
 function draw(c,w,h,s,film,titles){
  c.save();c.globalAlpha=s.alpha;
  c.fillStyle='rgba(2,6,16,.44)';c.fillRect(0,0,w,h);
  const fx=film.fx;
  SpaceOrbits.draw(c,s.model,{w,h,eye:s.eye,f:s.f,r:s.r,u:s.uvec,scale:Math.min(w,h)*.92,
   days:s.days,seconds:s.seconds,selected:s.p.name,alpha:s.alpha,earth:s.earth,rings:s.rings,
   trueSize:s.trueSize,effects:s.effects&&fx.Gas,labels:titles&&fx.Text&&s.labels&&!s.star,guides:fx.Paths&&!s.star});
  if(titles&&fx.Text){
   const x=w*.054,y=h*.83;
   c.fillStyle='#f5fbff';c.font='bold 32px Inter, sans-serif';c.fillText(film.shots[s.i].caption||(s.star?s.model.star.name:s.p.name),x,y,w-2*x);
   c.font='17px Inter, sans-serif';c.fillStyle='#9cf1df';
   const subtitle=s.earth?'Derived transit from Earth  ·  Illustration: star surface':s.star?'Illustration: stellar activity':s.rings?'Hypothesis: ring system':s.model.star.name+'  ·  Illustration';
   c.fillText(subtitle,x,y+29,w-2*x)
  }
  c.font='12px Inter, sans-serif';c.fillStyle='#cedce9';c.fillText('NASA Exoplanet Archive  ·  Illustration of the system',w*.054,h-43,w*.89);
  c.restore()
 }
 function fade(c,w,h,film,t){
  if(film.transition!=='fade'||!film.route)return;
  const position=t*film.route.length;
  const alpha=1-ease(abs(position-Math.round(position))/.085);
  if(alpha>0){c.save();c.fillStyle='rgba(1,4,11,'+alpha+')';c.fillRect(0,0,w,h);c.restore()}
 }
 return {validate,valid,showcase,scene,draw,fade,build,replay,menu,capture,finish,
  get recording(){return !!taking},get elapsed(){return taking?Math.floor(taking.last):0}}
})();
