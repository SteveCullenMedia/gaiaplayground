observatory=(()=>{
 const root=$('observatory'),canvas=$('obCanvas'),c=canvas.getContext('2d');
 const api={active:false,tick,close,system,open,layout,canvas,c};
 let scene=null,w=0,h=0,d=1,last=0,needsDraw=true,session=0;
 const pointers=new Map();
 let tap=null;
 $('viewSwitch').onclick=()=>pop('viewMenu');
 function layout(){
  if(!api.active)return;
  w=canvas.clientWidth;h=canvas.clientHeight;d=Math.min(devicePixelRatio,2,3000/Math.max(w,h));
  canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);
  needsDraw=true;scene?.resize?.()
 }
 window.addEventListener('resize',layout);
 if(window.ResizeObserver)new ResizeObserver(layout).observe(canvas);
 function showPanel(v){root.classList.toggle('expanded',v);on('obOptions',v)}
 function open(view){
  stop();pauseMotion();pop();ui.hidden=true;root.hidden=false;api.active=true;scene=view;
  showPanel(false);put('obTitle',view.title);put('obMeta','');put('obName','');put('obScale','');
  for(const el of all('#obPanel>div,#obFoot>div'))el.hidden=el.id!==view.panel&&el.id!==view.foot;
  last=0;layout()
 }
 function close(){
  session++;if(!api.active)return;
  scene?.dispose?.();pointers.clear();scene=null;api.active=false;root.hidden=true;ui.hidden=false;size();dirty=true;last=0
 }
 function tick(now){
  if(!scene)return;
  const dt=last?Math.min(.12,(now-last)/1000):0;last=now;
  if(!needsDraw&&!scene.running())return;
  needsDraw=false;
  try{c.setTransform(d,0,0,d,0,0);scene.draw(w,h,dt)}
  catch(e){console.error(e);close();note('Scene interrupted. Reopen the view to try again.')}
 }
 api.begin=()=>{const id=++session;return ()=>session===id};
 api.invalidate=()=>needsDraw=true;api.panel=showPanel;
 $('obOptions').onclick=()=>showPanel(!root.classList.contains('expanded'));
 $('obClose').onclick=close;
 $('obPlus').onclick=()=>{scene.zoom(1.4);needsDraw=true};
 $('obMinus').onclick=()=>{scene.zoom(1/1.4);needsDraw=true};
 $('obReset').onclick=()=>{scene.reset();needsDraw=true};
 $('obSnap').onclick=()=>{
  const image=document.createElement('canvas');image.width=canvas.width;image.height=canvas.height;
  const g=image.getContext('2d');g.drawImage(canvas,0,0);g.scale(d,d);g.fillStyle='#ecf5ff';g.shadowColor='#000';g.shadowBlur=6;
  g.font='bold 18px Inter';g.fillText($('obName').textContent,20,35,w-40);
  g.font='13px Inter';g.fillText($('obScale').textContent,20,h-36,w-40);g.fillText(scene.credit,20,h-15,w-40);
  image.toBlob(b=>save(b,'png'))
 };
 canvas.onpointerdown=e=>{
  if(root.classList.contains('expanded')){showPanel(false);return}
  canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY]);
  tap=pointers.size===1?[e.clientX,e.clientY]:null
 };
 const gap=()=>{const [a,b]=pointers.values();return Math.max(4,Math.hypot(a[0]-b[0],a[1]-b[1]))};
 canvas.onpointermove=e=>{
  const a=pointers.get(e.pointerId);if(!a)return;
  const old=pointers.size===2?gap():0;
  pointers.set(e.pointerId,[e.clientX,e.clientY]);
  if(tap&&Math.hypot(tap[0]-e.clientX,tap[1]-e.clientY)>5)tap=null;
  if(old)scene.zoom(gap()/old);
  else if(pointers.size===1)scene.drag(e.clientX-a[0],e.clientY-a[1],w,h);
  needsDraw=true
 };
 canvas.onpointerup=e=>{
  pointers.delete(e.pointerId);
  if(tap){const r=canvas.getBoundingClientRect();scene.tap(e.clientX-r.left,e.clientY-r.top);tap=null;needsDraw=true}
 };
 canvas.onlostpointercapture=canvas.onpointercancel=e=>{pointers.delete(e.pointerId);tap=null};
 canvas.addEventListener('wheel',e=>{e.preventDefault();scene.zoom(Math.exp(-clamp(e.deltaY,-110,110)*.003));needsDraw=true},{passive:false});
 window.addEventListener('keydown',e=>{
  if(!api.active)return;
  if(e.key==='Escape'){if(root.classList.contains('expanded'))showPanel(false);else close()}
  else if(e.key===' '&&!e.target.matches('button,select,input')){e.preventDefault();scene.play();needsDraw=true}
 });
 const fmt=x=>Number(x.toPrecision(4)).toLocaleString('en-US',{maximumSignificantDigits:4});
 let catalog,local,host,model,body,running=false,days=0,speed=1,rotation=0,tilt=0,zoom=1,view=0,labels=true,band=false,follow=false,hits=[];
 const tau=Orbits.tau,speeds=[.001,.01,.1,.25,1,3,10,30,100,365.25,3652.5,36525,365250,3652500];
 const orbitScene={panel:'systemPane',foot:'sysTime',title:'Planetary systems',credit:'NASA Exoplanet Archive · illustrative phases and surfaces · Gaia Explorer',
  running:()=>running&&view!==2,draw:paint,reset,play,zoom:f=>{approach=null;zoom=clamp(zoom*f,.3,1e6)},
  drag:(dx,dy)=>{rotation+=dx*.007;tilt=clamp(tilt-dy*.007,-1.55,1.55)},
  tap:(x,y)=>{
   const a=hits.filter(m=>Math.hypot(x-m.x,y-m.y)<Math.max(18,m.r)).sort((a,b)=>Math.hypot(x-a.x,y-a.y)-Math.hypot(x-b.x,y-b.y))[0];
   if(a){select(a.p);showPanel(true);$('obPanel').scrollTop=$('sysCard').offsetTop-110}
  }};
 let approach=null;
 function reset(){approach=null;zoom=1;rotation=-.36;tilt=.88;follow=false;on('sysFollow',false);needsDraw=true}
 function play(){running=!running;updateClockUI()}
 function updateClockUI(){
  $('sysPlay').innerHTML=icon(running&&view!==2?'pause':'play');
  $('sysTime').querySelectorAll('button,select,input').forEach(el=>el.disabled=!model.cycle||view===2)
 }
 function select(p){
  body=p;approach=null;needsDraw=true;
  $("closeOrbit").disabled=!body.radius||(!p.star&&!p.a)||view===2;
  if(follow&&(!p.a||view===2))reset();
  const card=$('sysCard');card.replaceChildren();
  const title=document.createElement('h2');title.textContent=p.star?hostName(host):p.name;card.append(title);
  const fact=(key,value)=>{
   const row=document.createElement('div'),b=document.createElement('b');row.className='ob-fact';
   row.textContent=key;b.textContent=value;row.append(b);card.append(row)
  };
  const value=(x,u)=>x>0?fmt(x)+' '+u:'Unknown';
  if(p.star){fact('Radius',value(p.rs,'R☉'));fact('Mass',value(p.ms,'M☉'));fact('Temperature',value(p.temp,'K'));fact('Distance',value(host.d,'ly'))}
  else{
   fact('Radius',value(p.r,'R⊕')+(p.estimated?' · estimated':''));
   fact(p.via==='Msini'?'Min. mass':'Mass',value(p.mass,'M⊕')+(p.via==='M-R relationship'?' · estimated':''));
   fact('Orbital period',value(p.period,'days')+(p.periodDerived?' · derived':''));
   fact('Semimajor axis',value(p.a,'AU')+(p.derived?' · derived':''));
   fact('Eccentricity',p.e==null?'Unknown':fmt(p.e));
   if(p.i!=null)fact('Inclination',fmt(p.i)+'°');
   fact('Stellar flux',value(p.flux,'S⊕')+(p.fluxDerived?' · derived':''));
   fact('Equilibrium T',value(p.temp,'K'));fact('Discovery',p.method+' · '+p.discovery)
  }
  $('sysFollow').disabled=!p.a||view===2;
  put('sysInfo',(!p.a&&!p.star?'No reliable orbital distance. This planet is listed only. ':!p.star&&!p.period?'No period available. This marker is stationary. ':'')+
    (model.plotted.length!==model.planets.length?model.plotted.length+' of '+model.planets.length+' orbits available. ':'')+
    (band&&model.band?'Teal shows 0.35–1.1 Earth flux. ':'')+'Phases and orbital plane are illustrative. Drag to rotate and pinch to zoom.');
  Array.from($('sysBodies').children).forEach((b,i)=>b.classList.toggle('active',[model.star,...model.planets][i]===p))
 }
 function setView(n){
  view=n;reset();
  ['sysOrbit','sysScale','sysCompare'].forEach((id,i)=>on(id,n===i));
  $('sysBand').disabled=!model.band||view===2;$('sysLabels').disabled=view===2;
  on('sysLabels',labels);on('sysBand',band&&!!model.band&&view!==2);
  select(body);updateClockUI()
 }
 function setHost(h){
  host=h;model=Orbits.system(h,catalog);days=0;
  const p=model.plotted.find(p=>p.period)||model.planets[0];body=p;
  const target=(p.period||1)/18;speed=speeds.reduce((a,b)=>Math.abs(Math.log(a/target))<Math.abs(Math.log(b/target))?a:b);
  $('sysSpeed').value=speed;
  running=!!model.cycle&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
  put('obName',hostName(h));put('obMeta',fmt(h.d)+' ly from the Sun · '+h.planets.length+' confirmed planet'+(h.planets.length===1?'':'s'));
  $('sysQuery').value='';$('sysMatches').hidden=true;$('sysBodies').replaceChildren();
  for(const p of [model.star,...model.planets]){
   const b=document.createElement('button');b.textContent=p.star?'Star':p.name.split(' ').at(-1);
   b.title=p.name;b.onclick=()=>select(p);$('sysBodies').append(b)
  }
  setView(0);showPanel(false);$('obPanel').scrollTop=0
 }
 async function system(name='TRAPPIST-1'){
  const view=api.begin();
  if(!bright)get('sky.bin').then(a=>{bright=new Float32Array(a);needsDraw=true}).catch(()=>{});
  try{
   [catalog,local]=await Promise.all([catalog||get('planets.json'),local||(hostData.length?hostData:get('hosts7.json'))]);
   if(!view()||cinema?.active||record)return;
   const h=local.find(h=>h.name.toLowerCase()===name.toLowerCase()||h.planets.some(p=>p.toLowerCase()===name.toLowerCase()));
   open(orbitScene);setHost(h||local.find(p=>p.name==='TRAPPIST-1'));
   if(!h)note('Outside this catalog. Showing TRAPPIST-1.');
   if(h?.planets.includes(name))select(model.planets.find(p=>p.name===name))
  }catch(e){console.warn(e);note('Unable to open the planet catalog. Please retry.')}
 }
 $('sysQuery').oninput=e=>{
  const q=e.target.value.toLowerCase().trim(),list=$('sysMatches');list.replaceChildren();list.hidden=!q;
  if(!q)return;
  const matches=local.filter(h=>[hostName(h),h.name,...h.planets].some(s=>s.toLowerCase().includes(q))).slice(0,30);
  if(!matches.length)list.textContent='No matches within 2,283 ly.';
  for(const h of matches){
   const b=document.createElement('button');b.textContent=hostName(h)+' · '+h.planets.length;
   b.onclick=()=>{Explorer.remember();setHost(h);const p=model.planets.find(p=>p.name.toLowerCase()===q);if(p)select(p)};list.append(b)
  }
 };
 for(const name of ['TRAPPIST-1','HD 110067','Proxima Cen','55 Cnc']){
  const b=document.createElement('button');b.textContent=name;b.onclick=()=>{Explorer.remember();system(name)};$('sysPicks').append(b)
 }
 $('toSystems').onclick=$('browseSystems').onclick=()=>system();
 ['sysOrbit','sysScale','sysCompare'].forEach((id,i)=>$(id).onclick=()=>setView(i));
 $('sysSpeed').innerHTML=speeds.map(s=>'<option value="'+s+'">'+(s>=365?s/365.25+' yr/s':s+' d/s')+'</option>').join('');
 $('sysSpeed').onchange=e=>speed=+e.target.value;
 $('sysPlay').onclick=play;$('sysSeek').oninput=e=>{days=model.cycle*e.target.value/10000;running=false;updateClockUI();needsDraw=true};
 $('sysBand').onclick=()=>{band=!band;on('sysBand',band);select(body)};
 $('sysLabels').onclick=()=>{labels=!labels;on('sysLabels',labels);needsDraw=true};
 $('sysFollow').onclick=()=>{
  if(follow)reset();
  else{follow=true;on('sysFollow',true);zoom=clamp(model.extent/(body.a*.31),1,1e6)}
  showPanel(false);needsDraw=true
 };
 $('sysLocal').onclick=async()=>{
  close();switchTo(1);
  if(!hostData.length){hostData=local;hostLookup=new Map(local.filter(h=>h.v).map(h=>[h.gi,h]))}
  showHost(hostData.find(h=>h.name===host.name))
 };
 // The same model drives every scale. The cached disks are illustrative.
 const disks=new Map();
 function noise(a,b,seed){
  const i=Math.floor(a),j=Math.floor(b),u=a-i,v=b-j,x=u*u*(3-2*u),y=v*v*(3-2*v);
  function h(m,n){
   let t=Math.imul(m,1274126177)^Math.imul(n,73428767)^seed;
   t=Math.imul(t^(t>>>16),0x45d9f3b);
   return ((t^(t>>>16))>>>0)/2147483648-1
  }
  return (h(i,j)*(1-x)+h(i+1,j)*x)*(1-y)+(h(i,j+1)*(1-x)+h(i+1,j+1)*x)*y
 }
 function disk(p,radius,phase){
  const kind=p.star?(p.temp>7000?0:p.temp>4600?1:2):p.earth?3:p.r>=6?4:p.r>2?5:p.flux>2?6:7;
  const seed=Array.from(p.name).reduce((n,ch)=>Math.imul(n+ch.charCodeAt(0),1009),41);
  const N=radius>90?384:radius>26?144:64;
  const step=p.star||view===2?0:Math.round(phase*(N>200?14:6));
  const lightZ=step/(N>200?14:6),lightX=Math.sqrt(Math.max(0,1-lightZ*lightZ));
  const id=kind+'_'+seed+'_'+N+'_'+step;
  if(disks.has(id))return disks.get(id);
  const tile=document.createElement('canvas');tile.width=tile.height=N;
  const g=tile.getContext('2d'),image=g.createImageData(N,N);
  // Approximate display chromaticity from effective temperature. Artistic contrast only.
  const T=clamp((p.temp||5200)/100,15,300);
  const color=[T<=66?255:329.7*(T-60)**(-.133),T<=66?99.47*Math.log(T)-161.12:288.1*(T-60)**(-.0755),T>=66?255:T<19?0:138.52*Math.log(T-10)-305].map(v=>clamp(v,0,255));
  const rgb=p.star?color:[[158,208,255],[255,209,122],[255,129,69],[72,158,226],[238,185,132],[105,204,232],[240,143,88],[167,173,164]][kind];
  const wave=(a,b)=>Math.sin(a+Math.sin(b*1.7))*Math.cos(b-a*.43);
  for(let i=0;i<N*N;i++){
   const x=(i%N+.5)*2/N-1,y=(Math.floor(i/N)+.5)*2/N-1,r=x*x+y*y;
   if(r>1)continue;
   const z=Math.sqrt(1-r),u=Math.atan2(x,z),v=Math.asin(y);
   const drift=noise(3*u,3*v,seed),a=u+.14*drift,b=v+.16*noise(u*3+10,3*v,seed);
   const rock=.31*drift+.28*noise(a*9,b*9,seed)+.14*noise(a*21,b*21,seed)+.10*noise(a*58,b*58,seed)+.055*noise(a*145,b*145,seed);
   const baseColor=p.earth?(rock>.14?[139,160,110]:rgb):kind===7?
    (p.flux<.45?[167,205,223]:p.flux<.85?[153,170,182]:[196,156,125]):rgb;
   const texture=p.star?(.33*wave(u*42,v*49)+wave(u*100,v*83)*.18+rock):
    kind===4||kind===5?.17*Math.sin(v*34+wave(u*4,v*9))+.08*Math.cos(66*v)+.055*wave(18*u,40*v):rock;
   const n=lightZ*z-lightX*x;
   const cell=p.star?noise(176*u,176*v,seed+33):0,spot=p.star?noise(u*8,v*8,seed+1):0;
   const glow=p.star?1.09*(.45+.55*z)*(1+.31*texture+.135*cell-.63*smooth((spot-.67)*4)):
    (.038+Math.max(0,n)**.65)*(1+texture);
   const limb=p.star?0:(kind===4?30:74)*Math.pow(1-z,2.8)*smooth(n*3+.3);
   for(let j=0;j<3;j++)image.data[4*i+j]=(baseColor[j]+(p.earth&&noise(8*a,19*b,seed)>.32?105:0))*glow+(p.star?72*Math.max(0,glow-.84):[.45,.74,1][j]*limb);
   image.data[4*i+3]=255
  }
  g.putImageData(image,0,0);if(disks.size>26)disks.clear();disks.set(id,tile);return tile
 }
 api.portrait=(name,temp)=>{
  const tile=document.createElement('canvas');tile.width=392;tile.height=192;
  const ctx=tile.getContext('2d'),g=ctx.createRadialGradient(196,96,62,196,96,168);
  g.addColorStop(0,temp>7000?'#619effae':temp>4600?'#ffce83af':'#fa6728ae');g.addColorStop(1,'#090f1a00');
  ctx.fillStyle=g;ctx.fillRect(0,0,tile.width,tile.height);
  ctx.drawImage(disk({star:true,temp,name},80,1),120,20,152,152);
  tile.setAttribute('aria-label','Illustrative stellar surface at '+temp+' K');
  return tile
 };
 const circle=(x,y,r)=>{c.beginPath();c.arc(x,y,r,0,tau)};
 function bodyAt(p,x,y,r,angle=0,phase=.6){
  if(x+r*4<0||x-r*4>w||y+r*4<0||y-r*4>h)return;
  if(p.star&&r>0){
   const size=Math.max(.01,4*r),glow=c.createRadialGradient(x,y,0,x,y,size);
   const tint=p.temp>7000?'#76bdff':p.temp>4600?'#ffc164':'#ff632c';
   glow.addColorStop(0,tint+'eb');glow.addColorStop(.26,tint+'72');glow.addColorStop(.55,tint+'17');glow.addColorStop(1,tint+'00');
   c.fillStyle=glow;c.fillRect(x-size,y-size,2*size,2*size)
  }
  if(r>0){c.save();c.translate(x,y);c.rotate(p.star?0:angle);c.drawImage(disk(p,r,phase),-r,-r,r*2,r*2);c.restore()}
  if(!p.earth)hits.push({x,y,p,r});
  if(p===body&&view!==2){circle(x,y,Math.max(r+6,10));c.lineWidth=1.2;c.strokeStyle='#99ffed';c.stroke()}
 }
 function textLine(t,x,y,color='#e3edf9',align='center',size=13){
  c.save();c.textAlign=align;c.font='500 '+size+'px Inter, system-ui';c.shadowColor='#01020a';c.shadowBlur=6;
  c.fillStyle=color;c.fillText(t,x,y);c.restore()
 }
 let background;
 function backdrop(){
  if(!background||background.ready!==!!bright||background.width!==Math.round(w)||background.height!==Math.round(h)){
   background=document.createElement('canvas');background.ready=!!bright;background.width=w;background.height=h;
   const b=background.getContext('2d'),g=b.createRadialGradient(w*.45,h*.4,0,w*.45,h*.4,Math.max(w,h)*.7);
   g.addColorStop(0,'#121d35');g.addColorStop(1,'#02050d');b.fillStyle=g;b.fillRect(0,0,w,h);
   if(bright)for(let i=0;i<bright.length;i+=4){
    const x=(wrap(bright[i])*.005+.5)*w,y=(.5-bright[i+1]/125)*h;
    if(x<0||y<0||x>w||y>h)continue;
    const r=clamp(2.2-bright[i+2]*.3,.3,2);b.fillStyle='#adcaff';b.globalAlpha=.1*r;b.fillRect(x,y,r,r)
   }
  }
  c.drawImage(background,0,0,w,h)
 }
 function compare(){
  const bodies=[{name:'Earth',earth:true,r:1,radius:Orbits.earth},...model.planets.filter(p=>p.radius>0)];
  if(body.star&&model.star.radius)bodies.unshift(model.star);
  const rows=w<560?Math.ceil(bodies.length/2):Math.ceil(bodies.length/4);
  const cols=Math.ceil(bodies.length/rows),dx=(w-55)/cols,dy=(h-118)/rows;
  const unit=.32*Math.min(dx,dy)/Math.max(...bodies.map(p=>p.radius));
  bodies.forEach((p,i)=>{
   const x=10+dx*(i%cols+.5),y=65+dy*(Math.floor(i/cols)+.45);
   bodyAt(p,x,y,p.radius*unit);
   textLine(dx<120&&!p.earth&&!p.star?p.name.split(' ').at(-1):p.name,x,y+dy*.36,p===body?'#9affed':'#eef7ff','center',12);
   textLine(fmt(p.radius/Orbits.earth)+' R⊕'+(p.estimated?'*':''),x,y+dy*.36+17,'#b9c9dc','center',12)
  });
  put('obScale',body.star?'Common radius scale · * estimated':'Common radii · * estimated · Select Star to include it')
 }
 function paint(width,height,dt){
  w=width;h=height;hits=[];backdrop();
  if(view===2){compare();return}
  if(running)days+=speed*dt;
  if(approach){const t=clamp((performance.now()-approach.at)/1250,0,1);
   zoom=approach.from*(approach.to/approach.from)**smooth(t);
   if(t<1)needsDraw=true;else approach=null
  }
  $('sysSeek').value=model.cycle?(days%model.cycle)/model.cycle*10000:0;fill($('sysSeek'));put('sysDays',fmt(days)+' d');
  const s=Math.max(20,Math.min(w-95,(h-150)/Math.max(.56,Math.cos(tilt))))*.465/model.extent*zoom;
  const center=follow?Orbits.position(body,days):[0,0],cs=Math.cos(rotation),sn=Math.sin(rotation);
  function xy([x,y]){
   x-=center[0];y-=center[1];const z=x*sn+y*cs;
   return [w*.49+s*(x*cs-y*sn),h*.52+s*z*Math.cos(tilt),z*Math.sin(tilt)]
  }
  const sun=xy([0,0]);
  if(band&&model.band){
   c.beginPath();
   for(const R of model.band){
    const x=sun[0],y=sun[1],r=R*s;
    c.moveTo(x+r,y);c.ellipse(x,y,r,r*Math.cos(tilt),0,0,tau)
   }
   c.fillStyle='#3bd5b32b';c.fill('evenodd')
  }
  for(const p of model.plotted){
   c.beginPath();
   for(let j=0;j<=240;j++){
    const [x,y]=xy(Orbits.ellipse(p,j*tau/240));if(j)c.lineTo(x,y);else c.moveTo(x,y)
   }
   c.lineWidth=p===body?1.6:1;c.strokeStyle=p===body?'#82dacfcb':'#9abce675';c.stroke()
  }
  const allBodies=[model.star,...model.plotted].map(p=>{
   const [x,y,z]=xy(Orbits.position(p,days)),physical=p.radius*s;
   const r=view===1?physical:Math.max(physical,p.star?14:p.r?clamp(4+Math.sqrt(p.r)*2,5,16):4);
   return {x,y,z,r,p}
  });
  allBodies.sort((a,b)=>a.z-b.z);
  for(const {x,y,z,r,p} of allBodies){
   const light=Math.hypot(x-sun[0],y-sun[1],z-sun[2]);
   bodyAt(p,x,y,r,Math.atan2(y-sun[1],x-sun[0]),light?(sun[2]-z)/light:1)
  }
  if(labels){
   const used=[];
   for(const {p,x,y,r} of allBodies.sort((a,b)=>Number(b.p===body)-Number(a.p===body))){
    if(x<0||x>w||y<0||y>h)continue;
    const name=p===body?p.name:p.star?'Star':p.name.split(' ').at(-1);
    const len=name.length*7+13,tx=clamp(x,len/2+4,w-len/2-4);
    for(const ty of [y-r-13,y+r+21,y-r-30]){
     if(ty<55||ty>h-28||used.some(([X,Y,L])=>Math.abs(Y-ty)<16&&Math.abs(X-tx)<(L+len)/2))continue;
     textLine(name,tx,ty,p===body?'#99ffee':'#cfdded');used.push([tx,ty,len]);break
    }
   }
  }
  const bar=10**Math.floor(Math.log10(115/s)),length=bar*s;
  c.fillStyle='#adcedc';c.fillRect(19,h-53,length,1);c.fillRect(19,h-56,1,7);c.fillRect(19+length,h-56,1,7);
  textLine(fmt(bar)+' AU',length+27,h-49,'#c6d6e6','left',12);
  put('obScale',view===1?'True scale · unknown radii omitted':'Bodies enlarged · distances proportional')
 }
 $('closeOrbit').onclick=()=>{
  if(!body.radius)return;
  const p=body;Explorer.remember();running=false;setView(1);follow=!p.star;on('sysFollow',follow);
  const unit=Math.max(20,Math.min(w-95,(h-150)/Math.max(.56,Math.cos(tilt))))*.465/model.extent;
  const to=clamp(.245*Math.min(w,h)/(unit*p.radius),.3,1e6);
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)zoom=to;
  else approach={at:performance.now(),from:zoom,to};
  showPanel(false);needsDraw=true
 };
 api.kind=()=>scene===orbitScene?'systems':'earth';
 api.snapshot=()=>scene===orbitScene?{kind:'systems',host:host.name,body:body.name,rotation,tilt,zoom,days,speed,view,follow,band,labels}:api.earthState();
 api.restore=a=>{
  const p=[model.star,...model.planets].find(p=>p.name===a.body);
  if(!p)return;
  running=false;labels=a.labels;band=a.band;setView(a.view);select(p);
  ({rotation,tilt,zoom,days,speed,follow}=a);$('sysSpeed').value=speed;
  on('sysFollow',follow);updateClockUI();needsDraw=true
 };
 const target=new URLSearchParams(location.search).get('system');
 if(target)system(target);
 return api
})();
