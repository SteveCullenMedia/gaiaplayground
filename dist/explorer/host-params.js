'use strict';
// Sourced host-star and planet parameters (task 009 data, task 019 wiring).
// NASA Exoplanet Archive values with per-value references, plus ESA Gaia DR3
// astrophysical parameters. Two files, each fetched on first use and never at
// first paint: host-params-hosts.json on the first host selection and
// host-params-planets.json on the first planet selection.
//
// Evidence badges (one per displayed value):
//   Observed     measured for this object and published (spectral type, line
//                broadening, rotation period, RUWE, orbit fits, Gaia id).
//   Derived      calculated from measured quantities or a published estimate
//                (radius, mass, luminosity, age, density, insolation, class).
//   Model        output of an atmosphere, evolution or photometric model fit
//                (Teff, log g, [Fe/H], Gaia GSP-Phot and FLAME, equilibrium T).
//   Illustrative artistic rendering. It never changes a measured value.
// Nothing here changes photometry, positions, catalog radii or orbital timing.
const HostParams=(()=>{
 const FILES={hosts:'explorer/host-params-hosts.json',planets:'explorer/host-params-planets.json'};
 const ARCHIVE={label:'NASA Exoplanet Archive',url:'https://exoplanetarchive.ipac.caltech.edu/',generic:true};
 const GAIA_REF={label:'Gaia DR3 · ESA/Gaia/DPAC',url:'https://arxiv.org/abs/2208.00211'};
 const APSIS_REF={label:'Gaia DR3 Apsis · Creevey et al.',url:'https://arxiv.org/abs/2206.05864'};
 const CREDITS=['NASA Exoplanet Archive','ESA/Gaia/DPAC'];
 const state={hosts:{doc:null,promise:null,applied:false},planets:{doc:null,promise:null,applied:false}};
 const listeners=new Set(),decoded={hosts:new Map(),planets:new Map()};
 let fetcher=null,pointers=0,waiting=new Set(),ids=null,idsPromise=null;
 // ---- loading ---------------------------------------------------------------
 const getFetch=()=>fetcher||(typeof fetch==='function'?fetch:null);
 function load(kind){
  const s=state[kind];if(!s)return Promise.reject(Error('unknown file '+kind));
  if(s.promise)return s.promise;
  const f=getFetch();
  if(!f)return Promise.reject(Error('no fetch'));
  s.promise=Promise.resolve(f('/'+FILES[kind])).then(r=>{if(!r.ok)throw Error(String(r.status));return r.json()}).then(doc=>{
   s.doc=doc;announce(kind,'loaded');schedule(kind);return doc
  }).catch(e=>{s.promise=null;throw e});
  return s.promise
 }
 // hosts7.json carries the Gaia source id for most hosts (the packed file only
 // adds ids hosts7 lacks). It is already part of the app's own first load, so
 // this is a cache hit; ids stay strings (they exceed 2^53).
 function loadIds(){
  if(ids||idsPromise)return idsPromise||Promise.resolve(ids);
  const f=getFetch();if(!f)return Promise.resolve(null);
  idsPromise=Promise.resolve(f('/hosts7.json')).then(r=>{if(!r.ok)throw Error(String(r.status));return r.json()}).then(list=>{
   ids=new Map();for(const h of list)if(h.id!=null)ids.set(h.name,String(h.id));
   announce('ids','loaded');return ids
  }).catch(()=>{idsPromise=null;return null});
  return idsPromise
 }
 // Re-render only at an idle moment and never while a finger or pointer is
 // down, so the star does not change under a drag or pinch.
 const idle=fn=>typeof requestIdleCallback==='function'?requestIdleCallback(fn,{timeout:1200}):setTimeout(fn,0);
 function schedule(kind){
  if(pointers>0){waiting.add(kind);return}
  idle(()=>{if(pointers>0){waiting.add(kind);return}apply(kind)})
 }
 function announce(kind,phase){for(const fn of [...listeners])try{fn(kind,phase)}catch{}}
 function apply(kind){
  const s=state[kind];if(!s.doc||s.applied)return;
  s.applied=true;
  if(kind==='hosts'&&typeof StellarClass!=='undefined')StellarClass.use({});
  announce(kind,'applied')
 }
 if(typeof document!=='undefined'&&document.addEventListener){
  const release=()=>{
   pointers=0;
   for(const k of [...waiting]){waiting.delete(k);schedule(k)}
  };
  document.addEventListener('pointerdown',()=>{pointers++},true);
  document.addEventListener('pointerup',()=>{pointers=Math.max(0,pointers-1);if(!pointers)release()},true);
  document.addEventListener('pointercancel',()=>{pointers=Math.max(0,pointers-1);if(!pointers)release()},true);
 }
 // ---- decoding ----------------------------------------------------------------
 function refOf(kind,i){
  if(i==null||i<0)return ARCHIVE;
  const r=state[kind].doc.meta.refs[i];
  if(!r)return ARCHIVE;
  return {label:r[0],url:/^https?:/.test(r[1])?r[1]:'https://ui.adsabs.harvard.edu/abs/'+r[1]+'/abstract'}
 }
 // [v, e1, e2, ref] -> {v, up, down, ref}; down is a positive magnitude.
 function value(kind,rec,key){
  const a=rec[key];if(!Array.isArray(a)||!Number.isFinite(a[0]))return null;
  const up=a.length>1&&a[1]!=null?a[1]:null;
  const down=up==null?null:a.length>2&&a[2]!=null?-a[2]:up;
  return {v:a[0],up,down,ref:refOf(kind,a.length>3?a[3]:rec.r)}
 }
 function hostRecord(name){
  const raw=state.hosts.doc.hosts[name];if(!raw)return null;
  const K='hosts',g=raw.g||{},out={name,raw};
  if(raw.sp){out.sp={v:raw.sp[0],ref:refOf(K,raw.sp.length>1?raw.sp[1]:raw.r)}}
  for(const [k,c] of [['teff','te'],['logg','lg'],['rs','rs'],['ms','ms'],['lum','lu'],['met','mh'],['age','ag'],['vsini','vs'],['prot','rp']])out[k]=value(K,raw,c);
  out.metLabel=raw.mr==='unknown'?'[Fe/H] or [M/H]':raw.mr||'[Fe/H]';
  out.snum=raw.ns||null;
  const num=k=>Number.isFinite(g[k])?g[k]:null;
  out.gaia={source:raw.gd||null,altSource:raw.gx||null,present:!!raw.g,teff:num('tg'),logg:num('lg'),radius:num('rg'),
   teffEsphs:num('te'),loggEsphs:num('le'),radiusFlame:num('rf'),lumFlame:num('lf'),massFlame:num('mf'),
   ruwe:num('ru'),vbroad:num('vb'),nss:g.ns||0,variable:g.pv==='VARIABLE',varClass:g.vc||null,spectralType:g.st||null,
   pStar:g.cp?g.cp[0]:null,pWD:g.cp?g.cp[1]:null,pBin:g.cp?g.cp[2]:null};
  out.hint=raw.class?{cls:raw.class,basis:String(raw.classBasis||'').split('+').filter(Boolean)}:null;
  out.mult=raw.mult||null;
  out.alt=raw.alt||[];
  return out
 }
 function planetRecord(name){
  const raw=state.planets.doc.planets[name];if(!raw)return null;
  const K='planets',out={name,raw};
  for(const [k,c] of [['dens','de'],['eqt','eq'],['insol','in'],['incl','ic'],['trandep','td'],['ratror','rr'],['imppar','ib'],['obliqProj','po'],['obliqTrue','to']])out[k]=value(K,raw,c);
  return out
 }
 function lookup(kind,name,build,wantLoad){
  const s=state[kind];
  if(!s.doc){if(wantLoad)load(kind).catch(()=>{});return null}
  const m=decoded[kind];
  if(!m.has(name))m.set(name,build(name));
  return m.get(name)
 }
 // host(name) / planet(name): decoded record or null. The first call starts
 // the download; the record appears once the file is loaded (see onChange).
 const host=name=>lookup('hosts',name,hostRecord,true);
 const planet=name=>lookup('planets',name,planetRecord,true);
 // ---- feed for StellarClass ---------------------------------------------------
 // Flat numbers for StellarClass, from a decoded host record.
 function flatten(r){
  if(r.flat)return r.flat;
  const n=x=>x?x.v:undefined,hint=r.hint;
  let lumClass,lumBasis,candidate;
  if(hint){
   const viaSpec=hint.basis.includes('spectype');
   if(viaSpec&&/^(I|II|III|IV|V|IV-V|III-IV|II-III|I-II)$/.test(hint.cls)){lumClass=hint.cls;lumBasis='spectral type'}
   else if(viaSpec&&hint.cls==='sd'){lumClass='VI';lumBasis='spectral type'}
   else if(hint.cls==='WD')lumBasis='spectral type';
   else if(hint.cls==='pulsar')lumBasis='pulsar timing';
   else if(hint.cls==='dwarf-like'||hint.cls==='giant-like')lumBasis='log g';
   else if(hint.cls==='WD?')candidate='white-dwarf'
  }
  r.flat=Object.freeze({sptype:r.sp?.v,teff:n(r.teff),logg:n(r.logg),rs:n(r.rs),ms:n(r.ms),lum:r.lum?Math.pow(10,r.lum.v):undefined,
   hint:hint?hint.cls:null,hintBasis:hint?hint.basis.join('+'):null,lumClass,lumBasis,candidate,
   vsini:n(r.vsini),prot:n(r.prot),ruwe:r.gaia.ruwe??undefined,nss:r.gaia.nss,snum:r.snum,mult:r.mult,
   pWD:r.gaia.pWD??undefined,pBin:r.gaia.pBin??undefined});
  return r.flat
 }
 // Returns null until the hosts file is loaded AND applied at an idle frame,
 // and never starts a download (renderers call this at first paint).
 function peek(name){
  if(!state.hosts.applied||!name)return null;
  const r=lookup('hosts',name,hostRecord,false);
  return r?flatten(r):null
 }
 // Projected obliquity λ (deg) for a renderer; the spin axis is not changed
 // here. Null until the planets file has loaded, or where unmeasured.
 function obliquity(name){
  const p=lookup('planets',name,planetRecord,false);
  return p&&p.obliqProj?{lambda:p.obliqProj.v,up:p.obliqProj.up,down:p.obliqProj.down,ref:p.obliqProj.ref,trueObliquity:p.obliqTrue?p.obliqTrue.v:null}:null
 }
 // ---- display rows ------------------------------------------------------------
 const sig=(v,n)=>{if(v===0)return '0';const d=Math.max(0,n-1-Math.floor(Math.log10(Math.abs(v))));return Number(v.toFixed(Math.min(d,6))).toString()};
 const fixedFor=e=>{const d=Math.max(0,1-Math.floor(Math.log10(e)));return Math.min(d,6)};
 function fmt(x,unit){
  if(!x)return null;
  let t;const v=x.v;
  if(x.up!=null&&x.up>0){
   const d=Math.max(fixedFor(Math.min(x.up,x.down>0?x.down:x.up)),0);
   t=v.toFixed(d);
   const same=Math.abs(x.up-x.down)<1e-9*Math.max(1,x.up);
   t+=same?' ± '+x.up.toFixed(d):' +'+x.up.toFixed(d)+' −'+x.down.toFixed(d)
  }else t=Math.abs(v)>=1000?String(Math.round(v)):sig(v,4);
  return t+(unit?' '+unit:'')
 }
 const R=(label,badge,text,ref,extra)=>({label,badge,text:text??'Not measured',ref:text==null?null:(ref||ARCHIVE),missing:text==null,...extra});
 function hostRows(name,opts={}){
  const h=host(name);
  if(!h)return null;
  const rows=[],g=h.gaia,hint=h.hint;
  rows.push(R('Spectral type','Observed',h.sp?h.sp.v:null,h.sp?.ref));
  // Luminosity class: from the spectral type when it carries one, otherwise
  // the log g margin (never Teff alone). A log g margin is not a class.
  const p=flatten(h);
  if(p?.lumClass)rows.push(R('Luminosity class','Derived','Class '+p.lumClass+(p.lumClass==='VI'?' (subdwarf)':'')+' · from spectral type',h.sp?.ref));
  else if(p?.hint==='WD')rows.push(R('Luminosity class','Derived','White dwarf · from spectral type',h.sp?.ref));
  else if(p?.hint==='pulsar')rows.push(R('Luminosity class','Derived','Pulsar · host of pulsar-timing planets',ARCHIVE));
  else if(p?.hint==='dwarf-like'||p?.hint==='giant-like')rows.push(R('Luminosity class','Derived',(p.hint==='dwarf-like'?'Dwarf-like':'Giant-like')+' · from log g (not a spectral class)',h.logg?.ref));
  else rows.push(R('Luminosity class','Derived',null));
  rows.push(R('Temperature','Model',fmt(h.teff,'K'),h.teff?.ref));
  rows.push(R('Surface gravity','Model',fmt(h.logg,'log g'),h.logg?.ref));
  rows.push(R('Radius','Derived',fmt(h.rs,'R☉'),h.rs?.ref));
  rows.push(R('Mass','Derived',fmt(h.ms,'M☉'),h.ms?.ref));
  rows.push(R('Luminosity','Derived',h.lum?fmt(h.lum,'log L/L☉'):null,h.lum?.ref));
  rows.push(R(h.metLabel,'Model',fmt(h.met,'dex'),h.met?.ref));
  rows.push(R('Age','Derived',fmt(h.age,'Gyr'),h.age?.ref));
  rows.push(R('Rotation v sin i','Observed',fmt(h.vsini,'km/s'),h.vsini?.ref));
  rows.push(R('Rotation period','Observed',fmt(h.prot,'d'),h.prot?.ref));
  rows.push(R('Gaia RUWE','Observed',g.ruwe!=null?sig(g.ruwe,3)+(g.ruwe>1.4?' · elevated; may signal an unresolved companion':''):null,GAIA_REF));
  const id=opts.gaiaId!=null?String(opts.gaiaId):g.source||ids?.get(name)||null;
  rows.push(R('Gaia DR3 source ID','Observed',id||null,GAIA_REF));
  if(g.nss>0)rows.push(R('Gaia non-single-star flag','Observed','Bitmask '+g.nss,GAIA_REF));
  if(h.mult)rows.push(R('Multiplicity hint','Derived',h.mult.replace(/sy_snum=(\d+)/,'$1 stars listed by the archive').replace(/ruwe=/,'Gaia RUWE ').replace(/non_single_star=/,'Gaia non-single-star '),h.sp?.ref||ARCHIVE));
  // Companion stars and their sources (task 031, binary.js).
  if(typeof Binary!=='undefined')for(const [l,b,v,u] of Binary.rows(name,h.snum))rows.push(R(l,b,v,u));
  return rows
 }
 function planetRows(name){
  const p=planet(name);
  if(!p)return null;
  const rows=[];
  rows.push(R('Density','Derived',fmt(p.dens,'g/cm³'),p.dens?.ref));
  rows.push(R('Equilibrium temperature','Model',fmt(p.eqt,'K'),p.eqt?.ref));
  rows.push(R('Insolation','Derived',fmt(p.insol,'× Earth'),p.insol?.ref));
  rows.push(R('Inclination','Observed',fmt(p.incl,'°'),p.incl?.ref));
  rows.push(R('Impact parameter','Observed',fmt(p.imppar,''),p.imppar?.ref));
  rows.push(R('Projected obliquity λ','Observed',fmt(p.obliqProj,'°'),p.obliqProj?.ref));
  if(p.obliqTrue)rows.push(R('True obliquity ψ','Derived',fmt(p.obliqTrue,'°'),p.obliqTrue.ref));
  return rows
 }
 // ---- panel -------------------------------------------------------------------
 const BADGES={Observed:'Measured for this object and published',Derived:'Calculated from measured quantities or a published estimate',Model:'Output of a model fit, not a direct measurement',Illustrative:'Artistic rendering; never changes a measured value'};
 function el(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e}
 function rowNode(row){
  const d=el('div','hp-row'),k=el('span','hp-k',row.label),v=el('span','hp-v');
  v.append(el('b','',row.text));
  if(row.missing)d.classList.add('hp-missing');
  else{
   const tags=el('span','hp-tags'),b=el('i','hp-badge hp-'+row.badge.toLowerCase(),row.badge);b.title=BADGES[row.badge];
   const a=el('a','hp-ref','↗');a.href=row.ref.url;a.target='_blank';a.rel='noopener noreferrer';
   a.title=row.ref.label+(row.ref.generic?' (no paper cited by the archive)':'');a.setAttribute('aria-label','Reference for '+row.label+': '+row.ref.label);
   tags.append(b,a);v.append(tags)
  }
  d.append(k,v);return d
 }
 // Collapsible "Measured values" block. opts: {planet, gaiaId, open, title,
 // caption, captionRef:{label,url}}.
 // It fills in when the files arrive and again when the idle apply fires.
 function panel(name,opts={}){
  const box=el('details','hp-panel'),sum=el('summary','',opts.title||'Measured values'),body=el('div','hp-body');
  box.open=!!opts.open;box.append(sum,body);
  const draw=()=>{
   const parts=[];
   const hr=name?hostRows(name,opts):null,pr=opts.planet?planetRows(opts.planet):null;
   body.replaceChildren();
   if(!hr&&!pr){body.append(el('p','hp-note',state.hosts.promise||state.planets.promise?'Loading measured values…':'Measured values unavailable offline.'));return}
   if(hr){const h=el('div','hp-group','Star · '+name);body.append(h);for(const r of hr)body.append(rowNode(r))}
   if(pr){const h=el('div','hp-group','Planet · '+opts.planet);body.append(h);for(const r of pr)body.append(rowNode(r))}
   // The picture of the star is an illustration; its source is the class's own reference.
   if(opts.caption&&opts.captionRef)body.append(rowNode({label:'Surface appearance',badge:'Illustrative',text:opts.caption,ref:opts.captionRef,missing:false}));
   body.append(el('p','hp-note','Observed, Derived and Model are published values from the references shown. Illustrative is artistic. Unknown values stay unknown.'),
    el('p','hp-credit','Data: NASA Exoplanet Archive · ESA/Gaia/DPAC (Gaia DR3)'))
  };
  const hook=(kind,phase)=>{if(phase!=='loaded')return;if(!box.isConnected&&box.dataset.seen)return off();draw()};
  const off=()=>listeners.delete(hook);
  listeners.add(hook);
  new Promise(r=>(typeof requestAnimationFrame==='function'?requestAnimationFrame:setTimeout)(r)).then(()=>{box.dataset.seen='1'});
  const start=()=>{if(name){load('hosts').catch(()=>{});if(opts.gaiaId==null)loadIds()}if(opts.planet)load('planets').catch(()=>{});draw()};
  start();
  return box
 }
 // Film determinism: Studio awaits this before playback and before the first
 // exported frame, so a film started before the files arrive is identical to
 // one started after. Loads both files and applies them at once (no idle wait;
 // a film start is not a drag). Never rejects: if the files cannot be read
 // (offline without the pack) it resolves {ok:false} and the film proceeds
 // with catalog values only, as it would every time in that state.
 let attempted=false;
 function settle(){
  return Promise.allSettled([load('hosts'),load('planets')]).then(r=>{
   attempted=true;
   if(r[0].status==='fulfilled')apply('hosts');
   if(r[1].status==='fulfilled')apply('planets');
   return {ok:r.every(x=>x.status==='fulfilled')}
  })
 }
 const settled=()=>attempted;
 // Selection hooks for panels: start the downloads this selection needs.
 function want(hostName,planetName){
  if(hostName)load('hosts').catch(()=>{});
  if(planetName)load('planets').catch(()=>{})
 }
 function onChange(fn){listeners.add(fn);return()=>listeners.delete(fn)}
 // Tests and offline tools. Never needed in the app.
 function configure(o={}){
  if('fetch' in o)fetcher=o.fetch;
  if(o.reset){for(const k of Object.keys(state))state[k]={doc:null,promise:null,applied:false};decoded.hosts.clear();decoded.planets.clear();pointers=0;waiting.clear()}
 }
 const loaded=kind=>!!state[kind].doc,applied=kind=>state[kind].applied;
 if(typeof StellarClass!=='undefined')StellarClass.use({params:peek});
 return {load,loadIds,settle,settled,host,planet,peek,obliquity,hostRows,planetRows,panel,want,onChange,configure,loaded,applied,
  ready:kind=>load(kind),CREDITS,BADGES,FILES,fmt}
})();
