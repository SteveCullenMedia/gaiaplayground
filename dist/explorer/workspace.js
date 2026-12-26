// All navigation is owned by the outer document. A live workbench keeps unsaved
// measurements, the current graph and the observer's plan while the sky is open.
window.Desk=(()=>{
 const X=Explorer, body=document.body, bench=$('bench'), U=ExplorerURL, route=U.launch;
 const read=(k,d)=>{try{return JSON.parse(sessionStorage.getItem('desk.'+k))??d}catch{return d}};
 const write=(k,d)=>{try{sessionStorage.setItem('desk.'+k,JSON.stringify(d))}catch{}};
 let researching=false,frame,explore=read('explore','sky'),restoring=false,index=history.state?.gx||0,help=$('quick');
 let lastURL=read('bench',''),hiddenForResearch=false;
 for(const [k,a] of read('views',[]))X.last.set(k,a);
 // Browser history owns direction. Keep small, named copies of camera
 // stops in this tab so Back and Forward work even with storage disabled.
 const views=new Map(), forward=$('xNext');
 const visit=history.state?.visit||Date.now().toString(36);
 const at=i=>'visit.'+visit+'.'+i;
 let furthest=Math.max(index,read(at('last'),index));
 const entry=i=>views.get(i)||read(at(i),null);
 const viewNames={sky:'Sky',space:'Space',earth:'Earth',systems:'Systems',discover:'Star groups',research:'Research',studio:'Studio'};
 function titleOf(a){
  if(!a)return '';
  const name=a.kind==='studio'?a.project.name:
   a.kind==='systems'?(a.body||a.host):
   a.kind==='research'?a.title:
   a.kind==='earth'?(a.pointing||a.track||a.title):a.title;
  return name||viewNames[a.kind]
 }
 function arrows(){
  const label=(id,dir,to)=>{
   const name=titleOf(entry(to)),tip=dir+(name?' · '+name:'');
   $(id).title=tip;$(id).setAttribute('aria-label',tip)
  };
  $('xBack').disabled=!index;
  forward.hidden=index>=furthest;
  label('xBack','Back',index-1);
  label('xNext','Forward',index+1)
 }
 forward.onclick=()=>{if(!record&&!restoring&&!X.busy&&index<furthest)history.forward()};
 function recent(){
  const out=[],seen=new Set();
  for(let j=index-1;j>=Math.max(0,index-30)&&out.length<4;j--){
   const a=entry(j);if(!a)continue;
   const title=titleOf(a),key=a.kind+'|'+title;
   if(!title||seen.has(key))continue;
   seen.add(key);
   out.push({title,area:viewNames[a.kind],open:()=>{
    $('drawer').close();
    if(a.kind==='research')return research(a.url);
    const draft=cinema.active?X.snapshot():X.last.get('studio');
    if(a.kind==='studio'&&draft&&!Journeys.protect(draft)){note('Save the current film before switching projects.');return}
    X.go(a.kind,a)
   }})
  }
  return out
 }
 function move(action){
  if(record||restoring||X.busy||researching||cinema.active||observatory.active)return;
  if(anim?.target)arrive();
  dismiss();capture();X.remember();action();after()
 }
 function paint(k=X.top()){
  const work=researching?'research':k==='studio'?'studio':'explore';
  body.dataset.desk=work;
  for(const [id,name] of [['exploreTab','explore'],['studioTab','studio'],['researchLink','research']]){
   $(id).setAttribute('aria-current',name===work?'page':'false')
  }
  $('deck').hidden=work==='explore'&&ui.hidden&&!observatory.active;
  arrows();
  if(k!=='sky'||researching)$('begin').hidden=true;
  $('dest-discover').setAttribute('aria-label','Star groups');
  paintChip()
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
  const state=researching?{kind:'research',url:lastURL,title:frame?.contentWindow?.activeTarget?.()?.planet}:a;
  views.set(index,state);write(at(index),state);
  if(views.size>40)views.delete(views.keys().next().value);
  U.sync(researching?{kind:'research'}:a);
  // The chip is advisory: a failure here must never stop history capture.
  try{follow();paintChip()}catch(e){console.warn('target chip',e)}
 }
 // ---- Target spine: one target, named the same way in Explore, Research and Studio -------------------
 // The target is read from whichever view is open (Systems, Space, the Research planner, a Studio planet film)
 // and kept in this tab, so the chip survives a reload and every workspace says the same thing. Reloads and
 // address-bar links reopen their view through ExplorerURL first; the chip then follows that view.
 // "Clear" hides the chip until a different target is chosen or a view without a planet host is open.
 let pin=read('target',null),cleared=read('cleared','');
 const chip=$('xChip'),chipOpen=$('xTarget'),chipText=$('xTargetText');
 // Spectral band from catalog Teff only (approximate Harvard bands). It names a temperature type, never a luminosity class.
 const SPT=[[30000,'O'],[10000,'B'],[7300,'A'],[6000,'F'],[5300,'G'],[3900,'K'],[2300,'M']];
 const band=t=>Number.isFinite(t)&&t>0?SPT.find(([min])=>t>=min)?.[1]||null:null;
 // Our Solar System (task 037) is not in the host catalog. Its target is {host:'Solar System', planet:body or null},
 // the body being the Sun, a planet or a moon.
 const solHost=()=>typeof Sol!=='undefined'?Sol.host.name:null;
 const solName=n=>typeof TargetInspector!=='undefined'?TargetInspector.solName?.(n)??null:null;
 const isSol=name=>name!=null&&name===solHost();
 const solTarget=body=>{const name=solName(body);return {host:solHost(),planet:name&&!isSol(name)?name:null}};
 function hostOf(name){
  if(isSol(name))return Sol.host;
  if(!name||!hostData.length)return null;
  return hostData.find(h=>h.name===name)||hostData.find(h=>h.planets.includes(name))||null
 }
 // The target of the open view as {host, planet}; planet is null when the view only names a star.
 function viewTarget(){
  let h=null,planet=null;
  if(researching){
   const a=researchChoice();
   if(isSol(a?.host))return solTarget(a.planet);
   h=hostOf(a?.host);planet=a?.planet
  }else if(cinema.active){
   const p=cinema.project(false),n=p?.documentary||p?.subject;
   if(solName(n))return solTarget(n);
   h=hostOf(n);planet=n
  }else{
   const a=active(),ref=a.ref;
   if(ref?.catalog==='host'&&isSol(ref.key))return solTarget(a.planet);
   h=ref?.catalog==='host'?hostOf(ref.key):ref?.catalog==='gaia'?hostLookup.get(ref.key)||null:null;
   planet=a.planet
  }
  if(!h)return null;
  if(!planet||!h.planets.includes(planet))planet=h.planets.length===1?h.planets[0]:null;
  return {host:h.name,planet}
 }
 // Research shows targets the planner picked by itself. Only one the user chose is read; the rest leave the chip,
 // Studio and the other workspaces as they were. (The Sol notice comes from a link and carries no flag.)
 function researchChoice(){const a=frame?.contentWindow?.activeTarget?.();return a&&a.chosen!==false?a:null}
 function follow(){
  if(X.busy||record||restoring||researching&&!researchChoice())return;
  const t=viewTarget();
  if(!t){cleared='';write('cleared','');return}
  if(cleared===t.host)return;
  if(cleared){cleared='';write('cleared','')}
  // Same star, a view that names no planet: keep the planet already chosen.
  if(!t.planet&&pin?.host===t.host)t.planet=pin.planet;
  if(pin?.host!==t.host||pin?.planet!==t.planet){pin=t;write('target',pin)}
 }
 function targetLabel(t=pin){
  const h=t&&hostOf(t.host);if(!h)return null;
  if(h.sol){
   const name=t.planet||h.name;
   return {name,detail:t.planet?h.name:'',title:(t.planet?t.planet+' · Our Solar System':'Our Solar System')+' · measured positions and physical data (NASA, IAU)'}
  }
  const type=band(h.temp),far=StarDistance(h),ly=far?Math.round(far.ly).toLocaleString('en-US')+' ly':'';
  const detail=[type?type+'-type host':'',ly].filter(Boolean).join(', ');
  return {name:t.planet||hostName(h),detail,title:(t.planet||hostName(h))+(type?' · '+type+'-type host (catalog Teff '+Math.round(h.temp)+' K; luminosity class not established)':'')+(far?' · '+far.ly.toFixed(1)+' ly ('+far.source+')':'')}
 }
 function paintChip(){
  const l=targetLabel();
  chip.hidden=!l;
  if(!l)return;
  const text=l.name+(l.detail?' · '+l.detail:'');
  if(chipText.textContent!==text){chipText.textContent=text;chipOpen.title=l.title+'. Open its card.';chipOpen.setAttribute('aria-label','Target: '+text+'. Open its card.')}
 }
 chipOpen.onclick=()=>{
  if(!pin||record||restoring)return;
  const h=hostOf(pin.host);if(!h)return;
  if(pin.planet)TargetInspector.open(pin.planet);else TargetInspector.open(h.name,h)
 };
 $('xTargetClear').onclick=()=>{
  cleared=pin?.host||'';write('cleared',cleared);pin=null;write('target',null);paintChip()
 };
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
   index++;furthest=index;write(at('last'),index);
   // A view that arrives under the open spectrum viewer goes beneath it: take the viewer's entry, then cover again.
   const under=window.Spectra?.covering();
   history[under?'replaceState':'pushState']({gx:index,visit},'',location.pathname+U.href(researching?{kind:'research'}:X.snapshot(false)));
   if(under)window.Spectra.cover()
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
 // Marks a planet Explorer picked for a star with several: Research shows it without calling it the user's choice.
 const picks=(h,planet)=>h&&h.planets.length>1&&!h.planets.includes(planet)?'&auto=1':'';
 function back(){if(record||restoring||X.busy)return;if(index)history.back();else if(researching||cinema.active||observatory.active)X.go('sky')}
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
 async function movie(host,planet,style='auto',cycle=null){
  if($('drawer').open)$('drawer').close();
  const draft=cinema.active?X.snapshot():X.last.get('studio');
  if(draft&&!Journeys.protect(draft)){note('Save or export your current draft first. The Library is unavailable or full.');return}
  let film=false;
  try{
   if(cycle!=null){await Documentary.visit(planet,cycle);film=true}
   else if(planet&&style!=='flyby'){await Documentary.catalog();film=!!Documentary.scene(planet)}
   if(!film){
    await Tours.ready();
    if(host&&(!Tours.system(host)?.plotted.length||planet&&!Tours.system(host).plotted.some(p=>p.name===planet)))return note('No orbit available for this target.')
   }
  }catch{note(cycle!=null?'TESS visit unavailable. Reconnect and retry.':'Could not load the film catalog. Please reconnect and try again.');return}
  await X.go('studio',null,film?{film:planet,cycle}:{subject:planet,tour:host?[host]:['GJ 436','TRAPPIST-1','55 Cnc']})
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
   put('sirius','See the sky from Sirius');
  }catch{put('sirius','Retry Sirius');note('Bright-star supplement unavailable. Reconnect to try again.')}
 };
 function welcome(){ $('layers').classList.add('closed');$('begin').hidden=false }
 $('signature').append?.(chip);
 $('begin').onclick=dismiss;
 $('skip').onclick=dismiss;
 $('goStar').onclick=()=>X.go('space',null,{host:'TRAPPIST-1',depart:true});
 // "Film a planet" films the planet already chosen, or asks which. It never opens the multi-system tour.
 const FILM_PICKS=[
  ['HD 189733','HD 189733 b','giant planet, 2.2-day orbit'],
  ['TRAPPIST-1','TRAPPIST-1 e','Earth-sized, 6.1-day orbit'],
  ['55 Cnc','55 Cnc e','super-Earth, 18-hour orbit']
 ];
 $('goMovie').onclick=()=>{
  if(isSol(pin?.host)&&pin.planet&&typeof SolSpace!=='undefined')return SolSpace.openFilm(pin.planet);
  if(pin?.planet&&!isSol(pin.host))return movie(pin.host,pin.planet);
  offer('Film which planet?',FILM_PICKS.map(([host,planet,note])=>[planet+' · '+note,()=>movie(host,planet)]))
 };
 $('goDip').onclick=()=>transit();
 if($('goTimeline'))$('goTimeline').onclick=()=>{dismiss();if(typeof Timeline!=='undefined')Timeline.show()};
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
  const own=researching?researchChoice():null;
  if(own?.host)return {ref:{catalog:'host',key:own.host},planet:own.planet,cycle:own.cycle};
  // Research with only its own pick: act on the view underneath, or the chip's target when that view names none.
  const under=viewActive();
  return researching&&!under.ref&&pin?{ref:{catalog:'host',key:pin.host},planet:pin.planet}:under
 }
 function viewActive(){
  if(cinema.active){
   const p=cinema.project(false),ref=projectStar(p);
   return {ref,cycle:p.cycle,planet:p.documentary||(p.route?Tours.featured(p,Math.min(p.route.length-1,Math.floor(p.playhead*p.route.length)))?.name:p.subject)}
  }
  const ref=StarLink.source(),a=observatory.active?observatory.snapshot():{};
  return {ref,cycle:a.cycle,planet:a.kind==='systems'&&a.body!==a.host?a.body:window.SpaceFlight?.planet?.name||null}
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
  // Coming from the Research notice for Sol. From Sol in Systems or Space, sol-space.js answers this tab first.
  const sol=viewTarget();
  if(researching&&isSol(sol?.host)&&typeof SolSpace!=='undefined'){
   const name=sol.planet&&sol.planet!=='Sun'?sol.planet:sol.host,under=cinema.active;
   const saved=under?null:X.last.get('studio'),project=under?cinema.project(false):saved?.project;
   const resume=()=>{if(under){capture();leave();after()}else X.go('studio',saved)};
   if(project&&solName(project.documentary||project.subject)===name)return resume();
   if(!project)return SolSpace.openFilm(name);
   return offer('Open Studio',[['Resume '+project.name,resume],['Film '+(isSol(name)?'the Solar System':name),()=>SolSpace.openFilm(name)]])
  }
  if(researching&&cinema.active){
   const a=active(),p=cinema.project(false);
   const resume=()=>{capture();leave();after()};
   if(a.cycle==null||a.planet===p.documentary&&p.cycle===a.cycle)return resume();
   return offer('Open Studio',[['Resume '+p.name,resume],['Film '+a.planet+' · cycle '+a.cycle,()=>movie(a.ref.key,a.planet,'auto',a.cycle)]])
  }
  if(cinema.active)return;
  const saved=X.last.get('studio'),now=active(),{ref,cycle}=now,resume=()=>X.go('studio',saved);
  // A star with one catalog planet carries that planet, the same name the target chip shows.
  let planet=now.planet;
  if(!planet&&ref?.catalog==='host'){const t=viewTarget()||pin;if(t?.host===ref.key)planet=t.planet}
  if(!ref)return saved?resume():movie();
  const create=()=>ref.catalog==='host'?movie(ref.key,planet,window.SpaceFlight?.planet&&!researching?'flyby':'auto',cycle):flyby(ref);
  if(!saved)return create();
  if((cycle==null||saved.project.cycle===cycle)&&StarLink.same(ref,projectStar(saved.project))&&(!planet||planet===saved.project.documentary||planet===saved.project.subject))return resume();
  const o=await StarLink.resolve(ref);
  if(!o)return resume();
  offer('Open Studio',[
   ['Resume '+saved.project.name,resume],
   ['Film '+(planet||centerName(o))+(cycle!=null?' · cycle '+cycle:''),create]
  ])
 };
 $('researchLink').onclick=async()=>{
  if(researching||record)return;
  await X.ready().catch(()=>{});
  const sol=viewTarget();
  if(isSol(sol?.host)){
   const body=sol.planet||sol.host,open=()=>research('/explorer/research/?sol='+encodeURIComponent(body));
   const current=frame?.contentWindow?.activeTarget?.();
   if(current?.sol&&(current.planet||current.host)===body)return research();
   if(current&&!current.sol&&current.chosen!==false)return offer('Open Research',[['Continue '+(current.planet||current.host),()=>research()],['Solar System: '+body,open]]);
   return open()
  }
  const {ref,planet,cycle}=active();
  const h=ref?.catalog==='host'?hostData.find(h=>h.name===ref.key):ref?.catalog==='gaia'?hostLookup.get(ref.key):null;
  if(!h)return research();
  // A Sol notice holds no measurements: an exoplanet target replaces it without asking.
  const shown=frame?.contentWindow?.activeTarget?.();
  if(shown&&!shown.sol&&shown.host===h.name&&(!planet||shown.planet===planet)&&(cycle==null||shown.cycle===cycle))return research();
  const current=shown?.sol||shown?.chosen===false?null:shown;
  if(cycle!=null&&planet){
   const open=()=>target(planet,'&cycle='+cycle+'&tab=light&archive=1');
   if(current)return offer('Open Research',[['Continue '+(current.planet||current.host),()=>research()],['Analyze '+planet+' · cycle '+cycle,open]]);
   return open()
  }
  // Prefer planets with timed observations. Other catalog planets open
  // the existing practice simulator with its estimated-depth notice.
  const targets=await get('explorer/research/targets.json').catch(()=>null);
  const n=h.planets.includes(planet)?planet:targets?.records.find(r=>r[1]===h.name&&h.planets.includes(r[0]))?.[0]||h.planets[0];
  if(!n||researching)return research();
  if(current&&current.planet!==n){
   offer('Open Research',[
    ['Continue '+(current.planet||current.host),()=>research()],
    ['Observe '+n,()=>target(n)]
   ])
  }else target(n,picks(h,planet))
 };
 $('xBack').onclick=back;$('obClose').onclick=back;$('csExit').onclick=back;
 $('filmObject').onclick=()=>{const a=X.snapshot();movie(a.host,a.host===a.body?null:a.body,a.view===3?'auto':'flyby',a.cycle)};
 function planetName(){const a=X.snapshot();return a.host!==a.body?a.body:hostData.find(h=>h.name===a.host)?.planets[0]}
 function ownPick(){const a=X.snapshot();return a.host===a.body?picks(hostData.find(h=>h.name===a.host),null):''}
 $('researchObject').onclick=()=>{const p=planetName();if(p){const n=X.snapshot().cycle;target(p,(n==null?'':'&cycle='+n+'&tab=light&archive=1')+ownPick())}};
 $('practiceLink').onclick=()=>{const p=planetName();if(p)target(p,'&tab=simulator'+ownPick())};
 $('toVisit').onclick=e=>{e.preventDefault();research($('toVisit').getAttribute('href'))};
 $('openStudio').onclick=$('studioTab').onclick;
 $('deskHelp').onclick=()=>{
  put('helpName',researching?'Research':cinema.active?'Studio':'Explore');
  put('tips',researching?'Plan a night with your telescope and site. Practice runs a simulation. Analyze compares measured light with a model. Log keeps sessions and campaigns on this device.':cinema.active?'Tap the system name above a tour to jump between stops or show that star in Space. Use Edit to add stops, switch off planet close-ups or change orbits, trails and labels. Use Preview for playback, Save project to keep an editable copy and Export to render.':'Search by name or reopen a recent view. Back and Forward retrace flights and returns to the Sun. Space shows nearby stars in 3D. Earth simulates a local sky. Systems shows orbits and transits. In Space, choose a constellation to see its depth or mark stars to measure their separation. Zoom in on a planet host to enter its system. Tap a planet to follow it, or choose Fly through to visit each world. Switching workspaces keeps your place.');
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
  capture();index=ev.state.gx;arrows();
  const prior=entry(index);
  if(prior)restore(prior);else note('This earlier view is no longer available.')
 });
 if(!history.state?.visit)history.replaceState({gx:index,visit},'',location.href);
 const restart=history.state?.gx>=0&&performance.getEntriesByType('navigation')[0]?.type==='reload';
 const saved=entry(index);
 const api={paint,before,after,research,back,move,recent,movie,flyby,constellation,target,sessions,system,offer,get researching(){return researching},get index(){return index}};
 queueMicrotask(()=>{
  // A reload restores the saved view in full, unless the address names a different target.
  const direct=['journey','studio','director','system','space','target'].includes(route.kind);
  // The open spectrum viewer adds its own keys to the address; they do not name a different view.
  let address=location.search;const q=new URLSearchParams(address);
  if(q.has('spectrum')){q.delete('spectrum');q.delete('spectrumSet');address=q.size?'?'+q:''}
  const same=saved&&U.href(saved)===address;
  if(restart&&saved&&(!direct||same))restore(saved);
  else switch(route.kind){
   case 'director':
    U.hold(Tours.ready().then(()=>{
     const draft=X.last.get('studio');
     if(draft&&!Journeys.protect(draft))return note('Save the current film before opening this project.');
     const project=FlightDirector.showcase(route.vertical);
     return X.go('studio',{kind:'studio',tier,project,title:project.name},null,false)
    }).catch(()=>note('Reconnect to load the featured systems.')));break;
   case 'flyby':case 'tour':
    if(route.kind==='tour'&&route.tour==='worlds'){U.hold(movie().catch(()=>note('Unable to load the film catalog.')));break}
    U.hold((async()=>{
     const map=await Tours.ready();
     if(route.kind==='flyby'){
      const hit=U.resolve([...map.values()],route.name);
      if(hit)return movie(hit.host.name,hit.planet,'flyby');
      return note('No matching star or planet in the local catalog.')
     }
     const draft=X.last.get('studio');
     if(draft&&!Journeys.protect(draft))return note('Save your current project first.');
     await X.go('studio',null,{tour:Tours.extremes})
    })().catch(()=>note('Reconnect to load the planet catalog.')));break;
   case 'system':
    // One resolver for every spelling: kap And, kappa-and and KAP AND are the same star.
    U.hold(X.ready().then(async list=>{
     const hit=U.resolve(list,route.name);
     if(!hit)return U.missing('system',route.name);
     const planet=hit.planet||(route.body?hit.host.sol?solTarget(route.body).planet:hit.host.planets.find(p=>U.norm(p)===U.norm(route.body)):null),name=planet||hit.host.name;
     // Saved as a new entry, as before: Back returns to the sky the link opened over.
     await X.go('systems',null,{host:name,link:U.link(route,name)});
     if(route.view>0&&route.view<3&&X.top()==='systems')$(['sysOrbit','sysScale','sysCompare'][route.view]).click()
    }).catch(()=>note('Unable to load system.')));break;
   case 'target':
    // The Space page finishes its own start-up first, or it clears the selection again.
    U.hold(X.ready().catch(()=>{}).then(()=>new Promise(r=>requestAnimationFrame(()=>setTimeout(r,0)))).then(()=>X.go('space',null,{target:route.ref},false)));break;
   case 'constellation':
    U.hold((async()=>{
     await X.go('space',null,{pattern:true},false);
     if(!X.busy&&X.top()==='space'){await Asterisms.show(route.name);capture()}
    })().catch(()=>note('Choose a pattern under Constellations.')));break;
   case 'star':
    U.hold((async()=>{
     const name=route.name.toLowerCase();
     await visibility.loadBright();
     const h=visibility.bright?.find(h=>h.name.toLowerCase()===name);
     if(!h){note('No matching star with a catalog distance. Try Search.');return}
     if(index===0&&!X.busy&&!researching)await X.go('space',null,{target:{catalog:'hyg',key:h.h}},false)
    })().catch(()=>note('Unable to load the bright-star catalog.')));break;
   case 'locate':
    U.hold(X.go('earth',null,{locate:route.name},false));break;
   case 'research':research('/explorer/research/'+route.path,false);break;
   case 'scene':{
    const k=route.scene;
    if(k==='research')research('',false);else if(X.last.has(k))restore(X.last.get(k));else if(['earth','space','systems','discover','studio'].includes(k))X.go(k,null,null,false)
    break}
   case 'none':if(!location.hash&&!location.search){if(!window.FirstVisit?.offer(welcome)&&!read('seen',false))welcome();capture()}
  }
  paint()
 });
 return api
})();
