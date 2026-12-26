'use strict';
// Practice begin
// Practice mode for a planet outside the planner's target list (tasks 051/053). Pure: catalog records in, labelled
// values and wording out, so a test can run it over every planet. info is the planets.json record and sight the
// Sightlines record (both NASA Exoplanet Archive); sibling is a planner record of the same host, for its magnitude.
// Nothing here is a prediction: practice timing is always artificial.
const Practice=(()=>{
 const pos=v=>Number.isFinite(v)&&v>0;
 const ARCHIVE='NASA Exoplanet Archive',PLACEHOLDER='Placeholder, not measured';
 // Host V magnitude packed by scripts/pack-vmag.py.
 const VMAG=ARCHIVE+' pscomppars (sy_vmag), accessed 26 Dec 2026';
 function model(info,sight={},sibling=null){
  // The archive's transit flag also covers planets first found another way, such as HD 209458 b.
  const known=info.method==='Transit'||!!sight.transit;
  const placeholders=[],placeholder=(name,v)=>{placeholders.push(name);return {v,source:PLACEHOLDER,placeholder:true}};
  const ratio=pos(info.r)&&pos(info.rs)?100*(info.r*.0091577/info.rs)**2:0;
  const depth=pos(sight.depth)&&sight.depth<100?{v:sight.depth,source:ARCHIVE}:
   pos(sight.k)&&sight.k<1?{v:100*sight.k**2,source:'Derived: archive (Rp/R★)²'}:
   ratio>0&&ratio<15?{v:ratio,source:'Estimate from catalog radii'+(info.estimated?' (planet radius estimated)':'')}:
   placeholder('dip',1);
  const hours=pos(sight.hours)?{v:sight.hours,source:ARCHIVE}:placeholder('transit length',2);
  const mag=sibling&&Number.isFinite(sibling.mag)?{v:sibling.mag,band:sibling.band,source:ARCHIVE+', same host star'}:
   Number.isFinite(info.sy_vmag)?{v:info.sy_vmag,band:'V',source:VMAG}:{...placeholder('magnitude',10),band:'V'};
  const period=pos(info.period)?{v:info.period,source:ARCHIVE}:{v:null,source:'Unknown'};
  const found='Discovered by '+(info.method?info.method.toLowerCase():'an unrecorded method')+(pos(info.discovery)?' in '+info.discovery:'')+'.';
  const unlisted="Not in the planner's target list: no observing prediction.";
  const transit=known?'This planet is known to transit.':'No transit is known for this planet, so the dip is hypothetical.';
  const values=placeholders.length?'Placeholder values, not measurements: '+placeholders.join(', ')+'.':'Dip, length and magnitude come from catalog values, labelled below.';
  return {known,period,depth,hours,mag,placeholders,
   summary:unlisted+' '+transit+' '+found,
   note:'Practice with artificial timing. '+unlisted+' '+transit+' '+values}
 }
 return {model}
})();
// Practice end
(()=>{
const $=id=>document.getElementById(id),put=(id,t)=>$(id).textContent=t,show=(id,b)=>$(id).hidden=!b;
const {cap,day,min}=Lab,fmt=(n,k=1)=>Number.isFinite(n)?n.toFixed(k).replace(/^-0(\.0+)?$/,'0$1'):'—';
const node=(tag,text)=>{const a=document.createElement(tag);a.textContent=text;return a};
const button=(title,fn)=>{let b=node('button',title);b.type='button';b.onclick=fn;return b};
const store=(k,x)=>{try{localStorage.setItem('gx.research.'+k,JSON.stringify(x));return true}catch{return false}};
const read=(k,x)=>{try{return JSON.parse(localStorage.getItem('gx.research.'+k))??x}catch{return x}};
let timer;
const toast=t=>{clearTimeout(timer);put('alert',t);show('alert',true);timer=setTimeout(()=>show('alert',false),5500)};
function download(name,body,type='text/plain'){
 const a=document.createElement('a');a.download=name;
 a.href=URL.createObjectURL(body instanceof Blob?body:new Blob([body],{type}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
async function copy(t){try{await navigator.clipboard.writeText(t);toast('Copied')}catch{prompt('Copy this text',t)}}
const safe=n=>n.replace(/[^a-zA-Z0-9.+-]/g,'-');
const sites=Site.places;
const scopes={'Seestar S50':[50,.73,1.29,20],'Seestar S30':[30,1.22,2.16,20],'100 mm refractor':[100,1.2,.8,30],'200 mm reflector':[200,.65,.45,45],'Custom':[50,.73,1.29,20]};
const params={ap:['Aperture (mm)',10,2000],sec:['Exposure (s)',1,600],width:['Field width (°)',.02,12],height:['Field height (°)',.02,12],pad:['Baseline each side (min)',30,180],cut:['Minimum altitude (°)',5,85],noise:['Reference scatter (%)',.1,15]};
function options(id,labels){for(const t of labels){let o=node('option',t);o.value=t;$(id).append(o)}}
options('city',[...Object.keys(sites),'Custom']);options('scope',Object.keys(scopes));
for(const [id,[t,low,high]] of Object.entries(params)){
 const l=node('label',t),i=document.createElement('input');i.id=id;i.type='number';i.min=low;i.max=high;i.step='any';i.required=true;l.append(i);$('params').append(l)
}
const defaults={city:'Columbus, OH',lat:39.9612,lon:-82.9988,zone:'America/New_York',scope:'Seestar S50',ap:50,width:.73,height:1.29,sec:20,pad:45,cut:25,noise:1.5};
let s=read('site',null)||{...defaults,sample:true},dateTouched=false,catalog=[],hosts=new Set(),events=[],e,tab='plan',data=[],origin='',kind='',userSeries,partner,fields,stars=[],logs=read('logs',[]);
let picked=null,allView=false,now=Date.now(),allPlanets={},allSystems=[];
// Explorer owns the one URL parser and name folding (ExplorerURL in navigation.js). Research runs in its frame and
// borrows both; opened alone with ?embedded it reads its own address.
const url=new URL(location.href);
const U=(()=>{try{return parent.ExplorerURL||null}catch{return null}})();
const q=U?U.read(url.search,url.hash).params:url.searchParams;
const nameKey=n=>U?U.norm(n):String(n).toLowerCase();
const catalogName=(names,input)=>names.find(n=>n===input)||names.find(n=>nameKey(n)===nameKey(input))||input;
const time=(t,opt)=>Site.format(t,s.zone,opt);
const clock=t=>time(t)+' '+Site.offset(t,s.zone);
const dayname=t=>time(t,{weekday:'short',month:'short',day:'numeric'});
const iso=t=>new Date(t).toISOString();
const nights=t=>Lab.relative(t,s);
const same=(a,b)=>a&&b&&a.p.name===b.p.name&&a.n===b.n;
function setSite(a){['lat','lon','zone'].forEach((k,i)=>$(k).value=a[i])}
$('city').onchange=()=>{const a=sites[$('city').value];if(a)setSite(a)};
for(const k of ['lat','lon','zone'])$(k).oninput=()=>$('city').value='Custom';
$('scope').onchange=()=>['ap','width','height','sec'].forEach((id,i)=>$(id).value=scopes[$('scope').value][i]);
for(const k of ['ap','width','height'])$(k).oninput=()=>$('scope').value='Custom';
$('setup').onclick=()=>{for(const k of Object.keys(defaults))$(k).value=s[k];put('fix','');$('settings').showModal()};
$('cancel').onclick=()=>$('settings').close();
// The browser is asked for a location only from a tap on one of these buttons, never on load.
function locate(done,say){
 if(!navigator.geolocation)return say('Location unavailable. Type a place or coordinates.');
 say('Locating…');navigator.geolocation.getCurrentPosition(({coords})=>done([+coords.latitude.toFixed(5),+coords.longitude.toFixed(5),Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC']),()=>say('Location unavailable. Type a place or coordinates.'),{timeout:12000})
}
$('locate').onclick=()=>locate(a=>{$('city').value='Custom';setSite(a);put('fix','Check your local time zone.')},t=>put('fix',t));
function chooseSite(x,message){
 if(!canSwitch())return false;
 s={...defaults,...s,...x};dateTouched=false;
 $('siteCard').hidden=true;put('siteHint',s.sample?'Sample site and telescope · set your own site below':'Your site · stored on this device only');
 if(!store('site',s))toast('Settings apply until you leave this page.');
 else if(message)toast(message);
 if(picked&&!picked.practice)picked=Lab.event(picked.p,picked.n,s);
 resetDate();refresh(true);return true
}
$('useGeo').onclick=()=>locate(a=>chooseSite({city:'Custom',lat:a[0],lon:a[1],zone:a[2],sample:false},'Using your location. Check the time zone in Observing setup.'),t=>put('placeNote',t));
$('useSample').onclick=()=>chooseSite({...defaults,sample:true});
$('placeForm').onsubmit=a=>{
 a.preventDefault();
 const r=Site.parsePlace($('place').value,Intl.DateTimeFormat().resolvedOptions().timeZone);
 if(r.error)return put('placeNote',r.error);
 put('placeNote',r.note);
 chooseSite({city:r.city,lat:r.lat,lon:r.lon,zone:r.zone,sample:false})
};
for(const name of Object.keys(sites)){const o=document.createElement('option');o.value=name;$('placeList').append(o)}
$('config').onsubmit=a=>{
 a.preventDefault();const x={};
 for(const k in defaults)x[k]=typeof defaults[k]==='string'?$(k).value.trim():+$(k).value;
 try{Lab.noon('2026-12-19',x.zone)}catch{return put('fix','Use an IANA zone such as America/New_York.')}
 if(!canSwitch())return;
 const moved=Math.abs(x.lat-s.lat)>1e-6||Math.abs(x.lon-s.lon)>1e-6||x.zone!==s.zone;
 x.sample=!!s.sample&&!moved;
 s=x;$('siteCard').hidden=true;put('siteHint',s.sample?'Sample site and telescope · set your own site below':'Your site · stored on this device only');if(moved)dateTouched=false;if(!store('site',s))toast('Settings apply until you leave this page.');
 $('settings').close();if(picked&&!picked.practice)picked=Lab.event(picked.p,picked.n,s);if(!dateTouched)resetDate();refresh(true)
};
function resetDate(){$('date').value=Site.tonight(Date.now(),s.zone);dateTouched=false}
function canSwitch(){return !busy&&!watcher||(!busy&&confirm('Stop watching this folder and change sessions?')&&(stopWatch(),true))}
const planKeys={lost:'lostPct',sky:'skyFactor',ext:'planExt',overhead:'overhead',floor:'noiseFloor'};
let scenario={};
for(const [key,id] of Object.entries(planKeys)){
 const input=$(id),saved=read('assumptions',{})[key];
 if(Number.isFinite(saved)&&saved>=+input.min&&saved<=+input.max)input.value=saved;
 scenario[key]=+input.value
}
$('applyNight').onclick=()=>{
 for(const id of Object.values(planKeys))if(!$(id).value||!$(id).checkValidity())return toast('Check the observing assumptions.');
 if(!canSwitch())return;
 for(const [key,id] of Object.entries(planKeys))scenario[key]=+$(id).value;
 store('assumptions',scenario);
 if(sim&&sim.camera.config.overhead!==scenario.overhead){pauseSim();sim=null}
 refresh();$('conditions').open=false
};
function refresh(force=false,first=false){
 activeNight="";
 if(!catalog.length)return;
 put('locationName',(s.city==='Custom'?fmt(s.lat,2)+'°, '+fmt(s.lon,2)+'°':s.city)+(s.sample?' · sample site':''));put('rig',s.scope);
 if(!$('date').value||!$('date').checkValidity())resetDate();
 const from=Lab.noon($('date').value,s.zone),to=Lab.noon(nights(from+ +$('days').value*day),s.zone);
 now=Date.now();
 const term=$('query').value.trim().toLowerCase().replace(/[- ]/g,'');
 const matched=catalog.filter(p=>p.name.toLowerCase().replace(/[- ]/g,'').includes(term));
 const specify=!!term&&matched.length<=12;
 events=Lab.plan(matched,s,from,to,specify);
 if(!specify&&+ $('days').value===1&&from<=now&&to>now)events=events.filter(v=>v.start>=now);
 for(const v of events){
  const f=Workbench.forecast(v,s,scenario);
  v.score=(f.power==null?0:f.snr)*Math.min(1,v.moon/45)*Math.sin(v.alt*Math.PI/180)/(1+v.err/10)
 }
 if($('order').value==='score'&&!specify)events.sort((a,b)=>b.score-a.score);
 if($('order').value==='time')events.sort((a,b)=>a.mid-b.mid);
 if($('order').value==='deep')events.sort((a,b)=>b.p.depth-a.p.depth);
 if(from<=now&&to>now)events.sort((a,b)=>(a.start<now)-(b.start<now));
 allView=false;
 if(picked){
  const match=events.find(v=>same(v,picked));
  if(match)picked.score=match.score;
  else if(!picked.practice){const f=Workbench.forecast(picked,s,scenario);picked.score=(f.power==null?0:f.snr)*Math.min(1,picked.moon/45)*Math.sin(picked.alt*Math.PI/180)/(1+picked.err/10)}
 }
 if(!events.length&&specify&&matched.length){
  events=matched.map(p=>Lab.event(p,Math.ceil((Lab.bjd(from,p,s)-p.epoch)/p.period),s));allView=true
 }
 // Presentation only: windows that clear your limits come first. The pinned target stays listed, badged, after them.
 events=Site.arrange(events,picked);
 const current=force||first||picked?null:events.find(v=>same(v,e));
 show('workspace',!!events.length);if(!events.length){
  pauseSim();stopBlink();
  $('navExplore').href='../?explore=1';$('navStudio').href='../?studio=1'
 }
 if(events.length)select(current||picked||events[0],force);
 else{calendarStrip();put('total','No matches');const trial=node('a','Practice with HD 189733 b →');trial.href='./?target=HD%20189733%20b&tab=simulator';$('results').replaceChildren(node('p','No qualifying events. Try more nights, a different altitude limit or an exact target name.'),trial)}
 show('reset',!!term||!!picked||!events.length)
}
// "Tonight" is the first night of the range for the site; any other night is named as such.
function badge(v){
 const t=Lab.noon(Site.tonight(now,s.zone),s.zone);
 return 'Not observable from your site '+(v.mid>=t&&v.mid<t+day?'tonight':'that night')
}
const practiceOnly=a=>a.length&&a.every(v=>v.practice);
function list(){
 calendarStrip();
 const start=activeNight&&Lab.noon(activeNight,s.zone),end=start&&Lab.noon(nights(start+day),s.zone);
 const visible=activeNight?events.filter(v=>v.ok&&v.mid>=start&&v.mid<end):events;
 const blocked=visible.filter(v=>!v.practice&&!v.ok).length,clear=visible.filter(v=>!v.practice&&v.ok).length;
 put('total',allView?'Next known events':practiceOnly(visible)?'Practice only':clear+' observable events'+(blocked?' · '+blocked+' not observable':''));
 const out=$('results');out.replaceChildren();
 for(const v of visible){
  const b=button('',()=>{if(canSwitch()){choice=v.p.name;if(e?.practice&&!v.practice)tab='plan';select(v);if(innerWidth<791)$('hero').scrollIntoView({block:'start'})}});
  b.setAttribute('aria-current',String(same(e,v)));
  b.append(node('b',v.p.name),node('span',fmt(v.p.depth,2)+'%'),node('small',v.practice?'Practice only · artificial timing':dayname(v.mid)+' · '+clock(v.mid)+' · '+(v.end<now?'Past':v.start<now?'Started':v.ok?'↑ '+fmt(v.alt,0)+'° min':'Not observable')));
  if(!v.practice&&!v.ok){const m=node('small',badge(v)+'. '+Site.why(v,s.cut).join('; ').replace(/^./,c=>c.toUpperCase())+'.');m.className='unobservable';b.append(m)}
  out.append(b)
 }
}
function filter(first){if(!canSwitch())return;picked=null;refresh(false,first===true)}
for(const id of ['order','date','days'])$(id).onchange=()=>{if(id==='date')dateTouched=true;filter()};
let searchTimer;$('query').oninput=()=>{clearTimeout(searchTimer);searchTimer=setTimeout(filter,290)};
$('reset').onclick=()=>{if(canSwitch()){$('query').value='';$('days').value=7;resetDate();filter()}};
const pages={plan:'Window',finder:'Finder',simulator:'Telescope',light:'Light curve',frames:'Frames',series:'Multi-night',other:'Astrometry',log:'Sessions',team:'Campaign'};
const groups={Plan:['plan','finder'],Practice:['simulator'],Analyze:['light','frames','series','other'],Log:['log','team']};
let comparison=null,showModel=true;
$('revealModel').onclick=()=>{showModel=!showModel;put('revealModel',showModel?'Hide model and fit':'Reveal model and fit');$('revealModel').setAttribute('aria-pressed',String(showModel));light()};
for(const [name,tools] of Object.entries(groups)){
 const b=button(name,()=>goto(tools.find(id=>!e.practice||['simulator','light','other'].includes(id))));
 b.id='group'+name;$('groups').append(b)
}
$('siteHint').after($('setup'));
$('heroSite').onclick=()=>$('siteCard').hidden?$('setup').onclick():$('siteCard').scrollIntoView({block:'start'});
put('siteHint',s.sample?'Sample site and telescope · set your own site below':'Your site · stored on this device only');$('siteCard').hidden=!!read('site',null);
function memo(){
 if(!catalog.length||etzShown())return;
 if(e&&$('notes').value!==(logs.find(l=>l.name===e.p.name&&l.n===e.n)?.notes||''))store('draft.'+e.p.name+'.'+e.n,$('notes').value.slice(0,8000));
 try{sessionStorage.setItem('gx.plan',JSON.stringify({date:$('date').value,days:$('days').value,query:$('query').value,order:$('order').value,tab,activeNight,planet:(comparison?.previous||e)?.p.name,cycle:(comparison?.previous||e)?.n,choice,scroll:$('results').scrollTop,observation:comparison?.name,visit:comparison?.cycle,top:scrollY,ref:overlay?.cycle}))}catch{}
}
window.canReplace=()=>canSwitch()&&(!['csv','fits','watch','sim'].includes(kind)||confirm('Changing targets replaces the current measurements. Save this session first if you need them. Continue?'));
// The planner picks targets of its own ("Best fit", a night's first window). `chosen` marks the ones the user asked
// for (link, tap, saved session, exact name in the search box); only those may move the Explorer's target chip.
let choice=null;
const typed=t=>String(t).toLowerCase().replace(/[- ]/g,'');// the search box's own folding
const chosen=()=>e.p.name===choice||typed($('query').value)===typed(e.p.name);
// In the Earth Transit Zone view the target is the selected planet host, if any: the user tapped it, and a star with
// several planets stays a star.
const etzTarget=()=>{const h=etz.selected;return h?.host?{planet:h.planets.length===1?h.planets[0]:null,host:h.host,cycle:null,chosen:true}:null};
window.activeTarget=()=>etzShown()?etzTarget():e?.p?{planet:e.p.name,host:e.p.host,cycle:filmCycle(),chosen:chosen()}:null;
window.savePlan=memo;addEventListener('pagehide',memo);setInterval(()=>{if(!document.hidden&&parent.Desk?.researching)memo()},1200);
$('uncompare').onclick=()=>{
 const prior=comparison;comparison=null;show('comparison',false);
 if(prior?.previous){select(prior.previous);goto(prior.tab);if(prior.data){data=prior.data;kind=prior.kind;origin=prior.origin;sourceInfo=prior.sourceInfo;overlay=prior.overlay;draw()}}
 else refresh()
};
for(const id in pages){let b=button(pages[id],()=>goto(id));b.id='tab-'+id;$('tabs').append(b)}
function goto(id){
 if(id!=='other')stopBlink();if(id!=='simulator')pauseSim();tab=Object.hasOwn(pages,id)?id:'plan';
 for(const k in pages){show(k,k===tab);$('tab-'+k).classList.toggle('active',k===tab);$('tab-'+k).setAttribute('aria-pressed',String(k===tab))}
 const group=Object.keys(groups).find(k=>groups[k].includes(tab));
 for(const [k,tools] of Object.entries(groups)){
  const b=$('group'+k);b.hidden=!!e?.practice&&['Plan','Log'].includes(k);
  b.setAttribute('aria-pressed',String(k===group));
  for(const id of tools)show('tab-'+id,k===group&&(!e?.practice||['light','other','simulator'].includes(id)))
 }
 $('tabs').hidden=group==='Practice';
 if(e)draw()
}
function draw(){
 if(tab==='series')stackVisits();if(tab==='simulator')virtualView();if(tab==='plan')altitude();if(tab==='finder')finder();if(tab==='light')light();if(tab==='other'){phase();if(!plate)openPlate(0)}if(tab==='team')compare()
}
function pairs(id,rows){$(id).replaceChildren(...rows.map(([label,value,source])=>{const d=node('div','');d.append(node('span',label),node('strong',value));if(source)d.append(node('small',source));return d}))}
function select(v,force=false){
 if(comparison&&(comparison.name!==v.p.name||comparison.cycle!==v.n)){comparison=null;show('comparison',false)}
 if(e&&!same(e,v)&&$('notes').value!==(logs.find(l=>l.name===e.p.name&&l.n===e.n)?.notes||''))store('draft.'+e.p.name+'.'+e.n,$('notes').value.slice(0,8000));
 const changed=!same(e,v)||force;
 const keepCurve=force&&same(e,v)&&kind!=='demo';
 for(const id of ['plan','finder','frames','log','team','series'])show('tab-'+id,!v.practice);
 show('save',!v.practice);show('nextWindow',!v.practice);$('csv').hidden=true;
 $('csv').parentElement.hidden=!!v.practice;
 if(v.practice&&!['simulator','light','other'].includes(tab))tab='simulator';
 e=v;list();const p=e.p;if(!v.practice)predict();
 put('night',dayname(e.mid)+' '+time(e.mid,{year:'numeric'})+' · '+clock(e.mid)+' midpoint');put('planet',p.name);
 if(typeof Spectra!=='undefined')Spectra.slot($('spectrumSlot'),p.name);
 put('summary',p.band+' '+fmt(p.mag,2)+'   ·   '+fmt(p.period,3)+' day orbit   ·   '+(e.ok?'Full window above '+s.cut+'°':badge(e)));
 show('visit',!!allPlanets[p.name]);show('makeFilm',!!Workbench.template(p,allPlanets[p.name]));


 pairs('stats',[[p.estimate?'Estimated depth':'Published depth',fmt(p.depth,2)+'%'],['Transit length',fmt(e.half*2,0)+' min'],['Timing ±1σ',fmt(e.err,1)+' min'],['Min. altitude',e.alt===-90?'—':fmt(e.alt,0)+'°']]);
 $('timing').replaceChildren(...[['Start session',e.start],['Ingress',e.mid-e.half*min],['Egress',e.mid+e.half*min],['End session',e.end]].map(([t,x])=>{
  const d=node('div','');d.append(node('span',t+' · '+time(x,{day:'numeric',month:'short'})),node('strong',time(x)),node('small',iso(x).slice(11,16)+' UTC · '+iso(x).slice(5,10)));return d
 }));
 put('zoneLabel','Local: '+s.zone+' · '+Site.offset(e.mid,s.zone));put('sky','Moon '+fmt(e.moon,0)+'° away at midpoint · '+s.pad+' min baseline per side');
 const issues=[!e.practice&&!e.ok?badge(e)+': '+(Site.why(e,s.cut).join('; ')||'outside your limits')+'.':'',e.end<now?'Past event.':e.start<now?'Session has already started.':'',e.sun>-12?'Twilight or daylight overlaps the session.':'',e.alt<s.cut?'Target falls below your altitude limit.':'',e.err>10?'Large timing uncertainty. Check current predictions.':'',e.moon<30?'Nearby Moon.':'',p.depth<Lab.scatter(p,s)?'Modeled single-frame scatter exceeds the dip. Inspect the simulation.':''].filter(Boolean);
 put('warning',issues.join(' ')||'Clear of the selected horizon and twilight limits. Check weather and detector saturation.');
 put('coords','Copy RA '+fmt(p.ra,5)+'°  Dec '+fmt(p.dec,5)+'°');
 $('coords').onclick=()=>copy(p.ra+', '+p.dec);
 $('source').href='https://exoplanetarchive.ipac.caltech.edu/overview/'+encodeURIComponent(p.name);
 put('uncertainty',(p.ref||'')+' · '+fmt(p.epoch,8)+' BJD-TDB + '+e.n+' × '+p.period+' d. '+(p.estimate?'Approximate depth from squared radius ratio.':'Archive transit depth.')+' Approximate frame count '+Math.floor((e.end-e.start)/(s.sec+scenario.overhead)/1000)+' allowing '+scenario.overhead+' s overhead.');
 if(v.practice){
  const m=v.model;
  put('night','Virtual telescope · practice only');
  put('summary',m.summary);
  pairs('stats',[
   ['Injected dip',fmt(m.depth.v,3)+'%',m.depth.source],
   ['Transit length',fmt(m.hours.v*60,0)+' min',m.hours.source],
   [m.mag.band+' magnitude',fmt(m.mag.v,m.mag.placeholder?0:2),m.mag.source],
   ['Orbital period',m.period.v==null?'Unknown':fmt(m.period.v,3)+' d',m.period.source]
  ]);
 }
 show('heroSite',!v.practice);
 put('heroSite','For '+$('locationName').textContent+(s.sample?' · set your site':' · change'));
 if(keepCurve){
  pauseSim();sim=null;referenceKey=0;stars=[];eclipse(p);
 }else if(changed){
  referenceKey=0;requestSerial++;overlay=null;sourceInfo=null;origin='Simulation';kind='demo';$('practiceName').value='';data=Lab.simulate(e,s);partner=null;userSeries=null;clearFrames();$('correct').checked=true;put('join','');put('point','');stars=[];put('notes','');loadEntry();eclipse(p);
 }
 visitLinks();goto(tab)
}
function eclipse(p){
 const c=$('eclipse'),ctx=c.getContext('2d'),w=c.width,h=c.height,img=ctx.createImageData(w,h),R=198;
 let seed=127;const rng=()=>((seed=seed*16807%2147483647)/2147483647);
 const noise=Array.from({length:65536},rng);
 function n(x,y,z){
  x/=z;y/=z;const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j;
  const at=(l,k)=>noise[(l&255)+((k&255)<<8)];
  return (1-v)*((1-u)*at(i,j)+u*at(i+1,j))+v*((1-u)*at(i,j+1)+u*at(i+1,j+1))-.5
 }
 const pr=R*Math.sqrt(p.depth/100);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=(x+y*w)*4,a=x-655,b=y-245,d=Math.hypot(a,b)/R,dp=Math.hypot(a+69,b+34),ch=img.data;
  if(d<1){
   const mu=Math.sqrt(1-d*d),f=(.28+.72*mu**.6)*(1+.13*n(x,y,25)+.24*n(x,y,6)+.31*n(x,y,2)+.09*(rng()-.5));
   const k=dp<pr?.015:dp<pr+1.4?.37:f;
   ch[i]=325*k;ch[i+1]=210*k**1.18;ch[i+2]=105*k*k;ch[i+3]=255
  }else{
   ch[i]=255;ch[i+1]=138;ch[i+2]=59;ch[i+3]=195*(.82*Math.exp(-30*(d-1))+.18*Math.exp(-4*(d-1)))
  }
 }
 ctx.putImageData(img,0,0)
}
function stamp(ms){return iso(ms).slice(0,19).replace(/[-:]/g,'')+'Z'}
const campaign=()=>location.origin+'/explorer/research/?target='+encodeURIComponent(e.p.name)+'&cycle='+e.n;
$('nextWindow').onclick=()=>{
 if(!e||e.practice||!canSwitch())return;
 const from=Date.now(),v=Site.nextWindow(e,Math.ceil((Lab.bjd(from,e.p,s)-e.p.epoch)/e.p.period),s,from,Lab.event);
 if(!v)return toast('No observable window for '+e.p.name+' from this site in the next year.');
 clearTimeout(searchTimer);picked=v;$('date').value=Site.tonight(v.mid,s.zone);dateTouched=true;refresh();
 toast('Next observable window: '+dayname(v.mid)+' · '+clock(v.mid))
};
$('calendar').onclick=()=>download(safe(e.p.name)+'.ics',['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Cullen Studios//Gaia Explorer//EN','BEGIN:VEVENT','UID:'+safe(e.p.name)+'-'+e.n+'@thecullenstudios.com','DTSTAMP:'+stamp(Date.now()),'DTSTART:'+stamp(e.start),'DTEND:'+stamp(e.end),'SUMMARY:'+e.p.name+' transit session','DESCRIPTION:Check forecast and ephemeris. Includes baseline.','URL:'+campaign(),'END:VEVENT','END:VCALENDAR',''].join('\r\n'),'text/calendar');
$('share').onclick=()=>copy(campaign());
const cyan='#92ebdd',gold='#ffcc8b',purple='#b6a4ff',ink='#afc3d9';
function canvas(id){
 const c=$(id),w=c.clientWidth||640,h=c.clientHeight||245,d=Math.max(1,Math.min(3,devicePixelRatio||1));
 c.width=Math.round(w*d);c.height=Math.round(h*d);
 const ctx=c.getContext('2d');ctx.scale(d,d);ctx.font='12px Inter, sans-serif';ctx.fillStyle='#0c1523';ctx.fillRect(0,0,w,h);return {w,h,ctx}
}
function plot(id,sets,title,axis,band){
 const {w,h,ctx:c}=canvas(id);let xmin=Infinity,xmax=-Infinity,lo=Infinity,hi=-Infinity;
 for(const a of sets)for(const [x,y] of a.v)if(Number.isFinite(y)){xmin=Math.min(x,xmin);xmax=Math.max(x,xmax);lo=Math.min(lo,y);hi=Math.max(hi,y)}
 if(!Number.isFinite(lo))return;
 const pad=Math.max(.05,(hi-lo)*.1);lo-=pad;hi+=pad;
 const x=v=>55+(v-xmin)/(xmax-xmin||1)*(w-73),y=v=>h-47-(v-lo)/(hi-lo)*(h-85);
 if(band){c.fillStyle='#89ebda12';c.fillRect(x(band[0]),32,x(band[1])-x(band[0]),h-75)}
 c.fillStyle=ink;c.fillText(title,5,16);
 c.textAlign='right';for(let i=0;i<5;i++){
  const val=lo+i*(hi-lo)/4;
  c.fillText(fmt(val,hi-lo>30?0:hi-lo<2?2:1),47,y(val)+4);c.fillStyle='#accaff21';c.fillRect(53,y(val),w-67,1);c.fillStyle=ink
 }
 c.textAlign='center';const cycles=axis==='Transit cycle';
 const n=Math.min(w<420?2:4,cycles?Math.max(1,xmax-xmin):4);
 for(let i=0;i<=n;i++){
  let u=xmin+(xmax-xmin)*i/n;
  if(cycles)u=Math.round(u);
  c.fillText(fmt(u,axis==='Phase'?2:0),Math.min(w-24,x(u)),h-25)
 }
 c.fillText(axis,w/2+15,h-4);
 for(const a of sets){
  c.fillStyle=c.strokeStyle=a.color;c.lineWidth=a.line||1.7;c.setLineDash(a.dash?[5,4]:[]);
  let prev=null;c.beginPath();
  for(const [u,v] of a.v)if(Number.isFinite(v)){
   if(a.dot){c.beginPath();c.arc(x(u),y(v),a.dot,0,Math.PI*2);c.fill()}
   else{if(prev==null||a.gap&&u-prev>a.gap)c.moveTo(x(u),y(v));else c.lineTo(x(u),y(v));prev=u}
  }
  if(!a.dot)c.stroke()
 }
}
function altitude(){
 const span=Math.min((e.end-e.mid)/min,720);
 const values=Array.from({length:81},(_,i)=>{const t=span*(i/40-1);return [t,Lab.horizon(e.p,e.mid+t*min,s).lat]});
 plot('alt',[{v:values,color:cyan,line:2.4},{v:[[-span,s.cut],[span,s.cut]],color:gold,dash:true}],'Altitude °  ·  shaded transit  ·  dashed limit','Minutes from midpoint',[-e.half,e.half])
}
const normalized=()=>Lab.reduce(data,e,$('correct').checked,+$('bin').value);
function light(){
 const d=normalized(),width=+$('bin').value;
 const predictFlux=(!e.practice&&Workbench.template(e.p,allPlanets[e.p.name]))||Lab.curve;
 const model=Array.from({length:161},(_,i)=>{let x=e.half*(i/60-4/3);return [x,predictFlux(x,e.half,e.p.depth)]});
 $('correct').disabled=data.every(x=>x.ref===1);
 displayMission();
 const fit=diagnostic(d);
 plot('flux',[...(overlay?[{v:overlay.rows,color:'#85b3ff',dot:2}]:[]),{v:d.a.map(q=>[q.x,q.y]),color:'#d1dbeb73',dot:1.55},{v:d.averaged.map(q=>[q.x,q.check]),color:purple,dash:true,gap:width*2},{v:d.averaged.map(q=>[q.x,q.y]),color:gold,gap:width*2},...(showModel?[{v:model,color:cyan,line:2.4}]:[]),...(fit.ok&&showModel?[{v:fit.curve,color:'#ff93a6',dash:true,line:2.6}]:[])],'Relative flux (%)','Minutes from midpoint',[-e.half,e.half]);
 show('modelLegend',showModel);show('fitLegend',showModel&&fit.ok);put('dataLabel',origin+' · '+data.length+' samples');
 show('checkLegend',data.some(x=>Number.isFinite(x.check)));
 $('correct').disabled=data.every(x=>x.ref===1);
 put('values','Expected '+fmt(e.p.depth,2)+'%    ·    Median dip '+fmt(d.dip,2)+'%    ·    Baseline RMS '+fmt(d.rms,2)+'%');
 const check=Workbench.validateCheck(data,e.half);
 put('refTest',check?'Check / comparison · '+check.n+' baseline frames · robust scatter '+fmt(check.noise,3)+'% · before-to-after change '+fmt(check.drift,3)+'%. '+(check.flag?'Drift flagged. Recheck both stars.':'No large drift flagged. This does not establish stability.'):kind==='tess'?'TESS pipeline flux. No local reference stars.':'Reference test needs four check-star measurements on each side of the transit.');
 put('analysis',(d.enough?'Descriptive estimate only.':'Insufficient baseline or in-transit samples. Depth withheld.')+(kind==='demo'?' Synthetic series with a cloud before ingress. Switch correction off to reveal it. Assumed frame scatter '+fmt(Lab.scatter(e.p,s),2)+'%.':kind==='sim'?' Virtual camera data. Exclude from scientific submissions.':' Verify the time scale, passband, comparison stars and outliers.'))
}
$('bin').onchange=$('correct').onchange=light;
function setData(a,k,t,info=null){
 Lab.reduce(a,e,true);sourceInfo=info;data=a;origin=t;kind=k;partner=null;put('join','');$('correct').checked=true;goto('light')
}
$('demo').onclick=()=>setData(Lab.simulate(e,s),'demo','Simulation');
function validateCurve(file){
 if(file.size>6000000)throw Error('Limit CSV files to 6 MB.');
}
function input(id,fn){$(id).onchange=async ev=>{
 const f=ev.target.files[0];ev.target.value='';if(!f)return;
 try{validateCurve(f);const selected=e,t=await f.text();if(selected===e)await fn(t,f)}catch(err){toast(err.message)}
}}
function imported(t,series=false){
 const tagged=t.startsWith('# GX '),meta=tagged?t.split('\n',1)[0].trim().split(' '):[];
 if(tagged&&meta[3]!=='example'&&!series&&(meta[3]!==encodeURIComponent(e.p.name)||+meta[4]!==e.n))throw Error('This export belongs to another transit.');
 const a=Lab.csv(tagged?t.slice(t.indexOf('\n')+1):t,e,s);
 return {a,sim:tagged&&meta[2]==='SIMULATED',tess:tagged&&meta[2]==='TESS'}
}
input('csv',t=>{const {a,sim,tess}=imported(t);setData(a,sim?'sim':tess?'tess':'csv',sim?'Simulated CSV':tess?'TESS · imported CSV':'Imported CSV')});
function csvText(){
 const ref=data.some(r=>r.ref!==1||Number.isFinite(r.check)),check=data.every(r=>Number.isFinite(r.check));
 return '# GX '+(synthetic()?'SIMULATED':kind==='tess'?'TESS':'IMPORTED')+' '+encodeURIComponent(e.p.name)+' '+e.n+'\nminutes,flux'+(ref?',comparison':'')+(check?',check':'')+'\n'+data.map(r=>[r.x,r.y,...ref?[r.ref]:[],...check?[r.check]:[]].join(',')).join('\n')
}
const synthetic=()=>kind==='demo'||kind==='sim';
const prefix=()=>safe(e.p.name)+'-'+e.n+(synthetic()?'-SIMULATED':kind==='tess'?'-TESS':'-import');
$('download').onclick=()=>download(prefix()+'.csv',csvText(),'text/csv');
function png(id,txt){
 const src=$(id),c=document.createElement('canvas');c.width=Math.max(760,src.width);c.height=src.height+95;
 const ctx=c.getContext('2d');ctx.fillStyle='#08111f';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(src,(c.width-src.width)/2,90);
 ctx.fillStyle=cyan;ctx.font='bold 23px sans-serif';ctx.fillText(e.p.name+'   ·   '+txt,18,32,c.width-36);
 ctx.fillStyle=ink;ctx.font='18px sans-serif';ctx.fillText('Gaia Explorer   /   '+Site.stamp(e.mid,s.zone)+'   /   '+(id==='flux'&&kind==='tess'?origin:s.scope),18,63,c.width-36);
 c.toBlob(b=>b&&download(safe(e.p.name+'-'+txt)+'.png',b))
}
$('graphSave').onclick=()=>png('flux',(synthetic()?'SIMULATED':kind==='tess'?'TESS':'IMPORTED')+' · Model / mean'+(overlay?' / '+overlay.label:''));
$('chartSave').onclick=()=>png('field','Gaia DR3 finder · '+$('angle').value+'°');
async function finder(){
 const p=e.p;
 if(!fields){
  $('field').getContext('2d').clearRect(0,0,1000,1000);put('fieldInfo','Loading Gaia DR3 fields…');
  try{fields=await Promise.all(['field-index.json','fields.bin'].map(async f=>{let r=await fetch(f);if(!r.ok)throw Error();return f.endsWith('bin')?r.arrayBuffer():r.json()}))}catch{put('fieldInfo','Field unavailable. Reconnect and retry.');return}
  if(e.p!==p)return
 }
 const z=fields[0][p.host];if(!z)return put('fieldInfo','No Gaia field available.');
 const view=new DataView(fields[1],...z),angle=+$('angle').value*Math.PI/180;
 const c=$('field').getContext('2d'),extent=Math.max(.2,Math.hypot(s.width,s.height)*.55),scale=465/extent;
 c.fillStyle='#040a14';c.fillRect(0,0,1000,1000);c.save();c.translate(500,500);
 c.fillStyle='#101f32';c.fillRect(-s.width*scale/2,-s.height*scale/2,s.width*scale,s.height*scale);
 c.strokeStyle='#86cfcf';c.lineWidth=2;c.strokeRect(-s.width*scale/2,-s.height*scale/2,s.width*scale,s.height*scale);
 c.strokeStyle='#b1def837';c.beginPath();c.arc(0,0,.78*scale,0,2*Math.PI);c.stroke();
 stars=[];
 for(let k=0;k<view.byteLength;k+=6){
  const u=view.getInt16(k,true)/36000,v=view.getInt16(k+2,true)/36000,b=view.getUint8(k+4);
  const x=u*Math.cos(angle)-v*Math.sin(angle),y=v*Math.cos(angle)+u*Math.sin(angle);
  const star={x,y,mag:(b&127)/8,variable:b>=128,color:view.getInt8(k+5)/25,d:Math.hypot(u,v),index:k/6+1};
  stars.push(star);
  c.fillStyle=star.color>1.5?'#ffdec2':'#e3efff';c.beginPath();c.arc(x*scale,y*scale,cap(14-star.mag*.88,1.8,9),0,2*Math.PI);c.fill()
 }
 const primary=stars.find(x=>x.d<.002);
 
 const choices=Workbench.candidates(stars,s,p.mag);
 const good=choices.slice(0,4);
 const auto=node('option','Auto · best available');auto.value='0';
 $('refChoice').replaceChildren(auto,...choices.slice(0,30).map((a,i)=>{const o=node('option','#'+a.index+' · G '+fmt(a.mag,1)+' · '+fmt(a.d*60,1)+'′');o.value=String(a.index);return o}));
 if(!choices.slice(0,30).some(a=>a.index===referenceKey))referenceKey=0;
 $('refChoice').value=String(referenceKey);screenRef();
 c.font='bold 24px Inter, sans-serif';c.lineWidth=3;
 for(const a of stars)if(a.variable&&a!==primary){c.fillStyle='#ff93a6';c.fillText('×',a.x*scale-8,a.y*scale+8)}
 const comp=[];
 good.forEach((a,i)=>{
  const check=i===good.length-1&&i>0,label=check?'K':'C'+(i+1);
  a.label=label;const x=a.x*scale,y=a.y*scale;c.strokeStyle=c.fillStyle=check?purple:cyan;c.beginPath();
  if(check){c.moveTo(x,y-19);c.lineTo(x+19,y);c.lineTo(x,y+19);c.lineTo(x-19,y);c.closePath()}
  else c.arc(x,y,15,0,Math.PI*2);
  c.stroke();c.fillText(label,x+19,y-12);comp.push(label+'  #'+a.index+'   G '+fmt(a.mag,1)+'   ·   '+fmt(60*a.d,1)+'′')
 });
 c.strokeStyle=c.fillStyle=gold;c.beginPath();c.arc(0,0,21,0,Math.PI*2);c.stroke();c.fillText('T',24,-15);
 c.restore();c.fillStyle=ink;c.font='26px Inter, sans-serif';c.fillText('N ↑    E ←    at 0°',22,40);c.fillText(s.width+'° × '+s.height+'°',22,976);
 put('fov',s.scope+' · '+s.width+'° × '+s.height+'°');put('deg',$('angle').value+'°');
 $('comps').replaceChildren(...comp.map(t=>node('div',t)));if(!comp.length)put('comps','No isolated candidates found.');
 put('fieldInfo','ESA Gaia DR3 · '+stars.length+' sources, G < 14'+(stars.length===320?' (brightest 320)':'')+' · 0.78° radius. '+(extent>.86?'Outer field incomplete. ':'')+'Tap a star for details. Printed G values are rounded.');
 $('field').onclick=ev=>{
  const box=$('field').getBoundingClientRect(),x=((ev.clientX-box.left)/box.width*1000-500)/scale,y=((ev.clientY-box.top)/box.height*1000-500)/scale;
  const a=stars.reduce((b,v)=>Math.hypot(v.x-x,v.y-y)<Math.hypot(b.x-x,b.y-y)?v:b);
  put('point',(a.label||'Source '+a.index)+' · G '+fmt(a.mag,1)+' · '+fmt(a.d*60,2)+'′ from target'+(a.variable?' · Variable flag':''))
 }
}
$('angle').oninput=finder;
// File imports, watched folders and virtual cameras all deliver FITS ArrayBuffers.
let frame,files=[],marks=[],measured=[],rejected=0,watcher=null,busy=false,seen=new Set(),sim=null,playing=0,run=0;
const simName=()=>safe(e.p.name)+'-'+e.n+'-SIMULATED';
let connected=false,finishing=false;
function cameraState(){
 $('connectSim').setAttribute('aria-pressed',String(connected));
 put('connectSim',connected?'Disconnect simulator':'Connect simulator');
 const done=sim&&sim.index===sim.camera.count;
 put('startSim',playing||finishing?'Pause':done?'Replay':sim?.index?'Resume':'Start capture');
 $('captureProgress').max=sim?.camera.count||1;$('captureProgress').value=sim?.index||0;
 put('simFits',sim?.index?'Save FITS frame':'Save preview FITS');
 put('connection',!connected?'Disconnected · '+(sim?.index?'frames retained':'preview only'):'Simulation · '+(done?'complete':finishing?'finishing':playing?'capturing':sim?.index?'paused':'connected'));
 $('startSim').disabled=!connected||!sim;
 $('finishSim').disabled=!connected||!sim||finishing||!!done
}
$('connectSim').onclick=()=>{connected=!connected;pauseSim()};
function validCamera(){
 for(const input of $('optics').querySelectorAll('input')){
  if(!input.checkValidity()||(input.id!=='readNoise'&&input.value==='')){
   if(tab==='simulator'){$('optics').open=true;input.focus?.()}
   toast('Check the camera settings in Telescope before capture.');return false
  }
 }
 return true
}
let generation=0;function pauseSim(){generation++;clearTimeout(playing);playing=0;finishing=false;cameraState()}
function newRun(){
 pauseSim();
 if(!validCamera())return false;
 try{
  const camera=VirtualScope.session(e,s,+$('cadence').value,$('weather').value,++run,settings());
  sim={camera,index:0,rows:[],lost:0};virtualView();return true
 }catch(err){
  sim=null;put('counter','Invalid simulation settings');put('telemetry',err.message);
  for(const id of ['startSim','finishSim','inspectSim','simZip','simFits'])$(id).disabled=true;
  return false
 }
}
function drawMarks(c,f,a){
 const ctx=c.getContext('2d');
 for(let i=0;i<a.length;i++){
  const [x,y]=a[i],cx=(x+.5)*c.width/f.w,cy=(f.ht-y-.5)*c.height/f.ht;
  const r=Math.max(6,(c.id==='virtual'?5:+$('radius').value)*c.width/f.w);
  ctx.strokeStyle=ctx.fillStyle=[gold,cyan,purple][i];ctx.lineWidth=Math.max(1,c.width/600);ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.stroke();
  ctx.font='bold '+Math.max(10,Math.round(c.width/45))+'px sans-serif';ctx.fillText(['T','C','K'][i],cx+r+2,cy)
 }
}
function photometry(f,pts,r){
 const [t,c,k]=pts.map(p=>Frames.measure(f,p,r));
 return {x:(f.mid-e.mid)/min,y:t.flux,ref:c.flux,check:k?.flux??NaN,utc:iso(f.mid),peak:t.peak,bg:t.sky,px:t.x,py:t.y,pos:[t,c,k].filter(Boolean).map(q=>[q.x,q.y])}
}
function virtualView(){
 if(!sim)return newRun();
 const {camera,index,rows,lost}=sim;
 const f=sim.frame||Frames.read(camera.exposure(0));
 Frames.preview(f,$('virtual'));drawMarks($('virtual'),f,camera.at(Math.max(0,index-1)));
 const chosen=camera.selected.map(x=>'#'+x.index);
 put('fieldSource',(camera.actual?'Gaia DR3 · '+camera.config.stars.length+' catalog sources in field pack':'Training field')+' · '+(chosen.length?'C '+chosen[0]+' / K '+chosen[1]:'synthetic comparison and check stars')+(camera.actual&&referenceKey&&camera.selected[0]?.index!==referenceKey?' · Preferred star unavailable at this scale.':'')+' · '+(camera.config.curve?'Limb-darkened model scaled to catalog depth':'Trapezoid model')+' · read noise '+(camera.config.readNoise??camera.profile.read)+' counts'+(camera.nearby?' · Crowded target. '+camera.nearby+' simulated neighbors within 8 pixels may dilute the dip. Try isolated training stars for comparison.':''));
 put('simTitle',(e.practice?e.practice+' ':'')+e.p.name+' · '+s.scope+' · '+s.ap+' mm · '+s.sec+' s exposures · '+camera.step+' s cadence');
 put('counter',index?index+' / '+camera.count+' frames':'Ready · '+camera.count+' frames');
 put('telemetry',time(f.mid,{hour:'2-digit',minute:'2-digit',second:'2-digit'})+' · '+fmt((f.mid-e.mid)/min,1)+' min from midpoint. '+rows.length+' measured · '+lost+' rejected.');
 const sets=[{v:Array.from({length:161},(_,i)=>{const x=(e.half+s.pad+Math.min(60,Math.ceil(e.err)))*(i/80-1);return [x,(camera.config.curve||Lab.curve)(x,e.half,e.p.depth)]}),color:cyan}];
 if(rows.length){
  const d=Lab.reduce(rows,e,true);
  if(d.enough)put('telemetry',$('telemetry').textContent+' Injected '+fmt(e.p.depth,2)+'% · recovered median '+fmt(d.dip,2)+'%. Noise, blending and the transit shape can change the measured depth.');
  sets.push({v:d.a.map(v=>[v.x,v.y]),dot:2.2,color:gold})
 }
 plot('liveGraph',sets,'Simulated flux (%) · line = model','Minutes from midpoint',[-e.half,e.half]);
 $('simFits').disabled=false;$('inspectSim').disabled=rows.length<2;$('simZip').disabled=!index;cameraState();
 put('cameraProfile',(camera.profile.sensor?camera.profile.sensor+' · '+camera.profile.lens+' mm · 1080 × 1920 reference · '+fmt(s.width*3600/1080,2)+'″/px nominal. ':'')+'Simulated grid '+fmt(camera.scale,1)+'″/px · '+fmt(100*camera.blend,1)+'% approximate blend by source centers within 6 px.');
 put('simZip','Save FITS series'+(index?' · '+fmt(index*.0893)+' MB':''))
}
function capture(){
 const f=sim.frame=Frames.read(sim.camera.exposure(sim.index));sim.index++;
 try{sim.rows.push(photometry(f,sim.camera.at(sim.index-1),6))}catch{sim.lost++}
}
function play(){
 capture();virtualView();if(sim.index===sim.camera.count){pauseSim();return}
 playing=setTimeout(play,1000/+$('speed').value);put('startSim','Pause');cameraState()
}
$('startSim').onclick=()=>{if(!connected||!sim)return;if(playing)return pauseSim();if(!validCamera())return;if(sim.index===sim.camera.count&&!newRun())return;play()};
$('finishSim').onclick=async()=>{
 if(!connected||!sim||finishing||!validCamera()||sim.index>=sim.camera.count)return;
 pauseSim();finishing=true;const current=generation;
 while(sim.index<sim.camera.count&&current===generation){
  for(let k=0;k<12&&sim.index<sim.camera.count;k++)capture();
  virtualView();
  if(sim.index===sim.camera.count){pauseSim();break}
  put('startSim','Pause');playing=-1;
  await new Promise(resolve=>setTimeout(resolve,0));if(current!==generation)return
 }
};
$('resetSim').onclick=$('cadence').onchange=$('weather').onchange=()=>{pauseSim();if(validCamera())newRun()};
$('inspectSim').onclick=()=>setData(sim.rows.slice(),'sim','Virtual telescope · simulated');
$('simFits').onclick=()=>download(simName()+'-'+Math.max(1,sim.index)+'.fits',sim.camera.exposure(Math.max(0,sim.index-1)),'application/fits');
$('simZip').onclick=()=>{pauseSim();download(simName()+'.zip',VirtualScope.archive(sim.camera,sim.index))};
function stopWatch(){
 clearInterval(watcher);watcher=null;put('watch','Watch folder')
}
function clearFrames(){
 resetPlates();stopWatch();pauseSim();sim=null;frame=null;marks=[];files=[];seen.clear();measured=[];rejected=0;
 for(const id of ['meta','marks','run'])put(id,'');
 for(const id of ['showData','photo','raw'])show(id,false);
 $('measure').disabled=true
}
function preview(){
 if(!frame)return;const c=$('photo');show('photo',true);Frames.preview(frame,c);drawMarks(c,frame,marks);
 put('marks',marks.length?marks.map(([x,y],i)=>['Target','Comparison','Check'][i]+' ('+Math.round(x)+', '+Math.round(y)+')').join(' · '):'Tap the target first.');
 $('measure').disabled=marks.length<2||busy;
 const world=marks.length&&Frames.world(frame.h,...marks[0]);
 if(world)put('marks',$('marks').textContent+' · '+world.map(v=>fmt(v,5)+'°').join(', '))
}
$('photo').onclick=ev=>{
 if(!frame||busy||marks.length>=3||watcher&&measured.length)return;
 const rect=$('photo').getBoundingClientRect(),scale=Math.min(rect.width/frame.w,rect.height/frame.ht);
 const x=(ev.clientX-rect.left-rect.width/2)/scale+frame.w/2-.5,y=(rect.height/2-ev.clientY+rect.top)/scale+frame.ht/2-.5;
 if(x<0||x>=frame.w||y<0||y>=frame.ht)return;
 marks.push([x,y]);preview()
};
$('radius').onchange=()=>{if(!$('radius').checkValidity()||!$('radius').value)$('radius').value=5;preview()};
$('clear').onclick=()=>{if(busy)return;marks=[];measured=[];rejected=0;seen.clear();show('showData',false);show('raw',false);put('run','');preview()};
const key=f=>f.name+'_'+f.size+'_'+f.lastModified;
async function getFrame(f){
 if(f.size>120000000)throw Error('Frame over 120 MB.');
 return Frames.read(await f.arrayBuffer())
}
function simFrame(f){return f.h.SIMULATE===true||f.h.INSTRUME==='GAIA VIRTUAL'}
function sortFiles(a){return a.filter(f=>/\.fits?$|\.fts$/i.test(f.name)).sort((x,y)=>x.name.localeCompare(y.name,undefined,{numeric:true}))}
async function openImages(list,training=false){
 if(!list.length)throw Error('Select .fit, .fits or .fts files.');
 const event=e,f=await getFrame(list[0]);if(event!==e)return;resetPlates();files=list;frame=f;marks=[];measured=[];rejected=0;seen.clear();
 if(training)marks=sim.camera.marks.map(p=>p.slice());
 put('meta',(simFrame(f)?'SIMULATED · ':'')+files.length+' files · '+f.w+' × '+f.ht+' · '+(f.h.OBJECT||'Check target')+' · '+(Number.isFinite(f.mid)?iso(f.mid):'Missing time or exposure')+(f.h.BAYERPAT?' · RAW Bayer, uncalibrated':''));
 show('showData',false);show('raw',false);put('run','');preview()
}
$('files').onchange=async ev=>{
 if(busy)return;const batch=sortFiles(Array.from(ev.target.files));ev.target.value='';stopWatch();
 try{await openImages(batch)}catch(a){toast(a.message)}
};
$('testFrames').onclick=async()=>{
 if(busy||!validCamera()||!sim&&!newRun())return false;
 stopWatch();pauseSim();
 const camera=sim.camera;
 await openImages(Array.from({length:camera.count},(_,i)=>({name:'SIM-'+i+'.fits',size:89280,lastModified:i,arrayBuffer:()=>camera.exposure(i)})),true);
 put('run','Synthetic practice frames. Target, comparison and check apertures are preselected.');return true
};
async function measure(){
 if(busy||!frame||marks.length<2)return;
 const r=+$('radius').value;if(r<2||r>20)return toast('Use 2 to 20 pixels.');
 if(marks.some((a,i)=>marks.some((b,j)=>i!==j&&Math.hypot(a[0]-b[0],a[1]-b[1])<3.5*r)))return toast('Choose more widely separated stars.');
 busy=true;$('measure').disabled=true;$('radius').disabled=true;
 const pending=files.filter(f=>!seen.has(key(f)));let processed=0,reason='';
 const times=new Set(measured.map(v=>v.utc));
 try{
  for(const file of pending){
   try{
    const f=await getFrame(file);
    if(f.w!==frame.w||f.ht!==frame.ht||f.exp!==frame.exp||simFrame(f)!==simFrame(frame)||f.h.OBJECT!==frame.h.OBJECT||f.h.FILTER!==frame.h.FILTER)throw Error('Different frame settings');
    if(!Number.isFinite(f.mid)||times.has(iso(f.mid)))throw Error('Missing or duplicate UTC time');
    const m=photometry(f,measured.at(-1)?.pos||marks,r);
    measured.push(m);times.add(m.utc)
   }catch(a){rejected++;reason=a.message}
   seen.add(key(file));
   if(++processed%10===0){put('run','Processed '+processed+' of '+pending.length);await new Promise(resolve=>setTimeout(resolve,0))}
  }
  measured.sort((a,b)=>a.x-b.x);
  const distant=measured.some(r=>Math.abs(r.x)>1440);
  put('run',measured.length+' measured · '+rejected+' rejected. '+(reason?'Last issue — '+reason+'. ':'')+(distant?'Times outside this event. Use Astrometry or export measurements.':'')+(watcher?' Watching for new files.':''));
  show('showData',!distant&&measured.length>=2);show('raw',measured.length>0);
  if(measured.length>=2){userSeries={rows:measured,label:simFrame(frame)?'Simulated FITS':'Imported FITS'};if(tab==='other')phase()}
  if(watcher&&kind==='watch'&&tab==='light'&&!distant){data=measured.slice();light()}
 }finally{busy=false;$('measure').disabled=false;$('radius').disabled=false}
}
$('measure').onclick=()=>{if(!watcher){seen.clear();measured=[];rejected=0}measure()};
$('showData').onclick=()=>setData(measured.slice(),simFrame(frame)?'sim':watcher?'watch':'fits',simFrame(frame)?'Simulated FITS':'FITS measurements');
$('raw').onclick=()=>download((simFrame(frame)?'SIMULATED-':'')+safe(e.p.name)+'-apertures.csv','utc,flux,comparison,check,peak,background,x,y,simulated\n'+measured.map(r=>[r.utc,r.y,r.ref,Number.isFinite(r.check)?r.check:'',r.peak,r.bg,r.px,r.py,simFrame(frame)].join(',')).join('\n'),'text/csv');
const supported=typeof window.showDirectoryPicker==='function';$('watch').disabled=!supported;
put('watchHelp',supported?'Read-only folder watch checks for new FITS every 8 seconds while open. Mark apertures and start measurement.':'For live monitoring use a desktop browser with folder access. On this device import individual files or a batch.');
$('watch').onclick=async()=>{
 if(watcher)return stopWatch();if(busy)return;
 try{
  const dir=await window.showDirectoryPicker({mode:'read'});frame=null;measured=[];marks=[];seen.clear();show('photo',false);show('showData',false);show('raw',false);
  let polling=false;
  const poll=async()=>{
   if(busy||polling)return;polling=true;
   try{
    const list=[];for await(const handle of dir.values())if(handle.kind==='file'&&/\.(fits?|fts)$/i.test(handle.name))list.push(await handle.getFile());
    if(!watcher)return;files=sortFiles(list);
    if(!files.length)return put('run','Waiting for FITS files…');
    if(!frame)await openImages(files);
    else if(seen.size&&files.some(f=>!seen.has(key(f))))await measure()
   }catch(err){stopWatch();toast(err.message)}finally{polling=false}
  };
  watcher=setInterval(poll,8000);put('watch','Stop watch');await poll()
 }catch(err){if(err.name!=='AbortError')toast(err.message)}
};
// Variable stars and WCS-aware moving object work.
function phase(){
 const a=userSeries?.rows||data,period=+$('period').value;
 if(!(period>=.001&&period<=100000)){
  show('phase',false);put('varStatus','Enter a period from 0.001 to 100000 hours.');return
 }
 show('phase',true);
 const relative=a.map(r=>r.y/r.ref),base=Lab.median(relative),start=a[0].x;
 const v=a.map((r,i)=>[((r.x-start)/(60*period)%1+1)%1,relative[i]*100/base]);
 plot('phase',[{v,color:cyan,dot:2}],'Relative brightness (%)','Phase');
 put('varStatus',(userSeries?.label||origin)+' · '+a.length+' samples · '+fmt((a.at(-1).x-start)/(60*period),2)+' cycles covered')
}
$('period').oninput=phase;
$('pulsate').onclick=()=>{
 $('period').value=2.5;userSeries={label:'Simulated variable star',rows:Array.from({length:362},(_,i)=>({x:i*2,y:1+.13*Math.sin(i*2*Math.PI/75)+.012*Math.sin(254*i),ref:1}))};phase()
};
input('varCsv',t=>{const {a,sim}=imported(t,true);userSeries={label:sim?'Simulated CSV':'Imported CSV',rows:a};phase()});
for(let j=1;j<=2;j++)for(const [k,t] of [['ra','RA (°)'],['dec','Dec (°)'],['utc','UTC time']]){
 const l=node('label',j+' · '+t),i=document.createElement('input');i.id=k+j;i.type=k==='utc'?'datetime-local':'number';i.step=k==='utc'?1:'any';l.append(i);$('positions').append(l)
}
function motion(){
 const pos=[1,2].map(i=>[parseFloat($('ra'+i).value),parseFloat($('dec'+i).value),Date.parse($('utc'+i).value+'Z')]);
 if(pos.some(([a,b,t])=>!Number.isFinite(a+b+t)||a<0||a>=360||Math.abs(b)>90))return put('motion','Enter two positions in degrees and UTC times.');
 const [[a,b,t],[u,v,z]]=pos,r=Math.PI/180;
 if(z<=t)return put('motion','The second observation must be later.');
 const sep=2/r*Math.asin(Math.sqrt(cap(Math.sin((b-v)*r/2)**2+Math.cos(b*r)*Math.cos(v*r)*Math.sin((a-u)*r/2)**2,0,1)))*3600;
 put('motion',fmt(sep,2)+'″ separation · '+fmt(sep*3600000/(z-t),2)+'″ per hour. Verify object identity and timing.')
}
$('positions').oninput=motion;
$('useMark').onclick=()=>{
 const point=frame&&marks.length&&Frames.world(frame.h,...marks[0]);
 if(!point||!Number.isFinite(frame.mid))return toast('Select a source in a FITS image with a simple TAN solution and UTC time.');
 const i=$('utc1').value?2:1;
 $('ra'+i).value=point[0];$('dec'+i).value=point[1];$('utc'+i).value=iso(frame.mid).slice(0,19);motion()
};
const seriesRows=l=>l.rows.map(([x,y,ref,check])=>({x,y,ref,check:check??NaN}));
function reopen(l){
 if(!canSwitch())return;
 const p=catalog.find(p=>p.name===l.name);
 if(!p)return toast('Target unavailable.');
 const event=Lab.event(p,l.n,s);
 try{
  if(l.rows)Lab.reduce(seriesRows(l),event,l.correct,l.bin)
 }catch{return toast('Invalid saved data.')}
 clearTimeout(searchTimer);choice=p.name;picked=event;$('date').value=nights(event.mid);$('query').value=p.name;refresh();
 $('notes').value=l.notes;
 if(!l.rows)return goto('log');
 overlay=null;setData(seriesRows(l),l.kind==='watch'?'fits':l.kind,l.origin,l.source);
 $('bin').value=l.bin;$('correct').checked=l.correct;$('slope').checked=l.slope;light();
 $('light').scrollIntoView?.()
}
function loadEntry(){
 const match=logs.find(l=>l.name===e.p.name&&l.n===e.n);
 $('notes').value=read('draft.'+e.p.name+'.'+e.n,null)??match?.notes??'';put('save',match?'Open log':'Save session');
 put('logLabel',e.p.name+' · '+Site.stamp(e.mid,s.zone)+' · '+s.scope);
 const out=$('entries');out.replaceChildren();
 for(const l of logs){
  const a=node('div','');a.append(node('p',l.name+' · '+Site.stamp(l.mid,s.zone)+'\n'+l.summary+'\n'+l.notes),
   button(l.rows?'Open curve':'Open',()=>reopen(l)),
   ...l.rows&&l.name===e.p.name?[button('Compare',()=>{
    const series=Lab.reduce(seriesRows(l),e,l.correct,l.bin);
    overlay={rows:series.a.map(r=>[r.x,r.y]),label:l.origin+' · cycle '+l.n,info:l.source};
    goto('light');$('light').scrollIntoView?.()
   })]:[],
   button('Remove',()=>{if(confirm('Remove this saved session?')){const copy=logs.filter(m=>m!==l);if(store('logs',copy)){logs=copy;loadEntry()}}}));
  out.append(a)
 }
}
function record(plan){
 choice=e.p.name;
 const d=normalized(),l={name:e.p.name,n:e.n,mid:e.mid,setup:{...s},notes:$('notes').value.slice(0,8000),summary:plan?'Planned · '+s.scope:origin+(kind==='tess'?'':' · '+s.scope)+' · '+data.length+' samples · dip '+fmt(d.dip,2)+'%'};
 if(!plan)Object.assign(l,{id:Date.now()+'-'+Math.random().toString(36).slice(2),kind,origin,source:sourceInfo,correct:!!$('correct').checked,slope:!!$('slope').checked,bin:+$('bin').value,rows:data.map(r=>[r.x,r.y,r.ref,r.check??null])});
 const copy=[l,...logs.filter(r=>!plan||r.rows||r.name!==l.name||r.n!==l.n)];
 if(!store('logs',copy))return toast('No browser storage available. Free space and retry.');
 logs=copy;store('draft.'+e.p.name+'.'+e.n,null);loadEntry();toast('Session saved locally')
}
$('saveCurve').onclick=()=>record(false);
$('record').onclick=()=>record(false);$('save').onclick=()=>{if($('save').textContent==='Save session')record(true);goto('log')};
$('backup').onclick=()=>download('Gaia-observing-log.json',JSON.stringify(logs),'application/json');
input('restore',t=>{
 const list=JSON.parse(t);if(!Array.isArray(list)||list.length>2000||list.some(l=>!l||!catalog.some(p=>p.name===l.name&&Math.abs(p.epoch+l.n*p.period-2461500)<9000)||!Number.isInteger(l.n)||!Number.isFinite(l.mid)||Math.abs(l.mid)>3e12||typeof l.notes!=='string'||typeof l.summary!=='string'))throw Error('Invalid log file.');
 for(const l of list)if(l.rows!=null){
  if(!Array.isArray(l.rows)||l.rows.length<2||l.rows.length>100000||typeof l.id!=='string'||typeof l.origin!=='string'||!['csv','fits','watch','sim','demo','tess'].includes(l.kind)||typeof l.correct!=='boolean'||typeof l.slope!=='boolean'||![1,5,10].includes(l.bin)||l.rows.some(r=>!Array.isArray(r)||r.length!==4||!Number.isFinite(r[0])||Math.abs(r[0])>1440||r.slice(1).some((x,i)=>!(i===2&&x===null)&&(!Number.isFinite(x)||x<=0||x>1e30))))throw Error('Invalid saved measurements.');
  if(l.source&&(!Number.isInteger(l.source.sector)||typeof l.source.tic!=='string'||l.source.key&&!originalLink(l.source)))throw Error('Invalid source metadata.');
  Lab.reduce(seriesRows(l),{half:catalog.find(p=>p.name===l.name).hours*30},l.correct,l.bin)
 }
 const a=logs.slice();for(const l of list)if(!a.some(f=>l.rows?f.id===l.id:!f.rows&&f.name===l.name&&f.n===l.n))a.push(l);
 if(!store('logs',a))throw Error('Storage full.');logs=a;loadEntry();toast('Merged saved sessions')
});
$('contribute').onclick=()=>{
 const d=normalized();download(prefix()+'-campaign.json',JSON.stringify({version:1,target:e.p.name,cycle:e.n,bjd:e.j,simulated:synthetic(),instrument:kind==='tess'?'TESS':s.scope,aperture:kind==='tess'?null:s.ap,source:sourceInfo,correction:$('correct').checked,rows:d.a.map(v=>[v.x,v.y])}),'application/json')
};
input('peer',t=>{
 const r=JSON.parse(t);
 if(r.version!==1||r.target!==e.p.name||r.cycle!==e.n||r.bjd!==e.j||typeof r.simulated!=='boolean'||!Array.isArray(r.rows)||r.rows.length<2||r.rows.length>100000||r.rows.some(a=>!Array.isArray(a)||a.length!==2||!a.every(Number.isFinite)||Math.abs(a[0])>1440||Math.abs(a[1])>100000))throw Error('Select a campaign export from this exact event.');
 partner=r;compare()
});
function compare(){
 show('compare',!!partner);
 if(partner){
  put('join','Teal · '+origin+'  /  Gold · '+(partner.simulated?'Simulation':'Imported')+' · '+String(partner.instrument).slice(0,32));
  plot('compare',[{v:normalized().a.map(v=>[v.x,v.y]),color:cyan,dot:1.6},{v:partner.rows,color:gold,dot:1.6}],'Relative flux (%)','Minutes from midpoint')
 }else put('join','Current series · '+origin+' · '+data.length+' samples')
}
let missionIndex={},overlay=null,sourceInfo=null,visits=[],selectedPlanet,requestSerial=0;
const sectorData={},products={};
const dataUri=k=>'https://stpubdata.s3.amazonaws.com/'+k;
const originalLink=x=>x?.key&&/^tess\/public\/tid\/[\w/.+-]+\.fits$/.test(x.key)?dataUri(x.key):null;
function missionSource(p){
 const meta=missionIndex[p.name];
 return products[p.name]||meta
}
// A cycle number alone cannot identify a local import. Only reuse an
// observation when its source is the packaged MAST product for this planet.
function filmCycle(){
 const meta=missionIndex[e.p.name];
 const info=overlay?.info??(kind==='tess'?sourceInfo:null);
 const n=overlay?.cycle??e.n;
 return meta?.key&&meta.key===info?.key&&meta.cycles?.includes(n)?n:null
}
function visitLinks(){
 const n=filmCycle(),name=encodeURIComponent(e.p.name);
 $('makeFilm').href='../?film='+name+(n==null?'':'&cycle='+n);
 put('makeFilm',n==null?'Film modeled transit':'Film TESS visit');
 $('visit').href='../?system='+name+'&transit=1'+(n==null?'':'&tess=1&cycle='+n);
 $('navExplore').href=$('visit').hidden?'../?explore=1':$('visit').href;
 $('navStudio').href=$('makeFilm').hidden?'../?studio=1':$('makeFilm').href
}
function displayMission(){
 show('refTools',!e.practice);show('saveCurve',!e.practice);
 const meta=missionSource(e.p);
 $('tessFile').parentElement.hidden=!meta;
 put('openArchive',meta?.cycles?'TESS · '+meta.cycles.length+' visits':'Browse TESS');
 show('openArchive',Object.keys(missionIndex).length>0);
 show('clearRef',!!overlay);put('clearRef',overlay?'Remove '+overlay.label:'Remove comparison');
 visitLinks();show('refLegend',!!overlay);
 put('refLegend',overlay?' ● '+overlay.label:'');
 const info=sourceInfo||overlay?.info;
 show('mission',!!info);
 if(info){
  put('mission','TIC '+info.tic+' · Sector '+info.sector+' · PDCSAP · QUALITY = 0 · '+(info.key?'MAST archive':'Local FITS'));
  if(originalLink(info)){
   const a=node('a','Original FITS ↗');a.href=originalLink(info);a.target='_blank';a.rel='noopener';$('mission').append(a)
  }
 }
}
function diagnostic(d){
 const slope=$('slope').checked,fit=TransitTools.fit(d.a,e.half,slope),q=TransitTools.diagnostics(d.a,e);
 const err=(x,z)=>fmt(x,2)+' ± '+fmt(z,2);
 show('fitLegend',fit.ok);show('residual',fit.ok);show('fitStats',fit.ok);
 const cautions=fit.ok?fit.cautions.join(' · '):fit.why;
 put('fitNote',fit.ok?(cautions||'No automatic quality warnings')+' · Exploratory fit'+(fit.profile?' · Dense samples grouped':'')+'. Errors assume independent scatter.':cautions);
 if(fit.ok){
  pairs('fitStats',[['Depth (%)',err(fit.depth,fit.depthErr)],['Duration',fmt(fit.duration)+' min'],['O−C (min)',fit.offset==null?'Withheld':err(fit.offset,fit.timeErr)],['Residual scatter',fmt(fit.sigma,3)+'%']]);
  plot('residual',[{v:[[fit.residual[0][0],0],[fit.residual.at(-1)[0],0]],color:gold,dash:true},{v:fit.residual,color:cyan,dot:1.85}],'Residual (percentage points)','Minutes from prediction',[-e.half,e.half])
 }
 pairs('quality',[['Before / after',q.before+' / '+q.after],['Median cadence',fmt(q.cadence*60,0)+' s'],['Largest gap',fmt(q.gap,2)+' min'],['Check star RMS',Number.isFinite(q.refNoise)?fmt(q.refNoise,3)+'%':'—']]);
 $('report').onclick=()=>download(prefix()+'-analysis.json',JSON.stringify({version:1,target:e.p.name,cycle:e.n,predictedBjdTdb:e.j,predictedDurationMinutes:e.half*2,expectedDepthPercent:e.p.depth,origin,kind,simulated:synthetic(),source:sourceInfo,comparisonCorrected:$('correct').checked&&!$('correct').disabled,method:'Exploratory trapezoid. Flux and depth in percent. Times in minutes from prediction. Conditional errors ignore correlated noise and timing uncertainty.',slope,quality:q,fit,measurements:d.a.map(a=>[a.x,a.y,a.check]),overlay}),'application/json');
 return fit
}
function archiveRow(){return visits[+$('visitDate').value]}
function missionDetails(){
 const {tic,key,sector}=missionSource(selectedPlanet);return {tic,key,sector}
}
function previewVisit(){
 const r=archiveRow(),v=missionDetails();
 if(!r)return;
 plot('previewFlux',[{v:r.rows,color:cyan,dot:1.9}],'Relative flux (%)','Minutes from prediction',[-selectedPlanet.hours*30,selectedPlanet.hours*30]);
 put('missionInfo','TIC '+v.tic+' · Sector '+v.sector+' · '+r.rows.length+' samples');
 show('product',!!v.key);if(v.key)$('product').href=dataUri(v.key);
 show('overlay',e?.p.name===selectedPlanet.name&&!$('workspace').hidden);
 $('useEvent').disabled=$('overlay').disabled=false
}
async function browse(name,auto=false){
 const serial=++requestSerial;
 try{
  const p=catalog.find(p=>p.name===name),meta=missionSource(p);
  $('useEvent').disabled=$('overlay').disabled=true;
  if(!meta?.cycles)throw Error('No archived visit for this target.');
  if(!meta.events&&!sectorData[meta.part])sectorData[meta.part]=await fetch('windows-'+meta.part+'.json').then(r=>r.json());
  if(serial!==requestSerial)return;
  selectedPlanet=p;visits=meta.events||sectorData[meta.part][name];
  const at=visits.findIndex(v=>v.cycle===e?.n&&name===e.p.name);
  if(auto){
   if(e?.p.name!==name||e?.n!==Number(q.get('cycle'))||kind!=='demo')return;
   if(at<0)throw Error('Requested visit unavailable. Select a visit from Browse TESS.');
   return useVisit(visits[at])
  }
  optionsForArchive();
  $('tessPlanet').value=name;
  $('visitDate').replaceChildren(...visits.map((v,i)=>{
   const t=Lab.event(p,v.cycle,s).mid,o=node('option',iso(t).slice(0,16).replace('T',' ')+' UTC · local '+time(t,{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})+' '+Site.offset(t,s.zone)+' · '+v.cycle);o.value=i;return o
  }));
  $('visitDate').value=String(Math.max(0,at));
  if(!$('archive').open)$('archive').showModal();
  previewVisit()
 }catch(err){$('archive').close();toast('TESS · '+err.message)}
}
function optionsForArchive(){
 const names=Object.keys(missionIndex).filter(n=>missionSource({name:n}).cycles).sort();
 const count=names.reduce((a,n)=>a+missionSource({name:n}).cycles.length,0);
 put('archiveCount',count+' transit windows · '+names.length+' planets');
 $('tessPlanet').replaceChildren();options('tessPlanet',names)
}
function useVisit(r){
 if(!r||!canSwitch())return;
 const info=missionDetails();
 if($('archive').open)$('archive').close();
 clearTimeout(searchTimer);
 const event=Lab.event(selectedPlanet,r.cycle,s);
 comparison={...(comparison||{previous:e,tab,data,kind,origin,sourceInfo,overlay}),name:selectedPlanet.name,cycle:r.cycle};
 show('workspace',true);show('comparison',true);put('comparing','TESS · Sector '+info.sector+' · '+iso(event.mid).slice(0,10)+' · cycle '+r.cycle);
 select(event);overlay=null;
 setData(r.rows.map(([x,y])=>({x,y,ref:1,check:NaN})),'tess','TESS · Sector '+info.sector,info);
 $('light').scrollIntoView?.({block:'start'})
}
$('dismiss').onclick=()=>$('archive').close();
$('archive').onclose=()=>requestSerial++;
$('tessPlanet').onchange=()=>browse($('tessPlanet').value);
$('visitDate').onchange=previewVisit;
$('openArchive').onclick=$('browse').onclick=()=>browse(e&&missionSource(e.p)?.cycles?e.p.name:'HD 189733 b');
$('useEvent').onclick=()=>{if(selectedPlanet)choice=selectedPlanet.name;useVisit(archiveRow())};
$('overlay').onclick=()=>{
 if(e.p.name!==selectedPlanet.name)return;
 const r=archiveRow();
 overlay={rows:r.rows,cycle:r.cycle,label:'TESS · '+iso(Lab.event(selectedPlanet,r.cycle,s).mid).slice(0,10)+' · cycle '+r.cycle,info:missionDetails()};
 $('archive').close();goto('light');$('light').scrollIntoView?.()
};
$('clearRef').onclick=()=>{overlay=null;light()};
$('slope').onchange=light;
$('goSim').onclick=()=>{
 if(kind==='tess')overlay={cycle:e.n,rows:normalized().a.map(v=>[v.x,v.y]),label:'TESS · cycle '+e.n,info:sourceInfo};
 goto('simulator');$('simulator').scrollIntoView?.()
};
$('tessFile').onchange=async ev=>{
 const f=ev.target.files[0],current=e;ev.target.value='';if(!f)return;
 try{
  if(f.size>32000000)throw Error('Choose an uncompressed SPOC light curve under 32 MB.');
  const tic=missionIndex[current.p.name]?.tic;
  const product=TransitTools.tess(await f.arrayBuffer(),tic,current.p);
  if(current!==e)return;
  products[e.p.name]={...product,tic,cycles:product.events.map(r=>r.cycle)};
  await browse(e.p.name)
 }catch(error){toast(error.message)}
};

let activeNight='',stackVersion=0,referenceKey=0;
function calendarStrip(){
 const strip=$('nights');strip.replaceChildren();
 const base=Lab.noon($('date').value,s.zone);
 for(let i=0;i<+$('days').value;i++){
  const key=nights(base+i*day),t=Lab.noon(key,s.zone),next=Lab.noon(nights(base+(i+1)*day),s.zone);
  const hits=events.filter(v=>!v.practice&&v.ok&&v.mid>=t&&v.mid<next);
  if(activeNight===key&&!hits.length)activeNight='';const b=button('',()=>{if(!canSwitch())return;const old=strip.scrollLeft;activeNight=activeNight===key?'':key;if(activeNight)select(hits[0]);else list();strip.scrollLeft=old});
  b.append(node('small',time(t,{weekday:'short'})),node('b',time(t,{day:'numeric'})),node('small',String(hits.length)));
  b.disabled=!hits.length;b.setAttribute('aria-label',dayname(t)+' · '+hits.length+' windows');b.setAttribute('aria-pressed',String(activeNight===key));strip.append(b)
 }
}
$('tonight').onclick=()=>{if(!canSwitch())return;clearTimeout(searchTimer);$('query').value='';$('days').value='1';$('order').value='score';resetDate();tab='plan';filter(true)};
$('fortnight').onclick=()=>{if(!canSwitch())return;clearTimeout(searchTimer);$('query').value='';$('days').value='14';resetDate();filter(true)};
function predict(){
 const f=Workbench.forecast(e,s,scenario);
 const rank=events.filter(v=>v.ok&&v.start>=now&&v.score>0).sort((a,b)=>b.score-a.score).findIndex(v=>same(e,v));
 put('bestReason',(rank>=0?'Rank '+(rank+1)+' among upcoming windows · ':'')+'Minimum altitude '+fmt(e.alt,0)+'° · Moon separation '+fmt(e.moon,0)+'° · modeled scatter '+fmt(f.noise,2)+'% per frame. '+(s.sec>f.limit?'Bright target for this setup. Check peak counts before capture.':''));

 pairs('power', [['Modeled ≥3σ chance',f.power==null?'Unavailable':f.power>.995?'>99%':f.power<.005?'<1%':fmt(100*f.power,0)+'%'],['Depth S/N',f.power==null?'—':fmt(f.snr)],['Trial exposure',f.suggestion+' s'],['Trial cadence',(f.suggestion+f.overhead)+' s']]);
 const unavailable=f.power!=null?'':e.ok?'Unavailable: fewer than 6 in-transit or baseline frames at '+s.sec+' s with '+f.overhead+' s readout. ':'Unavailable: '+(Site.why(e,s.cut).join('; ')||'the window is outside your limits')+'. ';
 put('powerHint',unavailable+(e.ok?'At '+s.sec+' s, the model expects '+f.inside+' in-transit and '+f.outside+' baseline samples after '+scenario.lost+'% losses and '+f.overhead+' s readout. Trial settings require a saturation check.':'The entire observing window must clear your altitude and twilight limits.')+(Site.moonNote(e)?' '+Site.moonNote(e):''));
 $('trySetup').onclick=()=>{$('setup').onclick();$('sec').value=f.suggestion}
}
async function stackVisits(){
 const event=e,version=++stackVersion,mode=$('seriesSource').value||'archive',groups=new Map();
 put('trendNote','');$('timingCSV').hidden=$('detrended').hidden=$('seriesGraph').hidden=$('ocGraph').hidden=$('seriesSave').hidden=true;
 put('seriesStatus','Aligning each visit to its predicted midpoint…');$('timingRows').replaceChildren();
 try{
  if(mode==='archive'){
   const entry=missionIndex[event.p.name];
   if(!entry?.cycles)throw Error('No built-in TESS series for this planet. Choose saved curves or try HD 189733 b.');
   if(!sectorData[entry.part])sectorData[entry.part]=await fetch('windows-'+entry.part+'.json').then(r=>r.json());
   for(const v of sectorData[entry.part][event.p.name])groups.set(v.cycle,v.rows.map(([x,y])=>({x,y,ref:1})))
  }else for(const l of logs){
   if(l.name!==event.p.name||!l.rows||groups.has(l.n))continue;
   const source=['demo','sim'].includes(l.kind)?'sim':l.kind==='tess'?'tess':'own';
   if(mode===source)groups.set(l.n,seriesRows(l).map(r=>({...r,y:l.correct?r.y/r.ref:r.y,ref:1})))
  }
  if(event!==e||version!==stackVersion)return;
  if(!groups.size)throw Error('Save observations of this planet in Light curve to compare nights.');
  const {curve,timing}=Workbench.stack(groups,event);
  if(!timing.length)throw Error('No visits had enough baseline on both sides of transit.');
  const points=timing.filter(r=>r.usable&&Number.isFinite(r.offset)).map(r=>[r.cycle,r.offset]);
  const flagged=timing.filter(r=>!r.usable&&Number.isFinite(r.offset)).map(r=>[r.cycle,r.offset]);
  const displayed=[...points,...flagged].sort((a,b)=>a[0]-b[0]);
  put('seriesStatus',(mode==='sim'?'SIMULATED · ':mode==='own'?'Imported · ':'TESS · ')+timing.length+' of '+groups.size+' cycles combined · '+points.length+' usable timings. '+(flagged.length?'Gold points have quality flags and are excluded from the trend.':'Review timing errors before interpreting any variation.'));
  show('seriesGraph',true);
  plot('seriesGraph',[{v:curve,color:cyan,line:2.5,gap:8},{v:curve,color:gold,dot:2}],'Median flux (%)','Minutes from prediction',[-e.half,e.half]);
  if(displayed.length>1){show('ocGraph',true);plot('ocGraph',[{v:[[displayed[0][0],0],[displayed.at(-1)[0],0]],color:ink,dash:true},{v:points,color:purple,dot:3},{v:flagged,color:gold,dot:3}],'Observed minus calculated (min)','Transit cycle')}
  for(const r of timing)$('timingRows').append(node('p','Cycle '+r.cycle+'  ·  '+(r.offset==null?'Timing withheld':fmt(r.offset,2)+' ± '+fmt(r.error,2)+' min')+'  '+r.note));
  const trend=Workbench.trend(timing);
  put('trendNote',trend?'Fitted period correction '+fmt(trend.slope*60,2)+' ± '+fmt(trend.formalError*60,2)+' s per orbit · residual RMS '+fmt(trend.rms,2)+' min. Correlated and withheld timings excluded. Formal errors omit ephemeris uncertainty. A trend alone cannot establish timing variations.':'Three usable, uncorrelated timings are needed for a linear trend. Flagged visits remain in the table.');
  if(trend){show('detrended',true);plot('detrended',[{v:trend.residuals,color:cyan,dot:3}],'After linear trend removal (min)','Transit cycle')}
  show('timingCSV',true);
  $('timingCSV').onclick=()=>download(safe(event.p.name)+'-'+(mode==='sim'?'SIMULATED':mode)+'-timing.csv',['source,cycle,offset_min,error_min,used_in_trend,residual_min,flags',...timing.map(r=>[mode,r.cycle,r.offset,r.error,!!trend?.residuals.some(v=>v[0]===r.cycle),trend?.residuals.find(v=>v[0]===r.cycle)?.[1],r.note].join(','))].join('\n'),'text/csv');
  show('seriesSave',true);
  $('seriesSave').onclick=()=>download(safe(event.p.name)+'-'+(mode==='sim'?'SIMULATED':mode)+'-nights.json',JSON.stringify({target:event.p.name,source:mode,units:'minutes, percent, visits',curve,timing,trend}),'application/json')
 }catch(err){if(event===e&&version===stackVersion)put('seriesStatus',err.message)}
}
$('seriesSource').onchange=stackVisits;
$('paper').onclick=()=>{
 const d=normalized(),fit=diagnostic(d);
 const label=synthetic()?'SIMULATED':kind==='tess'?'TESS':'IMPORTED';
 const page=document.createElement('article');
 page.append(node('h1',e.p.name+' · '+label),node('p',origin+' · cycle '+e.n+' · '+data.length+' samples'),node('p',e.practice?'Practice only':iso(e.mid)+' predicted midpoint · '+fmt(e.j,6)+' BJD-TDB'),node('p',(e.practice?'Injected depth ':'Predicted depth ')+fmt(e.p.depth,3)+'% · baseline scatter '+fmt(d.rms,3)+'%'));
 page.append(node('p','Reference check · '+$('refTest').textContent),node('p','Display bins '+$('bin').value+' min · comparison correction '+($('correct').checked&&!$('correct').disabled?'on':'off')+' · baseline drift '+($('slope').checked?'fitted':'off')));
 if(overlay)page.append(node('p','Overlay · '+overlay.label));
 if(kind==='tess'&&sourceInfo)page.append(node('p','TIC '+sourceInfo.tic+' · sector '+sourceInfo.sector));
 if(!e.practice)page.append(node('p',Workbench.template(e.p,allPlanets[e.p.name])?'Cyan curve uses the limb-darkened model scaled to catalog duration and depth.':'Cyan curve uses a trapezoid approximation.'));
 if(!e.practice)page.append(node('p','Catalog timing uncertainty ± '+fmt(e.err,2)+' min · '+(e.p.ref||'Archive prediction')));
 if(fit.ok)page.append(node('p','Fitted depth '+fmt(fit.depth,3)+' ± '+fmt(fit.depthErr,3)+'% · duration '+fmt(fit.duration)+' min · O−C '+(fit.offset==null?'withheld':fmt(fit.offset,2)+' ± '+fmt(fit.timeErr,2)+' min')));
 for(const k of fit.ok?['flux','residual']:['flux']){
  const img=document.createElement('img');img.src=$(k).toDataURL('image/png');img.style.width='100%';page.append(img)
 }
 page.append(node('p','Cyan model · gold bins · pink fitted transit · purple check star. '+$('fitNote').textContent),node('p',$('notes').value),node('small','Gaia Explorer Research · NASA Exoplanet Archive · exploratory analysis. Errors exclude correlated noise and prediction uncertainty.'));
 download(safe(e.p.name)+'-'+label+'-report.html','<!doctype html><meta charset="utf-8"><title>Observation report</title><style>body{font:16px system-ui;color:#142337;max-width:900px;margin:5% auto;padding:1em}img{max-height:31vh;object-fit:contain;background:#0c1523}p{overflow-wrap:anywhere}</style>'+page.outerHTML,'text/html')
};

function settings(){
 const val=(id,def=0)=>{const x=$(id);return x.value!==''&&x.checkValidity()?Number(x.value):def};
 return {overhead:scenario.overhead,stars:$('fieldMode').value==='training'||e.practice?[]:Workbench.field(fields,e.p.host),ref:referenceKey,angle:val('angle'),seeing:val('seeing',1.5),tracking:val('tracking',1),rotation:val('rotation'),extinction:val('extinction'),sky:val('skyNoise'),moon:val('moonNoise'),readNoise:val('readNoise',undefined) || ($('readNoise').value==='0'?0:undefined),curve:e.practice?null:Workbench.template(e.p,allPlanets[e.p.name])}
}
$('planetDetails').onclick=()=>TargetInspector.open(e.p.name,null,e.n);
$('editScope').onclick=()=>$('setup').onclick();
function screenRef(){
 const a=stars.find(x=>x.index===referenceKey),target=stars.find(x=>x.d<.002);
 if(!a)return put('refScreen','Candidates pass field-edge, neighbor, color and Gaia variability checks. Verify stability with an independent check star.');
 const distance=Math.min(...stars.filter(x=>x!==a).map(x=>Math.hypot(a.x-x.x,a.y-x.y)))*3600;
 put('refScreen','Nearest catalog neighbor '+fmt(distance,1)+'″ · '+(target?'ΔG '+fmt(a.mag-target.mag,2):'Target G unavailable')+' · '+(target&&target.color> -5?'Δ(BP−RP) '+fmt(a.color-target.color,2):'Unknown color difference')+'. Verify on the actual frames.')
}
$('refChoice').onchange=()=>{referenceKey=+$('refChoice').value;screenRef()};
$('useField').onclick=()=>{pauseSim();sim=null;$('fieldMode').value='gaia';goto('simulator')};
for(const id of ['seeing','tracking','rotation','extinction','skyNoise','moonNoise','readNoise','fieldMode'])$(id).onchange=()=>{pauseSim();if(validCamera())newRun()};

let blinkTimer=0,plateIndex=0,plate=null,plateToken=0,point=null,track=[],references=[],solutions=new Map(),matches=new Map();
function stopBlink(){
 if(blinkTimer)plateToken++;
 clearInterval(blinkTimer);blinkTimer=0;put('blink','Blink frames');$('blink').setAttribute('aria-pressed','false')
}
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){stopBlink();if(playing||finishing)pauseSim()}
});
function resetPlates(){
 stopBlink();plateToken++;plateIndex=0;plate=point=null;track=[];matches.clear();solutions.clear();show('plate',false);show('reference',false);references=[];put('plateInfo','Open FITS images or load a virtual capture.');drawTrack();put('coord','');put('hostOffset','');put('plateResult','');$('addPoint').disabled=true
}
function drawTrack(){
 $('positionsCSV').disabled=!track.length;
 const v=track.length>=2&&Astrometry.angular(track);
 const units=v&&v.hours>24*180?8766e3:1;
 put('track',(track.some(r=>r.sim)?'SIMULATED · ':'')+track.length+' positions'+(v?' · '+fmt(v.speed*units,3)+(units===1?'″/h':' mas/yr')+' · east '+fmt(v.east*units,3)+' / north '+fmt(v.north*units,3)+(v.speed?' · PA '+fmt(v.pa,1)+'° east of north':'')+(track.length>2?' · fit RMS '+fmt(v.rms,3)+'″':'')+' · linear sky motion, uncorrected for parallax and observer motion.':''))
}
function paintPlate(){
 const f=plate;if(!f)return;
 const solution=solutions.get(plateIndex),header=solution?.h||f.h;
 const canvas=$('plate');show('plate',true);Frames.preview(f,canvas);
 // Reserve label rectangles before drawing. The frame and chart share pair numbers.
 function labels(c,size){
  const blocks=[],pad=3;
  c.font='bold '+size+'px Inter, sans-serif';c.textBaseline='middle';
  return (label,x,y,r,color)=>{
   const width=Math.ceil(c.measureText(String(label)).width)+pad*2,height=size+3;
   for(const [left,top] of [[x+r,y-height],[x-r-width,y-height],[x+r,y],[x-r-width,y],[x-width/2,y+r],[x-width/2,y-height-r]]){
    if(left<0||top<0||left+width>c.canvas.width||top+height>c.canvas.height)continue;
    if(blocks.some(b=>left<b.right&&left+width>b.left&&top<b.bottom&&top+height>b.top))continue;
    blocks.push({left,top,right:left+width,bottom:top+height});
    c.fillStyle='#051321d9';c.fillRect(left,top,width,height);c.fillStyle=color;
    c.fillText(label,left+pad,top+height/2);return
   }
  }
 }
 const pairs=matches.get(plateIndex)||[],ctx=canvas.getContext('2d');
 put('plateInfo',(simFrame(f)?'SIMULATED · ':'')+(plateIndex+1)+' / '+files.length+' · '+(Number.isFinite(f.mid)?iso(f.mid):'No UTC')+' · '+(solution?'Gaia fit':Frames.world(header,0,0)?'TAN header':'Match stars to solve'));
 const tag=labels(ctx,cap(canvas.width/48,8,20));
 const mark=(x,y,c,label)=>{
  const i=(x+.5)*canvas.width/f.w,j=canvas.height-(y+.5)*canvas.height/f.ht;
  ctx.strokeStyle=ctx.fillStyle=c;ctx.lineWidth=1.2;ctx.beginPath();ctx.arc(i,j,Math.max(4,canvas.width/100),0,Math.PI*2);ctx.stroke();tag(label,i,j,Math.max(5,canvas.width/100+1),c)
 };
 if($('pairLabels').checked)pairs.forEach(([x,y],i)=>mark(x,y,cyan,i+1));
 const w=point&&Frames.world(header,...point);
 if(point)mark(...point,gold,'+');
 $('addPoint').disabled=!w||!Number.isFinite(f.mid);
 put('coord',point?'Pixel '+point.map(v=>fmt(v,2)).join(', ')+(w?' · RA '+fmt(w[0],6)+'° · Dec '+fmt(w[1],6)+'°':' · No solution'):'Tap the image to select a source.');
 const host=allSystems.find(h=>h.name===e.p.host);
 const predicted=w&&!simFrame(f)&&!e.practice&&Astrometry.hostAt(host,f.mid);
 let message='';
 if(predicted){
  const east=((w[0]-predicted.ra+540)%360-180)*3600*Math.cos(predicted.dec*Math.PI/180);
  const north=(w[1]-predicted.dec)*3600;
  message='Gaia '+host.id+' · '+host.name+' at J'+fmt(predicted.epoch,4)+' · '+fmt(predicted.ra,6)+'°, '+fmt(predicted.dec,6)+'°. ';
  message+=Math.hypot(east,north)<30?'Selected point minus prediction · E '+fmt(east,2)+'″ · N '+fmt(north,2)+'″. Verify identity.':'Selection >30″ away. Check target and solution.'
 }else if(w&&!simFrame(f))message='Host comparison requires a matched velocity and UTC timestamp.';
 put('hostOffset',message);
 references=Workbench.field(fields,e.p.host);
 show('reference',references.length>0);
 const ref=$('reference'),c=ref.getContext('2d');c.fillStyle='#030911';c.fillRect(0,0,820,820);
 for(const a of references){
  const x=410+a.x*510,y=410+a.y*510;
  c.fillStyle=a.variable?'#ff97ab':'#e4f0ff';c.beginPath();c.arc(x,y,cap(11-.7*a.mag,2,9),0,Math.PI*2);c.fill()
 }
 const refTag=labels(c,18);
 if($('pairLabels').checked)pairs.forEach(([, ,u,v],i)=>refTag(i+1,410+u*510,410+v*510,7,cyan));
 put('plateResult',!references.length?'No Gaia chart for this target.':pairs.length+' pairs'+(solution?' · '+fmt(solution.rms,2)+'″ RMS · '+fmt(solution.scale,3)+'″/px':''));
}
async function openPlate(i){
 const job=++plateToken;
 if(!files.length){put('plateInfo','Open files in Frames or load the virtual capture.');return}
 const j=(i+files.length)%files.length;
 try{
  const f=await getFrame(files[j]);
  if(job!==plateToken||tab!=='other')return;
  plateIndex=j;point=null;plate=f;paintPlate()
 }catch(err){stopBlink();toast(err.message)}
}
$('pairLabels').onchange=paintPlate;
$('labFiles').onclick=()=>goto('frames');
$('labDemo').onclick=async()=>{if(busy||!canSwitch()||files.length&&!confirm('Replace the current frame list and clear its positions?'))return;if(await $('testFrames').onclick())await openPlate(0)};
$('labPrev').onclick=()=>{stopBlink();openPlate(plateIndex-1)};
$('labNext').onclick=()=>{stopBlink();openPlate(plateIndex+1)};
$('blink').onclick=()=>{
 if(blinkTimer)return stopBlink();
 if(files.length<2)return toast('Open at least two FITS images.');
 put('blink','Stop blinking');$('blink').setAttribute('aria-pressed','true');let loading=false;
 blinkTimer=setInterval(async()=>{if(loading)return;loading=true;try{await openPlate(plateIndex+1)}finally{loading=false}},+$('blinkRate').value||550)
};
$('plate').onclick=ev=>{
 if(!plate)return;stopBlink();plateToken++;
 const b=$('plate').getBoundingClientRect(),f=plate;
 const x=(ev.clientX-b.left)*f.w/b.width-.5,y=f.ht-(ev.clientY-b.top)*f.ht/b.height-.5;
 point=[x,y];
 if($('centroid').checked)try{const m=Frames.measure(f,point,+$('radius').value);point=[m.x,m.y]}catch(err){point=null;toast(err.message+'. Disable centroid for a manual point.')}
 paintPlate()
};
$('reference').onclick=ev=>{
 if(!point||!references.length)return toast('Select a FITS star first.');
 const b=$('reference').getBoundingClientRect(),x=(ev.clientX-b.left)*820/b.width-410,y=(ev.clientY-b.top)*820/b.height-410;
 const distance=r=>Math.hypot(x-510*r.x,y-510*r.y);
 const a=references.reduce((l,r)=>distance(l)<distance(r)?l:r);
 if(distance(a)>15)return toast('Tap closer to a Gaia star.');
 const rows=matches.get(plateIndex)||[];
 if(rows.some(r=>r[4]===a.index||Math.hypot(r[0]-point[0],r[1]-point[1])<2))return toast('Already matched.');
 matches.set(plateIndex,[...rows,[...point,a.x,a.y,a.index]]);solutions.delete(plateIndex);point=null;paintPlate()
};
$('blinkRate').onchange=()=>{if(blinkTimer){stopBlink();$('blink').onclick()}};
$('autoPlate').onclick=()=>{
 stopBlink();plateToken++;
 if(!plate||!references.length||e.practice)return put('plateResult','Open a frame and choose a target with a Gaia chart.');
 try{
  const {pairs,solution}=Astrometry.match(plate,references,e.p,Frames,solutions.get(plateIndex)?.h||plate.h);
  matches.set(plateIndex,pairs);solutions.set(plateIndex,solution);point=null;paintPlate()
 }catch(err){put('plateResult',err.message)}
};
$('solvePlate').onclick=()=>{try{solutions.set(plateIndex,Astrometry.solve(matches.get(plateIndex)||[],e.p));paintPlate()}catch(err){put('plateResult',err.message)}};
$('undoPair').onclick=()=>{matches.get(plateIndex)?.pop();solutions.delete(plateIndex);paintPlate()};
$('resetPlate').onclick=()=>{matches.delete(plateIndex);solutions.delete(plateIndex);paintPlate()};
$('addPoint').onclick=()=>{
 if(!plate||!point)return;
 stopBlink();
 const solution=solutions.get(plateIndex),world=Frames.world(solution?.h||plate.h,...point),ms=plate.mid,sim=simFrame(plate);
 if(!world||!Number.isFinite(ms))return;
 const [ra,dec]=world;
 if(track.some(v=>v.sim!==sim||v.ms===ms))return toast('Keep one position per time and separate simulations from imported images.');
 track.push({ms,ra,dec,sim,method:solution?'Gaia fit':'header',x:point[0],y:point[1],rms:solution?.rms});drawTrack();
 if(plateIndex<files.length-1)openPlate(plateIndex+1)
};
$('removePoint').onclick=()=>{track.pop();drawTrack()};
$('clearTrack').onclick=()=>{track=[];drawTrack()};
$('positionsCSV').onclick=()=>download((track[0]?.sim?'SIMULATED-':'')+safe(e.p.name)+'-track.csv','utc,ra_deg,dec_deg,x,y,method,rms_arcsec,simulated\n'+track.map(a=>[iso(a.ms),a.ra,a.dec,a.x,a.y,a.method,a.rms,a.sim].join(',')).join('\n'),'text/csv');
for(const [id,k] of [['halfPeriod',.5],['twicePeriod',2]])$(id).onclick=()=>{
 const hours=+$('period').value*k;
 if(hours<.001||hours>100000)return toast('Period outside range.');
 $('period').value=hours;phase()
};
$('scanPeriod').onclick=()=>{try{$('period').value=Astrometry.period(userSeries?.rows||data).toFixed(6);phase();put('varStatus',$('varStatus').textContent+' · Candidate sinusoidal period. Inspect aliases and harmonics.')}catch(err){toast(err.message)}};

// ---- Who can see Earth transit? (task 050, ../earth-transit-zone.js). It takes the planner's place; the planner keeps
// its state underneath. ?etz=1 opens it directly.
let hostFile=null,etz=null,etzPlane='fixed';
// ?etz=1[&plane=moving] in this page's address, so a reload or a copied link opens the same view.
function etzURL(on){
 const u=new URL(location.href);
 if(on)u.searchParams.set('etz','1');else u.searchParams.delete('etz');
 if(on&&etzPlane==='moving')u.searchParams.set('plane','moving');else u.searchParams.delete('plane');
 if(u.href!==location.href)history.replaceState(history.state,'',u)
}
const hostList=()=>hostFile||=fetch('/hosts7.json').then(r=>r.json()).catch(()=>[]);
const etzShown=()=>!!etz&&!etz.box.hidden;
function showEtz(on){
 if(on&&!etz){
  etz=EarthTransitZone.mount(document.querySelector('main'),{hosts:hostList(),sight:typeof Sightlines==='undefined'?{}:Sightlines,
   plane:q.get('plane'),onPlane:p=>{etzPlane=p;etzURL(true)},
   explorer:()=>{try{return parent!==window&&parent.ExplorerNav?parent:null}catch{return null}}});
  etzPlane=q.get('plane')||etz.plane;
  etz.back.onclick=()=>showEtz(false)
 }
 if(!etz)return;
 if(on){pauseSim();stopBlink()}else etz.stop();
 etz.box.hidden=!on;document.body.classList.toggle('etz-view',on);etzURL(on);
 // A reload of this tab comes back to the same view.
 try{sessionStorage.setItem('gx.etz.open',on?'1':'')}catch{}
 if(on){etz.draw();scrollTo(0,0)}else if(e)draw()
}
$('etzOpen').onclick=()=>showEtz(true);
// The Sol card in Systems opens this view in a Research page that is already loaded.
window.showEarthTransitZone=()=>showEtz(true);
async function init(){
 const [archive,systemList,tics]=await Promise.all([fetch('targets.json').then(r=>r.json()),hostList(),fetch('tess.json').then(r=>r.json()).catch(()=>({}))]);
 missionIndex=tics;show('browse',!!missionIndex['HD 189733 b']?.cycles);
 catalog=archive.records.map(Lab.target);hosts=new Set(systemList.map(h=>h.name));
 put('credit','NASA Exoplanet Archive · '+catalog.length+' selected planets · '+archive.date+'   /   ESA Gaia DR3 · Astronomy Engine');
 resetDate();
 let savedPlan;try{savedPlan=JSON.parse(sessionStorage.getItem('gx.plan'))}catch{}
 if(savedPlan){dateTouched=savedPlan.date!==$('date').value;for(const key of ['date','days','query','order'])$(key).value=savedPlan[key]}
 allSystems=systemList;
 [allPlanets,fields]=await Promise.all([fetch('/planets.json').then(r=>r.json()).catch(()=>({})),Promise.all(['field-index.json','fields.bin'].map(async f=>{const r=await fetch(f);if(!r.ok)throw Error();return f.endsWith('bin')?r.arrayBuffer():r.json()})).catch(()=>null)]);
 const names=[...new Set([...catalog.map(a=>a.name),...Object.keys(allPlanets)])].sort();
 function suggestions(){
  const part=$('practiceName').value.trim().toLowerCase();
  $('practiceList').replaceChildren(...names.filter(n=>n.toLowerCase().includes(part)).slice(0,70).map(n=>{const o=node('option','');o.value=n;return o}))
 }
 $('practiceName').oninput=suggestions;suggestions();
 $('switchTarget').onclick=()=>{
  const n=catalogName(names,$('practiceName').value.trim());
  if(!names.includes(n))return toast('Select a planet from the suggestions.');
  if(canSwitch())location.assign('./?target='+encodeURIComponent(n)+'&tab=simulator')
 };
 const asked=q.has('target')?catalogName(names,q.get('target')):null;
 const p=catalog.find(a=>a.name===asked);
 choice=asked&&q.get('auto')!=='1'?asked:savedPlan?.choice??null;
 if(!p&&Object.hasOwn(allPlanets,asked)){
  const name=asked,info=allPlanets[name],host=allSystems.find(a=>a.planets.includes(name))?.name;
  const m=Practice.model(info,(typeof Sightlines==='undefined'?null:Sightlines[name])||{},catalog.find(a=>a.host===host));
  const body={name,host,mag:m.mag.v,band:m.mag.band,depth:m.depth.v,period:m.period.v||1,hours:m.hours.v,estimate:true,ra:0,dec:0};
  picked={p:body,n:0,mid:Date.UTC(2000,0,1,12),half:m.hours.v*30,err:0,start:0,end:0,alt:-90,practice:m.note,model:m};
  tab='simulator'
 }
 if(p){
  const requested=Number(q.get('cycle')),cycle=q.has('cycle')&&Number.isSafeInteger(requested)&&Math.abs(p.epoch+requested*p.period-2461500)<9000?requested:Math.ceil((Lab.bjd(Date.now(),p,s)-p.epoch)/p.period);
  if(q.get('archive')!=='1'&&!q.has('saved')){
   picked=Lab.event(p,cycle,s)
  }
 }
 if(q.has('tab')&&Object.hasOwn(pages,q.get('tab')))tab=q.get('tab');
 refresh();
 let reopen=false;try{reopen=!!sessionStorage.getItem('gx.etz.open')}catch{}
 if(q.has('etz')||reopen&&!q.has('target')&&!q.has('tab'))showEtz(true);
 if(savedPlan&&!picked){
  const v=events.find(v=>v.p.name===savedPlan.planet&&v.n===savedPlan.cycle);
  if(v){activeNight=savedPlan.activeNight||'';select(v)}
  if(!q.has('tab')&&Object.hasOwn(pages,savedPlan.tab))goto(savedPlan.tab);
  $('results').scrollTop=savedPlan.scroll||0;
 }
 const openArchive=p&&q.get('archive')==='1';
 const restoring=!p&&savedPlan&&(savedPlan.observation||savedPlan.ref!=null);
 if(openArchive||restoring){
  const name=openArchive?p.name:(savedPlan.observation||savedPlan.planet);
  const cycle=openArchive?Number(q.get('cycle')):(savedPlan.visit??savedPlan.ref);
  await browse(name);
  const visit=visits.find(v=>v.cycle===cycle);
  if(visit){$('visitDate').value=String(visits.indexOf(visit));if(!openArchive&&!savedPlan.observation&&e?.p.name===name)$('overlay').click();else useVisit(visit)}
 }
 if(q.has('saved')){const entry=logs.find(l=>l.name===p?.name&&l.n===Number(q.get('cycle')));if(entry)reopen(entry)}
 if(savedPlan&&!q.has('target'))scrollTo(0,savedPlan.top||0);
 if(innerWidth<791&&q.has('target'))$('hero').scrollIntoView();
 if(parent!==window&&parent.Desk){
  $('visit').onclick=ev=>{ev.preventDefault();memo();const params=new URL($('visit').href).searchParams;parent.Desk.system(e.p.name,params)};
  $('makeFilm').onclick=ev=>{ev.preventDefault();memo();parent.Desk.movie(e.p.host,e.p.name,'auto',filmCycle())};
  window.addEventListener('keydown',ev=>{if((ev.ctrlKey||ev.metaKey)&&ev.key.toLowerCase()==='k'){ev.preventDefault();parent.document.getElementById('xSearch').click()}});
 }
 if(!p&&q.has('target')&&!picked)toast('Planet unavailable. Showing the planner instead.');
 let resize;window.addEventListener('resize',()=>{clearTimeout(resize);resize=setTimeout(()=>{if(e)draw()},110)});
 if('serviceWorker' in navigator)navigator.serviceWorker.register('/explorer/sw.js',{scope:'/explorer/'}).catch(()=>{});
}
init().catch(err=>{console.error(err);put('total','Unable to initialize. Reload when connected.')})
})();
