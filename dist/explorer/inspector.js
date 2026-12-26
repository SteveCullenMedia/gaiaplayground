'use strict';
// The same target and provenance appear in Research, Systems and Studio.
// One distance per catalog host, the one the scene is drawn with, so the chip, host card, search hits and Systems
// header agree. Hosts with a Gaia velocity (h.v) have a Gaia position; the others sit at the archive's distance.
function StarDistance(h){
 const gaia=!!h.v&&Array.isArray(h.p),ly=Array.isArray(h.p)?Math.hypot(...h.p)*3.26156:h.d;
 if(!(Number.isFinite(ly)&&ly>0))return null;
 const short=gaia?'Gaia parallax':'archive distance';
 return {ly,short,source:gaia?'Gaia parallax distance, J2017.5':'NASA Exoplanet Archive distance',text:ly.toFixed(1)+' ly · '+short}
}
const TargetInspector=(()=>{
 let pending,token=0;
 const make=(tag,t)=>{const e=document.createElement(tag);if(t!=null)e.textContent=t;return e};
 const dialog=make('dialog');dialog.id='targetInspector';dialog.setAttribute('aria-label','Object details');document.body.append(dialog);
 const load=()=>pending??=Promise.all(['planets.json','explorer/research/targets.json','explorer/research/tess.json','hosts7.json'].map(async path=>{
  const r=await fetch('/'+path);if(!r.ok)throw Error();return r.json()
 })).catch(error=>{pending=null;throw error});
 // Reading notes for what the GPU planet renderer draws (planet-gl.js), shown in
 // the planet's Inspector in the Measured values style. Collapsed; a planet with
 // no cited note gets no panel. A note without a citation is never shown.
 const TAGS={observed:['Measured','Measured for this planet and published.'],inferred:['Derived','Calculated from measured quantities or a published model, with assumptions stated in the note.'],illustrative:['Illustration','Artistic. It never changes a measured value.']};
 const cls=(tag,c,t)=>{const e=make(tag,t);e.className=c;return e};
 // Which renderer draws what a panel describes. Escaping gas and dust tails are
 // drawn on the CPU path too (planet-physics.js); the other notes need the GPU
 // planet renderer, which is off by default and can fail back to the CPU.
 function drawnBy(planet,notes){
  const flow=typeof PlanetPhysics!=='undefined'?PlanetPhysics.outflow(planet)?.notes||[]:[];
  const flows=notes.some(n=>flow.includes(n)),surface=notes.some(n=>!flow.includes(n));
  if(!surface)return 'Both the CPU and the GPU renderer draw these effects.';
  if(PlanetGL.active())return 'The GPU renderer draws these effects.';
  const off=' only when the GPU renderer is on (?gl=1) and working. It is not drawing here.';
  return flows?'Escaping gas and dust are drawn by both renderers. The other effects are drawn'+off:'These effects are drawn'+off
 }
 function evidenceNotes(planet){
  if(typeof PlanetGL==='undefined')return [];
  let notes;try{notes=PlanetGL.notes(planet)}catch{return []}
  notes=notes.filter(n=>TAGS[n.evidence]&&n.credit&&/^https?:\/\//.test(n.source||''));
  if(!notes.length)return [];
  const box=cls('details','hp-panel ev-notes'),body=cls('div','hp-body');
  box.append(make('summary','Evidence for the planet picture'),body);
  for(const n of notes){
   const row=cls('div','hp-row'),k=cls('span','hp-k',n.effect),v=cls('span','hp-v'),tags=cls('span','hp-tags');
   const badge=cls('i','hp-badge hp-'+(n.evidence==='inferred'?'derived':n.evidence==='illustrative'?'illustrative':'observed'),TAGS[n.evidence][0]);badge.title=TAGS[n.evidence][1];
   const a=cls('a','hp-ref','↗');a.href=n.source;a.target='_blank';a.rel='noopener noreferrer';
   a.title=n.credit;a.setAttribute('aria-label','Reference: '+n.credit);
   const who=cls('span','hp-k',n.credit);
   tags.append(badge,a);v.append(who,tags);row.append(k,v);body.append(row)
  }
  body.append(cls('p','hp-note',drawnBy(planet,notes)+' Measured, Derived and Illustration are labelled per note. The transit chart and light curve are not changed by any of them.'));
  return [box]
 }
 // ---- Our Solar System (task 037) --------------------------------------------------------------------------
 // Sol is not in the host catalog. Every value here is read from the public Sol and SolMaps APIs (the same ones
 // the Systems card uses); no number is retyped. sol.js loads after this file, so it is only touched on use.
 const BADGE={measured:['Measured','observed','Published measurement or published model from the cited source.'],derived:['Derived','derived','Calculated from measured quantities or an ephemeris.'],illustration:['Illustration','illustrative','Artistic. It never changes a measured value.']};
 // One line per shipped map layer (docs/design/SOL-MAPS.md). A layer without a line shows its manifest note.
 const MONO='Monochrome albedo mosaic. Polar gaps are filled with smooth tone, which is not data.';
 const LAYERS={'earth/color':['measured','Cloud-free spacecraft mosaic of surface reflectance for July 2004.'],
  'earth/cloudday':[['measured','derived'],'Observed VIIRS imagery of one day, 22 September 2026. The cloud cover is DERIVED from one real day, not today, by comparing it with clear views; none is shown over polar ice. Its slow drift is illustrative.'],
  'earth/water':['measured','Land and water mask (MODIS MOD44W). It only decides where the modelled Sun glint can appear.'],
  'earth/relief':['derived','Slopes derived from an elevation model (NOAA NCEI), not exaggerated.'],
  'earth/night':['measured','City lights composite observed by the DMSP satellites, a year’s average; NASA’s page for it does not state the year. The faint continent shading is not light. Off by default, brightened when on.'],
  'moon/color':['measured','Spacecraft mosaic. Exposure and white balance were adjusted by the source.'],'moon/relief':['derived','Slopes derived from LRO laser altimeter elevation, not exaggerated.'],
  'mars/color':['measured','Processed Viking colour, not a single true-colour photograph.'],
  'mercury/color':['measured','Colour enhanced: real colour differences are exaggerated. Mercury is close to grey-brown.'],'venus/color':['measured','Magellan radar of the ground below the clouds, not visible light. Gaps in coverage are filled with smooth tone.'],
  'jupiter/color':['measured','Cloud pattern from the Cassini flyby of December 2000, not today’s.'],'io/color':['measured','Composite of 1979–2001 images. Volcanism changes the surface.'],
  'titan/infrared':['measured','NEAR-INFRARED (938 nm) Cassini map, which sees through the haze to the ground; not what an eye would see.'],
  'europa/color':['measured',MONO],'ganymede/color':['measured',MONO],'callisto/color':['measured',MONO]};
 const LAYER_NAMES={color:'Surface map',infrared:'Infrared map (938 nm)',night:'City lights map',cloudday:'Clouds of one day',water:'Water mask',relief:'Relief'};
 // 'Sol', 'Sun', 'Solar System' or a body name -> the name used on screen ('Sun', 'Earth', 'Solar System'), else null.
 function solName(name){
  if(typeof Sol==='undefined'||!name)return null;
  const hit=Sol.match(name);if(!hit)return null;
  return hit.planet||(String(name).trim().toLowerCase()==='sun'?'Sun':hit.host.name)
 }
 function solBodies(){const m=Sol.model();return [m.star,...m.planets,...m.moons]}
 // The date of the open Systems view, so the card here matches the card there; otherwise now.
 function solDays(){
  const o=typeof observatory!=='undefined'&&observatory.active?observatory.snapshot():null;
  if(o&&o.kind==='systems'&&o.host===Sol.host.name)return o.days||0;
  return (Date.now()-Sol.epoch)/864e5
 }
 function solRow(box,label,value,tags){
  const row=cls('div','hp-row'),v=cls('span','hp-v'),t=cls('span','hp-tags');
  for(const tag of tags){const [text,c,title]=BADGE[tag],badge=cls('i','hp-badge hp-'+c,text);badge.title=title;t.append(badge)}
  if(value)v.append(make('b',value));
  v.append(t);row.append(cls('span','hp-k',label),v);box.append(row)
 }
 // What each row of Sol.facts is. A label not listed here gets no tag rather than a guessed one.
 const SOL_TAGS={'Distance now':['derived'],'Axial tilt':['measured','derived'],...Object.fromEntries(['Radius','Effective temperature','Spectral type','Sidereal rotation','Equatorial radius','Polar radius','Mass','Spin pole (IAU 2015)','Orbits','Orbital period','Semimajor axis','Eccentricity','Inclination','Mean temperature','Moons','Radius','Radii','Visual geometric albedo','Drawn rotation','Ring credit'].map(k=>[k,['measured']])),
  'Tilt to the ecliptic':['measured','derived'],'Disk centre from Earth':['derived'],Position:['derived'],'Spots drawn':['illustration']};
 // The sunspot row carries its month in the label.
 const solTags=label=>SOL_TAGS[label]||(label.startsWith('Sunspot number')?['measured']:[]);
 function solLinks(box,sources){
  const p=cls('p','hp-note sol-sources');
  for(const src of sources){const a=cls('a','sol-source',src.label+' ↗');a.href=src.url;a.target='_blank';a.rel='noopener noreferrer';p.append(a,' ')}
  box.append(p)
 }
 async function solSurface(box,p){
  if(p.star){solRow(box,'Sun surface','',['illustration']);box.append(cls('p','hp-note',Sol.caption(p)));return}
  // A moon with no map to draw (Titan), and sol.js says what its illustration is drawn from.
  if(p.approx&&!(typeof SolMaps!=='undefined'&&(await SolMaps.ready(),SolMaps.has(p.id)||p.id==='titan'&&Sol.infrared))){solRow(box,'Surface','',['illustration']);box.append(cls('p','hp-note',Sol.caption(p)));return}
  const off=typeof ExplorerURL!=='undefined'&&ExplorerURL.launch.params.get('maps')==='0';
  const maps=!off&&typeof SolMaps!=='undefined';
  if(maps){box.replaceChildren(cls('p','hp-note','Loading map credits…'));await SolMaps.ready()}
  box.replaceChildren();
  if(p.id==='venus'){solRow(box,'Cloud deck, as an eye would see it','',['illustration']);box.append(cls('p','hp-note','Procedural illustration.'))}
  if(maps&&!SolMaps.manifest){box.append(cls('p','hp-note','Map list unavailable. Reconnect to see the map credits.'));return}
  const layers=maps?SolMaps.layers(p.id):[];
  if(!layers.length){
   solRow(box,'Surface','',['illustration']);
   box.append(cls('p','hp-note',off?'Spacecraft maps are turned off, so the surface is a procedural illustration.':'Procedural illustration: there is no spacecraft map for this body.'));return
  }
  for(const layer of layers){
   const [tag,note]=LAYERS[p.id+'/'+layer]||['measured',SolMaps.info(p.id,layer)?.note||''];
   solRow(box,LAYER_NAMES[layer]||layer,'',[tag].flat());
   box.append(cls('p','hp-note',note),cls('p','hp-credit','Credit: '+SolMaps.credit(p.id,layer)))
  }
  // Not a map: the air is calculated while drawing.
  if(p.id==='earth'){solRow(box,'Atmosphere (model)','',['derived']);box.append(cls('p','hp-note','Calculated single scattering with an assumed haze, not photographed. Sun glint on water is modelled too.'))}
 }
 function solCard(name){
  const card=cls('article','hp-panel sol-card'),body=cls('div','hp-body'),buttons=cls('div','sol-bodies'),model=Sol.model(),days=solDays();
  card.append(body);
  const to=(label,target)=>{const b=make('button',label);b.onclick=()=>open(target);buttons.append(b)};
  const p=solBodies().find(b=>b.name===name);
  body.append(cls('p','hp-note','Our Solar System · positions for '+Sol.dateLabel(days)+'.'));
  if(!p){
   const planets=model.planets.filter(b=>!b.dwarf),dwarfs=model.planets.filter(b=>b.dwarf);
   solRow(body,'Bodies shown','Sun · '+planets.length+' planets · '+dwarfs.map(b=>b.name).join(', ')+' (dwarf) · '+model.moons.length+' moons',['measured']);
   solRow(body,'Positions and orbits','Astronomy Engine ephemeris',['derived']);
   const approx=model.moons.filter(b=>b.approx);
   if(approx.length)solRow(body,approx.map(b=>b.name).join(', '),'Mean-element approximation, not an ephemeris',['derived']);
   solRow(body,'Radii, masses, rotation','NASA NSSDCA fact sheets',['measured']);
   solRow(body,'Spin poles','IAU WGCCRE 2015',['measured']);
   solRow(body,'Surfaces','Spacecraft maps where they exist',['measured','illustration']);
   for(const b of solBodies())to(b.name,b.name);
   body.append(cls('p','hp-group','Open a body'),buttons);
   solLinks(body,[{label:'NASA Planetary Fact Sheet',url:Sol.FACT},{label:'IAU WGCCRE 2015 rotation elements',url:Sol.IAU},{label:'NAIF pck00011',url:Sol.PCK}]);
   return card
  }
  // The Systems card's own facts. Its surface rows depend on which maps are already decoded, so they are
  // replaced by the per-layer list below, which reads SolMaps directly.
  for(const [label,value] of Sol.facts(p,days))if(label&&label!=='Surface'&&label!=='Map credit')solRow(body,label,value,solTags(label));
  const ring=Sol.RINGS[p.id];
  if(ring?.zones.length){solRow(body,'Rings','',['measured','illustration']);body.append(cls('p','hp-note',ring.note+'.'))}
  body.append(cls('p','hp-group','Surface and credits'));
  const surface=cls('div','sol-surface');body.append(surface);
  solSurface(surface,p).catch(()=>surface.replaceChildren(cls('p','hp-note','Surface information unavailable.')));
  solLinks(body,Sol.sources(p));
  for(const moon of model.moons.filter(m=>m.parent===p.id))to(moon.name,moon.name);
  if(p.moon){const parent=model.planets.find(b=>b.id===p.parent);if(parent)to(parent.name,parent.name)}
  to('Solar System',Sol.host.name);body.append(buttons);
  return card
 }
 function solSystemLink(name){
  const a=make('a','Look at it in Systems');a.href='/explorer/?system='+encodeURIComponent(name);
  a.onclick=ev=>{
   const desk=window.Desk||window.parent?.Desk;
   if(!desk||ev.metaKey||ev.ctrlKey||ev.shiftKey||ev.altKey)return;
   ev.preventDefault();dialog.close();desk.system(name)
  };
  return a
 }
 // Research has no tools for the Sun or a Sol body. /explorer/research/?sol=Earth says so in place of the
 // planner and shows the same card. Called by the Research page after research.js.
 function solResearch(){
  const name=solName(new URLSearchParams(location.search).get('sol'));
  if(!name)return false;
  const box=make('section'),head=make('h1',name===Sol.host.name?name:name+' · Solar System'),list=make('ul'),nav=make('nav');
  box.id='solResearch';nav.setAttribute('aria-label','Open this target');
  for(const [tool,why] of [
   ['Transit planner','Not applicable. It predicts transits of planets around other stars. It does not predict Solar System events, including Mercury or Venus crossing the Sun.'],
   ['Finder chart and virtual telescope','Not applicable. They need a target fixed among the stars and an exoplanet transit.'],
   ['Light curve, TESS visits and transit fit','Not applicable. No light curve of the Sun or a Solar System body is included here.'],
   ['Radial velocity','No radial-velocity data or fit for the Sun is included.'],
   ['Gaia astrometry of the host','Not applicable. The Sun has no Gaia source, parallax or proper motion.']]){
   const item=make('li');item.append(make('strong',tool),make('span',why));list.append(item)
  }
  const planner=make('button','Open the transit planner');
  planner.onclick=()=>{const desk=window.parent?.Desk;if(desk)desk.research('/explorer/research/');else location.assign('/explorer/research/')};
  nav.append(solSystemLink(name),planner);
  box.append(head,make('p','Research works on transits of planets around other stars. For our own Solar System, no value is estimated or filled in for these tools.'),list,nav,solCard(name));
  document.querySelector('main').append(box);document.body.classList.add('sol-research');
  window.activeTarget=()=>({host:Sol.host.name,planet:name===Sol.host.name?null:name,sol:true});
  return true
 }
 async function open(name,source,cycle){
  if(!name)return;
  const job=++token,close=make('button','Close'),section=make('section'),header=make('header'),heading=make('h2',name);
  close.onclick=()=>dialog.close();header.append(heading,close);section.append(header);
  dialog.replaceChildren(section);if(!dialog.open)dialog.showModal();
  const sol=solName(name);
  if(sol){
   heading.textContent=sol;dialog.scrollTop=0;close.focus?.({preventScroll:true});
   const nav=make('nav');nav.setAttribute('aria-label','Open this target');nav.append(solSystemLink(sol));
   section.append(solCard(sol),nav);return
  }
  try{
   const [planets,targets,tess,hosts]=await load();
   if(job!==token)return;
   const record=targets.records.find(t=>t[0]===name),p=planets[name],visits=tess[name]?.cycles?.length;
   const pair=(title,value)=>{const row=make('div');row.append(make('span',title),make('strong',value));section.append(row)};
   const value=(v,unit,precision=3)=>v!=null&&Number.isFinite(v)?Number(v.toFixed(precision))+' '+unit:'Unknown';
   const host=hosts.find(h=>h.name===name||source?.id&&h.id===source.id);
   const button=(label,action)=>{const b=make('button',label);b.onclick=action;return b};
   dialog.scrollTop=0;close.focus?.({preventScroll:true});
   if(host||source){
    const star=host||source;
    if(host)heading.textContent=host.name;
    if(star.id)pair('Gaia source',star.id);
    if(star.temp)pair('Temperature',value(star.temp,'K',0));
    const far=host&&StarDistance(host);
    const distance=far?far.ly:star.d??(source?.x!=null?Math.hypot(source.x,source.y,source.z)*3.26156:null);
    if(distance)pair(far?far.short==='archive distance'?'Archive distance':'Gaia parallax distance, J2017.5':'Distance',value(distance,'ly',1));
    if(star.rv!=null)pair('Radial velocity',value(star.rv,'km/s',2));
    if(source?.mag!=null||source?.g!=null)pair('G magnitude',value(source.mag??source.g,'mag'));
    if(source?.l!=null)pair('Galactic ℓ / b',value(source.l,'°',5)+' / '+value(source.b,'°',5));
    if(typeof Variables!=='undefined'&&star.id)section.append(...Variables.panel(star.id));
    if(host){
     pair('Catalog planets',host.planets.length);
     const nav=make('nav');nav.setAttribute('aria-label','Explore this star');
     for(const [label,path] of [['Earth sky','journey='],['System','system=']]){
      const a=make('a',label);a.href='/explorer/?'+path+encodeURIComponent(host.name)+(label==='System'?'&star=1':'');nav.append(a)
     }
     if(typeof DirectImages!=='undefined')section.append(...DirectImages.panel(host.name,far?.ly));
     // Sourced stellar values (first host selection loads the hosts file).
     if(typeof HostParams!=='undefined')section.append(HostParams.panel(host.name,{gaiaId:host.id}));
     if(typeof Disk!=='undefined')section.append(...Disk.panel(host.name));
     section.append(make('p','Choose a planet for Research, telescope practice or a Studio film.'),nav);
     for(const child of host.planets)nav.append(button(child,()=>open(child)))
    }
    section.append(make('p','Gaia stellar catalog'+(host?' · NASA Exoplanet Archive':' · No confirmed system linked in this sample.')));
    return
   }
   const parent=hosts.find(h=>h.planets.includes(name));
   if(p&&typeof Spectra!=='undefined')section.append(Spectra.entry(name));
   const desk=window.Desk||window.parent?.Desk;
   const act=fn=>{dialog.close();fn()};
   if(parent&&typeof DirectImages!=='undefined')section.append(...DirectImages.panel(parent.name,StarDistance(parent)?.ly,name));
   if(parent&&p&&typeof Signals!=='undefined'){
    const system=Orbits.system(parent,planets),planet=system.planets.find(o=>o.name===name);
    Signals.show(section,planet,system,tess[name],cycle,n=>{
     const extra='&cycle='+n+'&tab=light&archive=1';
     act(()=>desk?desk.target(name,extra):location.assign('/explorer/research/?target='+encodeURIComponent(name)+extra))
    })
    section.append(...evidenceNotes(planet))
   }
   if(parent)section.append(button('Host star · '+parent.name,()=>open(parent.name)));
   else if(record)pair('Host',record[1]);
   pair('Orbital period',value(record?.[6]??p?.period,'days',6));
   if(p){
    pair('Radius',value(p.r,'R⊕')+(p.estimated?' · estimated':''));
    pair(p.via==='Msini'?'Minimum mass':'Mass',value(p.mass,'M⊕')+(p.via==='M-R relationship'?' · estimated':''));
    pair('Semimajor axis',value(p.a,'AU',5));
    pair('Discovered',p.method+' · '+(p.discovery||'unknown'))
   }
   if(record){
    pair(record[12]?'Estimated depth':'Published depth',value(record[9],'%'));
    pair('Transit duration',value(record[8]*60,'min',1));
    pair('RA / Dec',value(record[2],'°',5)+' / '+value(record[3],'°',5));
    pair('TESS archive',(visits||0)+' visits')
   }
   const note=make('p','NASA Exoplanet Archive · '+targets.date+(record?.[13]?' · '+record[13]:'')+'. Measurements may combine multiple studies. Film and telescope scenes are simulations.');
   const links=make('nav'),q=encodeURIComponent(name),research='/explorer/research/?target='+q;
   links.setAttribute('aria-label','Open this target');
   function link(text,url){
    const a=make('a',text);a.href=url;links.append(a);
    if(!url.startsWith('/')){a.target='_blank';a.rel='noopener noreferrer';return}
    if(!desk)return;
    a.onclick=ev=>{
     if(ev.metaKey||ev.ctrlKey||ev.shiftKey||ev.altKey)return;
     ev.preventDefault();
     const query=new URL(a.href).searchParams;
     act(()=>{
      if(query.has('system'))return desk.system(name,query);
      if(query.has('film')||query.has('flyby'))return desk.movie(parent?.name,name,query.has('flyby')?'flyby':'auto');
      desk.research(url)
     })
    }
   }
   if(record)link('Plan',research);
   if(visits)link('Multi-night',research+'&tab=series');
   if(p){
    link('System','/explorer/?system='+q);
    const sys=Orbits.system({planets:[name]},planets);
    const g=Photometry.configure(Sight.geometry(sys.star,sys.planets[0]));
    if(sys.plotted.length)link('Flyby','/explorer/?flyby='+q);
    if(g.valid&&g.through&&g.unit&&g.p.a)link('Transit film','/explorer/?film='+q)
   }
   if(record||p)link('Telescope',research+'&tab=simulator');
   link('NASA data','https://exoplanetarchive.ipac.caltech.edu/overview/'+q);
   if(typeof HostParams!=='undefined'&&p)section.append(HostParams.panel(parent?.name,{planet:name,gaiaId:parent?.id}));
   section.append(note,links)
  }catch{if(job===token)section.append(make('p','Catalog unavailable. Reconnect or refresh your offline pack.'))}
 }
 return {open,solName,solResearch}
})();
