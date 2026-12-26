'use strict';
// ExplorerURL begin
// The only reader and writer of Explorer state in the address bar. Every other
// file asks read() what the link means and never parses location itself.
// Precedence, highest first (one link opens exactly one scene):
//  journey (#journey= hash, decoded by library.js) > studio (film, studio) > director > flyby > tour
//  > sky from a world (from=, task 064) > system > Milky Way (galaxy=, task 067) > space (local system)
//  > target (star in Space) > constellation > star > earth
//  > locate (journey=NAME) > research > scene > none.
// Panel flags (discover, hosts, min, only) ride along on every route.
// Canonical form is what href() writes: ?scene=systems&system=WASP-12&body=WASP-12+b&view=3&cycle=2.
// Older forms (?system=kap+And, ?system=trappist-1, ?scene=systems) still open and are rewritten
// in place with history.replaceState, never with a reload.
const ExplorerURL=window.ExplorerURL=(()=>{
 const GREEK={alpha:'alp',beta:'bet',gamma:'gam',delta:'del',epsilon:'eps',zeta:'zet',theta:'tet',iota:'iot',kappa:'kap',lambda:'lam',omicron:'omi',sigma:'sig',upsilon:'ups',omega:'ome'};
 // Catalog names are short ("kap And"). Case, spacing, hyphens, accents and a spelled-out Greek letter
 // at the start all fold to the same key. Nothing else is guessed.
 const norm=s=>{
  const t=String(s??'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/[\s_\-\u2010-\u2014\u2019']+/g,' ');
  return t.replace(/^([a-z]+)(?= )/,w=>GREEK[w]||w).replace(/ /g,'')
 };
 const label=h=>typeof hostName==='function'?hostName(h):h.name;
 // Names already in the host catalog: host name, its display name ("Epsilon Eridani") and its planets.
 function resolve(list,input){
  const raw=String(input??'').trim();
  if(!raw||!Array.isArray(list))return null;
  // Our Solar System (task 035) is not in the host catalog: Sun, Sol, Solar System and the planet names open it,
  // only when resolving against the host list (system links), never for flybys or films.
  if(typeof Sol!=='undefined'&&typeof hostData!=='undefined'&&list===hostData){const sol=Sol.match(raw);if(sol)return sol}
  const tiers=[n=>n===raw,n=>String(n).toLowerCase()===raw.toLowerCase(),(n,k)=>k&&norm(n)===k];
  const key=norm(raw);
  for(const same of tiers){
   for(const h of list)if(same(h.name,key)||same(label(h),key))return {host:h,planet:null};
   for(const h of list){const planet=h.planets.find(p=>same(p,key));if(planet)return {host:h,planet}}
  }
  return null
 }
 const finite=v=>v!==''&&v!=null&&Number.isFinite(Number(v))?Number(v):null;
 function read(search=location.search,hash=location.hash){
  const p=new URLSearchParams(search),has=k=>p.has(k),get=k=>(p.get(k)||'').trim();
  const flags={discover:has('discover')?{hosts:Number(p.get('hosts')),min:parseInt(p.get('min'))||1,only:p.get('only')==='1'}:null};
  const r=(kind,x={})=>({kind,...x,...flags,params:p});
  if(String(hash).startsWith('#journey='))return r('journey');
  if(has('film')||has('studio'))return r('studio');
  if(has('director'))return r('director',{vertical:get('director')==='vertical'});
  if(has('flyby'))return r('flyby',{name:get('flyby')});
  if(get('tour')==='extreme'||get('tour')==='worlds')return r('tour',{tour:get('tour')});
  if(has('from')){
   const look=get('look').split(',').map(finite);
   return r('skyfrom',{name:get('from'),az:look[0]??null,alt:look[1]??null,fov:look[2]??null,
    stand:['day','dusk','night'].includes(get('stand'))?get('stand'):'day',ground:p.get('ground')!=='0',at:finite(p.get('at'))})
  }
  if(has('system')){
   const view=finite(p.get('view')),transit=p.get('transit')==='1';
   return r('system',{name:get('system'),body:get('body'),view:transit?3:view!=null&&view>=0&&view<=3?view:0,
    cycle:finite(p.get('cycle')),tess:has('tess'),overlap:has('overlap'),close:p.get('close')==='1',star:has('star'),
    rings:p.get('rings')==='1',science:p.get('science')==='1'})
  }
  if(has('galaxy')){
   // The Milky Way model (galaxy.js) lies over Space; a target in the same link is selected beneath it.
   const [catalog,...rest]=get('target').split(':'),key=rest.join(':');
   return r('galaxy',{view:get('galaxy'),ref:key&&(catalog==='host'||catalog==='hyg')?{catalog,key:catalog==='hyg'?Number(key):key}:null})
  }
  if(has('space'))return r('space',{name:get('space'),pass:p.get('pass')==='1',view:['star','earth','transit'].includes(get('view'))?get('view'):null});
  if(has('target')){
   const [catalog,...rest]=get('target').split(':'),key=rest.join(':');
   if((catalog==='host'&&key)||(catalog==='hyg'&&/^\d{1,5}$/.test(key)))return r('target',{ref:{catalog,key:catalog==='hyg'?Number(key):key}})
  }
  if(has('constellation'))return r('constellation',{name:get('constellation')});
  if(has('star'))return r('star',{name:get('star')});
  if(has('earth'))return r('earth',{gaia:get('earth')==='gaia'});
  if(has('journey'))return r('locate',{name:get('journey')});
  if(has('research'))return r('research',{path:p.get('research')});
  if(has('scene'))return r('scene',{scene:get('scene')});
  return r('none')
 }
 // Observatory parameters for a resolved system link. The name it receives is the one it looks up,
 // so every key is written against the catalog spelling, not the spelling in the shared link.
 function link(route,name){
  const q=new URLSearchParams({system:name});
  if(route.star)q.set('star','1');
  if(route.close)q.set('close','1');
  if(route.view===3){
   q.set('transit','1');
   if(route.cycle!=null)q.set('cycle',route.cycle);
   if(route.tess)q.set('tess','1');
   if(route.overlap)q.set('overlap','1');
   if(route.rings)q.set('rings','1')
  }
  if(route.science)q.set('science','1');
  return q
 }
 // Canonical search string for a view snapshot ('' = nothing worth writing).
 // Only observed catalog names and view choices go in. No derived value is stored in a link.
 function href(a,keep=''){
  if(!a?.kind)return '';
  const q=new URLSearchParams({scene:a.kind});
  if(a.kind==='systems'&&a.host){
   q.set('system',a.host);
   if(a.body&&a.body!==a.host)q.set('body',a.body);else if(a.body)q.set('star','1');
   if(a.view>0&&a.view<=3)q.set('view',a.view);
   if(a.view===3){
    if(Number.isFinite(a.cycle))q.set('cycle',a.cycle);
    if(a.visit>=0)q.set('tess','1')
   }
  }else if(a.kind==='space'){
   // The selected star if there is one, otherwise the star the camera orbits.
   const local=a.localSystem,inside=local&&(local.focused?local.planet:a.pivot);
   const ref=a.target||(a.pivotHyg!=null?{catalog:'hyg',key:a.pivotHyg}:a.pivot&&!['sun','free'].includes(a.pivot)&&a.index==null?{catalog:'host',key:a.pivot}:null);
   if(a.galaxy)q.set('galaxy',a.galaxy);
   if(inside)q.set('space',inside);
   else if(ref?.catalog==='host'&&ref.key)q.set('target','host:'+ref.key);
   else if(ref?.catalog==='hyg'&&Number.isInteger(ref.key))q.set('target','hyg:'+ref.key)
  }
  if(a.kind==='discover'&&a.hostMode&&Number.isFinite(a.hostRadius)){
   q.set('discover','1');q.set('hosts',a.hostRadius);q.set('min',a.hostMin);
   if(a.hostSolo)q.set('only','1')
  }
  const old=new URLSearchParams(keep);
  if(old.get('gl')==='1')q.set('gl','1');
  return '?'+q
 }
 // Rewrite the address bar in place when a view changes. A pristine /explorer/ stays pristine.
 function sync(a){
  try{
   if(holds)return;
   const next=href(a,location.search);
   if(!next||next===location.search||(!location.search&&next==='?scene=sky'))return;
   history.replaceState(history.state,'',(location.pathname||'')+next+(location.hash||''))
  }catch{}
 }
 // Sky from a world (sky-from.js) is a layer over whatever view is open: it keeps that view's address and puts it back.
 let beneath=null;
 function sky(s){
  try{
   const to=q=>history.replaceState(history.state,'',(location.pathname||'')+q+(location.hash||''));
   if(!s){
    if(beneath==null)return;
    holds=Math.max(0,holds-1);to(beneath);beneath=null;return
   }
   if(beneath==null){beneath=new URLSearchParams(location.search).has('from')?'':location.search;holds++}
   const q=new URLSearchParams({from:s.world,look:[s.az,s.alt,s.fov].map(v=>Number(v.toFixed(2))).join(','),stand:s.stand,at:Number(s.at.toFixed(5))});
   if(!s.ground)q.set('ground','0');
   if(new URLSearchParams(location.search).get('gl')==='1')q.set('gl','1');
   to('?'+q)
  }catch{}
 }
 function missing(what,name){
  const text=String(name||'').slice(0,60);
  if(window.Desk?.offer)Desk.offer('No '+what+' named “'+text+'”',[['Search Explorer',()=>{$('xSearch').click();$('xTerm').value=text;$('xTerm').oninput?.()}]]);
  else note('No '+what+' named '+text+'. Try Search.')
 }
 // A link is read once, when the page loads. Later reads of the address bar would see the rewritten form.
 const launch=read();
 // While a link is still opening, the address bar keeps the link that was shared.
 let holds=0;
 const hold=p=>{holds++;return Promise.resolve(p).finally(()=>{holds=Math.max(0,holds-1)})};
 return {norm,resolve,read,link,href,sync,sky,missing,hold,launch}
})();
// ExplorerURL end
// The canvas and GPU pages remain mounted while the other views are open.
const Explorer=(()=>{
 const O=observatory,B=document.body,D=$('drawer'),deck=$('deck');
 const tabs=[['sky','Sky','star'],['space','Space','cube'],['earth','Earth','sky'],['systems','Systems','orbit'],['discover','Star groups','wave'],['studio','Studio','film']];
 const btn=(t,fn)=>{let b=document.createElement('button');b.type='button';b.textContent=t;b.onclick=fn;return b};
 const copy=a=>JSON.parse(JSON.stringify(a));
 const places=[],last=new Map(),top=()=>cinema.active?'studio':O.active?O.kind():mode?section===3?'discover':'space':'sky';
 let section=0,silent=false,ticket=0,loader,priorView;
 const back=$('xBack'),group=$('destinations'),layers=$('layers'),compact=()=>innerWidth<751||innerHeight<530;
 $('signature').append(document.querySelector('.brand'));
 for(const [k,t,i] of tabs){
  const b=btn(t,()=>go(k));b.insertAdjacentHTML('afterbegin',icon(i));b.id='dest-'+k;group.append(b)
 }
 const labels=['Layers','Motion','Advanced','Star groups'];
 labels.forEach((t,i)=>{
  const b=btn(t,()=>i===3?go('discover'):panel(i));b.id='section'+i;
  if(i<3)$('sections').append(b)
 });
 function panel(i,open=true){
  section=i;$('lab').hidden=i!==3;$('sections').hidden=i===3;
  $('looks').hidden=$('looks2').hidden=i!==0;
  $('speedLab').hidden=i!==2;$('kinetics').hidden=i!==1;
  if(i===3&&$('discBox').hidden)$('discOpen').click();
  if(i!==3&&!$('discBox').hidden)$('discOpen').click();
  for(let j=0;j<3;j++)on('section'+j,j===i);
  if(open){layers.classList.remove('closed');layers.scrollTop=0}
  mark()
 }
 function mark(){
  const k=top();B.dataset.scene=k;if(!mode)$('tripVisit').hidden=true;deck.hidden=!cinema.active&&!O.active&&ui.hidden;window.Desk?.paint(k);
  for(const [key] of tabs)on('dest-'+key,key===k);
  if(!window.Desk)back.disabled=!places.length;
  $('collapse').querySelector('span').textContent=mode?section===3?'Discovery':'Local space':'Sky map';
  if(priorView!==k){
   priorView=k;
   if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
    const node=O.active?$('obScene'):cinema.active?$('csViewport'):ui;
    node.animate?.([{opacity:.24},{opacity:1}],{duration:380,easing:'ease-out'})
   }
  }
 }
 function standard(){
  const common={kind:top(),target:StarLink.ref(picked),tour,loop,closed:layers.classList.contains('closed')};
  if(!mode)return {...common,lon,lat,fov,roll,exposure,den,conf,cand,min,method};
  const focus=center?.host?.name;
  return {...common,localSystem:window.SpaceFlight?.save()||null,measure:common.kind==='space'?Asterisms.save():null,pivotTarget:center?.gaia||center?.index!=null?StarLink.ref(center):null,selected:$('inspector').hidden?null:picked?.host?.name||picked?.id||(picked?.index!=null?starInfo(picked.index).id:null),section,tier,base:[...base],yaw,pitch,dist,year,timeLimit,wideOrbit,
    pivotHyg:center?.hyg?.h,pivot:focus||(center?.hyg||center?.gaia?'free':null)||center?.id||(center?.free?'free':'sun'),index:center?.index,
    visibility:visibility.save(),population,hrBox:hrBox.slice(),starMode,starLight,starSize,trails,trailOpacity,trailYears,rings,ringWeight,
    hostMode,hostSolo,fieldLight,hostLabels,hostMin,hostRadius}
 }
 function snapshot(save=true){
  const a=cinema.active?{kind:'studio',project:cinema.project(save),tier}:O.active?O.snapshot():standard();
  const pattern=a.measure?.pattern;
  const activeStar=a.target&&picked&&a.kind==='space'?centerName(picked):null;
  const atStar=activeStar&&StarLink.same(StarLink.ref(center),a.target);
  a.title=a.localSystem?(a.localSystem.focused?a.localSystem.planet:a.pivot)+' · Space':activeStar?activeStar+(atStar?' · Orbit':' · Distance from Sun'):pattern?pattern+(a.measure.fromSun?' · From Sun':' · 3D'):a.kind==='studio'?a.project.name:O.active?$('obName').textContent:a.kind==='discover'?science.name(population):$('where').textContent;
  if(a.kind==='space'&&window.MilkyWay?.isOpen){a.galaxy=MilkyWay.param();a.title='Milky Way'}
  return copy(a)
 }
 function remember(){
  if(silent||record)return;
  const a=snapshot();if(!a)return;
  last.set(a.kind,a);
  if(JSON.stringify(places.at(-1))!==JSON.stringify(a))places.push(a);
  if(places.length>30)places.shift();
  mark()
 }
 function ready(){
  if(hostData.length)return Promise.resolve(hostData);
  return loader||=get('hosts7.json').then(h=>{hostData=h;hostLookup=new Map(h.filter(p=>p.v).map(p=>[p.gi,p]));updateHosts();return h}).catch(e=>{loader=null;throw e})
 }
 const waitFor=async(test,t)=>{
  for(let i=0;i<1200;i++){if(t!==ticket)return false;if(test())return true;
   await new Promise(r=>setTimeout(r,100))
  }
  return false
 };
 function setSlider(k,v){$(k).value=Math.round(v*100);fill($(k))}
 async function restore(a,t){
  stop();pauseMotion();clearPick();pop();
  if(a.kind==='earth'){await O.earth(a);return}
  if(a.kind==='systems'){await O.system(a.host);if(t===ticket&&O.active)O.restore(a);return}
  if(a.kind==='studio'){cinema.openProject(a.project);return}
  const isSpace=a.kind!=='sky';
  if(mode!==+isSpace)change(+isSpace);
  stop();intro=0;loop=a.loop;on('loop',loop);tour=a.tour;updateClock();
  if(!isSpace){
   ({lon,lat,fov,roll,den,exposure,conf,cand,min,method}=a);
   setSlider('exposure',exposure);put('ev',exposure.toFixed(2)+'×');$('method').value=method;keys()
  }else{
   if(a.hostMode||a.pivot&&!['sun','free'].includes(a.pivot)&&a.index==null)await ready();
   if(t!==ticket)return;
   ({base,yaw,pitch,dist,year,population,hrBox,starLight,starSize,trails,trailOpacity,trailYears,rings,ringWeight,
    hostMode,hostSolo,fieldLight,hostLabels,hostMin,hostRadius,wideOrbit}=copy(a));
   intro=0;anim=null;visibility.restore(a.visibility);
   center=null;orbitStart=null;
   if(a.pivot!=='sun')center={free:true};
   const h=hostData.find(h=>h.name===a.pivot);
   if(h)center={host:h};
   if(a.pivotHyg!=null){
    const tracked=await StarLink.resolve({catalog:'hyg',key:a.pivotHyg});
    if(t!==ticket)return;
    if(tracked)center=tracked
   }
   if(a.pivotTarget){
    const pivot=await StarLink.resolve(a.pivotTarget);
    if(t!==ticket)return;
    center=pivot||{free:true}
   }else if(a.index!=null&&a.index<starCount&&!previewStars&&starInfo(a.index).id===a.pivot)center={index:a.index,id:a.pivot};
   else if(a.index!=null)note('Camera restored. Load the original sample to track this star.');
   for(const [k,v] of Object.entries({starLight,starSize,trailOpacity,weight:ringWeight,fieldLight})){
    setSlider(k,v);if(!['fieldLight','weight'].includes(k))adjustStars(k,Math.round(v*100))
   }
   on('orbitAll',wideOrbit);on('rings',rings);updateWeight();on('trails',trails);$('trailOptions').hidden=!trails;
   $('trailSpan').value=trailYears;setRange(a.timeLimit);setStyle(a.starMode);updateHosts();put('tourName',tourTitle());
   panel(a.kind==='discover'?3:a.section,false);if(a.selected){const selected=hostData.find(o=>o.name===a.selected);if(selected)details({host:selected});else if(center?.index!=null&&center.id===a.selected)details({index:center.index})}
  }
  layers.classList.toggle('closed',a.closed);$('modeHint').hidden=true;dirty=true
 }
 async function go(k,a=null,action=null,save=true){
  if(record)return;
  if(D.open)D.close();
  // Choosing Space again while the Milky Way model is over it returns to the stars.
  if(window.MilkyWay?.isOpen&&k==='space'&&save&&!a&&!action){MilkyWay.dismiss();return}
  if(save&&!action&&!a&&k===top()&&!window.Desk?.researching){
   return
  }
  // A requested Library view wins. A new selection in Earth also travels
  // through the Back button to the previous 3D view.
  const marks=k==='space'&&!a&&!action?.sun&&!action?.pattern?
    (top()==='space'?Asterisms.save():last.get('space')?.measure):null;
  const carry=(!action&&!window.Desk?.researching&&(!a||(!save&&top()==='earth'&&k==='space')))?StarLink.source():null;
  if(save){window.Desk?.before();remember()}
  window.MilkyWay?.hide();
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
   const iris=$('iris');iris.hidden=false;
   const glow=iris.animate?.([{opacity:.78},{opacity:0}],{duration:530,easing:'ease-out'});
   if(glow)glow.onfinish=()=>iris.hidden=true;else iris.hidden=true
  }
  window.SpaceFlight?.leave();
  const t=++ticket;silent=true;Asterisms.clear();
  try{
   if(O.active)O.close();else O.begin();if(cinema.active)cinema.exit();stop();pauseMotion();pop();
   
   
   if(!a&&!action&&['sky','space','earth','systems','studio','discover'].includes(k))a=last.get(k);
   if(k==='systems'&&carry?.catalog==='host'&&carry.key!==a?.host){
    const host=await StarLink.resolve(carry);
    if(t!==ticket)return;
    if(host){action={host:carry.key};a=null}
   }
   if(a)await restore(a,t);
   else if(k==='earth')await O.earth();
   else if(k==='systems')await O.system(action?.host||center?.host?.name||'TRAPPIST-1',action?.link);
   else if(k==='studio'){
    $('launchStudio').click();
    if(action?.film)await cinema.documentary(action.film,action.cycle);
    if(action?.tour)await cinema.route(action.tour,action.subject);

   }
   else{
    const v=Number(k!=='sky');if(mode!==v)change(v);
    if(k==='discover'){panel(3);$('discMode').onchange({target:{value:action?.layer??(population||1)}})}
    else{panel(0,!compact());if(compact())layers.classList.add('closed');if(population){population=0;dirty=true}}
   }
   if(t!==ticket)return;
   const link=action?.target||carry||a?.target;
   if(link&&['space','sky','earth','discover'].includes(k)){
    const keep=StarLink.same(link,a?.target);
    if(link.catalog==='gaia'&&!link.point&&k!=='earth'&&link.key<150000&&mode&&previewStars)
     await waitFor(()=>!previewStars||!loading,t);
    if(t!==ticket)return;
    await StarLink.apply(k,link,keep,()=>t===ticket);
   }
   if(t!==ticket)return;
   if(k==='space'&&(a?.measure||marks)){
    const saved=a?.measure||marks;
    await Asterisms.restore((action?.target||carry&&!StarLink.same(carry,a?.target))?{...saved,fromSun:false}:saved)
   }
   if(t!==ticket)return;
   if(action?.locate){
    const h=(await ready()).find(h=>h.name===action.locate);
    if(t===ticket&&h)O.aimHost(h,true)
   }
   if(action?.star!=null)await O.point(action.star);
   if(action?.solar)O.solar(action.solar);
   if(action?.region){clearPick();fly(action.region)}
   if(action?.host&&k==='space'){
    const h=(await ready()).find(h=>h.name===action.host);if(t===ticket&&h){
     showHost(h);
     if(action.inside){
      await Tours.ready();if(t!==ticket)return;
      arrive();SpaceFlight.enter(h,action.planet,action.pass,null,action.view)
     }else if(action.depart){
      year=0;hostSolo=false;updateHosts();intro=0;
      const [x,y,z]=h.p,d=Math.hypot(x,y,z);
      yaw=Math.atan2(x,z);pitch=Math.asin(clamp(y/d,-1,1));
      if(anim?.target){
       anim.start=[0,0,0,.05];anim.radius=clamp(d*.025,.18,2);
       anim.t=performance.now();anim.depart=true;
       if(matchMedia('(prefers-reduced-motion: reduce)').matches)arrive()
      }
      $('layers').classList.add('closed');$('inspector').hidden=true;
     }
    }
   }
   if(action?.index!=null&&await waitFor(()=>!previewStars&&action.index<starCount,t)){
    details({index:action.index});flyTo({index:action.index})
   }
   if(action?.hyg){details({hyg:action.hyg});flyTo({hyg:action.hyg})}
   if(action?.sky){details(action.sky);focus()}
   if(k==='space'&&a?.localSystem&&center?.host?.name===a.pivot&&(!link||link.catalog==='host'&&link.key===a.pivot)){
    await Tours.ready();
    if(t===ticket)SpaceFlight.enter(center.host,a.localSystem.planet,false,a.localSystem)
   }
   if(k==='space'&&a?.galaxy&&t===ticket&&(!carry||StarLink.same(carry,a.target))){mark();window.MilkyWay?.show(a.galaxy)}
   if(a?.tier>tier&&isFinite(a.tier))note('View opened with the current sample. Original used '+sampleTitle(tiers[a.tier].n)+' stars.')
  }catch(e){console.warn(e);note('Unable to open this view. Check your connection and try again.')}
  finally{if(t===ticket){silent=false;mark();window.Desk?.after(save)}}
 }
 const undo=()=>{if(window.Desk)return Desk.back();if(places.length){const a=places.pop();last.set(top(),snapshot());go(a.kind,a,null,false)}};
 back.onclick=undo;
 $('obClose').onclick=()=>places.length?undo():O.close();
 $('csExit').onclick=()=>{if(places.length)undo();else cinema.exit()};
 // Star groups lists unnamed stars by a clipped source number. Spell it out,
 // with the full identifier explained in the tooltip.
 const groupList=$('discList');
 if(window.MutationObserver&&groupList)new MutationObserver(()=>{
  for(const b of groupList.children){
   const id=/^Visit Gaia (\d+)$/.exec(b.title||'')?.[1];
   if(!id)continue;
   b.textContent=b.textContent.replace(/^Gaia …\d+/,'Gaia DR4 '+id);
   b.title='Visit this star. No common name is on file; '+id+' is its identifier in the Gaia DR4 catalog.'
  }
 }).observe(groupList,{childList:true});
 const advance=advanceFlight;
 advanceFlight=now=>{
  if(anim?.depart)now=anim.t+(now-anim.t)*.38;
  advance(now)
 };
 const caption=cameraCaption;
 cameraCaption=()=>{
  caption();StarLink.draw();Asterisms.draw();
  if(typeof PlanetScene!=='undefined')PlanetScene.arrival(!anim&&$('inspector').hidden&&!record&&!stillShot&&mode&&!ui.hidden?center?.host:null)
 };
 $('tripVisit').onclick=()=>{if(center?.host)go('space',null,{host:center.host.name,inside:true})};
 const previousHome=$('home').onclick;
 $('home').onclick=()=>{
  Desk.move(()=>{
   if(mode){
    Asterisms.clear();lens=1;bank=0;
    previousHome();yaw=.3;pitch=.18;dirty=true;
   }else previousHome()
  })
 };
 const originalHostDetails=hostDetails;
 hostDetails=h=>{
  const rows=originalHostDetails(h);
  rows[1]='Archive distance · '+h.d.toLocaleString('en-US',{maximumFractionDigits:2})+' ly';
  if(h.v)rows.splice(2,0,'Gaia 3D distance at J2017.5 · '+(Math.hypot(...h.p)*3.26156).toLocaleString('en-US',{maximumFractionDigits:2})+' ly');
  return rows
 };
 const prevDetails=details;
 details=o=>{
  prevDetails(o);
  const ref=StarLink.ref(o);
  if(mode&&ref){
   const make=btn('Film this star',()=>Desk.flyby(ref));
   make.className='visitSystem';
   $('idata').prepend(Asterisms.button(o),make)
  }
  const h=o.kind===1&&hostData.find(h=>h.name===o.p[0]);
  const source=o.host||o.star||h||(o.index!=null&&!previewStars?starInfo(o.index):null);
  if(source||o.kind===1){
   const name=source?.name||h?.name||o.p?.[0]||'Gaia '+source.id;
   const inspect=btn('Star details',()=>TargetInspector.open(name,source||{name,temp:o.p[5],d:o.p[4]*3.26156,id:o.p[6]}));
   inspect.className='visitSystem';$('idata').append(inspect)
  }
  const local=o.host||h||(o.index!=null&&!previewStars&&hostLookup.get(o.index));
  if(local){
   const zoom=btn('Zoom to planets',()=>go('space',null,{host:local.name,inside:true}));
   zoom.className='visitSystem';$('idata').prepend(zoom)
  }
  if(source?.temp>0){
   const figure=document.createElement('figure'),cap=document.createElement('figcaption');
   figure.className='starStudy';cap.textContent='Surface illustration · '+fmtN(Math.round(source.temp))+' K';
   figure.append(O.portrait(source.id||source.name,source.temp),cap);$('idata').prepend(figure);
   const host=o.host||h||(o.index!=null&&hostLookup.get(o.index));
   if(host&&typeof PlanetScene!=='undefined')PlanetScene.portrait(host,figure,cap)
  }
  if(h){const b=btn('Fly there in Space',()=>go('space',null,{host:h.name}));b.className='visitSystem';$('idata').append(b)}
 };
 const show=showHost;
 showHost=h=>{if(!silent)remember();show(h);panel(0,false);mark()};
 const focus=$('focus').onclick;
 $('focus').onclick=()=>Desk.move(()=>{
  focus();
  if(mode&&picked&&StarLink.ref(picked)){
   picked.linked=true;$('inspector').hidden=true;
   if(matchMedia('(prefers-reduced-motion: reduce)').matches)arrive()
  }
 });
 const showSystem=O.system;
 O.system=async (n,link)=>{if(!silent&&!O.active)remember();await showSystem(n,link);mark()};
  $('researchLink').onclick=async()=>{
  const a=snapshot(),system=a.kind==='systems'?a:last.get('systems');
  const host=a.kind==='earth'?a.pointing:a.kind==='systems'?a.host:
   (picked?.host?.name||(picked?.kind===1?picked.p[0]:null)||(mode?center?.host?.name:null)||system?.host);
  const list=host?(await ready().catch(()=>[])).find(h=>h.name===host)?.planets:[];
  const target=a.project?.documentary||(list?.includes(system?.body)?system.body:list?.[0]);
  const visit=$('toVisit');
  if(a.kind==='systems'&&a.view===3&&!$('tessBox').hidden&&!visit.hidden&&visit.href)return location.assign(visit.href);
  location.assign('/explorer/research/'+(target?'?target='+encodeURIComponent(target):''))
 };
 $('practiceLink').onclick=async()=>{
  const {host,body}=O.snapshot(),a=(await ready()).find(h=>h.name===host);
  if(a)location.assign('/explorer/research/?target='+encodeURIComponent(a.planets.includes(body)?body:a.planets[0])+'&tab=simulator')
 };
 const observe=new MutationObserver(mark);
 for(const node of [ui,$('observatory'),$('studio')])observe.observe(node,{attributes:true,attributeFilter:['hidden']});
 $('browseSystems').onclick=()=>go('systems',null,{host:center?.host?.name||'TRAPPIST-1'});
 $('sysLocal').onclick=()=>go('space',null,{host:O.snapshot().host});
 $('hostQuick').addEventListener('click',()=>panel(0,!compact()||hostMode));
 $('xGuide').onclick=()=>$('info').click();$('xScreen').onclick=()=>$('full').click();
 $('xCapture').onclick=()=>$(O.active?'obSnap':'capture').click();
 function open(which){
  pop();$('finder').hidden=which!=='finder';$('collection').hidden=which==='finder';
  put('xTitle',which==='finder'?'Search Explorer':'Library');D.showModal();D.scrollTop=0
 }
 function row(list,title,sub,fn){
  const b=btn(title,fn),em=document.createElement('em');em.textContent=sub;b.append(em);list.append(b);return b
 }
 let stars={};
 const norm=s=>String(s||'').toLowerCase().normalize('NFKD').replace(/[\s\u0300-\u036f’'‐‑–-]/g,'');
 let archived=false;
 const source=document.createElement('small');source.id='xSource';$('xHits').after(source);
 // The "Select a result" hint only helps while no row shows its actions; archive provenance is stated once, not per row.
 function syncTip(){
  const open=!!$('xHits').querySelector('.choices:not([hidden])');
  $('searchTip').hidden=open;
  source.hidden=!archived;source.textContent=archived?'Distances and planet counts from NASA Exoplanet Archive.':''
 }
 function search(){archived=false;searchRows();syncTip()}
 // StarDistance is inspector.js's; harnesses that load this file alone fall back to the archive value.
 const far=h=>typeof StarDistance==='function'&&StarDistance(h)?.text||h.d.toFixed(1)+' ly · archive distance';
 function searchRows(){
  const q=norm($('xTerm').value),match=n=>norm(n).includes(q),l=$('xHits');l.replaceChildren();
  function add(name,sub,fn){if(l.childElementCount<45)row(l,name,sub,fn)}
  const recent=!q?window.Desk?.recent()||[]:[];
  $('recentViews').hidden=!recent.length;$('recentList').replaceChildren();
  for(const item of recent)row($('recentList'),item.title,item.area,item.open);
  const patterns=Asterisms.names.filter(n=>q?match(n):n==='Orion');
  for(const n of patterns)add(n,'3D pattern',()=>Desk.constellation(n));
  if(!q||match('Sun'))add('Sun','Space · Reset',()=>go('space',null,{sun:true}).then(()=>sunOverview()));
  if(!q||match('Milky Way')||match('galaxy'))add('Milky Way','Space · Where the Gaia sample sits',async()=>{
   D.close();if(top()!=='space')await go('space');window.MilkyWay?.open()
  });
  if(q)for(const name of O.bodies)if(match(name))add(name,'Earth · Track',()=>go('earth',null,{solar:name}));
  const seen=new Set();
  function entry(title,sub,actions){
   if(seen.has(norm(title))||l.childElementCount>=45)return;
   seen.add(norm(title));
   const box=document.createElement('div'),buttons=document.createElement('div');
   l.append(box);box.className='hit';buttons.hidden=true;
   const main=row(box,title,sub,()=>{
    const show=buttons.hidden;
    for(const other of l.querySelectorAll('.choices')){other.hidden=true;other.previousElementSibling.setAttribute('aria-expanded','false')}
    buttons.hidden=!show;main.setAttribute('aria-expanded',String(show));syncTip();
    if(show)box.scrollIntoView({block:'nearest'})
   });
   main.setAttribute('aria-expanded','false');buttons.className='choices';box.append(buttons);
   for(const [label,fn] of actions){
    const choice=btn(label,fn);choice.setAttribute('aria-label',label+' · '+title);buttons.append(choice)
   }
   if(q&&norm(title)===q){buttons.hidden=false;main.setAttribute('aria-expanded','true')}
  }
  // Our Solar System (task 035): the Sun, Sol and every planet open the real-ephemeris system in Systems.
  if(q&&typeof Sol!=='undefined'){
   const sol=Sol.match($('xTerm').value)||(['sun','sol','solarsystem','oursolarsystem'].some(n=>n.startsWith(q)&&q.length>1)?{host:Sol.host,planet:null}:null);
   if(sol)entry(sol.planet||'Solar System',sol.planet?'Solar System · real ephemeris and measured data':'The Sun and its planets · real ephemeris',[['System',()=>go('systems',null,{host:sol.planet||'Solar System'})],
    ...(sol.planet&&sol.planet!=='Sun'?[['Sky from here',()=>{D.close();SkyFrom.open(sol.planet)}]]:[])])
  }
  const bright=(i,n)=>entry(n,'Star · Bright sky',[
   ['Space',()=>go('space',null,{target:{catalog:'hyg',key:+i}})],['Earth',()=>go('earth',null,{star:+i})],['Film',()=>Desk.flyby({catalog:'hyg',key:+i})]
  ]);
  const choices=hostData.filter(h=>q?match(hostName(h))||match(h.name)||h.id===q||h.planets.some(match):['TRAPPIST-1','GJ 436','55 Cnc'].includes(h.name));
  choices.sort((a,b)=>+([b.name,...b.planets].some(x=>norm(x)===q))-+([a.name,...a.planets].some(x=>norm(x)===q)));
  if(q&&!choices.some(h=>[hostName(h),h.name].some(n=>norm(n)===q))){
   for(const [i,n] of Object.entries(stars))if(norm(n)===q)bright(i,n)
  }
  for(const h of choices){
   if(l.childElementCount>=45)break;
   const name=hostName(h);
   if(!q||match(h.name)||match(name)||h.id===q){archived=true;entry(name,'Star · '+far(h)+' · '+h.planets.length+(h.planets.length===1?' planet':' planets'),[
    ['Zoom in',()=>go('space',null,{host:h.name,inside:true})],['System',()=>go('systems',null,{host:h.name})],['Fly there',()=>go('space',null,{host:h.name,depart:true})],['Locate',()=>go('earth',null,{locate:h.name})],['Film',()=>Desk.movie(h.name)]])}
   if(q)for(const n of h.planets)if(match(n)){archived=true;entry(n,'Planet · '+far(h),[
    ['Zoom in',()=>go('space',null,{host:h.name,inside:true,planet:n})],['System',()=>go('systems',null,{host:n})],['Observe',()=>Desk.target(n)],['Film',()=>Desk.movie(h.name,n)],['Sky from here',()=>{D.close();SkyFrom.open(n)}]])}
  }
  if(l.childElementCount>=45){put('searchTip','First 45 results · narrow your search.');return}
  put('searchTip','Choose an object for actions · up to 45 results');
  for(const [i,n] of Object.entries(stars))if(!seen.has(norm(n))&&(q?match(n):n==='Sirius'||n==='Vega'))bright(i,n);
  if(q&&visibility.enabled)for(const h of visibility.extras.filter(h=>match(h.name)&&!seen.has(norm(h.name))).slice(0,6))add(h.name,'Space · Visual V',()=>go('space',null,{hyg:h}));
  if(q&&!previewStars){
   const a=named.filter(o=>o.index<starCount&&match(o.name)).slice(0,6);
   if(/^[1-9]\d{4,18}$/.test(q))findIds(q,a);
   for(const o of a)if(!seen.has(norm(o.name)))add(o.name,'Space · Fly',()=>go('space',null,{index:o.index}))
  }
  if(q)for(const p of hosts.filter(p=>match(p[0])&&!seen.has(norm(p[0]))).slice(0,5))add(p[0],'Sky · Confirmed',()=>go('sky',null,{sky:{p,kind:1}}));
  if(q)for(const p of cands.filter(p=>match(p[0])||match(p[3])).slice(0,4))add(p[0],'Sky · Candidate',()=>go('sky',null,{sky:{p,kind:2}}));
  for(const [n,x,y,z] of presets)if(match(n))add(n,'Sky · Region',()=>go('sky',null,{region:[x,y,z,-.1]}));
  for(let i=1;i<=7;i++)if(match(science.name(i)))add(science.name(i),'Discover',()=>go('discover',null,{layer:i}));
  if(!l.children.length)put('searchTip','No match. Try a star name, constellation or Gaia ID.');
  else if(!q)put('searchTip',recent.length?'Popular destinations':'Try a destination or search by name.');
  else put('searchTip','Select a result to see its actions.')
 }
 $('xSearch').onclick=$('targets').onclick=$('search').onclick=()=>{
  open('finder');$('xTerm').value='';$('xTerm').focus();search();
  Promise.all([ready(),get('hyg.json').then(m=>stars=m.names),hosts.length?null:get('atlas.json').then(a=>{[hosts,cands]=a})]).then(search).catch(()=>{})
 };
 $('xTerm').oninput=()=>{search();D.scrollTop=0};
 $('xTerm').onkeydown=e=>{
  if(e.key!=='Enter'&&e.key!=='ArrowDown')return;
  const target=$('xHits').querySelector('.choices:not([hidden]) button')||$('xHits').querySelector('button');
  if(target){e.preventDefault();target.focus()}
 };
 $('xClose').onclick=()=>D.close();
 D.addEventListener('click',e=>{if(e.target===D&&e.clientX<D.getBoundingClientRect().left)D.close()});
 window.addEventListener('keydown',e=>{
  const modal=$('targetInspector');
  if(modal?.open){
   e.stopImmediatePropagation();
   if(e.key==='Escape'){e.preventDefault();modal.close()}
   return
  }
  if(D.open){e.stopImmediatePropagation();if(e.key==='Escape'){e.preventDefault();D.close()}return}
  if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();$('xSearch').click()}
 },true);
 panel(ExplorerURL.launch.discover?3:0,false);
 ready().catch(()=>{});
 return {go,snapshot,places,btn,row,open,mark,remember,ready,last,top,get busy(){return silent}}
})();
