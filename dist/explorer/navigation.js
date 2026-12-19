'use strict';
// The canvas and GPU pages remain mounted while the other views are open.
const Explorer=(()=>{
 const O=observatory,B=document.body,D=$('drawer'),deck=$('deck');
 const tabs=[['sky','Sky','star'],['space','Space','cube'],['earth','Earth','sky'],['systems','Systems','orbit'],['discover','Discover','wave'],['studio','Studio','film']];
 const btn=(t,fn)=>{let b=document.createElement('button');b.type='button';b.textContent=t;b.onclick=fn;return b};
 const copy=a=>JSON.parse(JSON.stringify(a));
 const places=[],last=new Map(),top=()=>cinema.active?'studio':O.active?O.kind():mode?section===3?'discover':'space':'sky';
 let section=0,silent=false,ticket=0,loader,priorView;
 const back=$('xBack'),group=$('destinations'),layers=$('layers'),compact=()=>innerWidth<751||innerHeight<530;
 $('signature').append(document.querySelector('.brand'));
 for(const [k,t,i] of tabs){
  const b=btn(t,()=>go(k));b.insertAdjacentHTML('afterbegin',icon(i));b.id='dest-'+k;group.append(b)
 }
 const labels=['Layers','Motion','Performance','Discover'];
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
  const k=top();B.dataset.scene=k;if(!mode)$('tripVisit').hidden=true;deck.hidden=cinema.active||(!O.active&&ui.hidden);
  for(const [key] of tabs)on('dest-'+key,key===k);
  back.disabled=!places.length;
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
  const common={kind:top(),tour,loop,closed:layers.classList.contains('closed')};
  if(!mode)return {...common,lon,lat,fov,roll,exposure,den,conf,cand,min,method};
  const focus=center?.host?.name;
  return {...common,section,tier,base:[...base],yaw,pitch,dist,year,timeLimit,wideOrbit,
    pivot:focus||(center?.hyg?'free':null)||center?.id||(center?.free?'free':'sun'),index:center?.index,
    visibility:visibility.save(),population,hrBox:hrBox.slice(),starMode,starLight,starSize,trails,trailOpacity,trailYears,rings,ringWeight,
    hostMode,hostSolo,fieldLight,hostLabels,hostMin,hostRadius}
 }
 function snapshot(){
  const a=cinema.active?{kind:'studio',project:cinema.project(),tier}:O.active?O.snapshot():standard();
  a.title=a.kind==='studio'?a.project.name:O.active?$('obName').textContent:a.kind==='discover'?science.name(population):$('where').textContent;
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
   visibility.restore(a.visibility);
   center=null;orbitStart=null;
   if(a.pivot!=='sun')center={free:true};
   const h=hostData.find(h=>h.name===a.pivot);
   if(h)center={host:h};
   if(a.index!=null&&a.index<starCount&&!previewStars&&starInfo(a.index).id===a.pivot)center={index:a.index,id:a.pivot};
   else if(a.index!=null)note('Camera restored. Load the original sample to track this star.');
   for(const [k,v] of Object.entries({starLight,starSize,trailOpacity,weight:ringWeight,fieldLight})){
    setSlider(k,v);if(!['fieldLight','weight'].includes(k))adjustStars(k,Math.round(v*100))
   }
   on('orbitAll',wideOrbit);on('rings',rings);updateWeight();on('trails',trails);$('trailOptions').hidden=!trails;
   $('trailSpan').value=trailYears;setRange(a.timeLimit);setStyle(a.starMode);updateHosts();put('tourName',tourTitle());
   panel(a.kind==='discover'?3:a.section,false);
  }
  layers.classList.toggle('closed',a.closed);$('modeHint').hidden=true;dirty=true
 }
 async function go(k,a=null,action=null,save=true){
  if(record)return;
  if(D.open)D.close();
  if(save&&!action&&!a&&k===top()){
   if(O.active){O.panel(!$('observatory').classList.contains('expanded'));$('obPanel').scrollTop=0}
   else layers.classList.toggle('closed');
   return
  }
  if(save)remember();
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
   const iris=$('iris');iris.hidden=false;
   const glow=iris.animate?.([{opacity:.78},{opacity:0}],{duration:530,easing:'ease-out'});
   if(glow)glow.onfinish=()=>iris.hidden=true;else iris.hidden=true
  }
  const t=++ticket;silent=true;
  try{
   if(O.active)O.close();else O.begin();if(cinema.active)cinema.exit();stop();pauseMotion();pop();
   history.replaceState(null,'',location.pathname);
   
   if(!a&&!action&&['sky','space','earth','systems'].includes(k))a=last.get(k);
   if(a)await restore(a,t);
   else if(k==='earth')await O.earth();
   else if(k==='systems')await O.system(action?.host||center?.host?.name||'TRAPPIST-1',action?.link);
   else if(k==='studio'){
    $('launchStudio').click();
    // Offer the selected target without replacing the current cut.
    const source=last.get('systems');
    if(source&&source.body!==source.host){
     $('csSubject').value=source.body;
     put('csFilmStatus','Selected in Systems · '+source.body+'. Build a film if a transit model is available.')
    }
   }
   else{
    const v=Number(k!=='sky');if(mode!==v)change(v);
    if(k==='discover'){panel(3);$('discMode').onchange({target:{value:action?.layer??(population||6)}})}
    else{panel(0,!compact());if(compact())layers.classList.add('closed');if(population){population=0;dirty=true}}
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
     if(action.depart){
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
   if(action?.sky){details(action.sky);$('focus').click()}
   if(a?.tier>tier&&isFinite(a.tier))note('View opened with the current sample. Original used '+sampleTitle(tiers[a.tier].n)+' stars.')
  }catch(e){console.warn(e);note('Unable to open this view. Check your connection and try again.')}
  finally{if(t===ticket){silent=false;mark()}}
 }
 const undo=()=>{if(places.length){const a=places.pop();last.set(top(),snapshot());go(a.kind,a,null,false)}};
 back.onclick=undo;
 $('obClose').onclick=()=>places.length?undo():O.close();
 $('csExit').onclick=()=>{if(places.length)undo();else cinema.exit()};
 const advance=advanceFlight;
 advanceFlight=now=>{
  if(anim?.depart)now=anim.t+(now-anim.t)*.38;
  advance(now)
 };
 const caption=cameraCaption;
 cameraCaption=()=>{
  caption();
  $('tripVisit').hidden=!center?.host||!!anim||!$('inspector').hidden;
  if(center?.host)put('tripVisit','Explore '+hostName(center.host))
 };
 $('tripVisit').onclick=()=>{if(center?.host)go('systems',null,{host:center.host.name})};
 const prevDetails=details;
 details=o=>{
  prevDetails(o);const h=o.kind===1&&hostData.find(h=>h.name===o.p[0]);
  const source=o.host||o.star||h||(o.index!=null&&!previewStars?starInfo(o.index):null);
  if(source||o.kind===1){
   const name=source?.name||h?.name||o.p?.[0]||'Gaia '+source.id;
   const inspect=btn('Star details',()=>TargetInspector.open(name,source||{name,temp:o.p[5],d:o.p[4]*3.26156,id:o.p[6]}));
   inspect.className='visitSystem';$('idata').append(inspect)
  }
  if(source?.temp>0){
   const figure=document.createElement('figure'),cap=document.createElement('figcaption');
   figure.className='starStudy';cap.textContent='Surface illustration · '+fmtN(Math.round(source.temp))+' K';
   figure.append(O.portrait(source.id||source.name,source.temp),cap);$('idata').prepend(figure)
  }
  if(h){const b=btn('Fly there in Space',()=>go('space',null,{host:h.name}));b.className='visitSystem';$('idata').append(b)}
 };
 const show=showHost;
 showHost=h=>{if(!silent)remember();show(h);panel(0,false);mark()};
 const focus=$('focus').onclick;
 $('focus').onclick=()=>{remember();focus()};
 const showSystem=O.system;
 O.system=async (n,link)=>{if(!silent&&!O.active)remember();await showSystem(n,link);mark()};
 const start=new URLSearchParams(location.search).get('journey');
 if(start)go('earth',null,{locate:start});
 const link=new URLSearchParams(location.search),requestedSystem=link.get('system');
 if(requestedSystem)ready().then(list=>{if(list.some(h=>h.name===requestedSystem||h.planets.includes(requestedSystem)))go('systems',null,{host:requestedSystem,link})}).catch(()=>note('Unable to load system.'));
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
  put('xTitle',which==='finder'?'Search Explorer':'Saved journeys');D.showModal();D.scrollTop=0
 }
 function row(list,title,sub,fn){
  const b=btn(title,fn),em=document.createElement('em');em.textContent=sub;b.append(em);list.append(b);return b
 }
 let stars={};
 const norm=s=>String(s||'').toLowerCase().replace(/[\s-]/g,'');
 function search(){
  const q=norm($('xTerm').value),match=n=>norm(n).includes(q),l=$('xHits');l.replaceChildren();
  function add(name,sub,fn){if(l.childElementCount<45)row(l,name,sub,fn)}
  if(!q||match('Sun'))add('Sun','Space · Reset',()=>go('space',null,{sun:true}).then(()=>sunOverview()));
  if(q)for(const name of O.bodies)if(match(name))add(name,'Earth · Track',()=>go('earth',null,{solar:name}));
  for(const h of hostData){
   const p=h.planets.find(p=>norm(p)===q);
   if(q?!(match(hostName(h))||match(h.name)||h.id===q||h.planets.some(match)):!['TRAPPIST-1','Proxima Cen','55 Cnc'].includes(h.name))continue;
   add(p||hostName(h),h.planets.length+' planets · Systems',()=>go('systems',null,{host:p||h.name}));
   add(hostName(h),'Fly · '+h.d.toFixed(1)+' ly',()=>go('space',null,{host:h.name}));
   add(hostName(h),'Earth · Locate',()=>go('earth',null,{locate:h.name}));
   if(l.childElementCount>=18)break
  }
  for(const [i,n] of Object.entries(stars))if(q?match(n):n==='Sirius'||n==='Vega')add(n,'Earth · Point',()=>go('earth',null,{star:+i}));
  if(q&&visibility.enabled)for(const h of visibility.extras.filter(h=>match(h.name)).slice(0,6))add(h.name,'Space · Visual V',()=>go('space',null,{hyg:h}));
  if(q&&!previewStars){
   const a=named.filter(o=>o.index<starCount&&match(o.name)).slice(0,6);
   if(/^[1-9]\d{4,18}$/.test(q))findIds(q,a);
   for(const o of a)add(o.name,'Space · Fly',()=>go('space',null,{index:o.index}))
  }
  if(q)for(const p of hosts.filter(p=>match(p[0])).slice(0,5))add(p[0],'Sky · Confirmed',()=>go('sky',null,{sky:{p,kind:1}}));
  if(q)for(const p of cands.filter(p=>match(p[0])||match(p[3])).slice(0,4))add(p[0],'Sky · Candidate',()=>go('sky',null,{sky:{p,kind:2}}));
  for(const [n,x,y,z] of presets)if(match(n))add(n,'Sky · Region',()=>go('sky',null,{region:[x,y,z,-.1]}));
  for(let i=1;i<=7;i++)if(match(science.name(i)))add(science.name(i),'Discover',()=>go('discover',null,{layer:i}));
  if(!l.children.length)l.textContent='No match in the loaded catalogs.'
 }
 $('xSearch').onclick=$('targets').onclick=$('search').onclick=()=>{
  open('finder');$('xTerm').value='';$('xTerm').focus();search();
  Promise.all([ready(),get('hyg.json').then(m=>stars=m.names),hosts.length?null:get('atlas.json').then(a=>{[hosts,cands]=a})]).then(search).catch(()=>{})
 };
 $('xTerm').oninput=search;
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
 panel(new URLSearchParams(location.search).has('discover')?3:0,false);
 ready().catch(()=>{});
 return {go,snapshot,places,btn,row,open,mark,remember}
})();
