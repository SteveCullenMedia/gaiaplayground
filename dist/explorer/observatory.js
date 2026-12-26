observatory=(()=>{
 const root=$('observatory'),canvas=$('obCanvas'),c=canvas.getContext('2d');
 const api={active:false,tick,close,system,open,layout,canvas,c};
 // Sourced parameters changed a star's class (host-params.js applies them at an idle frame): redraw once.
 if(typeof HostParams!=='undefined')HostParams.onChange((kind,phase)=>{if(phase==='applied'&&kind==='hosts'){disks.clear();needsDraw=true}else if(phase==='applied'&&kind==='planets'){needsDraw=true;if(starNote)starNote.note.textContent=starNote.compose()}});
 let scene=null,w=0,h=0,d=1,last=0,needsDraw=true,session=0;
 const pointers=new Map();
 let tap=null,retryFrame=false;
 $('viewSwitch').onclick=()=>pop('viewMenu');
 function layout(){
  if(!api.active)return;
  w=canvas.clientWidth;h=canvas.clientHeight;
  if(!w||!h){needsDraw=true;return}
  d=Math.min(devicePixelRatio,2,3000/Math.max(w,h));
  canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);
  needsDraw=true;scene?.resize?.()
 }
 window.addEventListener('resize',layout);
 if(window.ResizeObserver)new ResizeObserver(layout).observe(canvas);
 function showPanel(v){root.classList.toggle('expanded',v);on('obOptions',v)}
 function open(view){
  stop();pauseMotion();pop();ui.hidden=true;root.hidden=false;api.active=true;scene=view;root.classList.remove('sight-mode');scrub=null;plotArea=null;
  $('storyOpen').hidden=$('worldCue').hidden=true;showPanel(false);put('obTitle',view.title);put('obMeta','');put('obName','');put('obScale','');
  for(const el of all('#obPanel>div,#obFoot>div'))el.hidden=el.id!==view.panel&&el.id!==view.foot;
  last=0;retryFrame=false;layout()
 }
 function close(){
  session++;if(!api.active)return;
  scene?.dispose?.();pointers.clear();scene=null;api.active=false;root.hidden=true;ui.hidden=false;size();dirty=true;last=0
 }
 function tick(now){
  if(!scene)return;
  // ResizeObserver can report an empty box during viewport transitions.
  // Never use a zero-sized backdrop as a drawImage source.
  if(!w||!h||c.isContextLost?.()){last=0;needsDraw=true;return}
  const dt=last?Math.min(.12,(now-last)/1000):0;last=now;
  if(!needsDraw&&!scene.running())return;
  needsDraw=false;
  try{c.setTransform(d,0,0,d,0,0);scene.draw(w,h,dt);retryFrame=false}
  catch(e){
   // Recover transient canvas failures without discarding the selected
   // system or advancing its clock twice. Never retry a persistent error.
   const info=[e.name,e.message,e.stack].join(' ');
   if(!retryFrame&&e instanceof DOMException){
    console.warn('Retrying scene frame',info);
    retryFrame=true;last=0;background=null;layout();needsDraw=true;return
   }
   console.error('Scene interrupted',info);close();note('Scene interrupted. Reopen the view to try again.')
  }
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
  g.font='13px Inter';
  if(scene===orbitScene&&view<2&&!body.star){
   const info=PlanetPhysics.profile(body);
   g.fillText(body.name+' · '+(info.mode==='possible'?info.status+' (hypothesis, not detected) · no gas drawn':effects&&info.mode?info.status+' · false color':info.title)+' · Illustration',20,55,w-40)
  }
  g.fillText($('obScale').textContent,20,h-36,w-40);g.fillText(scene.credit,20,h-15,w-40);
  image.toBlob(b=>save(b,'png'))
 };
 canvas.onpointerdown=e=>{
  if(root.classList.contains('expanded')){showPanel(false);return}
  canvas.setPointerCapture(e.pointerId);
  if(scene===orbitScene&&view===3&&plotArea){
   const r=canvas.getBoundingClientRect(),y=e.clientY-r.top;
   if(y>=plotArea.top&&y<=plotArea.bottom){tap=null;scrub=e.pointerId;setPhase(e.clientX-r.left);return}
  }
  pointers.set(e.pointerId,[e.clientX,e.clientY]);
  tap=pointers.size===1?[e.clientX,e.clientY]:null
 };
 const gap=()=>{const [a,b]=pointers.values();return Math.max(4,Math.hypot(a[0]-b[0],a[1]-b[1]))};
 canvas.onpointermove=e=>{
  if(e.pointerId===scrub){setPhase(e.clientX-canvas.getBoundingClientRect().left);return}
  const a=pointers.get(e.pointerId);if(!a)return;
  const old=pointers.size===2?gap():0;
  pointers.set(e.pointerId,[e.clientX,e.clientY]);
  if(tap&&Math.hypot(tap[0]-e.clientX,tap[1]-e.clientY)>5)tap=null;
  if(old)scene.zoom(gap()/old);
  else if(pointers.size===1)scene.drag(e.clientX-a[0],e.clientY-a[1],w,h);
  needsDraw=true
 };
 canvas.onpointerup=e=>{if(e.pointerId===scrub){scrub=null;return}
  pointers.delete(e.pointerId);
  if(tap){const r=canvas.getBoundingClientRect();scene.tap(e.clientX-r.left,e.clientY-r.top);tap=null;needsDraw=true}
 };
 canvas.onlostpointercapture=canvas.onpointercancel=e=>{if(e.pointerId===scrub)scrub=null;pointers.delete(e.pointerId);tap=null};
 canvas.addEventListener('wheel',e=>{e.preventDefault();scene.zoom(Math.exp(-clamp(e.deltaY,-110,110)*.003));needsDraw=true},{passive:false});
 window.addEventListener('keydown',e=>{
  if(!api.active||$('targetInspector')?.open)return;
  if(e.key==='Escape'){if(root.classList.contains('expanded'))showPanel(false);else close()}
  else if(e.key===' '&&!e.target.matches('button,select,input')){e.preventDefault();scene.play();needsDraw=true}
 });
 const fmt=x=>Number(x.toPrecision(4)).toLocaleString('en-US',{maximumSignificantDigits:4});
 // The shared distance rule (inspector.js), with its source; harnesses without it read the archive value.
 // Whether this body's surface is a spacecraft map, loaded yet or not: a map is only fetched once its disc is drawn.
 // Venus's map is radar, not what is drawn unless it is switched on; a map that failed or was refused is not claimed.
 const solMapped=id=>{const s=Sol.surface(id);if(s.kind==='map')return true;
  if(s.missing||id==='venus'||typeof SolMaps==='undefined'||typeof ExplorerURL!=='undefined'&&ExplorerURL.launch.params.get('maps')==='0')return false;
  return !!SolMaps.has?.(id)};
 const distanceText=h=>typeof StarDistance==='function'&&StarDistance(h)?.text||fmt(h.d)+' ly · archive distance';
 let solar=false,starNote=null,starSeconds=0,effects=true,catalog,local,host,model,body,running=false,days=0,speed=1,rotation=0,tilt=0,zoom=1,view=0,labels=true,band=false,follow=false,hits=[];
 // Sol (task 035) takes its positions from the astro.js ephemeris; every other system from Orbits.
 const pos=(p,d)=>model?.sol?Sol.position(p,d):Orbits.position(p,d);
 // Circumbinary hosts with a measured binary orbit (binary.js, task 031). The barycentre stays at the origin the planets
 // orbit. Systems' plane is illustrative, as for the planets: the binary lies in it and turns the way they do (the
 // encoded systems are transiting planets close to their binary's plane). {stars, rec, spin, tracks} or null.
 let pair=null;
 const binaryXY=(star,d)=>{const q=Binary.film(model,d).find(o=>o.body===star).xy;return [q[0],pair.spin*q[1]]};
 const where=(p,d)=>pair&&p.star?binaryXY(p,d):pos(p,d);
 function binarySetup(){
  pair=null;
  const rec=!model.sol&&typeof Binary!=='undefined'&&Binary.ORBITS[model.star.name];
  if(!rec)return;
  pair={stars:Binary.stars(model),rec,spin:1};
  // The planets' mean anomaly increases counterclockwise in [x, y]; mirror the binary's y if it would run the other way.
  const a=binaryXY(pair.stars[1],0),b=binaryXY(pair.stars[1],rec.P/50);
  if(a[0]*b[1]-a[1]*b[0]<0)pair.spin=-1;
  pair.tracks=pair.stars.map(star=>Array.from({length:121},(_,j)=>binaryXY(star,rec.P*j/120)))
 }
 const tau=Orbits.tau,speeds=[.001,.01,.1,.25,1,3,10,30,100,365.25,3652.5,36525,365250,3652500];
  let sight,phase=.5,wide=false,assume=false,ringsOn=false,scrub=null,plotArea=null;
 const ringModel=p=>ringsOn&&body===p?Sight.ringFor(p):null;
 let limb=true,dual=false,archiveIndex=-1;
 const sectors={};
 let stopAt=null,linearU=null,planetPpm=100,requestedCycle=null;
 const contacts=['First contact','End of ingress','Conjunction','Start of egress','Last contact'];
 const phaseAt=(g,i)=>g.contacts[i]==null?null:.5+g.contacts[i]*g.duration/g.unit/g.span;
 $('stepContact').onclick=()=>{
  if(!sight?.valid||!sight.through||view!==3)return;
  switchWindow(false);
  const stops=contacts.map((_,i)=>phaseAt(sight,i)).filter(x=>x!=null);
  stopAt=stops.find(f=>f>phase+1e-7);
  if(stopAt==null){phase=0;stopAt=stops[0]}
  running=true;needsDraw=true;updateClockUI();showPanel(false)
 };
 // linearU null = the star's own Claret (2017) quadratic law, the same one the
 // Signals TESS chart uses; a number is the user's linear override.
 $('linearU').oninput=()=>{linearU=+$('linearU').value;limb=true;refreshSight(false)};
 const autoLaw=document.createElement('button');autoLaw.id='autoLaw';autoLaw.type='button';autoLaw.textContent='Use the star\u2019s tabulated law';autoLaw.hidden=true;
 autoLaw.onclick=()=>{linearU=null;limb=true;refreshSight(false)};
 $('linearU').closest('label').after(autoLaw);
 // The per-star grid arrives after first paint; redraw once so the law switches from the assumed 0.54.
 if(typeof Photometry.load==='function')Photometry.load('/explorer/limb-darkening.json').then(g=>{if(g&&linearU==null&&sight&&model&&body)refreshSight(false)}).catch(()=>{});
 $('planetPpm').onchange=()=>{
  const f=$('planetPpm');
  if(f.value===''||!Number.isInteger(+f.value)||+f.value<0||+f.value>10000){f.value=planetPpm;return}
  planetPpm=+f.value;refreshSight(false)
 };
 function reading(g,t){
  const active=wide||!g.through?-1:contacts.findIndex((_,i)=>phaseAt(g,i)!=null&&Math.abs(phaseAt(g,i)-phase)<1e-5);
  const key=['First','Second','Middle','Third','Last'];
  key.forEach((s,i)=>on('jump'+s,i===active));
  const text=active>=0?contacts[active]:wide?'Full orbital period':(t*1440).toFixed(2)+' min from conjunction';
  put('contactRead',text+(g.pair?' · '+g.pair.p.p.name+' offset '+(g.pair.offset*1440).toFixed(1)+' min':''));
  if(!g.obs?.length||wide)return;
  const minutes=t*1440,row=g.obs.reduce((a,b)=>Math.abs(a[0]-minutes)<=Math.abs(b[0]-minutes)?a:b);
  if(Math.abs(row[0]-minutes)>1.6){put('sampleRead','No sample within 1.6 min');return}
  const expected=100*(1-Photometry.forceModel(g,row[0]/1440,false));
  put('sampleRead','TESS '+g.cycle+' at '+row[0].toFixed(2)+' min · '+row[1].toFixed(4)+'% · model '+expected.toFixed(4)+'% · residual '+Math.round((row[1]-expected)*1e4)+' ppm')
 }
 function orbitGeometry(p){return Photometry.configure(Sight.geometry(model.star,p),0)}
 // Which limb law the light curve on screen is computed with (the same g.ld as Photometry.loss).
 const lawName=g=>!g.u?'uniform disk':!g.ld.linear?'Claret 2017 limb law':linearU==null?'assumed linear u = 0.54':'linear u = '+linearU.toFixed(2);
 function buildLight(g){
  Photometry.configure(g,limb && !ringsOn ? (linearU??undefined) : 0);
  $('linearU').disabled=ringsOn;$('linearU').value=String(linearU??Math.min(1,Math.max(0,+g.u.toFixed(2))));$('planetPpm').value=String(planetPpm);
  autoLaw.hidden=linearU==null;
  put('uRead',!g.u?'uniform disk':linearU==null?(g.ld.linear?'assumed 0.54':'quadratic (star)'):linearU.toFixed(2));$('stepContact').hidden=!g.valid||!g.through;
  put('sampleRead','');$('toVisit').hidden=true;
  g.shadow=Photometry.eclipse(g);g.ppm=g.shadow==null?0:planetPpm;
  g.scene=model.planets.map(orbitGeometry);
  const pair=g.through&&!assume&&!ringsOn?Photometry.companions(g,g.scene):null;
  if(dual&&pair&&!wide)g.pair=pair;
  $('doubleDip').hidden=!pair||wide;
  if(pair){put('doubleDip',(g.pair?'Remove ':'Add ')+pair.p.p.name+' · overlap');on('doubleDip',!!g.pair)}
  $('limb').disabled=!!ringsOn;on('limb',!!g.u);
  put('limb',g.u?'Limb darkening · on':'Uniform disk');
  $('occult').hidden=g.shadow==null;
  $('contactBar').hidden=!g.through;
  ['First','Second','Middle','Third','Last'].forEach((name,i)=>{
   const b=$('jump'+name);b.disabled=g.contacts[i]==null;
   b.onclick=()=>{switchWindow(false);running=false;phase=.5+g.contacts[i]*g.duration/g.unit/g.span;needsDraw=true;updateClockUI();showPanel(false)}
  });
  put('orbitNote',(g.e?'Eccentric · e '+g.e.toFixed(3)+' · ω '+OrbitData.angles[g.p.name]+'°':'Circular approximation')+(g.u?' · limb darkening: '+g.ld.label+(g.ld.linear||linearU!=null?'':' (doi:10.1051/0004-6361/201629705)'):'')+
   (g.pair?' · Approximate overlap from linear ephemerides. Aligned nodes, no timing variations.':'')+(wide&&g.shadow!=null?' · Illustrative planet light of '+planetPpm+' ppm.':''));
  const info=OrbitData.tess[body.name];
  $('tessBox').hidden=!info||wide||!!g.pair||!g.through;
  if(!$('tessBox').hidden)loadVisits(g,info)
 }
 async function loadVisits(g,[part,sector]){
  const select=$('systemVisit');
  try{
   put('visitStatus','Loading observations…');select.disabled=true;
   if(!sectors[part])sectors[part]=fetch('explorer/research/windows-'+part+'.json')
    .then(r=>{if(!r.ok)throw Error();return r.json()})
    .catch(err=>{delete sectors[part];throw err});
   const records=await sectors[part];
   if(g!==sight)return;
   const visits=records[g.p.name];
   select.replaceChildren();
   for(let i=-1;i<visits.length;i++){
    const o=document.createElement('option');o.value=i;o.textContent=i<0?'Model only':'TESS '+sector+' · cycle '+visits[i].cycle;select.append(o)
   }
   select.disabled=false;
   function choose(i){
    const v=visits[i];archiveIndex=v?i:-1;select.value=String(archiveIndex);
    g.obs=v?.rows;g.cycle=v?.cycle;put('sampleRead','');
    if(view===3)put('filmObject',v?'Film TESS visit':'Film modeled transit');
    put('visitStatus',v?'Violet dots · normalized TESS flux near the predicted transit. Outliers outside the plot are clipped.':'Select an observation to compare.');
    $('toVisit').hidden=!v;
    if(v)$('toVisit').href='/explorer/research/?target='+encodeURIComponent(g.p.name)+'&cycle='+v.cycle+'&tab=light&archive=1';
    needsDraw=true
   }
   select.onchange=()=>choose(+select.value);
   if(requestedCycle!=null){archiveIndex=visits.findIndex(v=>v.cycle===requestedCycle);requestedCycle=null}
   choose(archiveIndex)
  }catch{if(g===sight)put('visitStatus','Observations unavailable. Reopen online.')}
 }
 $('limb').onclick=()=>{limb=!limb;refreshSight(false)};
 $('doubleDip').onclick=()=>{dual=!dual;refreshSight();showPanel(false)};
 $('occult').onclick=()=>{switchWindow(true);running=false;phase=(.5+sight.shadow/sight.period)%1;needsDraw=true;updateClockUI();showPanel(false)};

 function refreshSight(resetPhase=true){
  if(stopAt!=null)running=false;stopAt=null;
  if(resetPhase){phase=.5;zoom=1;running=false}
  sight=Sight.geometry(model.star,body,ringsOn,assume);
  if(!sight.through)wide=true;
  buildLight(sight);
  if(!sight.through)wide=true;
  const g=sight,missing=!g.valid;
  $('sysCross').disabled=!g.through;$('sysWhole').disabled=missing;$('sysMid').disabled=missing;
  $('sysAssume').hidden=!assume&&(g.valid||!Number.isFinite(g.a)||!(g.a>1&&g.period));
  on('sysAssume',assume);
  put('sysAssume',assume?'Exit edge-on demo':'Try edge-on demo');
  on('sysCross',!wide);on('sysWhole',wide);
  const inc=g.inc!=null?fmt(g.inc)+'°':'Unknown';
  put('sightType',assume?'Edge-on demo':g.known?'Transit geometry':g.valid?'Inclination estimate':'Missing geometry');
  put('sightIncl',assume?'90° assumed':inc);
  put('sightImpact',g.valid?fmt(g.b)+' R★':'—');
  put('sightDepth',g.valid?Sight.percent(Photometry.forceModel(g,0,wide)):'—');
  put('sightPublished',g.t.depth?fmt(g.t.depth)+'%':'—');
  put('sightDuration',g.through?fmt((wide?g.unit:g.duration)*24)+' h'+(wide||!g.measured?' est.':''):'—');
  put('sysInfo',(missing?'Missing '+(!(g.a>1&&Number.isFinite(g.a))?'orbital scale':!g.period?'period':'inclination or impact parameter')+'. ':
   assume?'An illustrative central crossing. The orientation is unknown. ':
   g.known?'The crossing uses the published impact parameter. ':
   'The crossing uses the catalog inclination where available. ')+
   (g.valid&&!g.k?'No usable radius ratio. Light loss unavailable. ':g.valid&&!g.through?(g.t.transit?'Catalog values conflict with a reported transit. ':'The modeled orbit misses the stellar disk. '):'')+
   (g.estimated?'The radius is estimated. ':'')+
   (wide?'Faint tracks show available orbits with aligned nodes. ':g.measured?'The close-up uses the archive transit duration. ':'')+
   'The surface and limb law are illustrative. Orbital angles use the catalog convention as planetary ω. Time is relative to conjunction. Drag the curve to scrub.');
  put('obMeta',body.name+' · '+(assume?'Edge-on demo':wide?'Orbit from Earth':'Transit from Earth')+(ringsOn?' · Hypothetical rings':''));
  updateClockUI();needsDraw=true
 }
 function configureSight(p,changed){
  if(changed){requestedCycle=null;stopAt=null;dual=false;archiveIndex=-1;ringsOn=false;assume=false;wide=false}
  const ring=Sight.ringFor(p);
  $('sysRingBox').hidden=!ring;
  if(ring){
   put('ringNote',ring.demo?'Rings have been discussed as one possible explanation for low density. Try an illustrative ring with the same projected area. Its dimensions are assumed.':'One published alternative fits a smaller planet inside opaque rings. The ring interpretation is unconfirmed.');
   put('ringCitation',ring.author+' ↗');$('ringCitation').href=ring.url;
   put('ringSize',fmt(ring.radius)+' R⊕ body · '+ring.inner+'–'+ring.outer+' planet radii · '+fmt(ring.tilt)+'° tilt to sky in the Earth view. In Systems and Space the rings lie in the planet’s equatorial plane, assumed to be its orbital plane.');
   put('sysRings',ringsOn?'Hide ring model':ring.demo?'Illustrate possible rings':'Show proposed rings');
   on('sysRings',ringsOn)
  }
  if(view===3)refreshSight(changed);
  else if(model.sol)put('obMeta','Our Solar System · '+Sol.dateLabel(days)+(body?.small?' · approximate position':body?.approx?' · mean-element position':' · real ephemeris'));
  else put('obMeta',distanceText(host)+' · '+host.planets.length+' confirmed planet'+(host.planets.length===1?'':'s')+(ringsOn?' · Hypothetical rings':''));
 }
 $('sysRings').onclick=()=>{ringsOn=!ringsOn;select(body);showPanel(false)};
 $('sysEye').onclick=()=>{if(view!==3)setView(3);showPanel(false)};
 $('sysAssume').onclick=()=>{assume=!assume;wide=false;refreshSight();showPanel(false)};
 function switchWindow(full){
  // Keep the cursor on the same part of the crossing when changing time scales.
  stopAt=null;
  if(wide!==full){
   const g=sight,fraction=g.unit/g.duration*g.span/g.period;
   const next=.5+(phase-.5)*(full?fraction:1/fraction);
   phase=next>=0&&next<=1?next:.5;wide=full;zoom=1;refreshSight(false)
  }
  showPanel(false)
 }
 $('sysCross').onclick=()=>switchWindow(false);
 $('sysWhole').onclick=()=>switchWindow(true);
 $('sysMid').onclick=()=>{refreshSight();showPanel(false)};
 $('sysRate').onchange=()=>{needsDraw=true};
 function earthPaint(dt){
  if(running&&sight.valid){
   const next=phase+dt*(+$('sysRate').value||1)/18;
   if(stopAt!=null&&next>=stopAt){phase=stopAt;running=false;stopAt=null;updateClockUI()}else phase=next%1
  }
  if(!running)stopAt=null;
  const span=wide?sight.period:sight.span,t=(phase-.5)*span;
  plotArea=Sight.draw(c,w,h,sight,wide?sight.scene:[],wide,t,zoom,labels,
   (x,y,r)=>bodyAt(model.star,x,y,r),(p,x,y,r)=>bodyAt(p,x,y,r,0,1));
  if(sight.valid)reading(sight,t);else put('contactRead','');
  // Keep timing and measured flux visible with the tablet controls folded away.
  const sample=sight.obs?.length&&!wide?$('sampleRead').textContent:'';
  const event=plotArea?.secondary?'Illustrative eclipse · '+Math.round(plotArea.current*1e6)+' ppm':
   !wide&&sight.through?$('contactRead').textContent:'';
  $('transitReadout').hidden=!event;
  put('transitReadout',event+(sample?' · '+sample:''));
  $('sysSeek').value=phase*10000;fill($('sysSeek'));
  const clock=t=>wide?fmt(t)+' d':fmt(t*60*24)+' min';
  put('sysDays',sight.valid?clock(t):'—');
  put('obScale',!plotArea?'No predicted light curve':(ringsOn?'Ring hypothesis · ':assume?'Demo · ':'')+
   (plotArea.secondary?'Secondary eclipse · demo':plotArea.hidden?'Behind star':plotArea.current>0?(!wide&&sight.contacts[1]!=null&&t<sight.contacts[1]*sight.duration/sight.unit?'Ingress':!wide&&sight.contacts[3]!=null&&t>sight.contacts[3]*sight.duration/sight.unit?'Egress':'In transit'):sight.through?'Outside transit':'Projected orbit')+
   (w>510?'  ·  '+(wide?'One period':'Time from conjunction')+'  ·  Drag to scrub  ·  ':' · Drag curve · ')+lawName(sight))
 }
 function setPhase(x){
  if(!plotArea)return;
  phase=clamp((x-plotArea.left)/plotArea.width,0,1);running=false;updateClockUI();needsDraw=true
 }

 const orbitScene={panel:'systemPane',foot:'sysTime',title:'Planetary systems',credit:'NASA Exoplanet Archive · illustrative phases and surfaces · Gaia Explorer',
  running:()=>running&&view!==2,draw:paint,reset,play,zoom:f=>{approach=null;zoom=clamp(zoom*f,Math.min(view<2&&typeof Disk!=='undefined'?Disk.reach(model.star.name,model.extent,.3):.3,solar&&!model.sol?model.extent/6:1),view===3?9:reach())},
  drag:(dx,dy)=>{if(view===3){if(sight.valid){phase=clamp(phase+dx/Math.max(w,1),0,1);running=false;updateClockUI()}return}if(fromEarth){fromEarth=false;if(model.sol)refresh()}rotation+=dx*.007;tilt=clamp(tilt-dy*.007,-1.55,1.55)},
  tap:(x,y)=>{if(view===3)return;
   const a=hits.filter(m=>Math.hypot(x-m.x,y-m.y)<Math.max(18,m.r)).sort((a,b)=>Math.hypot(x-a.x,y-a.y)-Math.hypot(x-b.x,y-b.y))[0];
   // A small body under the fingertip wins only where it is clearly nearer than a planet's marker.
   const q=model.sol&&view<2&&typeof SmallBodies!=='undefined'&&SmallBodies.pick(x,y);
   if(q&&(!a||Math.hypot(x-a.x,y-a.y)>Math.max(12,a.r)))pickSmall(q);
   else if(a){select(a.p);showPanel(true);$('obPanel').scrollTop=$('sysCard').offsetTop-110}
  }};
 let approach=null;
 function reset(){if(view===3){zoom=1;phase=.5;running=false;needsDraw=true;updateClockUI();return}approach=null;zoom=1;rotation=-.36;tilt=.88;follow=false;on('sysFollow',false);needsDraw=true}
 function play(){stopAt=null;if(view===2||view===3&&!sight.valid)return;running=!running;updateClockUI();needsDraw=true}
 function updateClockUI(){
  $('sysPlay').innerHTML=icon(running&&view!==2?'pause':'play');
  $('sysTime').querySelectorAll('button,select,input').forEach(el=>el.disabled=view===3?!sight?.valid:!model.cycle||view===2);
  $('sysSpeed').hidden=view===3;$('sysRate').hidden=view!==3;
  $('sysSeek').setAttribute('aria-label',view===3?'Time relative to conjunction':'Elapsed orbital time')
 }
 function physical(p){
  const world=!p.star&&p.a>0&&view<2;
  const study=typeof Evidence!=='undefined'&&Evidence[p.name];
  $('storyOpen').hidden=!!p.star||!!p.small||!(study||PlanetPhysics.profile(p).mode||PlanetPhysics.profile(p).ratio||OrbitData.tess[p.name]);
  $('physicalBox').hidden=!world||!!model.sol;$('worldCue').hidden=!world;
  put('filmObject',view===3?'Film this transit view':'Film this planet');
  $('filmObject').disabled=!p.star&&!p.a;
  if(!world)return;
  if(model.sol){put('cueName',p.name+'  ·  '+(p.small?SmallBodies.kindOf(p)+' · approximate position':(p.dwarf?'Dwarf planet':p.moon?'Moon':'Planet')+(p.approx?' · mean elements':' · measured')));put('cueText',view===1?'View orbit':'Close approach');return}
  const m=PlanetPhysics.profile(p),possible=m.mode==='possible',show=effects&&m.mode&&!possible;
  const link=$('physicalSource'),url=study?.source||m.source;link.hidden=!url;
  if(url)link.href=url;
  put('physicalTitle',m.status||m.heat||m.label);
  put('physicalInfo',PlanetPhysics.describe(p)+' Textures and rotation are illustrative.');
  $('sysEffects').disabled=!m.mode||possible;on('sysEffects',!!show);
  $('sysNear').hidden=!(p.ecc>.05&&p.period);
  put('cueName',p.name+'  ·  '+(show?m.status:possible?m.status+' (hypothesis)':m.ratio?PlanetPhysics.nice(m.ratio)+'× flux swing':m.heat||m.label));
  $('worldCue').disabled=!p.radius&&view!==1;
  $('worldCue').title=view===1?'Return to the full orbit':'View this planet up close';
  put('cueText',(show?'False color  ·  ':'')+(view===1?'View orbit':p.radius?'Close approach':'Radius unavailable'));
 }
 $('storyOpen').onclick=()=>{
  running=false;updateClockUI();
  return TargetInspector.open(body.name,null,view===3?sight?.cycle??requestedCycle:null)
 };
 $('worldCue').onclick=()=>{if(view===1)setView(0);else $('closeOrbit').click()};
 $('sysEffects').onclick=()=>{effects=!effects;physical(body);needsDraw=true};
 $('sysNear').onclick=()=>{
  if(!body.period||!body.ecc)return;
  days=(1-body.phase/tau)*body.period;running=false;
  updateClockUI();showPanel(false);needsDraw=true
 };
 for(const opt of $('worldExamples').options){
  if(!opt.value)continue;
  opt.value=opt.textContent;
  opt.textContent=['Hydrogen tail','Twin helium streams','Tidal tails','Flow toward star','Dust trails','Hot dayside','Flash heating','Possible escape'][opt.index-1]+' · '+opt.value
 }
 $('worldExamples').onchange=()=>{
  const name=$('worldExamples').value;
  if(name){$('worldExamples').value='';Desk.system(name)}
 };
 // Largest zoom. Sol's small moons (Mimas, 198 km) need more than any catalog planet to fill the view.
 const reach=()=>model?.sol?(follow&&!body.star?Math.min(body.small?1e11:2e7,511/body.radius):2e7):1e6; // a followed Sol body stops at about five screens wide, still drawn
 function select(p){
  if(view===3&&p.star){ringsOn=false;body=p;setView(0);return}
  const changed=p!==body;body=p;approach=null;needsDraw=true;
  $("closeOrbit").disabled=!body.radius||(!p.star&&!p.a)||view===2;
  if(follow&&(!p.a||view>=2))reset();
  configureSight(p,changed);physical(p);
  put('sysDetails',p.star?(model.sol?'Sun':'Star')+' details':'Planet details');
  $('sysDetails').onclick=()=>TargetInspector.open(p.star?host.name:p.name,p.star?host:null,view===3?sight?.cycle??requestedCycle:null);
  const card=$('sysCard');card.replaceChildren();starNote=null;
  const title=document.createElement('h2');title.textContent=p.star&&!model.sol?hostName(host):p.name;card.append(title);
  // Task 064: stand on this world and look around.
  if(!p.star&&!p.small&&(model.sol||p.a>0)&&typeof SkyFrom!=='undefined'){
   const b=document.createElement('button');b.type='button';b.id='sysSky';b.className='earthWide';b.textContent='See the sky from '+p.name;
   b.onclick=()=>SkyFrom.open(p.name,model.sol?{at:Sol.epoch+days*864e5}:{});card.append(b)
  }
  const fact=(key,value)=>{
   const row=document.createElement('div'),b=document.createElement('b');row.className='ob-fact';
   row.textContent=key;
   // The astronomical symbols (Earth, Sun) fall back to a wide circled-plus glyph that collides with the unit letter; set them smaller and spaced.
   for(const part of String(value).split(/([⊕☉])/)){
    if(/^[⊕☉]$/.test(part)){const s=document.createElement('span');s.className='ob-sym';s.textContent=part;b.append(s)}
    else if(part)b.append(part)
   }
   row.append(b);card.append(row)
  };
  const value=(x,u)=>x>0?fmt(x)+' '+u:'Unknown';
  const two=pair&&' Two stars circle their common centre on the measured binary orbit ('+pair.rec.cite+'); the planet orbits both. ';
  if(model.sol){
   for(const [k,v] of Sol.facts(p,days))fact(k,v);
   const note=document.createElement('p');note.textContent=Sol.caption(p);card.append(note);
   const links=document.createElement('p');links.className='sol-sources';
   for(const src of Sol.sources(p)){const a=document.createElement('a');a.href=src.url;a.target='_blank';a.rel='noopener';a.textContent=src.label+' ↗';links.append(a,' ')}
   card.append(links);
   solToggles(p,card);
   // Eclipses (task 063, eclipses.js).
   if(['sun','earth','moon'].includes(p.id)&&typeof Eclipses!=='undefined')card.append(Eclipses.entry());
   // Who can see Earth transit the Sun? A Research view (task 050); an open Research session is kept.
   if(p.id==='sun'||p.id==='earth'){
    const b=document.createElement('button');b.type='button';b.id='sysEtz';b.className='earthWide';b.textContent='Who can see Earth transit the Sun?';
    b.onclick=()=>{
     const bench=document.querySelector('iframe[title="Observation workbench"]')?.contentWindow;
     if(bench?.showEarthTransitZone){Desk.research();bench.showEarthTransitZone()}else Desk.research('/explorer/research/?etz=1')
    };
    card.append(b)
   }
   // Venus: the Magellan radar map shows the ground under the clouds; it is a separate, labelled view.
   if(p.id==='venus'&&typeof SolMaps!=='undefined'&&SolMaps.has?.('venus')){
    const b=document.createElement('button');b.className='earthWide';b.setAttribute('aria-pressed',String(Sol.radar));
    b.textContent=Sol.radar?'Show the cloud deck (illustration)':'Show the surface (Magellan radar)';
    b.onclick=()=>{Sol.radar=!Sol.radar;select(p);needsDraw=true};card.append(b)
   }
  }
  else if(p.star){fact('Radius',value(p.rs,'R☉'));fact('Mass',value(p.ms,'M☉'));fact('Temperature',value(p.temp,'K'));fact('Archive distance',value(host.d,'ly'));
   if(pair){
    fact('Companion',pair.stars[1].name+' · '+fmt(pair.rec.rB)+' R☉');fact('Binary period',pair.rec.P+' days');
    const a=document.createElement('a');a.href=pair.rec.url;a.target='_blank';a.rel='noopener';a.textContent=pair.rec.cite+' ↗';
    const links=document.createElement('p');links.className='sol-sources';links.append(a);card.append(links)
   }
   const kind=StellarClass.of(p);
   if(view<2){
    const note=document.createElement('p');
    const compose=()=>kind.regime==='unknown'?'Temperature unknown: drawn as a neutral grey disk, not a Sun-like star.':
     kind.regime==='pulsar'?'Neutron star: shown as a marker, not to scale.':
     kind.compact?kind.caption+'.':
     (kind.rapid?'Rapid rotation makes the poles brighter than the equator ('+kind.source.label.replace(/^.*· /,'')+'). ':kind.pulsator?'Observed '+kind.pulsator+' pulsator ('+kind.source.label.replace(/^.*· /,'')+'). ':'')+(n=>n.text+' '+(n.detail?n.detail+' ':''))(Tours.spinNote(p,model))+'The moving brightness patterns are illustrative. Drag to rotate or press Play to animate.';
    note.textContent=compose();starNote={note,compose};
    // The star card was opened: fetch the planets file once so a measured λ can replace the aligned default.
    if(typeof HostParams!=='undefined'&&model.plotted[0])HostParams.want(null,model.plotted[0].name);
    card.append(note)
   }
  }
  else{
   if(Sight.ringFor(p))fact('Rings','Hypothesis only');
   fact(ringsOn?'Catalog radius':'Radius',value(p.r,'R⊕')+(p.estimated?' · estimated':''));
   fact(p.via==='Msini'?'Min. mass':'Mass',value(p.mass,'M⊕')+(p.via==='M-R relationship'?' · estimated':''));
   fact('Orbital period',value(p.period,'days')+(p.periodDerived?' · derived':''));
   fact('Semimajor axis',value(p.a,'AU')+(p.derived?' · derived':''));
   fact('Eccentricity',p.e==null?'Unknown':fmt(p.e));
   if(p.i!=null)fact('Inclination',fmt(p.i)+'°');
   fact('Stellar flux',value(p.flux,'S⊕')+(p.fluxDerived?' · derived':''));
   fact('Equilibrium T',value(p.temp,'K'));fact('Discovery',p.method+' · '+p.discovery);
   // Size against Earth and Jupiter (equatorial radii, NASA fact sheet).
   if(p.r>0)fact('Size','×'+fmt(p.r*6371/6378.137)+' Earth · ×'+fmt(p.r*6371/71492)+' Jupiter')
  }
  $('sysFollow').disabled=!p.a||view>=2;
  if(model.sol){if(view!==3)put('sysInfo','Positions for '+Sol.dateLabel(days)+' from the astro.js ephemeris; Play runs the real ephemeris. Saturn\u2019s moons are a mean-element approximation. Spin axes are the measured IAU poles. Bodies are enlarged in Orbits; True scale uses the measured radii. Drag to rotate and pinch to zoom.')}
  else if(view!==3)put('sysInfo',(!p.a&&!p.star?'No reliable orbital distance. This planet is listed only. ':!p.star&&!p.period?'No period available. This marker is stationary. ':'')+
    (model.plotted.length!==model.planets.length?model.plotted.length+' of '+model.planets.length+' orbits available. ':'')+
    (two?two.slice(1):'')+(band&&model.band?'Teal shows 0.35–1.1 Earth flux. ':'')+(solar?'Gold dashes: the Solar System\u2019s orbits, Mercury to Jupiter, at the same scale. ':'')+(p.star?'':'Spin axis assumed aligned with the orbit. ')+'Phases and orbital plane are illustrative. Drag to rotate and pinch to zoom.');
  Array.from($('sysBodies').children).forEach((b,i)=>b.classList.toggle('active',[model.star,...model.planets,...(model.moons||[])][i]===p))
 }
 // A map arrived: rebuild the card without ending a camera move (select() would).
 function refresh(){const a=approach;select(body);approach=a}
 // Moon only: hold the camera on the line from Earth's centre, so phase and libration are what Earth sees.
 let fromEarth=false;
 function solToggles(p,card){
  const add=(text,on,f)=>{const b=document.createElement('button');b.className='earthWide';b.type='button';b.setAttribute('aria-pressed',String(on));b.textContent=text;b.onclick=()=>{f();refresh();needsDraw=true};card.append(b);return b};
  if(p.id==='earth')add('City lights',Sol.lights,()=>{Sol.lights=!Sol.lights}).id='solLights';
  if(p.id==='moon')add('As seen from Earth',fromEarth,()=>{fromEarth=!fromEarth}).id='solFromEarth';
  // Titan: the haze an eye sees is the default; the 938 nm map of the ground is a separate, labelled view.
  if(p.id==='titan'&&typeof SolMaps!=='undefined'&&SolMaps.has?.('titan','infrared'))add('Infrared (938 nm)',Sol.infrared,()=>{Sol.infrared=!Sol.infrared}).id='solInfrared'
 }
 function setView(n){
  stopAt=null;$('transitReadout').hidden=true;
  view=n;plotArea=null;scrub=null;
  if(n===3){
   if(body.star){body=model.planets.find(p=>Sightlines[p.name]?.transit)||model.planets[0];ringsOn=false}
   wide=false;assume=false;follow=false;on('sysFollow',false)
  }
  root.classList.toggle('sight-mode',view===3);
  $('sightBox').hidden=n!==3;on('sysEye',n===3);
  $('sysBand').hidden=n===3;
  reset();
  ['sysOrbit','sysScale','sysCompare'].forEach((id,i)=>on(id,n===i));
  $('sysBand').disabled=!model.band||view>=2;$('sysLabels').disabled=view===2;
  on('sysLabels',labels);on('sysBand',band&&!!model.band&&view!==2);
  select(body);updateClockUI()
 }
 function setHost(h){
  requestedCycle=null;dual=false;archiveIndex=-1;ringsOn=false;assume=false;wide=false;host=h;days=0;
  // A map or the map manifest arrived: redraw, and refresh the card so its credit line is current.
  if(h.sol){Sol.epoch=Date.now();Sol.onMap=why=>{needsDraw=true;if(why!=='tile'&&model?.sol&&body)refresh()}}
  model=h.sol?Sol.model():Orbits.system(h,catalog);binarySetup();
  for(const id of ['researchObject','filmObject','practiceLink','sysDetails','sysLocal','sysEye','sysField','worldExamples','sysSolar'])if($(id))$(id).style.display=h.sol?'none':'';
  const p=h.sol?model.planets[2]:PlanetPhysics.focus(model)||model.planets[0];body=p;
  const target=(p.period||1)/18;speed=speeds.reduce((a,b)=>Math.abs(Math.log(a/target))<Math.abs(Math.log(b/target))?a:b);
  $('sysSpeed').value=speed;
  // Our own system opens on today's date and holds it: play is one tap.
  running=!h.sol&&!!model.cycle&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
  put('obName',h.sol?'Solar System':hostName(h));put('obMeta',h.sol?'Our Solar System':distanceText(h)+' · '+h.planets.length+' confirmed planet'+(h.planets.length===1?'':'s'));
  $('sysQuery').value='';$('sysMatches').hidden=true;$('sysBodies').replaceChildren();
  for(const p of [model.star,...model.planets,...(model.moons||[])]){
   const b=document.createElement('button');b.textContent=p.sol?p.name:p.star?(pair?'Star A':'Star'):p.name.split(' ').at(-1);
   if(Sight.ringFor(p))b.classList.add('possible');
   b.title=p.name+(Sight.ringFor(p)?' · possible rings':'');b.setAttribute('aria-label',b.title);b.onclick=()=>select(p);$('sysBodies').append(b)
  }
  setView(0);showPanel(false);$('obPanel').scrollTop=0;
  if(typeof SmallBodies!=='undefined')SmallBodies.host(!!h.sol,pickSmall,smallChanged)
 }
 // Task 066 (small-bodies.js): a body chosen from its search or a tap, and the layer or its data changing.
 function pickSmall(p){select(p);showPanel(true);$('obPanel').scrollTop=$('sysCard').offsetTop-110}
 function smallChanged(why){
  needsDraw=true;if(!model?.sol||!body?.small)return;
  if(why==='map')refresh();else if(why==='toggle'&&!SmallBodies.on){if(follow)reset();select(model.planets[2])}
 }
 async function system(name='TRAPPIST-1',link){
  const view=api.begin();
  // Read the link before anything can rewrite the address: a Retry needs it.
  const params=link||new URLSearchParams(location.search);
  if(!bright)get('sky.bin').then(a=>{bright=new Float32Array(a);needsDraw=true}).catch(()=>{});
  try{
   [catalog,local]=await Promise.all([catalog||get('planets.json'),local||(hostData.length?hostData:get('hosts7.json'))]);
   if(!view()||cinema?.active||record)return;
   const sol=typeof Sol!=='undefined'&&(Sol.match(name)||(typeof SmallBodies!=='undefined'&&SmallBodies.is(name)?{host:Sol.host,planet:name}:null));
   const h=sol?sol.host:local.find(h=>h.name.toLowerCase()===name.toLowerCase()||h.planets.some(p=>p.toLowerCase()===name.toLowerCase()));
   open(orbitScene);setHost(h||local.find(p=>p.name==='TRAPPIST-1'));
   if(!h)note('Outside this catalog. Showing TRAPPIST-1.');
   // A catalog host's name opens its first planet; Sol's Sun is asked for by name.
   const requested=[...(model.sol?[model.star]:[]),...model.planets,...(model.moons||[])].find(p=>p.name.toLowerCase()===name.toLowerCase());
   if(requested)select(requested);
   // Task 066: an asteroid, comet or small moon named directly or by ?body= (the address href() writes).
   if(model.sol&&!requested&&typeof SmallBodies!=='undefined'){
    const here=new URLSearchParams(location.search),linked=Sol.match(here.get('system'))&&here.get('body');
    const small=!Sol.match(name)?name:linked&&!Sol.match(linked)?linked:null;
    if(small)SmallBodies.open(small,p=>{SmallBodies.show();select(p)})
   }
   if(h&&params.get('system')===name&&params.has('star'))select(model.star);
   if(h&&params.get('system')===name&&params.get('close')==='1'&&!params.has('transit')&&body.radius){layout();$('closeOrbit').click()}
   if(h&&params.get('system')===name&&params.get('transit')==='1'){
    requestedCycle=params.has('cycle')?Number(params.get('cycle')):null;archiveIndex=params.has('tess')?0:-1;dual=params.has('overlap');setView(3);if(Sight.ringFor(body)&&params.get('rings')==='1'){ringsOn=true;select(body)}
   }
   if(requested&&params.get('system')===name&&params.get('science')==='1'&&!$('storyOpen').hidden)$('storyOpen').click();
  }catch(e){
   console.warn(e);
   if(!view())return;
   // A dialog, not a passing line: otherwise the link just lands on the Sky map.
   if(window.Desk?.offer)Desk.offer('The planet catalog did not load, so '+name+' cannot open yet. Check your connection.',
    [['Retry',()=>Explorer.go('systems',null,{host:name,link:params})]]);
   else note('Unable to open the planet catalog. Please retry.')
  }
 }
 $('sysQuery').oninput=e=>{
  const q=e.target.value.toLowerCase().trim(),list=$('sysMatches');list.replaceChildren();list.hidden=!q;
  if(!q)return;
  const matches=local.filter(h=>[hostName(h),h.name,...h.planets].some(s=>s.toLowerCase().includes(q))).slice(0,30);
  if(!matches.length)list.textContent='No matches within 2,283 ly.';
  for(const h of matches){
   const b=document.createElement('button');b.textContent=hostName(h)+' · '+h.planets.length;
   b.onclick=()=>Desk.system(h.planets.find(p=>p.toLowerCase()===q)||h.name);list.append(b)
  }
 };
 for(const name of ['Solar System','TRAPPIST-1','HD 110067','Proxima Cen','55 Cnc','HIP 41378 f']){
  const b=document.createElement('button');b.textContent=name;b.onclick=()=>Desk.system(name);$('sysPicks').append(b)
 }
 $('toSystems').onclick=$('browseSystems').onclick=()=>system();
 ['sysOrbit','sysScale','sysCompare'].forEach((id,i)=>$(id).onclick=()=>setView(i));
 $('sysSpeed').innerHTML=speeds.map(s=>'<option value="'+s+'">'+(s>=365?s/365.25+' yr/s':s+' d/s')+'</option>').join('');
 $('sysSpeed').onchange=e=>speed=+e.target.value;
 $('sysPlay').onclick=play;$('sysSeek').oninput=e=>{if(view===3)phase=e.target.value/10000;else days=model.cycle*e.target.value/10000;running=false;updateClockUI();needsDraw=true};
 $('sysBand').onclick=()=>{band=!band;on('sysBand',band);select(body)};
 $('sysSolar').onclick=()=>{solar=!solar;on('sysSolar',solar);select(body)};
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
  const star=p.star?StellarClass.of(p):null;
  const kind=star?['blue','yellow','red','neutral'].indexOf(star.colourBand):p.earth?3:p.r>=6?4:p.r>2?5:p.flux>2?6:7;
  const seed=Array.from(p.name).reduce((n,ch)=>Math.imul(n+ch.charCodeAt(0),1009),41);
  const N=radius>90?384:radius>26?144:64;
  const step=p.star||view===2?0:Math.round(phase*(N>200?14:6));
  const lightZ=step/(N>200?14:6),lightX=Math.sqrt(Math.max(0,1-lightZ*lightZ));
  const id=kind+'_'+seed+'_'+N+'_'+step;
  if(disks.has(id))return disks.get(id);
  const tile=document.createElement('canvas');tile.width=tile.height=N;
  const g=tile.getContext('2d'),image=g.createImageData(N,N);
  // Approximate display chromaticity from effective temperature. Artistic contrast only.
  const T=clamp((star?.temp||p.temp||5200)/100,15,300);
  const color=[T<=66?255:329.7*(T-60)**(-.133),T<=66?99.47*Math.log(T)-161.12:288.1*(T-60)**(-.0755),T>=66?255:T<19?0:138.52*Math.log(T-10)-305].map(v=>clamp(v,0,255));
  const rgb=star?(star.colourBand==='neutral'?[168,173,181]:color):[[158,208,255],[255,209,122],[255,129,69],[72,158,226],[238,185,132],[105,204,232],[240,143,88],[167,173,164]][kind];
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
 api.filmDisk=(p,r,z)=>disk(p,r,z);api.suspend=()=>{running=false;approach=null;needsDraw=true};
 api.portrait=(name,temp)=>{
  const tile=document.createElement('canvas');tile.width=392;tile.height=192;
  Tours.sun(tile.getContext('2d'),{star:true,name,temp},196,96,76,0);
  const kind=StellarClass.of({name,temp});
  tile.setAttribute('aria-label',kind.regime==='pulsar'?'Neutron star marker, not to scale':kind.regime==='unknown'?'Temperature unknown: neutral placeholder disk':'Illustrative stellar surface at '+Math.round(kind.temp)+' K');
  return tile
 };
 const circle=(x,y,r)=>{c.beginPath();c.arc(x,y,r,0,tau)};
 function bodyAt(p,x,y,r,angle=0,phase=.6,local=null){
  if(x+r*4<0||x-r*4>w||y+r*4<0||y-r*4>h)return;
  const detailed=local&&r>0&&(p.star||r<2*Math.max(w,h));
  if(p.sol&&!p.star){
   if(r<6*Math.max(w,h))Sol.draw(c,p,x,y,r,view===2?{rotation:-.36,tilt:1.2}:{rotation,tilt},days,{moving:running||pointers.size>0||!!approach,front:view===2});
   hits.push({x,y,p,r});
   if(p===body&&view<2&&r<40){circle(x,y,Math.max(r*(p.id==='saturn'?2.3:1)+6,10));c.lineWidth=1.2;c.strokeStyle='#99ffed';c.stroke()}
   return
  }
  if(detailed&&p.companion)Binary.sun(c,p,x,y,r,starSeconds,{rotation,tilt});
  else if(detailed&&p.star)Tours.sun(c,p,x,y,r,starSeconds,p.sol?Sol.sunView(view===2?{rotation:-.36,tilt:1.2}:{rotation,tilt},days,Tours.photosphere(p).spin*starSeconds):{rotation,tilt,model});
  else if(p.star&&r>0){
   const size=Math.max(.01,4*r),glow=c.createRadialGradient(x,y,0,x,y,size);
   const tint={blue:'#76bdff',yellow:'#ffc164',red:'#ff632c',neutral:'#b9bec6'}[StellarClass.of(p).colourBand];
   glow.addColorStop(0,tint+'eb');glow.addColorStop(.26,tint+'72');glow.addColorStop(.55,tint+'17');glow.addColorStop(1,tint+'00');
   c.fillStyle=glow;c.fillRect(x-size,y-size,2*size,2*size)
  }
  // Rings lie in the planet's equatorial plane and tilt with the camera like
  // the planet (task 034, rings.js). The compare view has no camera: the
  // published sky fit is drawn there.
  const hypothesis=ringModel(p),ring=hypothesis&&detailed&&!p.star?Rings.systems(hypothesis,Tours.planetFrame({rotation,tilt})):hypothesis;
  if(ring&&r>0){r*=hypothesis.radius/p.r;Sight.rings(c,x,y,r,ring,false)}
  if(detailed){
   // The planet's spin axis follows the camera like the star's (task 032).
   if(!p.star)Tours.world(c,p,x,y,r,p.period?days/p.period:0,phase,angle,local.temp,model.star,p.a/Math.sqrt(local.ratio),{rotation,tilt})
  }else if(r>0){c.save();c.translate(x,y);c.rotate(p.star?0:angle);c.drawImage(disk(p,r,phase),-r,-r,r*2,r*2);c.restore()}
  if(ring&&r>0){Sight.rings(c,x,y,r,ring,true);r*=ring.outer}
  if(!p.earth&&!p.companion)hits.push({x,y,p,r});
  if(p===body&&view<2){circle(x,y,Math.max(r+6,10));c.lineWidth=1.2;c.strokeStyle='#99ffed';c.stroke()}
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
  const bodies=[...(model.sol?[]:[{name:'Earth',earth:true,r:1,radius:Orbits.earth}]),...model.planets.filter(p=>p.radius>0)];
  if(body.star&&model.star.radius)bodies.unshift(...(pair?pair.stars:[model.star]));
  const rows=w<560?Math.ceil(bodies.length/2):Math.ceil(bodies.length/4);
  const cols=Math.ceil(bodies.length/rows),dx=(w-55)/cols,dy=(h-118)/rows;
  const unit=.32*Math.min(dx,dy)/Math.max(...bodies.map(p=>p.radius));
  bodies.forEach((p,i)=>{
   const x=10+dx*(i%cols+.5),y=65+dy*(Math.floor(i/cols)+.45);
   bodyAt(p,x,y,p.radius*unit,0,.6,p.star?{}:null);
   textLine(dx<120&&!p.earth&&!p.star?p.name.split(' ').at(-1):p.name,x,y+dy*.36,p===body?'#9affed':'#eef7ff','center',12);
   textLine(fmt(ringModel(p)?.radius||(p.sol?p.r:p.radius/Orbits.earth))+' R⊕'+(ringModel(p)?' model':p.estimated?'*':''),x,y+dy*.36+17,'#b9c9dc','center',12)
  });
  put('obScale',body.star?'Common radius scale · * estimated':'Common radii · * estimated · Select '+(model.sol?'the Sun':'Star')+' to include it')
 }
 function paint(width,height,dt){
  w=width;h=height;hits=[];backdrop();
  if(view===3){earthPaint(dt);return}
  if(view===2){compare();return}
  if(running){days+=speed*dt;starSeconds+=dt}
  if(fromEarth&&model.sol&&body.id==='moon'&&view<2)({rotation,tilt}=Sol.from('moon','earth',days));
  // Ease the target's offset in screen space before magnifying it. Interpolating
  // the center in AU would throw a small world off screen at high zoom.
  let drift=0;
  if(approach){const t=clamp((performance.now()-approach.at)/1550,0,1);
   drift=approach.offset*(1-smooth(t))*approach.from;
   zoom=approach.from*(approach.to/approach.from)**smooth(t);
   if(t<1)needsDraw=true;else approach=null
  }
  $('sysSeek').value=model.cycle?(days%model.cycle)/model.cycle*10000:0;fill($('sysSeek'));put('sysDays',model.sol?Sol.dateLabel(days).slice(0,10):fmt(days)+' d');
  const s=Math.max(20,Math.min(w-(w<560?144:95),(h-150)/Math.max(.56,Math.cos(tilt))))*.465/model.extent*zoom;
  // A pair's star close-up centres on that star, not on the empty barycentre between the two.
  const center=follow?pos(body,days):pair&&view===1&&body===model.star?where(body,days):[0,0];
  if(drift){center[0]*=1-drift/zoom;center[1]*=1-drift/zoom}
  const cs=Math.cos(rotation),sn=Math.sin(rotation);
  // The third coordinate is height above the plane (ecliptic north for Sol; 0 for catalog systems).
  function xy([x,y,e=0]){
   x-=center[0];y-=center[1];e-=center[2]||0;const z=x*sn+y*cs;
   return [w*.49+s*(x*cs-y*sn),h*.52+s*(z*Math.cos(tilt)-e*Math.sin(tilt)),z*Math.sin(tilt)+e*Math.cos(tilt)]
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
  // Imaged dust disks (disk.js, task 030): far half behind the star, near half after.
  const dust=typeof Disk!=='undefined'&&Disk.systems(c,model.star.name,{xy,s,tilt,rotation,temp:model.star.temp,days});
  if(dust)dust(false);
  // The two stars' own orbits about the barycentre.
  const starPaths=front=>{
   for(const track of pair?.tracks||[]){
    c.beginPath();let on=false;
    for(const q of track){const [x,y,z]=xy(q),use=(z>=sun[2])===front;if(use){if(on)c.lineTo(x,y);else c.moveTo(x,y)}on=use}
    c.lineWidth=1;c.strokeStyle=front?'#ffd9a8a0':'#ffd9a860';c.stroke()
   }
  };
  const chosen=model.sol&&body.small?[body]:[];
  const paths=front=>{starPaths(front);for(const p of [...model.plotted,...chosen])model.sol?Sol.path(c,p,xy,sun[2],front,p===body,days):Sight.path(c,p,xy,sun[2],front,p===body)};
  // Compare with the Solar System (task 035): Sol's orbits around this host at the same AU scale.
  if(solar&&!model.sol&&view<2)Sol.overlay(c,xy,s);
  paths(false);
  if(model.sol&&typeof SmallBodies!=='undefined')SmallBodies.field(c,{xy,center,s,rotation,tilt,w,h,days,labels,selected:body});
  const allBodies=[...(pair?pair.stars:[model.star]),...model.plotted,...chosen].map(p=>{
   const [x,y,z]=xy(where(p,days)),physical=p.radius*s;
   const r=view===1?physical:Math.max(physical,p.star?(p.companion?9:14):p.r?clamp(4+Math.sqrt(p.r)*2,5,16):4);
   return {x,y,z,r,p}
  });
  // Sol's moons (Moon, Galilean moons: ephemeris; Saturn's: mean elements), shown once they separate from the planet's marker.
  if(model.sol)for(const m of model.moons){
   const [x,y,z]=xy(pos(m,days)),parent=allBodies.find(v=>v.p.id===m.parent),r=Math.max(m.radius*s,view===1?0:1.5);
   if(m===body&&follow||Math.hypot(x-parent.x,y-parent.y)>parent.r+r+3)allBodies.push({x,y,z,r,p:m})
  }
  allBodies.sort((a,b)=>a.z-b.z);
  // Following a Sol moon while its planet stands in front of it: leave the planet out (said in the scale line).
  let hidden=null;
  if(model.sol&&body.moon&&follow){
   const m=allBodies.find(v=>v.p===body),q=allBodies.find(v=>v.p.id===body.parent);
   if(m&&q&&q.z>m.z&&Math.hypot(q.x-m.x,q.y-m.y)<q.r+m.r){hidden=q.p;allBodies.splice(allBodies.indexOf(q),1)}
  }
  const stars=allBodies.filter(v=>v.p.star),lamp=stars.find(v=>v.p===model.star);
  const covered=v=>stars.some(q=>q!==v&&v.z<q.z&&Math.hypot(v.x-q.x,v.y-q.y)+v.r<=q.r);
  let starsLeft=stars.length;
  for(const item of allBodies){
   const {x,y,z,r,p}=item;
   if(!p.star&&covered(item))continue;
   // Planets are lit from the primary (for one star, the origin).
   const light=Math.hypot(x-lamp.x,y-lamp.y,(z-lamp.z)*s);
   const angle=Math.atan2(y-lamp.y,x-lamp.x);
   const local=p.star?{}:model.sol?{}:PlanetPhysics.local(p,pos(p,days));
   if(!p.star&&p===body&&!model.sol){
    if(effects&&PlanetPhysics.profile(p).mode&&r>0){
     const prev=xy(Orbits.position(p,days-.0003*(p.period||0)));
     PlanetPhysics.trace(c,p,x,y,r,angle,Math.atan2(prev[1]-y,prev[0]-x),p.period?days/p.period:0,local.ratio)
    }
    const meta=PlanetPhysics.profile(p);
    if(meta.ratio){
     put('cueText',PlanetPhysics.nice((1+p.ecc)**2*local.ratio)+'× farthest-point flux  ·  '+(view===1?'View orbit':'Close approach'))
    }
   }
   bodyAt(p,x,y,r,angle,light?(lamp.z-z)*s/light:1,local);
   // The near halves of the orbits go over the last star drawn.
   if(p.star&&!--starsLeft)paths(true)
  }
  if(dust)dust(true);
  if(labels){
   const used=[];
   for(const item of allBodies.sort((a,b)=>Number(b.p===body)-Number(a.p===body))){
    const {p,x,y,r}=item;
    if(x<0||x>w||y<0||y>h)continue;
    if(covered(item))continue;
    const name=p===body||p.sol?p.name:p.star?(pair?'Star '+(p.companion?'B':'A'):'Star'):p.name.split(' ').at(-1);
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
  if(model.sol&&body.small){put('obScale',(view===1?'True sizes where known':'Bodies enlarged')+' · '+SmallBodies.kindOf(body)+' · approximate position'+(body.kind==='comet'?' · illustrative glow':SmallBodies.mapped(body)?' · spacecraft map':' · illustrative surface'));return}
  if(model.sol){put('obScale',(view===1?'True radii (measured)':'Bodies enlarged')+' · '+(body.id==='titan'&&Sol.infrared&&Sol.surface('titan').kind==='map'?'infrared map (938 nm)':solMapped(body.star?'earth':body.id)?body.id==='uranus'||body.id==='neptune'?'Hubble telescope maps':'spacecraft maps':'illustrative surfaces')+' · measured poles'+(hidden?' · '+hidden.name+' is in front, not drawn':''));return}
  const escape=!body.star&&PlanetPhysics.profile(body).mode;
  put('obScale',(view===1?'True radii where known':'Bodies enlarged')+(pair?' · Two stars, measured binary orbit':'')+
   (escape==='possible'?' · Possible escape: hypothesis, not detected, no gas drawn · Illustrative surfaces':effects&&escape?' · Illustrative '+(escape.startsWith('dust')?'dust':'gas'):' · Illustrative surfaces'))
 }
 $('closeOrbit').onclick=()=>{
  if(!body.radius)return;
  const p=body,from=view<2?zoom:1,offset=follow?0:1,rot=rotation,pitch=tilt;
  Explorer.remember();running=false;setView(1);follow=!p.star;on('sysFollow',follow);
  rotation=rot;tilt=pitch;zoom=from;
  const unit=Math.max(20,Math.min(w-(w<560?144:95),(h-150)/Math.max(.56,Math.cos(tilt))))*.465/model.extent;
  const to=clamp(.245*Math.min(w,h)/(unit*p.radius),.3,reach());
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)zoom=to;
  else approach={at:performance.now(),from:zoom,to,offset};
  showPanel(false);needsDraw=true
 };
 api.kind=()=>scene===orbitScene?'systems':'earth';
 // Where each body was last drawn, in canvas CSS pixels (discovery timeline, task 065).
 api.marks=()=>scene===orbitScene?hits.map(h=>({name:h.p.name,x:h.x,y:h.y,r:h.r})):[];
 api.snapshot=()=>scene===orbitScene?{kind:'systems',small:model.sol&&body.small||undefined,host:host.name,body:body.name,epoch:model.sol?Sol.epoch:undefined,lights:model.sol?Sol.lights:undefined,fromEarth:model.sol&&fromEarth||undefined,rotation,tilt,zoom,days,speed,view,follow,band,labels,effects,phase,wide,assume,ringsOn,limb,dual,linearU,planetPpm,visit:archiveIndex,cycle:view===3?sight?.cycle??requestedCycle:null,rate:+$('sysRate').value||1}:api.earthState();
 api.restore=a=>{
  const p=[model.star,...model.planets,...(model.moons||[])].find(p=>p.name===a.body)||a.small&&model.sol&&SmallBodies.find(a.body);
  // A small body not loaded yet: load the list, then restore the whole view.
  if(!p){if(a.small&&model.sol)SmallBodies.open(a.body,()=>api.restore(a));return}
  if(model.sol){if(Number.isFinite(a.epoch))Sol.epoch=a.epoch;Sol.lights=!!a.lights;fromEarth=!!a.fromEarth}
  running=false;labels=a.labels;band=a.band;effects=a.effects!==false;setView(a.view);select(p);
  ({rotation,tilt,zoom,days,speed,follow}=a);$('sysSpeed').value=speed;
  linearU=a.linearU??null;planetPpm=a.planetPpm??100;limb=a.limb!==false;dual=!!a.dual;archiveIndex=a.visit??-1;requestedCycle=a.cycle??null;
  ringsOn=!!(a.ringsOn&&Sight.ringFor(p));assume=!!a.assume;wide=!!a.wide;phase=a.phase??.5;
  $('sysRate').value=String(a.rate||1);
  if(view===3){follow=false;zoom=Math.min(9,zoom)}
  select(p);on('sysFollow',follow);updateClockUI();needsDraw=true
 };

 return api
})();
