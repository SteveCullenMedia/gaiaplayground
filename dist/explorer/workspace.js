// All navigation is owned by the outer document. A live workbench keeps unsaved
// measurements, the current graph and the observer's plan while the sky is open.
window.Desk=(()=>{
 const X=Explorer, body=document.body, bench=$('bench'), q=new URLSearchParams(location.search);
 const read=(k,d)=>{try{return JSON.parse(sessionStorage.getItem('desk.'+k))??d}catch{return d}};
 const write=(k,d)=>{try{sessionStorage.setItem('desk.'+k,JSON.stringify(d))}catch{}};
 let researching=false,frame,explore=read('explore','sky'),restoring=false,index=history.state?.gx||0,help=$('quick');
 let lastURL=read('bench',''),hiddenForResearch=false;
 for(const [k,a] of read('views',[]))X.last.set(k,a);
 function paint(k=X.top()){
  const work=researching?'research':k==='studio'?'studio':'explore';
  body.dataset.desk=work;
  for(const [id,name] of [['exploreTab','explore'],['studioTab','studio'],['researchLink','research']]){
   $(id).setAttribute('aria-current',name===work?'page':'false')
  }
  $('deck').hidden=work==='explore'&&ui.hidden&&!observatory.active;
  $('xBack').disabled=!index;
  if(k!=='sky'||researching)$('begin').hidden=true;
  $('dest-discover').setAttribute('aria-label','Star groups');
 }
 function capture(){
  if(researching)frame?.contentWindow?.savePlan?.();
  if(X.busy||record||restoring)return;
  const a=X.snapshot(false);
  if(!researching){
   X.last.set(a.kind,a);
   if(a.kind!=='studio'){explore=a.kind;write('explore',explore)}
  }
  write('views',[...X.last]);write('current',researching?'research':a.kind);
  write('h'+index,researching?{kind:'research',url:lastURL}:a);
 }
 function inertScenes(value){
  for(const el of [ui,$('observatory'),$('studio'),$('space')])el.inert=value;
 }
 function hideBench(){inertScenes(false);
  researching=false;bench.hidden=true;
  if(hiddenForResearch){hiddenForResearch=false;window.dispatchEvent(new Event('resize'))}
 }
 function pauseAll(){
  stop();pauseMotion();if(cinema.active&&cinema.playing)$('csPlay').click();
  if(observatory.active)observatory.suspend?.()
 }
 function before(){
  if(!restoring)capture();hideBench();dismiss();paint();
 }
 function after(save=true){
  if(save&&!restoring){
   index++;history.pushState({gx:index},'',location.pathname+'?scene='+(researching?'research':X.top()))
  }
  paint();capture();$('changing').hidden=true
 }
 function research(url='',log=true){
  if(record)return;
  if($('drawer').open)$('drawer').close();
  if(researching&&!url)return;
  if(!restoring)capture();
  pauseAll();dismiss();researching=true;inertScenes(true);
  bench.hidden=false;hiddenForResearch=true;
  const link=url||lastURL||'/explorer/research/';
  if(!frame||lastURL!==link){
   if(frame?.contentWindow?.canReplace&&!frame.contentWindow.canReplace()){hideBench();paint();return}
   lastURL=link;write('bench',link);
   frame=document.createElement('iframe');frame.title='Observation workbench';
   frame.src=link;bench.replaceChildren(frame);
  }else frame.contentWindow.dispatchEvent(new Event('resize'));
  after(log)
 }
 function target(n,extra=''){research('/explorer/research/?target='+encodeURIComponent(n)+extra)}
 function back(){if(index)history.back();else if(researching||cinema.active||observatory.active)X.go('sky')}
 function leave(){
  if(!researching)return;
  hideBench();paint();$('changing').hidden=true;dismiss()
 }
 async function restore(a){
  if(!a)return;
  restoring=true;
  try{
   if(a.kind==='research')research(a.url,false);
   else{leave();await X.go(a.kind,a,null,false)}
  }finally{restoring=false;paint();capture()}
 }
 async function movie(host,planet){
  if($('drawer').open)$('drawer').close();
  const draft=cinema.active?X.snapshot():X.last.get('studio');
  if(draft&&!Journeys.protect(draft)){note('Save or export your current draft first. The Library is unavailable or full.');return}
  let film=false;
  try{
   if(planet){await Documentary.catalog();film=!!Documentary.scene(planet)}
   if(!film)await Tours.ready()
  }catch{note('Could not load the film catalog. Please reconnect and try again.');return}
  await X.go('studio',null,film?{film:planet}:{subject:planet,tour:host?[host]:['GJ 436','TRAPPIST-1','55 Cnc']})
 }
 function system(n,params){
  $('changing').hidden=false;put('changing','Opening '+n+'…');
  return X.go('systems',null,{host:n,link:params})
 }
 function transit(n='HD 189733 b'){
  const params=new URLSearchParams({system:n,transit:'1',tess:'1'});return system(n,params)
 }
 function sessions(){
  let rows=[];try{rows=JSON.parse(localStorage.getItem('gx.research.logs')||'[]')}catch{}
  const l=$('xSessions');l.replaceChildren();
  if(!Array.isArray(rows))return;
  for(const r of rows.filter(r=>r?.name&&Number.isFinite(r.n)))X.row(l,r.name,'Research · '+r.n,()=>target(r.name,'&cycle='+r.n+'&tab=log&saved=1'));
 }
 function dismiss(){$('begin').hidden=true;write('seen',true)}
 const compare=$('sirius');
 compare.onclick=async()=>{
  const first=visibility.save();stop();pauseMotion();
  put('sirius','Locating Sirius…');
  try{
   await visibility.loadBright();
   const h=visibility.bright?.find(s=>s.name==='Sirius');if(!h)throw Error();
   visibility.restore({enabled:true,band:'V',limit:first.enabled&&first.band==='V'?first.limit:6,origin:{name:h.name,p:h.p.slice(),v:h.v.slice(),h:h.h}});
   put('sirius','Observe from Sirius');
  }catch{put('sirius','Retry Sirius');note('Bright-star supplement unavailable. Reconnect to try again.')}
 };
 function welcome(){ $('layers').classList.add('closed');$('begin').hidden=false }
 $('begin').onclick=dismiss;
 $('skip').onclick=dismiss;
 $('goStar').onclick=()=>X.go('space',null,{host:'TRAPPIST-1',depart:true});
 $('goMovie').onclick=()=>movie();
 $('goDip').onclick=()=>transit();
 $('exploreTab').onclick=()=>{
  if(researching&&X.top()!=='studio'){capture();leave();after();return}
  if(researching||cinema.active)X.go(explore)
 };
 // A tab resumes its draft. Explicit creation actions first preserve the
 // old project in the library. Offer both when a new target is available.
 function offer(title,actions){
  const dialog=$('handoff');put('handoffTitle',title);
  $('handoffActions').replaceChildren(...actions.map(([label,fn])=>X.btn(label,()=>{dialog.close();fn()})));
  dialog.showModal()
 }
 $('handoffCancel').onclick=()=>$('handoff').close();
 async function flyby(ref){
  if(ref.catalog==='host')return movie(ref.key);
  if($('drawer').open)$('drawer').close();
  const cut=await FlightStory.create(ref).catch(()=>null);
  if(!cut){note('A 3D flyby needs a star with a catalog distance.');return}
  const draft=cinema.active?X.snapshot():X.last.get('studio');
  if(draft&&!Journeys.protect(draft)){note('Save or export the current film first.');return}
  await X.go('studio',{kind:'studio',tier,project:cut,title:cut.name})
 }
 function projectStar(p){
  if(!p)return null;
  if(p.point)return p.point.ref;
  let key=p.route?.[Math.min(p.route.length-1,Math.floor((p.playhead||0)*p.route.length))];
  if(!key&&p.documentary)key=hostData.find(h=>h.planets.includes(p.documentary))?.name;
  return key?{catalog:'host',key}:null
 }
 function active(){
  if(researching){
   const a=frame?.contentWindow?.activeTarget?.();
   return a?.host?{ref:{catalog:'host',key:a.host},planet:a.planet}:{}
  }
  if(cinema.active){
   const p=cinema.project(false),ref=projectStar(p);
   return {ref,planet:p.documentary||p.subject}
  }
  const ref=StarLink.source(),a=observatory.active?observatory.snapshot():{};
  return {ref,planet:a.kind==='systems'&&a.body!==a.host?a.body:null}
 }
 $('filmInSpace').onclick=async()=>{
  await X.ready();
  if(!cinema.active)return;
  const ref=projectStar(cinema.project(false));
  if(ref)X.go('space',null,{target:ref});else note('No star position available for this film.')
 };
 async function constellation(name){
  await X.go('space',null,{pattern:true});
  if(!X.busy&&X.top()==='space'){
   await Asterisms.show(name);capture()
  }
 }
 $('goOrion').onclick=()=>constellation('Orion');
 $('studioTab').onclick=async()=>{
  if(researching&&cinema.active){capture();leave();after();return}
  if(cinema.active)return;
  const saved=X.last.get('studio'),{ref,planet}=active(),resume=()=>X.go('studio',saved);
  if(!ref)return saved?resume():movie();
  const create=()=>ref.catalog==='host'?movie(ref.key,planet):flyby(ref);
  if(!saved)return create();
  if(StarLink.same(ref,projectStar(saved.project))&&(!planet||planet===saved.project.documentary||planet===saved.project.subject))return resume();
  const o=await StarLink.resolve(ref);
  if(!o)return resume();
  offer('Open Studio',[
   ['Resume '+saved.project.name,resume],
   ['Make a film about '+(planet||centerName(o)),create]
  ])
 };
 $('researchLink').onclick=async()=>{
  if(researching||record)return;
  await X.ready().catch(()=>{});
  const {ref,planet}=active();
  const h=ref?.catalog==='host'?hostData.find(h=>h.name===ref.key):ref?.catalog==='gaia'?hostLookup.get(ref.key):null;
  if(!h)return research();
  const current=frame?.contentWindow?.activeTarget?.();
  if(current?.host===h.name&&(!planet||current.planet===planet))return research();
  // Prefer planets with timed observations. Other catalog planets open
  // the existing practice simulator with its estimated-depth notice.
  const targets=await get('explorer/research/targets.json').catch(()=>null);
  const n=h.planets.includes(planet)?planet:targets?.records.find(r=>r[1]===h.name&&h.planets.includes(r[0]))?.[0]||h.planets[0];
  if(!n||researching)return research();
  if(current&&current.planet!==n){
   offer('Open Research',[
    ['Continue '+current.planet,()=>research()],
    ['Research '+n,()=>target(n)]
   ])
  }else target(n)
 };
 $('xBack').onclick=back;$('obClose').onclick=back;$('csExit').onclick=back;
 $('filmObject').onclick=()=>{const a=X.snapshot();movie(a.host,a.host===a.body?null:a.body)};
 function planetName(){const a=X.snapshot();return a.host!==a.body?a.body:hostData.find(h=>h.name===a.host)?.planets[0]}
 $('researchObject').onclick=()=>{const p=planetName();if(p)target(p)};
 $('practiceLink').onclick=()=>{const p=planetName();if(p)target(p,'&tab=simulator')};
 $('toVisit').onclick=e=>{e.preventDefault();research($('toVisit').getAttribute('href'))};
 $('openStudio').onclick=$('studioTab').onclick;
 $('deskHelp').onclick=()=>{
  put('helpName',researching?'Research':cinema.active?'Studio':'Explore');
  put('tips',researching?'Plan a night with your telescope and site. Practice runs a simulation. Analyze compares measured light with a model. Log keeps sessions and campaigns on this device.':cinema.active?'Choose a film or add stars to a route. Tap a stop to see its planets. Orbits, motion trails, names and illustrated gas are independent. Use Preview for playback, Save project to keep an editable copy and Export to render.':'Drag the sky, pinch to zoom or search by name. Space shows nearby stars in 3D. Earth simulates a local sky. Systems shows orbits and transits. In Space, choose a constellation to see its depth or mark stars to measure their separation. Tap a star to create a flyby. Switching workspaces keeps your place.');
  $('moreHelp').hidden=researching||cinema.active||observatory.active;help.showModal()
 };
 $('helpClose').onclick=()=>help.close();$('moreHelp').onclick=()=>{help.close();dismiss();$('xGuide').click()};
 $('repeatIntro').onclick=async()=>{help.close();await X.go('sky');welcome()};
 $('xLibrary').addEventListener('click',e=>{if(researching){
  e.stopImmediatePropagation();X.open('collection');$('collection').classList.add('sessionMode');Journeys.refresh();
  put('xKind','Sessions, films and views');put('xStatus','Save an observing session in Research. Items stay on this device.');
  $('drawer').addEventListener('close',()=>$('collection').classList.remove('sessionMode'),{once:true})
 }},true);
 addEventListener('pointerdown',e=>{if(!$('begin').contains(e.target)&&!$('begin').hidden)dismiss()},true);
 addEventListener('pagehide',capture);setInterval(()=>{if(!document.hidden)capture()},1200);
 addEventListener('popstate',ev=>{
  if(ev.state?.gx==null)return;
  capture();index=ev.state.gx;restore(read('h'+index,null))
 });
 if(!history.state?.gx)history.replaceState({gx:0},'',location.href);
 const restart=history.state?.gx>=0&&performance.getEntriesByType('navigation')[0]?.type==='reload';
 const saved=read('h'+index,null);
 const api={paint,before,after,research,back,movie,flyby,constellation,target,sessions,system,get researching(){return researching}};
 queueMicrotask(()=>{
  if(q.get('tour')==='worlds'&&!location.hash){
   movie().catch(()=>note('Unable to load the film catalog.'))
  }else if(q.has('constellation')&&!location.hash){
   const start=async()=>{
    await X.go('space',null,{pattern:true},false);
    if(!X.busy&&X.top()==='space'){await Asterisms.show(q.get('constellation'));capture()}
   };
   start().catch(()=>note('Choose a pattern under Constellations.'))
  }else if(q.has('star')&&!location.hash){
   const name=q.get('star').trim().toLowerCase();
   const openTarget=async()=>{
    await visibility.loadBright();
    const h=visibility.bright?.find(h=>h.name.toLowerCase()===name);
    if(!h){note('No matching star with a catalog distance. Try Search.');return}
    if(index===0&&!X.busy&&!researching)await X.go('space',null,{target:{catalog:'hyg',key:h.h}},false)
   };
   openTarget().catch(()=>note('Unable to load the bright-star catalog.'))
  }else if(restart&&saved&&!q.has('system')&&!q.has('film')&&!location.hash)restore(saved);
  else if(q.has('research'))research('/explorer/research/'+q.get('research'),false);
  else if(q.has('scene')){
   const k=q.get('scene');
   if(k==='research')research('',false);else if(X.last.has(k))restore(X.last.get(k));else if(['earth','space','systems','discover','studio'].includes(k))X.go(k,null,null,false)
  }else if(!location.hash&&!location.search){if(!read('seen',false))welcome();capture()}
  paint()
 });
 return api
})();
