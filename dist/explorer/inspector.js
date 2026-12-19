'use strict';
// The same target and provenance appear in Research, Systems and Studio.
const TargetInspector=(()=>{
 let pending,token=0;
 const make=(tag,t)=>{const e=document.createElement(tag);if(t!=null)e.textContent=t;return e};
 const dialog=make('dialog');dialog.id='targetInspector';dialog.setAttribute('aria-label','Planet details');document.body.append(dialog);
 const load=()=>pending??=Promise.all(['planets.json','explorer/research/targets.json','explorer/research/tess.json'].map(async path=>{
  const r=await fetch('/'+path);if(!r.ok)throw Error();return r.json()
 })).catch(error=>{pending=null;throw error});
 async function open(name){
  if(!name)return;
  const job=++token,close=make('button','Close'),section=make('section'),header=make('header'),heading=make('h2',name);
  close.onclick=()=>dialog.close();header.append(heading,close);section.append(header);
  dialog.replaceChildren(section);if(!dialog.open)dialog.showModal();
  try{
   const [planets,targets,tess]=await load();
   if(job!==token)return;
   const record=targets.records.find(t=>t[0]===name),p=planets[name],visits=tess[name]?.cycles?.length;
   const pair=(title,value)=>{const row=make('div');row.append(make('span',title),make('strong',value));section.append(row)};
   const value=(v,unit,precision=3)=>v!=null&&Number.isFinite(v)?Number(v.toFixed(precision))+' '+unit:'Unknown';
   if(record)pair('Host',record[1]);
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
   function link(text,url){const a=make('a',text);a.href=url;links.append(a)}
   if(record)link('Plan',research);
   if(visits)link('Multi-night',research+'&tab=series');
   if(p){
    link('System','/explorer/?system='+q+'&transit=1');
    const sys=Orbits.system({planets:[name]},planets);
    const g=Photometry.configure(Sight.geometry(sys.star,sys.planets[0]));
    if(g.valid&&g.through&&g.unit&&g.p.a)link('Film','/explorer/?film='+q)
   }
   if(record||p)link('Telescope',research+'&tab=simulator');
   link('NASA data','https://exoplanetarchive.ipac.caltech.edu/overview/'+q);
   section.append(note,links)
  }catch{if(job===token)section.append(make('p','Catalog unavailable. Reconnect or refresh your offline pack.'))}
 }
 return {open}
})();
