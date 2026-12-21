'use strict';
// The same target and provenance appear in Research, Systems and Studio.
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
 const TAGS={observed:['Observed','Measured for this planet and published.'],inferred:['Derived','Calculated from measured quantities or a published model, with assumptions stated in the note.'],illustrative:['Illustration','Artistic. It never changes a measured value.']};
 const cls=(tag,c,t)=>{const e=make(tag,t);e.className=c;return e};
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
  body.append(cls('p','hp-note',(PlanetGL.active()?'The GPU renderer draws these effects.':'These effects are drawn only when the GPU renderer is on (?gl=1).')+' Observed, Derived and Illustration are labelled per note. The transit chart and light curve are not changed by any of them.'));
  return [box]
 }
 async function open(name,source,cycle){
  if(!name)return;
  const job=++token,close=make('button','Close'),section=make('section'),header=make('header'),heading=make('h2',name);
  close.onclick=()=>dialog.close();header.append(heading,close);section.append(header);
  dialog.replaceChildren(section);if(!dialog.open)dialog.showModal();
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
    const distance=star.d??(source?.x!=null?Math.hypot(source.x,source.y,source.z)*3.26156:null);
    if(distance)pair('Distance',value(distance,'ly',2));
    if(star.rv!=null)pair('Radial velocity',value(star.rv,'km/s',2));
    if(source?.mag!=null||source?.g!=null)pair('G magnitude',value(source.mag??source.g,'mag'));
    if(source?.l!=null)pair('Galactic ℓ / b',value(source.l,'°',5)+' / '+value(source.b,'°',5));
    if(host){
     pair('Catalog planets',host.planets.length);
     const nav=make('nav');nav.setAttribute('aria-label','Explore this star');
     for(const [label,path] of [['Earth sky','journey='],['System','system=']]){
      const a=make('a',label);a.href='/explorer/?'+path+encodeURIComponent(host.name)+(label==='System'?'&star=1':'');nav.append(a)
     }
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
   const desk=window.Desk||window.parent?.Desk;
   const act=fn=>{dialog.close();fn()};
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
 return {open}
})();
