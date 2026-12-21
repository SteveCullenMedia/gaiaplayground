'use strict';
const Journeys=(()=>{
 const X=Explorer,S='gaia.explorer.shelf.1',D=$('drawer');
 let current,items=[];
 const report=t=>put('xStatus',t);
 const check=ok=>{if(!ok)throw Error('Invalid journey')};
 const range=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b;
 const vector=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(x=>range(x,-1e7,1e7));
 const int=(x,n)=>Number.isInteger(x)&&range(x,0,n);
 const word=x=>typeof x==='string'&&x.length<=256;
 function validate(a){
  check(a&&word(a.title)&&['sky','space','earth','systems','discover','studio'].includes(a.kind));
  if(a.target!=null){
   check(StarLink.valid(a.target));
   const {catalog,key}=a.target;
   check(catalog==='host'?word(key):catalog==='hyg'?int(key,25569):catalog==='gaia'&&int(key,29999999))
  }
  if(a.pivotTarget!=null)check(StarLink.valid(a.pivotTarget));
  if(a.measure!=null)check(a.kind==='space'&&Asterisms.valid(a.measure));
  if(a.pivotHyg!=null)check(int(a.pivotHyg,25569));
  const nums=(o,keys)=>keys.split(' ').forEach(k=>check(range(o[k],-1e9,1e9)));
  const flags=(o,keys)=>keys.split(' ').forEach(k=>check(typeof o[k]==='boolean'));
  if(a.localSystem!=null){
   const l=a.localSystem;
   check(a.kind==='space'&&word(l.planet)&&range(l.days,-365250,1e14)&&range(l.distance,1e-10,1e7)&&
    [.1,.5,1,5,20].includes(l.rate)&&vector(l.offset,3));
   flags(l,'focused playing effects labels trueSize');
   if(l.eye!=null)check(vector(l.eye,3));
   if(l.seconds!=null)check(range(l.seconds,0,1e10));
   for(const name of ['star','earth','aligned','rings'])if(name in l)flags(l,name)
  }
  if(a.kind==='studio'){
   const p=a.project;
   if(p.shots||p.transition)check(FlightDirector.validate(p));
   if(p.sound!=null)check(['orbit','dawn','none'].includes(p.sound.score)&&range(p.sound.music,0,100)&&range(p.sound.voice,0,100)&&range(p.sound.offset,0,60));
   if(p.point!=null)check(!p.route&&!p.documentary&&FlightStory.valid(p.point));
   if(p.featured!=null)check(Array.isArray(p.route)&&Array.isArray(p.featured)&&p.featured.length===p.route.length&&p.featured.every(n=>n===null||word(n)));
   if(p.route){if(p.fx?.Closeup!=null)check(typeof p.fx.Closeup==='boolean');check(Array.isArray(p.route)&&p.route.length>0&&p.route.length<=6&&p.route.every(word));check(p.fx&&['Paths','Tracks','Text','Gas'].every(k=>typeof p.fx[k]==='boolean'))}
   if('square' in p){flags(p,'square');check(!(p.square&&p.portrait))}
   if('portrait' in p)flags(p,'portrait');
   if(p.documentary!=null)check(word(p.documentary));
   if(p.cycle!=null)check(!!p.documentary&&!p.route&&Number.isSafeInteger(p.cycle));
   if(p.annotation!=null)check(word(p.annotation)&&p.annotation.length<=62);
   check(word(p.name)&&Array.isArray(p.keys)&&range(p.keys.length,2,60)&&[6,10,15,20,30,45,60].includes(p.duration));
   check(int(a.tier,10)&&range(p.playhead,0,1));
   const validLook=l=>{
    for(const k of ['hosts','solo','titles','trails'])if(k in l)flags(l,k);
    if('population'in l)check(int(l.population,8));
    if('box'in l)check(vector(l.box,4));
    if('color'in l)check(int(l.color,4));
    for(const k of ['radius','history','minimum','opacity','field','size','light'])if(k in l)check(range(l[k],0,k==='history'?1e6:k==='radius'?2283:8));
   };
   validLook(p);check(int(p.color,4));
   p.keys.forEach((k,i)=>{
    nums(k,'t yaw pitch distance x y z fov bank year');
    check(range(k.t,0,1)&&(!i||k.t>p.keys[i-1].t)&&range(k.fov,15,110)&&range(k.distance,.0001,1e7));
    if(k.look)validLook(k.look)
   });
   check(p.keys[0].t===0&&p.keys.at(-1).t===1)
  }else if(a.kind==='earth'){
   if(a.pointing!=null)check(word(a.pointing));
   check((/^(?:[0-9]|10|custom|device)$/).test(a.city)&&range(a.date,Date.UTC(1900,0,1),Date.UTC(2100,0,1)-1));
   check(range(a.lat,-90,90)&&range(a.lon,-180,180)&&[100,1000,10000,100000,1000000].includes(a.span)&&range(a.offset,-a.span,a.span));
   check(Number.isInteger(a.selected)&&range(a.selected,-1,a.localGaia?149999:25569)&&(!a.track||observatory.bodies.includes(a.track)));
   nums(a,'rate direction az alt fov mag');check(range(a.fov,4,155)&&range(a.mag,1,17));
   flags(a,'clock lines labels grid air ghost localGaia pinned moon planets')
  }else if(a.kind==='systems'){
   check(word(a.body)&&word(a.host)&&int(a.view,3)&&range(a.zoom,.3,1e6));
   if(a.phase!=null)check(range(a.phase,0,1));
   for(const key of ['effects','wide','ringsOn','assume','dual','limb'])if(a[key]!=null)check(typeof a[key]==='boolean');
   if(a.linearU!=null)check(range(a.linearU,0,1));
   if(a.planetPpm!=null)check(int(a.planetPpm,10000));
   if(a.cycle!=null)check(a.view===3&&Number.isSafeInteger(a.cycle));
   if(a.visit!=null)check(a.visit===-1||int(a.visit,100));
   if(a.rate!=null)check([.05,.1,.25,.5,1,2,4].includes(a.rate));
   nums(a,'rotation tilt speed days');flags(a,'follow labels band');check(range(a.tilt,-1.55,1.55))
  }else{
   flags(a,'closed loop');check(range(a.tour,0,30));
   if(a.kind==='sky'){
    nums(a,'lon lat roll exposure');flags(a,'conf cand');
    check(range(a.fov,minSpan,360)&&range(a.den,0,1)&&word(a.method)&&int(a.min,8))
   }else{
    nums(a,'yaw pitch year starLight starSize trailOpacity trailYears ringWeight fieldLight');
    flags(a,'hostMode hostSolo hostLabels wideOrbit rings trails');
    check(word(a.pivot)&&int(a.section,3)&&range(a.dist,.00001,1e6)&&int(a.tier,10)&&int(a.population,8)&&int(a.starMode,4)&&vector(a.base,3)&&vector(a.hrBox,4));
    check([10000,100000,1000000].includes(a.timeLimit)&&ranges7.includes(a.hostRadius)&&int(a.hostMin,7));
    if(a.index!=null)check(int(a.index,29999999));
    if(a.visibility!=null){
     const s=a.visibility,o=s.origin;
     check(typeof s.enabled==='boolean'&&['G','V'].includes(s.band)&&range(s.limit,-2,20));
     if(o!=null)check(word(o.name)&&vector(o.p,3)&&vector(o.v,3)&&
       (o.idx==null||o.idx===-1||int(o.idx,29999999))&&(o.h==null||int(o.h,25569))&&
       (o.preview==null||typeof o.preview==='boolean')&&(o.fixed==null||typeof o.fixed==='boolean'))
    }
   }
  }
  return a
 }
 function parse(text){
  check(text.length<=250000);
  const data=JSON.parse(text,(key,v)=>{check(!['__proto__','constructor','prototype'].includes(key));return v});
  check(data.format==='gaia-explorer-1');
  return validate(data.view)
 }
 function serialize(a){return JSON.stringify({format:'gaia-explorer-1',view:validate(a)})}
 function encode(a){
  const s=serialize(a),u=new TextEncoder().encode(s);
  return btoa(Array.from(u,n=>String.fromCharCode(n)).join('')).replaceAll('+','-').replaceAll('/','_').replaceAll('=','')
 }
 function decode(str){
  check(str.length<90000);
  return parse(new TextDecoder().decode(Uint8Array.from(atob(str.replaceAll('-','+').replaceAll('_','/')),s=>s.charCodeAt(0))))
 }
 let bad=[],blocked=false;
 try{const list=JSON.parse(localStorage.getItem(S)||'[]');if(!Array.isArray(list))throw Error();for(const item of list){try{items.push(validate(item))}catch{bad.push(item)}}}catch{blocked=true}
 function persist(list){
  if(blocked){report("Existing library is unreadable. Use Export file to preserve your work.");return false}
  try{localStorage.setItem(S,JSON.stringify([...list,...bad]));items=list;refresh();return true}
  catch{report('Device storage is unavailable. Use Export file.');return false}
 }
 function refresh(){
  const l=$('xShelf'),r=$('xRecent');l.replaceChildren();r.replaceChildren();
  if(!items.length)l.textContent='Saved views and Studio projects appear here.';
  if(bad.length||blocked)report('Some saved items could not be opened. Originals preserved.');window.Desk?.sessions();schedulePaint();
  items.forEach((a,i)=>{
   const box=document.createElement('div');l.append(box);
   X.row(box,a.title,a.kind,()=>X.go(a.kind,a));
   const remove=X.btn('×',()=>{const original=items;if(persist(items.filter((_,j)=>i!==j))){
    report('Removed. ');$('xStatus').append(X.btn('Undo',()=>{if(persist(original))report('Restored.')}))
   }});remove.setAttribute('aria-label','Remove '+a.title);box.append(remove)
  });
  if(!X.places.length)r.textContent='Visit another view to start a trail.';
  for(const a of X.places.slice(-5).reverse())X.row(r,a.title,a.kind,()=>X.go(a.kind,a))
 }
 function open(){
  current=X.snapshot();
  X.open('collection');$('xCopy').hidden=true;$('xName').value=current.title;
  put('xKind',current.kind==='studio'?'Studio project':current.kind+' view');
  report(current.kind==='earth'&&['custom','device'].includes(current.city)?'Your local copy keeps coordinates. Shared links and files round them to the nearest degree.':'Views and projects are saved in this browser. Export a file for a backup.');
  refresh();checkCache()
 }
 function named(external=false){
  const a=JSON.parse(JSON.stringify(current));
  a.title=$('xName').value.trim()||a.title;
  if(a.project)a.project.name=a.title;
  if(external&&a.kind==='earth'&&['custom','device'].includes(a.city)){
   a.city='custom';a.lat=Math.round(a.lat);a.lon=Math.round(a.lon);a.title=a.title==='My location'?'Earth':a.title
  }
  return validate(a)
 }
 // One-tap Studio save: the Library drawer stays for rename, export and sharing.
 const badge=document.createElement('span'),toast=document.createElement('div');
 badge.id='xSaved';badge.hidden=true;badge.setAttribute('role','status');$('xStudio').before(badge);
 toast.id='xToast';toast.hidden=true;toast.setAttribute('role','status');document.body.append(toast);
 let savedKey=null,savedName='',toastTimer=0,paintTimer=0;
 const pkey=a=>JSON.stringify({...a.project,playhead:0});
 function say(t){toast.textContent=t;toast.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>{toast.hidden=true},3400)}
 function paint(){
  if(!cinema.active){badge.hidden=true;return}
  let a;try{a=X.snapshot();if(a.kind!=='studio')return}catch{return}
  const k=pkey(a),name=a.project.name,match=items.find(b=>b.project&&pkey(b)===k);
  if(match){savedKey=k;savedName=match.title}
  const clean=savedKey===k;
  badge.textContent=clean?savedName:name;badge.hidden=false;
  badge.dataset.state=clean?'saved':'dirty';
  badge.setAttribute('aria-label',(clean?savedName:name)+(clean?' · saved on this device':' · unsaved changes'))
 }
 function schedulePaint(){clearTimeout(paintTimer);paintTimer=setTimeout(paint,450)}
 function quick(){
  let a;
  try{a=X.snapshot();if(a.kind!=='studio')return open();a.title=a.project.name||a.title;a=validate(a)}
  catch{return say('This film cannot be saved yet. Wait for the scene to finish loading.')}
  const rest=items.filter(b=>!(b.kind==='studio'&&b.title===a.title));
  if(rest.length>=80)return say('Shelf full. Open Library, export and remove a project first.');
  if(!persist([a,...rest]))return say('Not saved. Open Library to export a file instead.');
  savedKey=pkey(a);savedName=a.title;say('Saved “'+a.title+'” to this browser');paint()
 }
 $('xLibrary').onclick=open;$('xStudio').onclick=quick;
 for(const t of ['input','change','pointerup','keyup'])$('studio').addEventListener(t,schedulePaint);
 new MutationObserver(schedulePaint).observe($('studio'),{attributes:true,attributeFilter:['hidden']});
 $('xSave').onclick=()=>{
  try{if(items.length>=80)return report('Shelf full. Export and remove a view first.');
   if(persist([named(),...items]))report('Saved to this browser.')
  }catch{report('This view cannot be saved yet. Wait for the scene to finish loading.')}
 };
 $('xFile').onclick=()=>{
  try{
   const b=new Blob([serialize(named(true))],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='Gaia-Explorer.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
  }catch{report('Unable to export this view.')}
 };
 $('xImport').onclick=()=>$('xUpload').click();
 $('xUpload').onchange=async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  try{check(f.size<250000);const a=parse(await f.text());await X.go(a.kind,a)}
  catch{report('Choose a valid Gaia Explorer JSON file.')}
 };
 $('xShare').onclick=async()=>{
  try{
   const href=location.origin+'/explorer/#journey='+encode(named(true));
   if(href.length>16000)return report('This cut is too long for a link. Export a file instead.');
   try{await navigator.clipboard.writeText(href);report('Link copied. Larger star samples are optional for the recipient.')}
   catch{const e=$('xCopy');e.hidden=false;e.value=href;e.select();report('Copy the selected link.')}
  }catch{report('Unable to create this link.')}
 };
 function receive(){
  if(!location.hash.startsWith('#journey='))return;
  try{const a=decode(location.hash.slice(9));X.go(a.kind,a)}
  catch{note('The shared journey is incomplete or invalid.')}
 }
 window.addEventListener('hashchange',receive);receive();
 const message=t=>put('offlineState',t);
 const offline=$('xOffline');
 async function checkCache(){
  if(!navigator.serviceWorker||!window.caches){offline.disabled=true;message('Offline storage requires a supported browser over HTTPS.');return}
  try{
   const keys=await caches.keys();
   if((await Promise.all(keys.filter(k=>k.startsWith('gx-travel-')).map(async k=>(await caches.open(k)).match('/explorer/ready')))).some(Boolean)){offline.textContent='Refresh essentials';message('Offline pack saved. Open /explorer/ directly when offline. Larger samples and archive queries need a connection.')}
  }catch{}
 }
 offline.onclick=async()=>{
  offline.disabled=true;
  try{
   message('Preparing offline storage…');
   await navigator.serviceWorker.register('/explorer/sw.js',{scope:'/explorer/'});
   const reg=await navigator.serviceWorker.ready,pipe=new MessageChannel();
   await new Promise((resolve,reject)=>{
    const timeout=setTimeout(()=>reject(Error()),150000);
    pipe.port1.onmessage=e=>{
     if(e.data.progress){message(e.data.progress);return}
     clearTimeout(timeout);if(e.data.ok)resolve();else reject(Error())
    };
    reg.active.postMessage('download',[pipe.port2])
   });
   await checkCache()
  }catch{message('Download incomplete. Check available storage and connection, then retry.')}
  finally{offline.disabled=false}
 };
 return {validate,encode,decode,parse,refresh,protect(a){
  try{const key=p=>JSON.stringify({...p,playhead:0});
   if(items.some(b=>b.project&&key(b.project)===key(a.project)))return true;
   return items.length<80&&persist([validate({...a,title:'Draft · '+a.title}),...items])
  }catch{return false}
 }}
})();

cinema.archive=Journeys.protect;
