// The studio owns the existing two canvases only while open. It deliberately
// shares the catalog and GPU buffers with Explore, even during full-frame export.
cinema=(()=>{
 const getEl=id=>$('cs'+id),write=(id,v)=>put('cs'+id,String(v)),press=(id,v)=>on('cs'+id,v);
 const bind=(id,fn)=>getEl(id).onclick=fn;
 const sound=typeof StudioSound!=='undefined'?StudioSound:null;
 const director=typeof FlightDirector!=='undefined'?FlightDirector:null;
 const root=$('studio'),stage=getEl('Stage'),viewport=getEl('Viewport'),desk=getEl('Layout');
 const state={active:false,playing:false,resize,tick,exit};
 const slot='gaia.explorer.cut.1',pointers=new Map(),undo=[],deep=new URLSearchParams(location.search);
 // Projects carry a schema version. Files and slots written before versions existed have none and read as version 1.
 // Version 2 always states the format, titles, duration and playhead explicitly. Newer versions pass through untouched.
 const SCHEMA=2,DURATIONS=[6,10,15,20,30,45,60];
 function migrate(p){
  if(!p||typeof p!=='object')return p;
  const v=Number.isInteger(p.version)?p.version:1;
  if(v>=SCHEMA)return p;
  const m={...p},square=!!m.square;
  m.square=square;m.portrait=!square&&!!m.portrait;m.titles=m.titles!==false;
  m.duration=DURATIONS.includes(m.duration)?m.duration:20;
  m.playhead=Number.isFinite(m.playhead)?Math.min(1,Math.max(0,m.playhead)):0;
  m.uid=typeof m.uid==='string'&&m.uid?m.uid:uid();m.version=SCHEMA;return m
 }
 const uid=()=>Math.random().toString(36).slice(2,10);
 const solFilm=f=>!!f?.sol&&typeof SolSpace!=='undefined'&&SolSpace.valid(f.sol);
 // Discovery timeline film (task 065): timeline.js paints every pixel from (project, t).
 const discFilm=f=>!!f?.disc&&typeof Timeline!=='undefined'&&Timeline.valid(f.disc);
 const persists=f=>!!f&&(f.id===-1||f.id===-3);
 // "Sky from here" shots (task 075): sky-from.js loads after this file, so it is looked up when used.
 const skyFilm=f=>!!f&&!!window.SkyFrom?.has(f);
 const storage=()=>{
  try{
   const data=JSON.parse(localStorage.getItem(slot));
   if(data?.keys?.length>=2&&data.keys.length<=60&&typeof data.name==='string'&&data.keys.every((k,i)=>
    [...Cinema.channels,'t'].every(c=>Number.isFinite(k[c]))&&k.distance>0&&k.fov>=15&&k.fov<=110&&k.t>=0&&k.t<=1&&(!i||k.t>data.keys[i-1].t)))return migrate(data)
  }catch{}
  return null
 };
 let activeLook={},lastKey=null,entrySignature='',resume=null;
 let saved=storage(),prev,film,films,origin,point,retiming=-1,free=false,changed=false,nowAt=0,last=0,sec=20,repeat=false,portrait=false,square=false,feed=false,titles=true,watch=false;
 // Set only while a loop or a share card renders: a larger source tag for small pictures, and no tag or credit line.
 let minTag=0,bare=false;
 let rendering=false,job=0,probe=0,outputUrl,wavUrl,shareFile,recipe,shownTier=-1,drawerTab=0;
 const clone=v=>JSON.parse(JSON.stringify(v));
 // Formats. 4:5 keeps portrait=true (the tall layout) and adds `feed`, stored only when set.
 const framed=p=>{if(feed&&p.portrait&&!p.square)p.feed=true;else delete p.feed;return p};
 const logical=()=>[portrait||square?720:1280,portrait?feed?900:1280:720];
 const formatName=()=>square?'1:1':portrait?feed?'4:5':'9:16':'16:9';
 const radFov=2*Math.atan(.5/.92)/rad;
 const capture=t=>Cinema.key(t,yaw/rad,pitch/rad,dist,2*Math.atan(.5/(.92*lens))/rad,bank/rad,year,base);
 function apply(k){
  yaw=k.yaw*rad;pitch=k.pitch*rad;dist=k.distance;base=[k.x,k.y,k.z];bank=k.bank*rad;
  lens=.5/(.92*Math.tan(k.fov*rad/2));year=k.year;dirty=true
 }
 const atKey=()=>film.keys.findIndex(k=>Math.abs(k.t-nowAt)<.0001);
 // Every project type (a cut, a route, a documentary, a star flyby, a director showcase) is autosaved to the
 // personal slot. A different project never overwrites an unsaved cut: the cut moves to the Library as a draft first.
 function storeCut(){
  if(!persists(film))return;
  if(saved&&saved.uid!==(film.uid??=uid())&&state.archive){
   if(!state.archive({kind:'studio',project:saved,tier,title:saved.name})){note('Save or export your last cut first. The Library is unavailable or full.');return}
  }
  film.uid??=uid();film.version=SCHEMA;
  film.duration=sec;film.portrait=portrait;film.square=square;framed(film);film.titles=titles;film.playhead=nowAt;saved=clone(film);
  try{localStorage.setItem(slot,JSON.stringify(saved))}catch{note('This browser can only keep your flight in this tab.')}
  getEl('Mine').disabled=false
 }
 // One history entry per user edit, holding the whole project: keys, looks, duration, format, sound, shots and effects.
 function snapshot(){
  if(!film)return;
  const p=clone(framed({...film,playhead:nowAt,duration:sec,portrait,square,titles})),k=JSON.stringify({...p,playhead:0});
  if(undo.length&&undo.at(-1).k===k)return;
  undo.push({p,k});if(undo.length>40)undo.shift();
  getEl('Undo').disabled=false
 }
 function own(){
  if(film.id!==-1){
   film=clone(film);film.id=-1;film.caption=film.documentary?film.caption:'';film.info='Personal sequence';film.name+=' · Cut';
   highlight()
  }
 }
 function saveKey(){
  const i=atKey();
  if(i<0&&film.keys.length>=60){note('This cut holds 60 keyframes. Delete one to add a new view.');return}
  pause();snapshot();own();
  if(i>=0)Object.assign(film.keys[i],capture(film.keys[i].t));
  else{film.keys.push(capture(nowAt));film.keys.sort((a,b)=>a.t-b.t)}
  changed=false;storeCut();pins();sync();dirty=true
 }
 function commit(){if(changed)saveKey()}
 function highlight(){
  renderList();
  all('#csFilms button').forEach((b,i)=>{b.classList.toggle('active',film.id===i);b.setAttribute('aria-pressed',String(film.id===i))});
  press('Mine',persists(film)&&saved?.uid===film.uid);getEl('Mine').disabled=!saved;
  getEl('AnnotationBox').hidden=getEl('Details').hidden=!film.documentary;
  getEl('Annotation').value=film.annotation||'';
  if(film.documentary)getEl('Subject').value=film.documentary;
  // A carried target (planet or star) names the Planet film and makes it primary; generic tours stay under Guided.
  const carried=film.documentary||film.subject||'',lib=getEl('Library'),story=getEl('Story');
  if(carried&&!film.documentary&&getEl('Subject').value!==carried)getEl('Subject').value=carried;
  story.textContent=carried?'Film '+carried:'Film a planet';
  lib.classList.toggle('has-target',!!carried);
  const more=$('moreFilms');if(more&&more.carried!==!!carried){more.carried=!!carried;more.open=!carried}
  getEl('VisitActions').hidden=film.cycle==null;
  const sol=solFilm(film);getEl('SolBox').hidden=!sol;
  if(sol)getEl('SolDate').value=new Date(film.sol.at).toISOString().slice(0,16);
  write('FilmStatus',discFilm(film)?'Discovery records from the NASA Exoplanet Archive, year by year. Colours and glows are illustration.':sol&&skyFilm(film)?'The sky from '+film.sol.sky.world+' on the film date: derived directions and sizes. Ground, glare and colours are illustration.':sol?'Real positions for the film date, measured sizes and poles, spacecraft maps where they exist. The film flies its own camera.':film.documentary?film.cycle==null?'Modeled transit · '+film.documentary:
    'TESS cycle '+film.cycle+' · Archived flux and default transit model.':'Fly to a star, follow its orbits and watch the planet cross.');
  updateVisits(film.cycle);
  getEl('Title').value=film.name;write('Name',film.name)
 }
 // Each key stores only the properties the director explicitly changed.
 // Camera edits and unrelated changes further down the track remain independent.
 function needsHosts(){return film.hosts||film.keys.some(k=>k.look?.hosts)}
 function lookSettings(t,force=false){
  let i=0;
  while(i+1<film.keys.length&&film.keys[i+1].t<=t+1e-8)i++;
  if(!force&&lastKey===film.keys[i])return;
  lastKey=film.keys[i];
  const g={population:film.population||0,box:film.box||[-500,4300,-6,18],color:film.color,light:film.light,size:film.size,hosts:film.hosts,solo:film.solo||false,
   radius:film.radius||100,minimum:film.minimum||1,field:film.field??1,trails:film.trails,
   history:film.history||100000,opacity:film.opacity??.7,titles:film.titles!==false};
  for(let j=0;j<=i;j++)Object.assign(g,film.keys[j].look);
  activeLook=g;population=g.population;hrBox=g.box;
  getEl('Population').value=population;
  starMode=g.color;starLight=g.light;starSize=g.size;hostMode=g.hosts;hostSolo=g.solo;
  fieldLight=g.field;hostMin=g.minimum;hostRadius=g.radius;
  trails=g.trails;trailYears=g.history;trailOpacity=g.opacity;titles=g.titles;
  if(hostMode)fetchHosts();updateHosts();
  getEl('Color').selectedIndex=starMode;press('Hosts',hostMode);press('Trails',trails);press('Titles',titles);
  getEl('HostBox').hidden=!hostMode;getEl('TrailBox').hidden=!trails;press('Solo',hostSolo);
  getEl('Radius').value=hostRadius;getEl('Minimum').value=hostMin;getEl('Span').value=trailYears;
  write('NowLook',['Stellar color','Temperature','Radial velocity','Distance','Intrinsic brightness'][starMode]+(hostMode?(hostSolo?' · Hosts only':' · Hosts'):'')+(trails?' · Trails':''));
  write('Legend',(hostMode?'Confirmed hosts within '+fmtN(hostRadius)+' ly. Colors indicate planet count. ':'')+(trails?'Selected trails over '+fmtN(trailYears)+' years. ':'')+(starMode===1?'Only stars with temperature estimates.':starMode===4?'Absolute G magnitude, uncorrected for dust. Gold is brighter.':''));
  dirty=true
 }
 function jump(dir){
  pause();commit();
  const k=dir>0?film.keys.find(k=>k.t>nowAt+.000099):film.keys.slice().reverse().find(k=>k.t<nowAt-.000099);
  if(k)seek(k.t)
 }
 function originalLook(){
  return {population:prev.population,box:prev.hrBox,color:prev.starMode,light:prev.starLight,size:prev.starSize,hosts:prev.hostMode,solo:prev.hostSolo,
   radius:prev.hostRadius,minimum:prev.hostMin,field:prev.fieldLight,trails:prev.trails,history:prev.trailYears,opacity:prev.trailOpacity}
 }
 function library(){
  // The endpoint is also available before the asynchronous host layer arrives.
  const trappist=hostData.find(h=>h.name==='TRAPPIST-1')?.p||[2.3762388229370117,6.4290666580200195,-10.414400100708008];
  films=Cinema.films(tiers[tier].radius,trappist);shownTier=tier
 }
 function choose(f,keepAudio=false){
  pause();film=clone(f);changed=false;
  if(f.documentary&&!Documentary.scene(f.documentary,f.cycle)){
   const project=film;
   const request=f.cycle==null?Documentary.catalog():Documentary.visit(f.documentary,f.cycle);
   request.then(()=>{
    if(project!==film)return;
    dirty=true;
    if(!Documentary.scene(f.documentary,f.cycle))note('Transit unavailable for this planet.')
   }).catch(()=>{
    if(project!==film)return;
    const msg=f.cycle==null?'Reconnect to open this film.':'TESS visit unavailable. Reconnect and reopen this film.';
    write('FilmStatus',msg);note(msg)
   })
  }
  if(film.id===-1||film.id===-3){
   square=!!film.square;portrait=!square&&!!film.portrait;feed=portrait&&!!film.feed;titles=film.titles!==false;
   getEl('Duration').value=film.duration||20;sec=+getEl('Duration').value||20
  }
  if(!keepAudio)sound?.load(film);
  if(solFilm(film)||skyFilm(film)||discFilm(film))filmReady().catch(()=>{});
  lastKey=null;highlight();pins();seek(0);resize();drawer(false);
  if(!restoring)pane(film.documentary||film.subject?'Planet':film.route||!persists(film)?'Guided':'Mine');
  if(film.id===-3&&!restoring)storeCut()
 }
 let restoring=false;
 // Undo returns to the whole previous project, never to an older stored cut, and keeps any narration in memory.
 function restore(p,t){
  restoring=true;
  try{
   sec=p.duration;getEl('Duration').value=sec;portrait=!!p.portrait&&!p.square;square=!!p.square;feed=portrait&&!!p.feed;titles=p.titles!==false;
   choose(p,true);sound?.apply?.(p.sound);seek(t);resize();pins();
   if(persists(film))storeCut();else getEl('Mine').disabled=!saved
  }finally{restoring=false}
 }
 function build(type,fromExplore=false){
  if(!protect())return;
  pause();snapshot();
  const a=fromExplore?{...prev.pose,t:0}:capture(0);
  if(type===2){
   const v=point?.v||[0,0,0];
   [a.x,a.y,a.z]=add([prev.pose.x,prev.pose.y,prev.pose.z],v,(a.year-prev.pose.year)*1.022712e-6)
  }
  const b={...a,t:1};
  if(type===0)b.yaw+=360;
  if(type===1){
   const f=look(),r=right();
   [b.x,b.y,b.z]=add(add(base,f,dist*2.2),r,dist*.36)
  }
  if(type===2){
   b.yaw+=78;b.distance=Math.max(.18,a.distance*.52);
   b.year=a.year>=900000?a.year-100000:a.year+100000;
   const v=point?.v||[0,0,0];
   [b.x,b.y,b.z]=add([a.x,a.y,a.z],v,(b.year-a.year)*1.022712e-6)
  }
  if(type===3)b.distance=Math.max(.15,a.distance*.07);
  const target=fromExplore||type===2?origin:'My flight';
  const original=originalLook();
  const cut=framed({...(fromExplore?original:activeLook),id:-1,name:target,caption:'',keys:[a,b],duration:sec,portrait,square,titles});
  choose(cut);storeCut();tab(1);note('New sequence · '+target)
 }
 function enter(index=null){
  if(state.active||record)return;
  arrive();stop();pauseMotion();pop();trackCenter();
  const c=center&&!center.free?center:null;
  origin=mode?(c?centerName(c):center?'Explore camera':'Sun'):'Sun';
  const p=c?.index!=null?starInfo(c.index):null;
  point=p?{v:[p.vx,p.vy,p.vz]}:c?.host;
  prev={population,hrBox,mode,pose:mode?capture(0):Cinema.key(0,20,15,45,radFov),base,yaw,pitch,dist,year,starMode,starLight,starSize,trails,trailYears,trailOpacity,
   hostMode,hostSolo,hostMin,hostRadius,fieldLight,center,picked,wideOrbit,orbitStart,tour,lon,lat,fov,roll,closed:$('layers').classList.contains('closed'),scroll:$('layers').scrollTop};
  if(!mode)change(1);
  clearPick();center=null;wideOrbit=false;intro=0;anim=null;gestureUntil=0;perfLast=0;
  $('modeHint').hidden=true;ui.hidden=true;state.active=true;root.hidden=false;
  // Film quality for Studio's lifetime (preview and export always draw at high); released on exit.
  if(typeof StarGL!=='undefined')StarGL.film?.(true);
  stage.append(buffer,cv);library();tab(0);setFree(false);
  write('Origin','Orbit '+origin+' using your Local 3D view. Save named projects in the Library.');
  write('Target','Track uses '+origin+' as the pivot for 100,000 years.'+(!point?.v?' This pivot stays fixed in space.':''));
  getEl('Undo').disabled=!undo.length;
  const sig=JSON.stringify([prev.mode,prev.pose,originalLook()]);
  if(index!=null)choose(films[index]||films[0]);
  else if(resume&&sig===entrySignature){choose(resume.film);seek(resume.t)}
  else if(prev.mode){
   const a=prev.pose,b={...a,t:1,yaw:a.yaw+360};
   choose({...originalLook(),id:-2,name:origin+' · Explore',caption:'',keys:[a,b]})
  }else if(saved){choose(saved);seek(saved.playhead||0)}
  else choose(films[0]);
  entrySignature=sig;getEl('Play').focus({preventScroll:true});
  document.fonts?.ready.then(()=>{dirty=true})
 }
 function exit(){
  if(!state.active)return;
  commit();storeCut();resume={film:clone(framed({...film,square,portrait,titles,duration:sec})),t:nowAt};cancelExport();pause();watching(false);pointers.clear();
  sound?.exit();root.hidden=true;state.active=false;ui.before(buffer,cv);ui.hidden=false;
  if(typeof StarGL!=='undefined')StarGL.film?.(false);
  if(solFilm(film))SolSpace.release();
  bank=0;lens=1;stillShot=false;perfLast=0;gestureUntil=0;size();
  if(!prev.mode)change(0);
  ({population,hrBox,base,yaw,pitch,dist,year,starMode,starLight,starSize,trails,trailYears,trailOpacity,hostMode,hostSolo,hostMin,hostRadius,fieldLight,center,wideOrbit,orbitStart,tour,lon,lat,fov,roll}=prev);
  if(center?.index!=null&&center.index>=starCount){center=null;base=[0,0,0];dist=157}
  updateHosts();setStyle(starMode);on('orbitAll',wideOrbit);updateClock();
  $('layers').classList.toggle('closed',prev.closed);$('layers').scrollTop=prev.scroll;
  dirty=true;prev=null;document.body.classList.remove('flying');$('launchStudio').focus({preventScroll:true})
 }
 function resize(){
  if(!state.active)return;
  const [w,h]=logical();
  const r=Math.min(viewport.clientWidth/w,viewport.clientHeight/h);
  stage.style.width=w*r+'px';stage.style.height=h*r+'px';
  if(rendering)return;
  W=w;H=h;dpr=clamp(r*devicePixelRatio,.55,1.5);
  cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);
  put('spec',sec+' s  ·  '+formatName());press('Square',square);press('Wide',!portrait&&!square);press('Tall',portrait&&!feed);press('Feed',feed);dirty=true
 }
 function drawer(show){root.classList.toggle('drawer',show);resize()}
 function tab(i){
  drawerTab=i;
  ['Flights','Camera','Look','Audio'].forEach((name,j)=>press(name,i===j));
  ['Library','Rig','Grade','Sound'].forEach((name,j)=>getEl(name).hidden=i!==j);
  getEl('Scroll').scrollTop=0
 }
 // Films panel: Planet (the carried target), Guided (flights and tours), Mine (your own sequence).
 function pane(name){
  for(const n of ['Planet','Guided','Mine']){
   const t=$('cs'+n+'Tab'),b=$('cs'+n+'Pane');
   if(t){t.classList.toggle('active',n===name);t.setAttribute?.('aria-selected',String(n===name))}
   if(b)b.hidden=n!==name
  }
  getEl('Scroll').scrollTop=0
 }
 for(const n of ['Planet','Guided','Mine'])if($('cs'+n+'Tab'))$('cs'+n+'Tab').onclick=()=>pane(n);
 function watching(yes){
  watch=yes;root.classList.toggle('watch',yes);getEl('Return').hidden=!yes;drawer(false)
 }
 // Task 026: everything loaded asynchronously that changes film pixels. Playback and export await it so a film
 // started before an asset arrives is identical to one started after:
 //  - HostParams (measured host and planet parameters: star class, Teff, λ, rotation);
 //  - the Claret (2017) limb-darkening grid (Photometry): transit curves and dimming, documentary scenes.
 // Never rejects. If a file cannot load (offline without the pack) the film uses the fallback, the same every time.
 let filmSettled=false;
 function filmReady(){
  const waits=[];
  if(typeof HostParams!=='undefined')waits.push(HostParams.settle());
  if(typeof Photometry!=='undefined'&&typeof Photometry.load==='function')waits.push(Photometry.load('/explorer/limb-darkening.json'));
  //  - Sol films: the naked-eye star catalog and one fixed map resolution per body (sol-space.js).
  if(solFilm(film))waits.push(SolSpace.filmReady(film.sol));
  //  - Sky shots: the host and planet, its measured parameters and the star sample (sky-from.js).
  if(skyFilm(film))waits.push(SkyFrom.filmReady(film));
  if(discFilm(film))waits.push(Timeline.load());
  if(!waits.length){filmSettled=true;return Promise.resolve()}
  return Promise.allSettled(waits).then(()=>{filmSettled=true})
 }
 // A pending Play or Preview waits for assets; pause() (a seek, a camera move, another film, leaving) drops it.
 let waitingPlay=0;
 function pause(){
  waitingPlay++;sound?.pause();state.playing=false;last=0;getEl('Play').innerHTML=icon('play');getEl('Play').title='Play';getEl('Play').setAttribute('aria-label','Play');dirty=true
 }
 function play(preview=false){
  if(state.playing){pause();return}
  const later=(wait,text)=>{const ticket=++waitingPlay;note(text);wait.then(()=>{if(ticket===waitingPlay&&state.active&&!rendering&&!state.playing)play(preview)})};
  if(needsHosts()&&!hostData.length)return later(hostsReady(),'Loading exoplanet hosts…');
  // Every asset that changes film pixels must be in place before the first frame so the film is the same whenever it starts.
  const waiting=()=>!filmSettled||discFilm(film)&&!Timeline.ready()||solFilm(film)&&!SolSpace.isSettled(film.sol)||skyFilm(film)&&!SkyFrom.isSettled(film);
  if(waiting()){const wait=filmReady();if(waiting())return later(wait,'Loading measured star data…')}
  commit();if(nowAt>=1)seek(0);
  sound?.play(nowAt,sec,+getEl('Speed').value);
  state.playing=true;last=0;perfLast=0;getEl('Play').innerHTML=icon('pause');
  getEl('Play').title='Pause';getEl('Play').setAttribute('aria-label','Pause');drawer(false);
  if(preview)watching(true)
 }
 // Resolves when the exoplanet host catalog arrives; stays pending if it cannot load (app.js says why).
 function hostsReady(){
  fetchHosts();
  return new Promise(done=>{const check=()=>hostData.length?done():hostLoading?setTimeout(check,100):0;check()})
 }
 function seek(t){nowAt=clamp(t,0,1);changed=false;apply(Cinema.sample(film.keys,nowAt));lookSettings(nowAt);sync()}
 function pins(){
  const row=getEl('Pins');row.replaceChildren();
  for(const [i,k] of film.keys.entries()){
   const b=document.createElement('button');b.style.left=k.t*100+'%';
   b.classList.toggle('graded',!!k.look);b.title=(film.route?(i===0?'Depart Sun':['Approach ','Orbit ','Depart '][(i-1)%3]+film.route[Math.floor((i-1)/3)]):'Key '+(i+1))+' · '+(k.t*sec).toFixed(2)+' seconds';b.setAttribute('aria-label',b.title);
   b.onclick=()=>{pause();commit();seek(k.t)};row.append(b)
  }
  getEl('Ticks').innerHTML=Array.from({length:5},(_,j)=>'<span>'+j*sec/4+'s</span>').join('')
 }
 function sync(){
  if(film.route)syncStops();
  put('spec',sec+' s  ·  '+formatName());
  if(film.route)all('#itinerary>div').forEach((b,i)=>b.classList.toggle('now',i===Math.min(film.route.length-1,Math.floor(nowAt*film.route.length))));

  write('Clock',(nowAt*sec).toFixed(2).padStart(5,'0')+' s');
  const input=getEl('Seek');input.value=Math.round(nowAt*10000);fill(input);
  getEl('Needle').style.left=nowAt*100+'%';
  const j=atKey();
  write('Key',j<0?'+ Keyframe':'Update key');getEl('Key').classList.toggle('pending',changed);
  getEl('Prev').disabled=nowAt<.0001;getEl('Next').disabled=nowAt>.9999;
  write('Index',j<0?'Between keys':'Key '+(j+1)+' / '+film.keys.length);
  write('LookTime',(j<0?'New key':('Key '+(j+1)))+' · '+(nowAt*sec).toFixed(2)+' s. Look changes save here and hold until changed again.');
  const inside=j>0&&j<film.keys.length-1;
  getEl('Remove').disabled=!inside;
  getEl('Retime').hidden=!inside||state.playing;
  if(inside){
   const slider=getEl('Time');
   slider.min=Math.floor(film.keys[j-1].t*10000)+2;
   slider.max=Math.ceil(film.keys[j+1].t*10000)-2;
   slider.disabled=+slider.max<=+slider.min;
   slider.value=Math.round(nowAt*10000);fill(slider);
   write('Seconds',(nowAt*sec).toFixed(2)+' s')
  }
  all('#csPins button').forEach((b,i)=>b.classList.toggle('active',j===i));
  const k=capture(nowAt);
  write('Readout',Math.round(k.fov)+'°  ·  '+(dist*3.26156).toLocaleString('en-US',{maximumFractionDigits:dist<3?2:1})+' ly to pivot');
  for(const knob of knobs){
   const v=knob.read(k);knob.input.value=v;fill(knob.input);knob.output.textContent=knob.format(v)
  }
 }
 let visitIndex,visitTicket=0,filmTicket=0;
 // Keep just the catalog reference in a project. The archived samples never
 // enter local storage, share URLs, or an imported project's render context.
 async function updateVisits(cycle){
  const key=++visitTicket,subject=getEl('Subject').value.trim(),select=getEl('Visit');
  getEl('VisitField').hidden=true;select.value='';
  if(typeof Documentary==='undefined'||!subject)return;
  try{
   const index=await (visitIndex??=get('explorer/research/tess.json'));
   if(key!==visitTicket)return;
   const entry=index[subject];
   if(!entry?.cycles?.length)return;
   const option=(v,label)=>{const item=document.createElement('option');item.value=v;item.textContent=label;return item};
   select.replaceChildren(option('','Model only'),...entry.cycles.map(n=>option(String(n),'TESS '+entry.sector+' · Cycle '+n)));
   select.value=entry.cycles.includes(cycle)?String(cycle):'';
   getEl('VisitField').hidden=false
  }catch{visitIndex=null}
 }
 bind('VisitExplore',()=>{
  if(film.cycle==null||rendering)return;
  pause();Desk.system(film.documentary,new URLSearchParams({system:film.documentary,transit:'1',tess:'1',cycle:film.cycle}))
 });
 bind('VisitResearch',()=>{if(film.cycle!=null&&!rendering)$('researchLink').click()});
 async function loadDocumentary(name,cycle=null){
  const token=++filmTicket,prior=film;
  // Sol, the Sun or one of our planets: a film from the real ephemeris (task 039), not a catalog transit.
  const own=cycle==null&&typeof SolSpace!=='undefined'?SolSpace.target(name):null;
  if(typeof Timeline!=='undefined'&&cycle==null&&name===Timeline.NAME){
   await Timeline.load();
   if(token!==filmTicket||prior!==film||!state.active||rendering)return;
   pause();commit();snapshot();choose(Timeline.sequence({portrait,square}));seek(film.playhead);return
  }
  if(own){
   if(!state.active||rendering)return;
   pause();commit();snapshot();choose(framed(SolSpace.sequence(own,{portrait,square})));seek(film.playhead);return
  }
  try{
   if(cycle==null)await Documentary.catalog();
   const a=cycle==null?Documentary.scene(name):await Documentary.visit(name,cycle);
   if(token!==filmTicket||prior!==film)return;
   if(!a)throw Error('Choose a planet with a modeled transit.');
   if(!state.active||rendering)return;
   pause();commit();snapshot();choose(framed(Documentary.sequence(a,tiers[tier].radius,portrait,square)));
   seek(.795)
  }catch(err){
   if(token!==filmTicket||prior!==film)return;
   const message=cycle!=null?'TESS visit unavailable. Check the planet and cycle or reconnect.':err.message;
   write('FilmStatus',message);note(message)
  }
 }
 bind('Details',()=>{pause();TargetInspector.open(film.documentary,null,film.cycle)});
 bind('Story',()=>{
  const cycle=getEl('Visit').value;
  if(protect())loadDocumentary(getEl('Subject').value.trim(),cycle===''?null:Number(cycle))
 });
 getEl('Annotation').onchange=()=>{
  if(!film.documentary)return;
  const value=getEl('Annotation').value.trim();snapshot();own();film.annotation=value;storeCut();dirty=true
 };
 getEl('Subject').oninput=async()=>{
  updateVisits(null);
  const value=getEl('Subject').value.trim().toLowerCase();
  try{
   const list=await Documentary.catalog(),matches=[];
   if(typeof SolSpace!=='undefined')for(const name of ['Solar System',...SolSpace.TOUR.map(id=>Sol.BODY[id].name),'Pluto','Moon'])if(value&&name.toLowerCase().includes(value)){
    const o=document.createElement('option');o.value=name;matches.push(o)
   }
   for(const name of list.keys()){
    if(name.toLowerCase().includes(value)&&Documentary.scene(name)){
     const o=document.createElement('option');o.value=name;matches.push(o)
    }
    if(matches.length===24)break
   }
   getEl('Subjects').replaceChildren(...matches)
  }catch{write('FilmStatus','Planet catalog unavailable.')}
 };
 // Sol's scripts load after this one: a ?film= link waits for them, so ?film=Saturn is not looked up as an exoplanet.
 const scripts=typeof SolSpace==='undefined'&&document.readyState==='loading'?new Promise(done=>document.addEventListener('DOMContentLoaded',done,{once:true})):null;
 if(deep.has('film'))requestAnimationFrame(async()=>{if(scripts)await scripts;if(!state.active)enter(0);loadDocumentary(deep.get('film'),deep.has('cycle')?(/^-?\d+$/.test(deep.get('cycle'))?Number(deep.get('cycle')):NaN):null)});
 // Provenance is part of the picture. Every preview and exported frame carries a small source tag that Titles cannot
 // hide, and the last seconds show a source card. Observed data, derived values, models and illustration stay separate.
 const SOURCES={
  gaia:['Gaia DR4 · ESA/Gaia/DPAC','Gaia mission paper doi:10.1051/0004-6361/201629272 · archive gea.esac.esa.int/archive'],
  nea:['NASA Exoplanet Archive · NExScI, Caltech/IPAC','doi:10.26133/NEA12 · Akeson et al. 2013, doi:10.1086/672273'],
  tess:['TESS photometry · NASA, archived at MAST (STScI)','MAST doi:10.17909/t9-nmc8-f686 · Ricker et al. 2015, doi:10.1117/1.JATIS.1.1.014003'],
  hyg:['HYG 4.1 · David Nash · CC BY-SA 4.0','github.com/astronexus/HYG-Database']
 };
 const CARD_SECONDS=1.6;
 function provenance(t){
  const doc=film.documentary,observed=doc&&film.cycle!=null,point=film.point;
  const hosts=!!(activeLook.hosts||needsHosts());
  if(discFilm(film))return Timeline.provenance(film,t);
  if(solFilm(film)&&skyFilm(film))return SkyFrom.provenance(film,t);
  if(solFilm(film)){const q=SolSpace.provenance(film,t);return {...q,tag:q.tag.replace('Modeled light','Illustration: light').replace('Illustrated surface','Illustration: surface')}}
  const m={tag:'',observed:[],derived:[],hypothesis:[],illustrated:[],sources:[]};
  // A possible escape is a screening of catalog values, not a detection, and no gas is drawn for it.
  const possible=p=>p&&typeof PlanetPhysics!=='undefined'&&PlanetPhysics.profile(p).mode==='possible';
  const escape=p=>'Possible atmospheric escape of '+p.name+': not detected, no gas drawn';
  if(doc){
   const scene=Documentary.scene(doc,film.cycle),tess=scene?.tess;
   m.sources=observed?['tess','nea','gaia']:['nea','gaia'];
   if(observed){
    m.observed.push('TESS flux samples'+(tess?' (sector '+tess.sector+', cycle '+tess.cycle+', '+tess.rows.length+' points)':'')+', drawn as points on the chart');
    m.derived.push('Transit curve from catalog parameters, drawn as the line');
    m.tag=t>=.505?'Measured: TESS flux (MAST) · Derived: NASA Exoplanet Archive':'Illustration · NASA Exoplanet Archive / Gaia DR4'
   }else{
    m.derived.push('Transit curve computed from catalog orbital and stellar parameters');
    m.tag='Derived transit · Illustration · NASA Exoplanet Archive / Gaia DR4'
   }
   m.illustrated.push('Sky flight, orbital view, the star’s surface and planet disks, with their sizes and colours');
   if(possible(scene?.planet))m.hypothesis.push(escape(scene.planet))
  }else if(film.route){
   m.sources=['nea','gaia'];
   m.observed.push('Catalog orbital periods and planet sizes');
   m.illustrated.push('Enlarged bodies, compressed orbits, surfaces and phases');
   if(film.fx?.Gas){
    m.illustrated.push('Colours of gas and dust where shown');
    if(typeof Tours!=='undefined')for(const p of new Set(film.route.map((_,i)=>Tours.featured(film,i))))if(possible(p))m.hypothesis.push(escape(p))
   }
   if(film.shots?.some(s=>s.clip?.frames.some(a=>a[10]&4)))m.hypothesis.push('Ring system in a recorded camera shot');
   if(film.fx?.Field===true)m.illustrated.push('Magnetic field lines: a measured ZDI dipole tilt where published, otherwise assumed');
   if(film.shots?.some(s=>s.type==='recording'))m.illustrated.push('Camera paths you recorded in Space');
   m.tag='Illustration · NASA Exoplanet Archive / Gaia DR4';
   if(skyFilm(film)){
    const sky=SkyFrom.provenance(film);
    for(const k of ['observed','derived','hypothesis','illustrated'])m[k].push(...sky[k]);
    m.sources=[...new Set([...m.sources,...sky.sources])];
    if(SkyFrom.shotAt(film,t))m.tag=sky.tag
   }
  }else if(point){
   const hyg=point.ref?.catalog==='hyg';
   m.sources=[hyg?'hyg':'gaia'];
   m.observed.push('Catalog position, distance'+(point.temp?' and temperature':''));
   m.illustrated.push('Star disk colour and size (radius enlarged)');
   m.tag='Illustration · '+(hyg?'HYG 4.1 catalog':'Gaia DR4')
  }else{
   m.sources=hosts?['gaia','nea']:['gaia'];
   m.observed.push('Star positions, parallaxes and proper motions from the catalog sample');
   if(trails||Math.abs(year)>1)m.derived.push('Positions projected with linear motion from J2017.5');
   if(starMode===2)m.derived.push('Radial velocities relative to the Sun');
   if(hosts)m.observed.push('Confirmed planet-host positions');
   m.illustrated.push('Star glow, size and colour mapping');
   m.tag='Illustration · Gaia DR4 catalog sample'+(hosts?' / NASA Exoplanet Archive':'')
  }
  return m
 }
 function wrap(c,text,max,px){
  const lines=[];let line='';
  for(const word of text.split(' ')){
   const next=line?line+' '+word:word;
   if(line&&(c.measureText(next)?.width??next.length*px*.55)>max){lines.push(line);line=word}else line=next
  }
  if(line)lines.push(line);return lines
 }
 // The card's lines at one text size: [text, x, y, font, colour]. Words wrap; no string is shortened.
 function cardLines(c,w,h,m,body){
  const tall=h>w,x=tall||w===h?44:72,room=w-2*x,small=Math.max(10,body-3),lines=[];
  let y=tall?150:body*4;
  const row=(s,font,color,step)=>{c.font=font;for(const l of wrap(c,s,room,parseFloat(font.match(/([\d.]+)px/)[1]))){lines.push([l,x,y,font,color]);y+=step}};
  const regular=n=>n+'px Inter, sans-serif',bold=n=>'700 '+n+'px Inter, sans-serif';
  const title=Math.round((tall?30:36)*Math.min(1,body/17));
  row('Sources and credits',bold(title),'#f9fbff',body*2.1);
  row(film.name,bold(body),'#9cecdc',body*2);
  for(const [label,color,list] of [['Measured','#9cecdc',m.observed],['Derived','#ffdf99',m.derived],['Hypothesis','#ffb4a8',m.hypothesis||[]],['Illustration','#c9b8ff',m.illustrated]]){
   if(!list.length)continue;
   row(label.toUpperCase(),bold(body-2),color,body*1.55);
   for(const s of list)row(s,regular(body),'#e4eef8',body*1.4);
   y+=body*.5
  }
  row('CREDITS',bold(body-2),'#a2b6cc',body*1.55);
  for(const [name,detail] of [...m.sources.map(key=>SOURCES[key]),...(m.credits||[])]){
   row(name,bold(body),'#f4f9ff',body*1.4);row(detail,regular(small),'#9fb4c9',small*1.45);y+=body*.3
  }
  row('Made with Gaia Explorer · Cullen Studios',regular(small),'#8da3ba',small*1.45);
  return {lines,bottom:y}
 }
 // Largest text size (whole pixels) whose card ends inside the frame.
 function card(c,w,h,m){
  let body=h>w?19:17,fit=cardLines(c,w,h,m,body);
  while(body>10&&fit.bottom>h-12)fit=cardLines(c,w,h,m,--body);
  const room=w-2*(h>w||w===h?44:72);
  for(const [text,x,y,font,color] of fit.lines){c.font=font;c.fillStyle=color;c.fillText(text,x,y,room)}
 }
 function stamp(c,w,h,t){
  const m=provenance(t),tall=h>w;
  c.save();c.globalAlpha=1;c.textBaseline='alphabetic';c.shadowColor='#020518';c.shadowBlur=5;
  const size=Math.max(11,Math.round(w*.0098),Math.ceil(minTag));
  c.font='600 '+size+'px Inter, sans-serif';c.textAlign='right';
  // A loop's larger tag moves down, clear of the film's own headings.
  const top=tall?Math.round(w*.12):34,clear=!minTag?top:film.documentary?tall?106:126:Math.max(top,86);
  const edge=28,y=clear+(film.point?.ref?.catalog==='hyg'?24:0),width=Math.min(w-2*edge,c.measureText(m.tag)?.width??m.tag.length*size*.55);
  c.shadowBlur=0;c.fillStyle='rgba(2,6,16,.5)';c.fillRect(w-edge-width-8,y-size-3,width+16,size+9);
  c.shadowBlur=5;c.fillStyle='#d4e3f2';c.fillText(m.tag,w-edge,y,w-2*edge);
  const alpha=clamp((t-(1-CARD_SECONDS/sec))*sec/.4,0,1);
  if(alpha>0){
   c.globalAlpha=alpha*.97;c.fillStyle='#02060f';c.shadowBlur=0;c.fillRect(0,0,w,h);
   c.globalAlpha=alpha;c.shadowBlur=0;c.textAlign='left';
   card(c,w,h,m)
  }
  c.restore()
 }

 // Paint the local system before the credits.
 function overlay(t,shot){
  ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;
  const x=46,anchor=H-(portrait?180:122);
  const grad=ctx.createLinearGradient(0,H,0,H*.64);
  grad.addColorStop(0,'rgba(0,4,13,.68)');grad.addColorStop(1,'rgba(0,4,13,0)');
  if(titles||rendering){ctx.fillStyle=grad;ctx.fillRect(0,H*.64,W,H*.36)}
  ctx.textBaseline='alphabetic';ctx.textAlign='left';ctx.shadowColor='#020518';ctx.shadowBlur=6;
  const line=(s,px,py,size,color='#fff',bold=false)=>{
   ctx.font=(bold?'700 ':'')+size+'px Inter, sans-serif';ctx.fillStyle=color;ctx.fillText(s,px,py,W-2*x)
  };
  if(film.point)FlightStory.render(ctx,W,H,film.point,t,titles);
  if(film.route){
   if(shot)director.draw(ctx,W,H,shot,film,titles);
   else Tours.render(ctx,W,H,film,t,titles);
   director?.fade(ctx,W,H,film,t);ctx.globalAlpha=1;attribute(t);ctx.restore();return
  }
  if(titles){
   const fade=clamp(((film.documentary?.26:.31)-t)*12,0,1);
   if(fade>0){
    ctx.globalAlpha=fade;
    ctx.fillStyle='#9cecdc';ctx.fillRect(x,anchor-48,33,2);
    line('C U L L E N   S T U D I O S     /     G A I A',x+46,anchor-42,13,'#acf1e9',true);
    line(film.name,x,anchor+10,portrait?37:43,'#f9fbff',true);
    if(film.caption)line(film.caption,x,anchor+41,20,'#d5e1ee')
   }
   ctx.globalAlpha=film.documentary||film.point?0:clamp((t-.32)*15,0,1);
   const y=anchor+26;
   if(film.id===1&&t>.65){
    ctx.globalAlpha=clamp((t-.65)*12,0,1);
    line('TRAPPIST-1',x,y-22,28,'#e2c7ff',true);line('7 confirmed planets',x,y+9,18)
   }else if(starMode===2&&!trails){
    line('Approaching',x,y,18,'#8ccaff',true);line('Receding',x+252,y,18,'#ffa296',true);
    const bar=ctx.createLinearGradient(x+126,0,x+238,0);
    bar.addColorStop(0,'#288aff');bar.addColorStop(.5,'#dadffb');bar.addColorStop(1,'#ff492d');
    ctx.fillStyle=bar;ctx.fillRect(x+126,y-9,112,3)
   }else if(trails||Math.abs(year)>1){
    line((year>0?'+':'')+Math.round(year).toLocaleString('en-US')+' years',x,y-18,28,'#a6f2e6',true);
    line('From J2017.5   /   Linear projection',x,y+11,17)
   }else if(film.id===0||film.id===4){
    line((dist*3.26156).toLocaleString('en-US',{maximumFractionDigits:dist<4?2:0})+' light-years from the Sun',x,y,19,'#f5ebd1',true)
   }
  }
  if(film.documentary){
   const scene=Documentary.scene(film.documentary,film.cycle);
   // Documentary's tall layout needs 9:16's height. For 4:5, draw it on a 1024×1280 sheet and scale that to the frame.
   if(scene){
    const k=H>W&&H<1280?H/1280:1;
    ctx.save();ctx.scale(k,k);Documentary.render(ctx,W/k,H/k,scene,t,titles,film.annotation);ctx.restore()
   }
  }
  ctx.globalAlpha=1;attribute(t);ctx.restore()
 }
 // The source tag and catalog credit line of every film picture. A share card prints them in its own text instead.
 function attribute(t){if(!bare){stamp(ctx,W,H,t);credit(ctx,W,H)}}
 // A film carries its own "Magnetic field (model)" switch (film.fx.Field, task 034):
 // preview, playback, stills and export draw with the film's value whatever the
 // global Systems switch says; old projects have none and draw without it.
 function sceneAt(t){
  const global=typeof Activity!=='undefined'?Activity.overlay:null;
  if(global!==null)Activity.overlay=film.fx?.Field===true;
  try{
   if(discFilm(film)){
    ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;buffer.hidden=true;
    Timeline.render(ctx,W,H,film,t,titles);stamp(ctx,W,H,t);ctx.restore();dirty=false;return
   }
   // A sky shot paints every pixel itself from (project, t) too.
   if(skyFilm(film)&&SkyFrom.shotAt(film,t)){
    ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;buffer.hidden=true;
    SkyFrom.render(ctx,W,H,film,t,titles,sec,bare);
    if(film.route)director?.fade(ctx,W,H,film,t);
    ctx.globalAlpha=1;if(!bare){stamp(ctx,W,H,t);if(film.route)credit(ctx,W,H)}ctx.restore();dirty=false;return
   }
   // A Sol film paints every pixel itself from (project, t); the Gaia field and its keyframes stay out of it.
   if(solFilm(film)){
    ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;buffer.hidden=true;
    SolSpace.render(ctx,W,H,film,t,titles);if(!bare)stamp(ctx,W,H,t);ctx.restore();dirty=false;return
   }
   const shot=director?.scene(film,t,sec);
   if(shot)SpaceFlight.backdrop(shot,Tours.host(film.route[shot.i]),draw);
   else draw();
   overlay(t,shot)
  }finally{if(global!==null)Activity.overlay=global}
 }
 function paint(t){apply(Cinema.sample(film.keys,t));lookSettings(t);sceneAt(t)}
 function tick(now){
  if(rendering)return;
  try{
   if(shownTier!==tier){
    library();if(film.id>=0){film=clone(films[film.id]);if(!changed)seek(nowAt)}
   }
   if(state.playing){
    const t=nowAt+(last?(now-last)*.001*Number(getEl('Speed').value)/sec:0);last=now;
    if(t>=1&&!repeat){pause();if(watch)watching(false)}
    seek(t>=1&&repeat?t%1:t);
    if(state.playing)sound?.sync(nowAt,sec,+getEl('Speed').value)
   }
   if(dirty)sceneAt(nowAt);
   if(+getEl('Tier').value!==requested)getEl('Tier').value=requested;
   const info=tiers[requested],loadingNow=previewStars||tier!==requested;
   write('Budget',loadingNow?(loading?'Loading '+Math.floor(loaded*100/info.n)+'%':'Starter preview · select a sample to retry'):'Within '+fmtN(info.reach||info.radius)+' ly · ~'+info.mb+' MB');
   write('Status',loadingNow?'Loading stars…':sampleTitle(starCount)+(fastDraw&&(detailFraction<1||quality<1)?' · Adaptive preview':' · Full detail'));
   getEl('Output').disabled=loadingNow||!!(film.route&&!Tours.system(film.route[0]))
  }catch(e){console.warn(e);if(gl)graphicsFallback();else{exit();note('The camera was interrupted. Please reopen Studio.')}}
 }
 // Camera controls. Free-look rotates around the eye instead of the pivot.
 function manual(){
  if(watch||rendering)return;
  pause();changed=true;gestureUntil=performance.now()+135;sync();dirty=true
 }
 function setFree(v){
  free=v;press('Orbit',!free);press('Free',free);
  write('Hint',free?'Drag to look around. Pinch or use Forward to fly. Two fingers pan. WASD moves the camera.':'Drag around the pivot. Pinch to zoom. Pan with two fingers or Shift-drag.')
 }
 function travel(amount){
  if(free)base=add(base,look(),amount*dist);
  else dist=clamp(dist*Math.exp(-amount),.15,50000);
  manual()
 }
 function shift(dx,dy){
  const {r,u,scale}=proj3(),unit=dist*W/(stage.clientWidth*scale);
  base=add(add(base,r,-dx*unit),u,dy*unit)
 }
 function rotate(dx,dy){
  const eye=proj3().eye,s=3/Math.min(stage.clientWidth,stage.clientHeight);
  yaw+=dx*s;pitch=clamp(pitch+dy*s,-1.555,1.555);
  if(free)base=add(eye,look(),dist)
 }
 const span=([a,b])=>Math.max(4,Math.hypot(a[0]-b[0],a[1]-b[1]));
 stage.onpointerdown=e=>{
  if(watch){watching(false);pause();return}
  if(rendering||pointers.size>=2)return;
  if(root.classList.contains('drawer')){drawer(false);return}
  stage.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY]);pause()
 };
 stage.onpointermove=e=>{
  const last=pointers.get(e.pointerId);if(!last)return;
  const before=[...pointers.values()];
  pointers.set(e.pointerId,[e.clientX,e.clientY]);
  const x=e.clientX-last[0],y=e.clientY-last[1];
  if(pointers.size>1){shift(x/2,y/2);travel(Math.log(span([...pointers.values()])/span(before)));return}
  if(e.shiftKey||e.buttons===2)shift(x,y);else rotate(x,y);manual()
 };
 stage.oncontextmenu=e=>e.preventDefault();
 stage.onpointerup=stage.onlostpointercapture=stage.onpointercancel=e=>pointers.delete(e.pointerId);
 stage.addEventListener('wheel',e=>{e.preventDefault();if(!watch&&!rendering)travel(-clamp(e.deltaY,-130,130)*.0025)},{passive:false});
 window.addEventListener('keydown',e=>{
  if(!state.active||$('targetInspector')?.open||$('stops').open)return;
  if(e.key==='Escape'){
   if(!getEl('Shade').hidden)cancelExport();else if(watch){watching(false);pause()}
   else if(root.classList.contains('drawer'))drawer(false);else getEl('Exit').click();return
  }
  if(!getEl('Shade').hidden||e.target.matches('select,input')||e.altKey||e.metaKey||e.ctrlKey)return;
  const k=e.key.toLowerCase();
  if(k===' '&&!e.target.matches('button')){e.preventDefault();play()}
  if(watch)return;
  if(k==='['||k===']'){e.preventDefault();jump(k==='['?-1:1)}
  if(k==='w'||k==='s')travel(k==='w'?.09:-.09);
  if(k==='a'||k==='d'){shift(k==='a'?30:-30,0);manual()}
  if(k==='k')saveKey()
 });
 document.addEventListener('visibilitychange',()=>{
  if(!state.active||!document.hidden)return;
  if(rendering){cancelExport();note('Export stopped because the tab was hidden.')}else pause()
 });
 const knobs=[];
 function knob(group,title,min,max,step,read,format,edit){
  const label=document.createElement('label'),output=document.createElement('output'),input=document.createElement('input');
  label.textContent=title;label.append(output);input.type='range';
  Object.assign(input,{min,max,step});input.setAttribute('aria-label',title);
  getEl(group).append(label,input);knobs.push({input,output,read,format});
  input.oninput=()=>{edit(+input.value);sync()}
 }
 const deg=n=>Math.round(n)+'°',pct=n=>Math.round(n)+'%';
 knob('Lens','Field of view',15,110,1,k=>k.fov,deg,v=>{lens=.5/(.92*Math.tan(v*rad/2));manual()});
 knob('Lens','Roll',-90,90,1,k=>k.bank,deg,v=>{bank=v*rad;manual()});
 knob('Lens','Years from J2017.5',-1e6,1e6,100,k=>k.year,v=>Math.round(v).toLocaleString('en-US'),v=>{year=v;manual()});
 function grade(fields){
  pause();const i=atKey();
  if(i<0||changed)saveKey();else{snapshot();own()}
  const k=film.keys[atKey()];if(!k)return;
  k.look={...k.look,...fields};lookSettings(nowAt,true);storeCut();pins();sync()
 }
 knob('Light','Star brightness',5,200,1,()=>starLight*100,pct,v=>grade({light:v/100}));
 knob('Light','Star size',35,180,1,()=>starSize*100,pct,v=>grade({size:v/100}));
 bind('Hosts',()=>grade({hosts:!hostMode}));bind('Trails',()=>grade({trails:!trails}));
 getEl('Population').onchange=e=>grade({population:+e.target.value,box:[...hrBox]});
 getEl('Color').onchange=e=>grade({color:e.target.selectedIndex});
 bind('Titles',()=>grade({titles:!titles}));
 bind('Prev',()=>jump(-1));bind('Next',()=>jump(1));bind('Solo',()=>grade({solo:!hostSolo}));
 function choices(id,key,values,unit){
  const el=getEl(id);el.innerHTML=values.map(v=>'<option value="'+v+'">'+fmtN(v)+unit+'</option>').join('');
  el.onchange=e=>grade({[key]:+e.target.value})
 }
 choices('Radius','radius',ranges7,' ly');choices('Minimum','minimum',[1,2,3,4,5,6,7],'');
 choices('Span','history',[10000,25000,50000,100000,250000,500000,1000000],' yr');
 knob('Field','Background stars',10,200,5,()=>fieldLight*100,pct,v=>grade({field:v/100}));
 knob('TrailBox','Trail opacity',10,100,1,()=>trailOpacity*100,pct,v=>grade({opacity:v/100}));
 getEl('Title').onchange=e=>{
  const name=e.target.value.trim()||'My flight';snapshot();own();film.name=name;storeCut();highlight();dirty=true
 };
 // Miniature vector covers share the visual language of the films.
 function cover(i){
  const c=['#ffc281','#ab93ff','#82eee0','#75baff','#a3dfff'][i];
  const motifs=[
   '<g transform="rotate(-26 28 28)"><ellipse cx="28" cy="28" rx="24" ry="8"/><ellipse cx="28" cy="28" rx="17" ry="5"/></g>',
   '<circle cx="28" cy="28" r="15"/><circle cx="28" cy="28" r="22"/><circle cx="28" cy="13" r="3" fill="#ffe385"/><circle cx="46" cy="41" r="3" fill="#85ebce"/>',
   '<path d="M10 31l13 -14M15 48l26 -28M33 43l15 -16"/><circle cx="41" cy="20" r="2"/><circle cx="23" cy="17" r="1.5"/>',
   '<path stroke-width="2" d="M5 29h10l6 -12l8 23"/><path stroke-width="2" stroke="#ff805e" d="M29 40l8 -23l5 12h10"/>',
   '<circle cx="32" cy="54" r="23" fill="#091728"/><path d="M7 53A25 25 0 0 1 55 47"/>'
  ];
  return '<svg width="50" height="50" viewBox="0 0 56 56" aria-hidden="true"><defs><radialGradient id="filmGlow'+i+'"><stop stop-color="'+c+'"/><stop offset=".25" stop-color="'+c+'" stop-opacity=".4"/><stop offset="1" stop-color="'+c+'" stop-opacity="0"/></radialGradient></defs><rect width="56" height="56" rx="11" fill="#060917"/><circle cx="28" cy="28" r="28" fill="url(#filmGlow'+i+')"/><g stroke="'+c+'" fill="none" opacity=".85">'+motifs[i]+'</g><path fill="white" d="M10 10h1v1h-1zM41 12h1v1h-1zM14 37h1v1h-1zM33 6h1v1h-1zM47 23h1v1h-1z"/><circle cx="28" cy="28" r="'+(i<2?3:1.5)+'" fill="white"/></svg>'
 }
 Cinema.films(326,[0,0,0]).forEach((f,i)=>{
  const b=document.createElement('button');
  b.innerHTML=cover(i)+'<span><b>'+f.name+'</b><em>'+f.info+'</em></span>';
  b.onclick=()=>{if(protect()){snapshot();choose(films[i])}};getEl('Films').append(b)
 });
 getEl('Tier').innerHTML=tiers.map((t,i)=>'<option value="'+i+'">'+sampleTitle(t.n)+' · '+t.mb+' MB</option>').join('');
 getEl('Tier').onchange=e=>{pause();requestTier(+e.target.value)};
 $('launchStudio').onclick=$('openStudio').onclick=()=>enter();
 bind('Exit',exit);bind('Drawer',()=>drawer(!root.classList.contains('drawer')));
 bind('Watch',()=>{pause();if(film.sol||film.route||film.point||film.documentary||nowAt>=1)seek(0);play(true)});
 bind('Return',()=>{watching(false);pause()});bind('Play',()=>play());
 bind('Loop',()=>{repeat=!repeat;press('Loop',repeat)});
 for(const format of ['Wide','Tall','Feed','Square'])bind(format,()=>{
  const tall=format==='Tall'||format==='Feed';
  if(rendering||portrait===tall&&square===(format==='Square')&&feed===(format==='Feed'))return;
  snapshot();portrait=tall;square=format==='Square';feed=format==='Feed';resize();storeCut()
 });
 bind('Orbit',()=>setFree(false));bind('Free',()=>setFree(true));
 bind('Back',()=>travel(-.24));bind('Fwd',()=>travel(.24));
 bind('From',()=>build(0,true));bind('Build',()=>build(getEl('Move').selectedIndex));
 bind('Mine',()=>{if(saved){snapshot();choose(saved);seek(saved.playhead||0)}});
 bind('Key',()=>{saveKey();note('Keyframe saved · '+(nowAt*sec).toFixed(2)+' s')});
 getEl('Time').oninput=e=>{
  const t=+e.target.value/10000;
  if(retiming<0){
   commit();retiming=atKey();
   if(retiming<=0||retiming>=film.keys.length-1){retiming=-1;return}
   snapshot();own()
  }
  film.keys[retiming].t=t;seek(t);pins();storeCut()
 };
 getEl('Time').onchange=getEl('Time').onblur=()=>{retiming=-1};
 bind('Remove',()=>{
  const i=atKey();if(i<=0||i>=film.keys.length-1)return;
  pause();snapshot();own();film.keys.splice(i,1);storeCut();pins();seek(nowAt)
 });
 bind('Undo',()=>{
  if(!undo.length||rendering)return;
  pause();const t=nowAt,{p}=undo.pop();getEl('Undo').disabled=!undo.length;
  restore(p,t);note('Undid the last edit')
 });
 ['Flights','Camera','Look','Audio'].forEach((id,i)=>bind(id,()=>tab(i)));
 sound?.mount({pause,play,seek,duration:()=>sec,change:v=>{
  if(!film)return;
  snapshot();film.sound=v;storeCut()
 }});
 getEl('Duration').onchange=e=>{
  if(rendering||+e.target.value===sec)return;
  snapshot();sec=+e.target.value;sound?.refresh();pins();sync();storeCut()
 };
 getEl('Seek').oninput=e=>{const t=e.target.value/10000;pause();commit();seek(t)};
 if(window.ResizeObserver)new ResizeObserver(resize).observe(viewport);
 // Offline export samples the same eased path at fixed times. Display refresh,
 // animation slowdown and the preview speed selector never drive the encoder.
 const modal=getEl('Shade'),video=getEl('Video');
 function section(name){
  for(const id of ['Setup','Busy','Result'])getEl(id).hidden=id!==name;
  write('ExportTitle',name==='Setup'?'Export film':name==='Busy'?'Rendering':'Film ready')
 }
 function dispose(){
  if(outputUrl){video.pause();video.removeAttribute('src');video.load();URL.revokeObjectURL(outputUrl)}
  getEl('Download').removeAttribute('href');getEl('Picture').removeAttribute('src');outputUrl=null;shareFile=null;
  if(wavUrl){URL.revokeObjectURL(wavUrl);wavUrl=null}
  getEl('Wav').hidden=true;getEl('Wav').removeAttribute('href')
 }
 function cancelExport(){
  probe++;job++;rendering=false;stillShot=false;minTag=0;bare=false;lastKey=null;modal.hidden=true;desk.inert=false;
  root.querySelector('.cs-top').inert=false;dispose();resize();seek(nowAt);
  if(state.active)getEl('Output').focus({preventScroll:true})
 }
 function progress(i,n){
  getEl('Progress').value=i/n;
  write('Percent',Math.floor(i/n*100)+'%  ·  '+i+' of '+n+(recipe.encoder?' frames':' seconds'))
 }
 // 4K (task 071). Working memory is computed from the picture size, never read from the device: the 2D canvas and
 // the GPU canvas at 4 B/px each, and up to five queued video frames at 1.5 B/px. It must fit in what task 044's
 // budget (SolMaps) has free, and the finished film, held in memory, in three quarters of that budget. Chosen
 // limits, not measured ceilings.
 const MiB=1048576,UHD_BYTES=15.5,mb=n=>Math.ceil(n/MiB);
 function uhdBlocker(width,height,bitrate,seconds){
  const memory=typeof navigator!=='undefined'?navigator.deviceMemory:undefined;
  if(memory<=4)return 'This device reports '+memory+' GB of memory.';
  const budget=typeof SolMaps!=='undefined'&&SolMaps.budget?SolMaps.budget():{limit:192*MiB,used:0};
  const working=width*height*UHD_BYTES,free=Math.max(0,budget.limit-budget.used),file=bitrate*seconds/8;
  if(working>free)return '4K needs about '+mb(working)+' MB of working memory and '+Math.floor(free/MiB)+' MB of the app’s '+mb(budget.limit)+' MB budget is free.';
  if(file>budget.limit*.75)return 'A '+seconds+' s 4K film would hold about '+mb(file)+' MB in memory. Choose a shorter duration for 4K.';
  return ''
 }
 // H.264 level 4.0 ends at 1080p; 4K needs level 5.1 or 5.2.
 async function findEncoder(width,height,bitrate,fps,uhd){
  for(const codec of uhd?['avc1.640033','avc1.4d0033','avc1.420033','avc1.640034']:['avc1.420028','avc1.4d0028','avc1.640028']){
   const encoder={codec,width,height,bitrate,framerate:fps,latencyMode:'realtime',avc:{format:'avc'}};
   try{if((await VideoEncoder.isConfigSupported(encoder)).supported)return encoder}catch{}
  }
  return null
 }
 // Video is always rendered offline when the browser can encode H.264, so a film exports the same frames every time.
 // The soundtrack is a pure function of the project (sound.mix). With AAC it is muxed into the MP4. Without AAC
 // (no AudioEncoder, as on Safari before 26) the MP4 stays silent and the same mix is offered as a WAV. Wall-clock
 // live recording never replaces offline rendering silently; it is a separate button that says it is not repeatable.
 async function prepare(){
  const id=++probe,fps=+getEl('Rate').value;
  let r=+getEl('Pixels').value,notice='',encoder=null;
  const sizes=()=>({width:W*r,height:H*r,bitrate:(r===1?18000000:r===3?40000000:30000000)*(sec>30?.75:1)});
  // 4K falls back to 1080p, and says why.
  const fallBack=why=>{r=1.5;getEl('Pixels').value='1.5';notice='4K is not available here, so this exports at 1080p. '+why+' '};
  if(r===3){const s=sizes(),why=uhdBlocker(s.width,s.height,s.bitrate,sec);if(why)fallBack(why)}
  const wanted=!!sound?.enabled()&&getEl('Mix').checked;
  getEl('Render').disabled=true;getEl('Live').hidden=true;write('Support','Checking video formats…');
  if(r===3&&window.VideoEncoder&&window.VideoFrame){
   const s=sizes();encoder=await findEncoder(s.width,s.height,s.bitrate,fps,true);
   if(id!==probe)return;
   if(!encoder)fallBack('This browser cannot encode H.264 at 4K.')
  }else if(r===3)fallBack('This browser cannot encode video offline.');
  const {width,height,bitrate}=sizes();
  recipe={width,height,bitrate,fps,r,seconds:sec,audio:wanted,mux:false,wav:false,notice};
  write('Summary',film.name+' · '+width+' × '+height+' · '+sec+' s · '+sampleTitle(starCount)+' sample');
  const aac=wanted&&await StudioMux.canEncode();
  if(id!==probe)return;
  const types=window.MediaRecorder&&cv.captureStream?(wanted?['video/mp4','video/webm;codecs=vp9,opus','video/webm']:['video/mp4','video/webm;codecs=vp9','video/webm']).filter(s=>MediaRecorder.isTypeSupported(s)):[];
  const type=types[0];
  if(window.VideoEncoder&&window.VideoFrame){
   encoder??=await findEncoder(width,height,bitrate,fps,false);
   if(id!==probe)return;
   if(encoder){
    recipe.encoder=encoder;recipe.mux=aac;recipe.wav=wanted&&!aac;
    write('Support',notice+fps*sec+' frames · H.264 · '+(aac?'with AAC soundtrack.':recipe.wav?
     'silent MP4. This browser cannot encode AAC audio, so your soundtrack saves as a separate WAV of the same length. The video frames are identical on every export.':'without sound.')+' Each frame renders at full detail.');
    write('Render',recipe.wav?'Render MP4 + WAV':'Render MP4');getEl('Render').disabled=false;
    if(recipe.wav&&type){recipe.liveType=type;write('Live','Record live with sound · not repeatable');getEl('Live').hidden=false}
    return
   }
  }
  if(id!==probe)return;
  if(type){
   recipe.type=type;write('Render','Record live · '+(type.includes('mp4')?'MP4':'WebM'));getEl('Render').disabled=false;
   write('Support',notice+(wanted?'This browser cannot render offline, so Studio records live with audio. ':'This browser cannot render offline, so Studio records live. ')+'The frame count varies between runs. Slow frames can cause stutter. Try a smaller star sample.')
  }else{write('Render','Video unavailable');write('Support',notice+(wanted?'Clear Include soundtrack to try silent video. Download the WAV mix under Sound.':'This browser can save a still frame. Try a browser with H.264 encoding.'))}
 }
 async function live(cfg,check,audio){
  const stream=cv.captureStream(cfg.fps),parts=[];
  let rec,failed;
  try{
   if(audio)stream.addTrack(audio.track);
   rec=new MediaRecorder(stream,{mimeType:cfg.type,videoBitsPerSecond:cfg.bitrate});
   const done=new Promise(resolve=>{rec.onstop=resolve;rec.onerror=()=>{failed=true;resolve()}});
   rec.ondataavailable=e=>{if(e.data.size)parts.push(e.data)};
   paint(0);rec.start();audio?.start();const start=performance.now();
   for(;;){
    check();if(failed)throw Error('Recording stopped');
    const elapsed=(performance.now()-start)/1000;
    paint(Math.min(1,elapsed/sec));progress(Math.min(sec,Math.floor(elapsed)),sec);
    if(elapsed>=sec)break;
    await new Promise(resolve=>requestAnimationFrame(resolve))
   }
   rec.stop();await done;check();
   if(!parts.length||failed)throw Error('Recording failed');
   return new Blob(parts,{type:cfg.type.split(';')[0]})
  }finally{
   if(rec?.state==='recording')rec.stop();
   stream.getTracks().forEach(t=>t.stop())
  }
 }
 // A film (video), or a loop or card (`picture`: {width, height, kind, note}).
 function ready(blob,wav=null,picture=null){
  section('Result');outputUrl=URL.createObjectURL(blob);
  const ext=picture?blob.type.split('/')[1]:blob.type.includes('mp4')?'mp4':'webm',{width,height}=picture||recipe;
  const name='Gaia-'+film.name.replace(/[^a-z0-9]+/gi,'-')+(picture?'-'+picture.kind:'')+'-'+width+'x'+height+'.'+ext;
  const image=getEl('Picture');video.hidden=!!picture;image.hidden=!picture;
  if(picture){image.src=outputUrl;image.alt=(picture.kind==='card'?'Share card for ':'Short loop of ')+film.name;write('ExportTitle',picture.kind==='card'?'Share card ready':'Loop ready')}
  else video.src=outputUrl;
  write('Size',ext.toUpperCase()+' · '+width+' × '+height+' · '+(blob.size/1e6).toFixed(1)+' MB'+(picture?' · '+picture.note:'')+(wav?' · Silent video. Your soundtrack is the WAV below, the same length. Add it in any video editor.':''));
  if(wav){
   wavUrl=URL.createObjectURL(wav);const w=getEl('Wav');
   w.href=wavUrl;w.download=name.replace(/\.\w+$/,'')+'-soundtrack.wav';w.hidden=false
  }
  const a=getEl('Download');a.href=outputUrl;a.download=name;a.removeAttribute('target');
  getEl('Share').hidden=true;
  if(navigator.share&&navigator.canShare){
   try{shareFile=new File([blob],name,{type:blob.type});getEl('Share').hidden=!navigator.canShare({files:[shareFile]})}catch{}
  }
 }
 async function render(still=false,recording=false){
  if(rendering)return;
  const id=++job;
  const check=()=>{if(id!==job||!state.active)throw Error('Cancelled')};
  const cfg=recording?{...recipe,encoder:null,wav:false,mux:false,type:recipe.liveType}:recipe;let audio,stage='video';
  rendering=true;stillShot=true;section('Busy');write('Error','');write('Percent','Preparing the camera…');getEl('Progress').value=0;
  try{
   await filmReady();check();
   if(!still&&cfg.audio&&!cfg.encoder){stage='audio';audio=await sound.stream(sec);stage='video';check()}
   await document.fonts?.ready;check();
   dpr=cfg.r;cv.width=cfg.width;cv.height=cfg.height;
   if(!still&&cfg.r===3&&!holds(cfg.width,cfg.height))throw Error('This browser did not provide a 4K canvas.');
   if(still){
    paint(nowAt);const b=await new Promise(resolve=>cv.toBlob(resolve,'image/png'));check();
    if(!b)throw Error('Empty frame');save(b,'png');section('Setup')
   }else{
    let blob=cfg.encoder?await Cinema.encode(cfg,cv,paint,check,progress):await live(cfg,check,audio);
    if(cfg.mux){stage='soundtrack';check();write('Percent','Adding soundtrack…');blob=await StudioMux.add(blob,sound.mix(sec),check)}
    stage='file';check();ready(blob,cfg.wav?sound.wavBlob(sec):null)
   }
  }catch(e){
   if(id===job){
    console.warn(e);section('Setup');
    if(cfg.r===3&&stage!=='soundtrack'){getEl('Pixels').value='1.5';write('Error','The 4K export stopped, likely for lack of memory. 1080p is selected now.');prepare()}
    else write('Error',(cfg.mux?'Soundtrack step failed. Clear Include soundtrack for silent video and save the WAV under Sound.':'Export interrupted at the '+stage+' step. Try 720p or a smaller sample.'))
   }
  }finally{
   audio?.stop();if(id===job){rendering=false;stillShot=false;resize();seek(nowAt)}
  }
 }
 // Did the browser really give a canvas of this size? A refused one stays blank.
 function holds(width,height){
  if(cv.width!==width||cv.height!==height)return false;
  ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#fff';ctx.fillRect(width-1,height-1,1,1);
  const pixel=ctx.getImageData?.(width-1,height-1,1,1)?.data;ctx.restore();
  return !pixel||pixel[3]>0
 }
 // Short loop and share card (task 071). Both are pure functions of the project and the playhead, like the video.
 // They wait for the same assets, draw through the same paint(), and release the canvas the same way.
 async function picture(kind,draw){
  if(rendering)return;
  const id=++job,check=()=>{if(id!==job||!state.active)throw Error('Cancelled')};
  const at=nowAt;
  rendering=true;stillShot=true;section('Busy');write('Error','');write('Percent','Preparing the camera…');getEl('Progress').value=0;
  try{
   await filmReady();check();await document.fonts?.ready;check();
   const out=await draw(at,check);check();
   ready(out.blob,null,{kind,...out})
  }catch(e){
   if(id===job){console.warn(e);section('Setup');write('Error','The '+(kind==='card'?'share card':'loop')+' could not be made. Try a smaller star sample.')}
  }finally{
   if(id===job){rendering=false;stillShot=false;minTag=0;bare=false;lastKey=null;resize();seek(at)}
  }
 }
 // GIF: 12.5 frames a second (8/100 s each) from the playhead, ending before the closing source card. Every frame
 // carries the source tag, enlarged to stay readable at this size.
 const GIF={fps:12.5,delay:8,width:{'16:9':640,'9:16':405,'4:5':432,'1:1':480}};
 function loop(){
  return picture('loop',async(at,check)=>{
   const length=Math.min(+getEl('GifSec').value||4,sec),count=Math.round(length*GIF.fps);
   const start=clamp(Math.min(at,1-(CARD_SECONDS+length)/sec),0,1);
   const width=GIF.width[formatName()],height=Math.round(H*width/W),frames=[];
   dpr=width/W;cv.width=width;cv.height=height;minTag=10/dpr;
   for(let i=0;i<count;i++){
    check();paint(Math.min(1,start+i/GIF.fps/sec));
    frames.push(ctx.getImageData(0,0,width,height).data);
    getEl('Progress').value=i/count/2;write('Percent','Drawing frame '+(i+1)+' of '+count);
    await new Promise(resolve=>setTimeout(resolve,0))
   }
   const blob=await StudioGif.encode({width,height,frames,delay:GIF.delay},check,(n,total)=>{
    getEl('Progress').value=.5+n/total/2;write('Percent','Packing frame '+n+' of '+total)
   });
   return {blob,width,height,note:length+' s loop from '+(start*sec).toFixed(1)+' s · 256 colours · no sound'}
  })
 }
 // Share card: the current frame without its titles and tags, beside facts that each carry an evidence label.
 function shareCard(){
  return picture('card',async(at,check)=>{
   const width=W*1.5,height=H*1.5;
   dpr=1.5;cv.width=width;cv.height=height;bare=true;
   apply(Cinema.sample(film.keys,at));lookSettings(at,true);const shown=titles;titles=false;
   // A transit film writes "Illustration: star surface" beside the disk, which a crop can cut in half: the card's
   // caption says it instead.
   const surface='Illustration: star surface',write=ctx.fillText;
   if(film.documentary)ctx.fillText=function(text,...rest){if(text!==surface)write.call(this,text,...rest)};
   try{sceneAt(at)}finally{titles=shown;if(film.documentary)delete ctx.fillText}
   const frame=document.createElement('canvas');frame.width=width;frame.height=height;
   frame.getContext('2d').drawImage(cv,0,0);
   const m=provenance(at),credits=[...m.sources.map(key=>SOURCES[key]),...(m.credits||[])];
   if(typeof visibility!=='undefined'&&visibility.active&&!m.sources.includes('hyg'))credits.push(SOURCES.hyg);
   const data=ShareCard.facts(film,m,{t:at,tall:H>W,years:year,stars:starCount,eye:Math.hypot(...proj3().eye)});
   ctx.save();
   // Where each kind of film puts its subject, as its renderer lays it out; a transit film's chart is left out.
   const focus=skyFilm(film)&&SkyFrom.shotAt(film,at)?{y:.5}:film.documentary?{y:H>W?.367:W===H?.404:.364,span:.62}:{y:solFilm(film)?H>W?.42:W===H?.44:.47:film.route?.length?.425:.5};
   ShareCard.render(ctx,width,height,{frame,data,credits,focus,caption:(film.documentary?surface+' · film':'Film')+' frame at '+(at*sec).toFixed(1)+' s'+(film.documentary?'':' · illustration and models')});
   ctx.restore();
   const blob=await new Promise(resolve=>cv.toBlob(resolve,'image/png'));check();
   if(!blob)throw Error('Empty card');
   return {blob,width,height,note:'Facts, evidence labels and credits are part of the picture.'}
  })
 }
 bind('SolTour',()=>{if(protect())loadDocumentary('Solar System')});
 getEl('SolDate').onchange=()=>{
  if(!solFilm(film)||rendering)return;
  const at=Date.parse(getEl('SolDate').value+'Z');if(!Number.isFinite(at)||Math.abs(at)>3e13)return note('Choose a valid date within 950 years of 1970.');
  pause();snapshot();own();film.sol={...film.sol,at};storeCut();dirty=true
 };
 bind('Output',()=>{
  if(film.documentary&&!Documentary.scene(film.documentary,film.cycle))return note(film.cycle!=null?'Wait for the selected TESS observation or reconnect.':'Transit unavailable. Check the planet catalog.');
  if(previewStars||requested!==tier)return note('Wait for the star sample to finish loading.');
  if(needsHosts()&&!hostData.length){fetchHosts();return note('Wait for the host catalog to load.')}
  pause();commit();drawer(false);section('Setup');write('Error','');
  getEl('MixBox').hidden=!sound?.enabled();getEl('Mix').checked=!!sound?.enabled();
  modal.hidden=false;desk.inert=true;root.querySelector('.cs-top').inert=true;getEl('Close').focus();prepare()
 });
 getEl('Mix').onchange=getEl('Pixels').onchange=getEl('Rate').onchange=prepare;
 bind('Close',cancelExport);bind('Abort',cancelExport);bind('Render',()=>render());bind('Live',()=>render(false,true));bind('Png',()=>render(true));bind('Gif',loop);bind('Card',shareCard);
 bind('Share',async()=>{try{await navigator.share({files:[shareFile]})}catch(e){if(e.name!=='AbortError')write('Error','Sharing unavailable. Use Download.')}});
 if(deep.has('studio'))requestAnimationFrame(()=>enter(clamp(parseInt(deep.get('studio'))-1||0,0,4)));
 state.project=(save=true)=>{if(save)commit();return clone(framed({...film,playhead:nowAt,duration:sec,portrait,square,titles,version:SCHEMA}))};
 state.openProject=f=>{if(!state.active)enter();snapshot();choose({...migrate(f),id:-3});seek(f.playhead||0)};
 function protect(){
  if(!film||film.id>=0||film.id===-2||!state.archive)return true;
  const ok=state.archive({kind:'studio',project:state.project(),tier,title:film.name});
  if(!ok)write('FilmStatus','Save or export this project before creating a new one.');return ok
 }
 function stopIndex(){return Math.min(film.route.length-1,Math.floor(nowAt*film.route.length))}
 function featurePanel(){
  if(!film?.route)return;
  const i=stopIndex(),m=Tours.system(film.route[i]),p=Tours.featured(film,i);
  const select=$('featureWorld'),link=$('gasSource');
  if(director&&p){
   SpaceEphemeris.prepare(m);
   const shot=film.shots?.[i],choice=shot?.type||'auto';
   getEl('Shot').value=choice;getEl('Transition').value=film.transition||'travel';
   for(const opt of getEl('Shot').options){
    opt.disabled=opt.value==='recording'?!shot?.clip:opt.value==='transit'?!SpaceEphemeris.info(p).transit:
     opt.value==='star'?!m.star.radius:opt.value==='sweep'?!p.radius:opt.value==='sky'?!window.SkyFrom?.canShot(film.route[i],p):false
   }
   getEl('ShotLabel').hidden=choice==='auto';
   getEl('ShotTitle').value=shot?.caption||'';
   select.disabled=choice==='recording'||choice==='star';
   write('ShotNote',choice==='sky'?'The sky from the featured planet, facing its star today. For another view or date, open Sky from here and tap Film.':choice==='recording'?'Replaying your Space camera. Each stop shares equal film time.':choice==='auto'?'Choose a camera shot for this stop. Record your own shots in Space under Film.':'The shot controls the close pass. Keyframes steer the journey between systems.');
  }
  select.replaceChildren();link.hidden=true;$('featureLabel').hidden=!p;
  $('featureScience').hidden=!p;
  if(p)put('featureScience','The science · '+p.name);
  if(!p){put('featureFact','');return}
  for(const body of m.plotted){
   const option=document.createElement('option');option.value=option.textContent=body.name;
   option.selected=body.name===p.name;select.append(option)
  }
  const info=PlanetPhysics.profile(p);
  put('featureFact',PlanetPhysics.caption(p,film.fx.Gas));
  const study=typeof Evidence!=='undefined'&&Evidence[p.name];
  if(study||info.source){link.href=study?.source||info.source;put('gasSource','Observations · '+p.name+' ↗');link.hidden=false}
  $('fxGas').disabled=!film.route.some((_,j)=>{
   const world=Tours.featured(film,j);return world&&PlanetPhysics.profile(world).mode
  });
  $('fxGas').title=$('fxGas').disabled?'No featured planet in this film has a gas or dust effect.':'Show gas and dust for eligible featured planets.'
 }
 function explainStop(){
  if(rendering||!film?.route)return;
  pause();
  const world=Tours.featured(film,stopIndex());
  if(world)TargetInspector.open(world.name)
 }
 $('featureScience').onclick=explainStop;
 $('stopScience').onclick=()=>{$('stops').close();explainStop()};
 for(const id of ['Reel','Showcase'])bind(id,async()=>{
  if(rendering||!protect())return;
  await Tours.ready();if(!state.active||rendering)return;
  snapshot();const featured=director.showcase(id==='Reel');choose(featured);seek(featured.playhead);tab(0)
 });
 getEl('ShotTitle').onchange=()=>{
  if(!film?.shots||rendering)return;
  pause();snapshot();film.shots[stopIndex()].caption=getEl('ShotTitle').value.slice(0,64);dirty=true;storeCut()
 };
 getEl('Shot').onchange=()=>{
  if(!film?.route||rendering)return;
  pause();commit();snapshot();const i=stopIndex();
  film.shots??=film.route.map(()=>({type:'auto'}));
  const type=getEl('Shot').value,old=film.shots[i];
  // A sky shot stores its own date and look; choosing it again keeps them.
  film.shots[i]=type==='sky'&&!window.SkyFrom.validShot({...old,type})?{...old,...SkyFrom.defaultShot(film.route[i])}:{...old,type};
  seek((i+.5)/film.route.length);featurePanel();storeCut();dirty=true
 };
 getEl('Transition').onchange=()=>{
  if(!film?.route||rendering)return;
  pause();commit();snapshot();film.transition=getEl('Transition').value;storeCut();dirty=true
 };
 $('featureWorld').onchange=()=>{
  if(!film?.route||rendering)return;
  const i=stopIndex(),id=$('featureWorld').value;
  if(!Tours.system(film.route[i]).plotted.some(p=>p.name===id))return;
  pause();commit();snapshot();film.featured??=film.route.map(()=>null);film.featured[i]=id;
  if(film.route.length===1)film.subject=id;
  const shot=film.shots?.[i],m=Tours.system(film.route[i]);
  const p=m.plotted.find(w=>w.name===id);
  if(shot&&(shot.type==='transit'&&!SpaceEphemeris.info(p).transit||shot.type==='sweep'&&!p.radius||shot.type==='sky'&&!window.SkyFrom?.canShot(film.route[i],p)))shot.type='auto';
  seek((i+.59)/film.route.length);featurePanel();storeCut();dirty=true
 };
 function syncStops(){
  const j=stopIndex(),n=film.route.length,name=film.route[j],label=(j+1)+' / '+n+' · '+name;
  if($('stopNow').textContent!==label){
   featurePanel();put('stopNow',label);$('stopNow').setAttribute('aria-label','Jump to a system. Current stop '+label);
   $('stopPrev').disabled=!j;$('stopNext').disabled=j===n-1
  }
 }
 function jumpToStop(j){
  if(rendering||!film.route||j<0||j>=film.route.length)return;
  pause();commit();seek((j+.56)/film.route.length);drawer(false)
 }
 $('stopPrev').onclick=()=>jumpToStop(stopIndex()-1);
 $('stopNext').onclick=()=>jumpToStop(stopIndex()+1);
 $('stopNow').onclick=()=>{
  if(rendering||!film.route)return;
  pause();const list=$('stopList');list.replaceChildren();
  film.route.forEach((name,j)=>{
   const b=document.createElement('button'),time=document.createElement('small');
   b.textContent=(j+1)+'  ·  '+name;
   time.textContent=(j*sec/film.route.length).toFixed(1)+' – '+((j+1)*sec/film.route.length).toFixed(1)+' s';
   b.append(time);
   if(j===stopIndex())b.setAttribute('aria-current','step');
   b.onclick=()=>{$('stops').close();jumpToStop(j)};list.append(b)
  });
  const focus=Tours.featured(film,stopIndex());
  $('stopScience').hidden=!focus;
  if(focus)put('stopScience','The science · '+focus.name);
  put('stopLocate','Show '+film.route[stopIndex()]+' in Space');
  $('stops').showModal()
 };
 $('exitStops').onclick=()=>$('stops').close();
 $('stopLocate').onclick=()=>{$('stops').close();$('filmInSpace').click()};
 function renderList(){
  $('stopNav').hidden=!film.route;$('csName').hidden=!!film.route;
  if($('filmInSpace'))$('filmInSpace').hidden=!(film.route||film.point||film.documentary);
  $('tourEditor').hidden=!film.route;
  if(!film.route)return;
  $('itinerary').replaceChildren();
  for(const [j,name] of film.route.entries()){
   const box=document.createElement('div');
   function control(text,description,fn){
    const b=document.createElement('button');b.textContent=text;b.title=description;b.setAttribute('aria-label',description);b.onclick=fn;box.append(b);return b
   }
   control(name,'Preview '+name,()=>jumpToStop(j));
   control('Up','Move '+name+' earlier',()=>{
    const r=film.route.slice(),f=film.featured?.slice();
    r.splice(j,1);r.splice(j-1,0,name);
    if(f)[f[j-1],f[j]]=[f[j],f[j-1]];
    const shots=film.shots?.slice();
    if(shots)[shots[j-1],shots[j]]=[shots[j],shots[j-1]];
    revise(r,j-1,f,shots)
   }).disabled=!j;
   control('×','Remove '+name,()=>revise(film.route.filter((_,k)=>k!==j),0,film.featured?.filter((_,k)=>k!==j),film.shots?.filter((_,k)=>k!==j))).disabled=film.route.length===1;
   $('itinerary').append(box)
  }
  $('gasSource').hidden=true;
  if(film.fx.Closeup==null)film.fx.Closeup=true;
  film.fx.Field=film.fx.Field===true;   // projects made before task 034: off
  for(const k of ['Paths','Tracks','Text','Gas','Closeup','Field'])on('fx'+k,film.fx[k]);
  put('tourNote','Catalog periods drive motion. Sizes, spacing, surfaces and phases are illustrative. Possible escape is a hypothesis. Gas and dust colours are illustration.');
  Tours.ready().then(map=>{dirty=true;
   featurePanel();if(film?.route?.some(n=>!map.has(n)))put('routeMessage','A stop is missing from the current catalog.')
  }).catch(()=>put('routeMessage','Reconnect to load planetary systems.'))
 }
 async function route(names,subject){
  await Tours.ready();if(!state.active||rendering)return;
  pause();commit();snapshot();choose(framed(Tours.create(names,portrait,square,undefined,subject)));tab(0);seek(.51/names.length)
 }
 function revise(names,j,featured,shots){
  if(rendering||!protect())return;
  snapshot();
  const cut=Tours.create(names,portrait,square,film.fx,film.subject);
  if(featured)cut.featured=featured;
  else if(film.featured)cut.featured=names.map((_,i)=>film.featured[i]||null);
  cut.name=film.name;cut.duration=sec;cut.titles=titles;
  if(shots||film.shots)cut.shots=names.map((_,i)=>(shots||film.shots)[i]||{type:'auto'});
  if(film.transition)cut.transition=film.transition;
  if(film.sound)cut.sound=film.sound;
  choose(framed(cut),true);seek((j+.51)/names.length);put('routeMessage','');if(innerWidth<851)drawer(true)
 }
 $('nextSun').oninput=async e=>{
  const map=await Tours.ready(),q=$('nextSun').value.toLowerCase().trim();$('allHosts').replaceChildren();
  for(const name of map.keys())if(name.toLowerCase().includes(q)){
   const o=document.createElement('option');o.value=name;$('allHosts').append(o);if($('allHosts').childElementCount>=24)break
  }
 };
 $('appendSun').onclick=async()=>{
  if(!film.route)return;
  if(film.route.length>=6)return put('routeMessage','Six stops maximum. Remove a stop to add another.');
  const q=$('nextSun').value.trim().toLowerCase(),h=[...(await Tours.ready()).keys()].find(n=>n.toLowerCase()===q);
  if(!h||!Tours.system(h).plotted.length)return put('routeMessage','Choose a listed star with known planetary orbits.');
  if(film.route.at(-1)===h)return put('routeMessage','This is already the last stop.');
  $('nextSun').value='';revise([...film.route,h],film.route.length)
 };
 for(const k of ['Paths','Tracks','Text','Gas','Closeup','Field'])$('fx'+k).onclick=()=>{
  if(!film.route||rendering)return;snapshot();film.fx[k]=!film.fx[k];on('fx'+k,film.fx[k]);featurePanel();dirty=true;storeCut()
 };
 $('extremeTrip').onclick=()=>{if(protect())route(Tours.extremes)};
 $('newTrip').onclick=()=>{if(protect())route(['GJ 436','TRAPPIST-1','55 Cnc'])};
 state.pause=pause;state.uhdBlocker=uhdBlocker;state.documentary=loadDocumentary;state.route=route;state.provenance=provenance;
 return state
})();
