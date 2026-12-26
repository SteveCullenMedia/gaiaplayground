// Discovery timeline (task 065): scrub the years 1992 onward and light up the planets known by then, on the
// Sky view, on the open system and in a Studio film.
// Data: explorer/discoveries.json (scripts/pack-discoveries.py, NASA Exoplanet Archive, DOI 10.26133/NEA13).
// Years, methods, facilities and coordinates are the archive's records. Colours, glows, sizes and pacing are
// illustration. Nothing here changes a position, radius, orbit or flux. The frame of a film is a pure function
// of (project, t, format).
const Timeline=(()=>{
 const NAME='Discovery timeline',FIRST=1992;
 // Method groups. The archive's own method name is shown wherever one planet is named.
 const GROUPS=[
  ['transit','Transit','#74f6da',['Transit']],
  ['rv','Radial velocity','#ffc861',['Radial Velocity']],
  ['lens','Microlensing','#c49bff',['Microlensing']],
  ['image','Imaging','#ff8fb8',['Imaging']],
  ['timing','Timing','#8fc3ff',['Pulsar Timing','Pulsation Timing Variations','Eclipse Timing Variations','Transit Timing Variations']],
  ['other','Other','#b9e27a',['Astrometry','Orbital Brightness Modulation','Disk Kinematics']]
 ];
 // Milestones. `year` is when it happened; each carries a primary source.
 const MILESTONES=[
  [1992,'First planets beyond the Solar System confirmed, around the pulsar PSR B1257+12','Wolszczan & Frail 1992','https://doi.org/10.1038/355145a0'],
  [1995,'51 Peg b: the first planet found around a Sun-like star','Mayor & Queloz 1995','https://doi.org/10.1038/378355a0'],
  [1999,'First transit of a planet observed: HD 209458 b (published 2000)','Charbonneau et al. 2000','https://doi.org/10.1086/312457'],
  [2009,'Kepler launches and begins staring at one field for transits','Borucki et al. 2010','https://doi.org/10.1126/science.1185402'],
  [2018,'TESS launches to search for transits around bright, nearby stars','Ricker et al. 2015 (mission)','https://doi.org/10.1117/1.JATIS.1.1.014003'],
  [2022,'JWST (launched Dec 2021) detects CO₂ in the atmosphere of WASP-39 b','JWST ERS team 2023','https://doi.org/10.1038/s41586-022-05269-w']
 ];
 const SOURCE_URL='https://doi.org/10.26133/NEA13';
 let data=null,pending=null,background=null;
 const reduced=()=>!!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 const wrap180=a=>((a+180)%360+360)%360-180;
 const fmt=n=>n.toLocaleString('en-US');
 const clampYear=y=>Math.min(last(),Math.max(FIRST,Math.round(y)||FIRST));
 const last=()=>data?data.last:2026;

 function prepare(raw){
  const groupOf=raw.methods.map(m=>Math.max(0,GROUPS.findIndex(g=>g[3].includes(m))));
  // An unlisted method is "Other", never silently a transit.
  raw.methods.forEach((m,i)=>{if(!GROUPS.some(g=>g[3].includes(m)))groupOf[i]=GROUPS.length-1});
  const hosts=raw.hosts.map(([name,l,b,app])=>({name,l:l==null?null:wrap180(l),b,app:!!app,planets:[]}));
  let undated=0,unplaced=0,max=FIRST;
  for(const [short,h,year,method,facility,controversial] of raw.planets){
   const host=hosts[h];
   if(host.l==null||host.b==null)unplaced++;
   if(year==null){undated++;continue}
   if(year>max)max=year;
   host.planets.push({name:short[0]===' '?host.name+short:short,year,group:method==null?GROUPS.length-1:groupOf[method],
    method:method==null?'unknown':raw.methods[method],facility:facility==null?'unknown':raw.facilities[facility],controversial:!!controversial})
  }
  for(const h of hosts)h.planets.sort((a,b)=>a.year-b.year);
  return {hosts,byName:new Map(hosts.map(h=>[h.name,h])),total:raw.planets.length,undated,unplaced,last:max,accessed:raw.accessed}
 }
 function load(){
  if(data)return Promise.resolve(data);
  return pending||=fetch('/explorer/discoveries.json').then(r=>{if(!r.ok)throw Error(r.status);return r.json()}).then(raw=>{
   data=prepare(raw);
   return new Promise(done=>{const i=new Image;i.onload=()=>{background=i;done(data)};i.onerror=()=>done(data);i.src='low.jpg'})
  }).catch(e=>{pending=null;throw e})
 }
 // Counts known by `year`: total, new that year, and per method group.
 function tally(year,only=''){
  const per=GROUPS.map(()=>0);let total=0,fresh=0;
  if(data)for(const h of data.hosts)for(const p of h.planets){
   if(p.year>year)break;
   per[p.group]++;
   if(only&&GROUPS[p.group][0]!==only)continue;
   total++;if(p.year===year)fresh++
  }
  return {total,fresh,per}
 }
 // Each host known by `year`, as (colour group, is one of its planets new that year).
 function eachHost(year,only,visit){
  for(const h of data.hosts){
   let p=null,fresh=false;
   for(const q of h.planets){
    if(q.year>year)break;
    if(only&&GROUPS[q.group][0]!==only)continue;
    p=q;if(q.year===year)fresh=true
   }
   if(p&&h.l!=null&&h.b!=null)visit(h,p.group,fresh)
  }
 }
 // Dots for hosts, batched by colour. at(h) gives the screen position or null. pulse 0..1 rings the new ones.
 function dots(c,year,only,at,size,pulse,halo){
  const old=GROUPS.map(()=>[]),now=GROUPS.map(()=>[]);
  eachHost(year,only,(h,g,fresh)=>{const xy=at(h);if(xy)(fresh?now:old)[g].push(xy)});
  // Plain compositing: a crowded field (Kepler's) keeps its method colour instead of burning out to white.
  c.save();c.globalCompositeOperation='source-over';
  if(halo){
   // Over the bright Sky a dark rim keeps each marker readable.
   c.beginPath();
   for(const list of [...old,...now])for(const [x,y] of list){c.moveTo(x+size+1.6,y);c.arc(x,y,size+1.6,0,7)}
   c.globalAlpha=.75;c.fillStyle='#01040b';c.fill()
  }
  const fill=(list,r,alpha,color)=>{
   if(!list.length)return;
   c.beginPath();for(const [x,y] of list){c.moveTo(x+r,y);c.arc(x,y,r,0,7)}
   c.globalAlpha=alpha;c.fillStyle=color;c.fill()
  };
  GROUPS.forEach((g,i)=>fill(old[i],size,halo?1:.62,g[2]));
  GROUPS.forEach((g,i)=>{
   fill(now[i],size*2.6,.18,g[2]);fill(now[i],size*1.35,.95,g[2]);
   if(pulse<1&&now[i].length){
    c.beginPath();for(const [x,y] of now[i]){const r=size*(1.5+pulse*4);c.moveTo(x+r,y);c.arc(x,y,r,0,7)}
    c.globalAlpha=.7*(1-pulse);c.strokeStyle=g[2];c.lineWidth=1;c.stroke()
   }
  });
  c.restore()
 }
 // All-sky Galactic map (plate carrée, longitude increasing to the left, as in the Sky view).
 function map(c,x,y,w,h,year,only,size,pulse){
  c.save();c.beginPath();c.rect(x,y,w,h);c.clip();
  c.fillStyle='#030a16';c.fillRect(x,y,w,h);
  if(background){c.globalAlpha=.6;c.drawImage(background,x,y,w,h);c.globalAlpha=1}
  if(data)dots(c,year,only,p=>[x+(180-p.l)/360*w,y+(90-p.b)/180*h],size,pulse);
  c.restore()
 }

 // ---- Studio film ---------------------------------------------------------------------------------------------
 const valid=d=>!!d&&Number.isInteger(d.to)&&d.to>FIRST&&d.to<2200&&(!d.method||GROUPS.some(g=>g[0]===d.method));
 function sequence({portrait=false,square=false}={}){
  const k=Cinema.key;
  return {id:-3,name:NAME,caption:'',disc:{to:last(),method:state.method},
   keys:[k(0,20,16,.2,50),k(1,60,16,.2,50)],duration:30,playhead:.55,portrait,square,titles:true,color:0,light:1,size:1,hosts:false,trails:false}
 }
 // The years run over the first 72 % of the film, the last year holds, then Studio's sources card closes.
 function filmYear(d,t){
  const span=d.to-FIRST+1,x=Math.max(0,Math.min(1,t/.72))*span,i=Math.min(span-1,Math.floor(x));
  return {year:FIRST+i,u:Math.min(1,x-i)}
 }
 function render(c,w,h,film,t,titles){
  const d=film.disc,{year,u}=filmYear(d,t),tall=h>w,square=h===w;
  c.save();c.globalAlpha=1;c.shadowBlur=0;c.fillStyle='#030813';c.fillRect(0,0,w,h);
  if(!data){c.restore();return}
  const k=Math.min(w,h)/720,x=Math.round((tall||square?40:56)*k),mw=w-2*x,mh=Math.min(mw/2,h*.56),mx=x,my=tall?h*.37:square?h*.25:h*.19;
  map(c,(w-mh*2)/2,my,mh*2,mh,year,d.method,Math.max(1.2,2*k),u);
  const n=tally(year,d.method),line=(s,px,py,px2,color,bold,align='left',max=mw)=>{c.font=(bold?'700 ':'')+Math.round(px2*k)+'px Inter, sans-serif';c.fillStyle=color;c.textAlign=align;c.fillText(s,px,py,max)};
  c.textBaseline='alphabetic';
  if(titles){
   const top=tall?my-190*k:my-48*k;
   line(String(year),x,top+(tall?40:14)*k,tall?92:66,'#f9fbff',true);
   line(fmt(n.total)+' planets known  ·  '+fmt(n.fresh)+' new in '+year,tall?x:x+190*k,top+(tall?86:12)*k,tall?24:21,'#d5e1ee',false,'left',tall?mw:mw-190*k);
   let lx=x,ly=my+mh+34*k;
   c.font=Math.round(17*k)+'px Inter, sans-serif';
   GROUPS.forEach(([id,label,color],i)=>{
    if(d.method&&d.method!==id)return;
    const s=label+' '+fmt(n.per[i]),width=c.measureText(s).width+40*k;
    if(lx+width>w-x){lx=x;ly+=28*k}
    c.fillStyle=color;c.beginPath();c.arc(lx+7*k,ly-6*k,6*k,0,7);c.fill();
    line(s,lx+19*k,ly,17,'#e4eef8');lx+=width
   });
   const m=MILESTONES.filter(m=>m[0]<=year).at(-1);
   if(m){
    c.font=Math.round(20*k)+'px Inter, sans-serif';
    let row='',rows=[];
    for(const word of (m[0]+' · '+m[1]).split(' ')){const next=row?row+' '+word:word;if(row&&c.measureText(next).width>mw){rows.push(row);row=word}else row=next}
    rows.push(row);
    rows.forEach((s,i)=>line(s,x,ly+(44+i*27)*k,20,'#9cecdc'));
    line(m[2],x,ly+(44+rows.length*27)*k,14,'#9fb4cc')
   }
  }
  line('Galactic coordinates · NASA Exoplanet Archive, '+data.accessed+(background?' · Sky: ESA/Gaia/DPAC':''),x,h-26*k,13,'#b5c7da');
  c.restore()
 }
 function provenance(film,t){
  const d=film.disc,{year}=filmYear(d,t);
  return {tag:'Archive discovery records to '+year+' · Colours and glows: illustration',
   observed:['Planet, discovery year, method, facility and host coordinates as recorded by the NASA Exoplanet Archive ('+(data?.accessed||'')+')'],
   derived:['Counts by year and method, added up from those records'],
   illustrated:['Dot colours, sizes, glows, pacing of the years and the background opacity. All planets of one year appear together: the record gives no finer date'],
   sources:[],credits:[['Data','NASA Exoplanet Archive, PSCompPars, DOI 10.26133/NEA13, operated by Caltech under contract with NASA.'],
    ['Milestones',MILESTONES.filter(m=>m[0]<=d.to).map(m=>m[2]+' ('+m[3].replace('https://doi.org/','doi:')+')').join('; ')],
    ['Sky image','ESA/Gaia/DPAC']]}
 }
 function openFilm(){
  return load().then(()=>{
   const draft=cinema.active?Explorer.snapshot():Explorer.last.get('studio');
   if(draft&&!Journeys.protect(draft)){note('Save or export your current draft first. The Library is unavailable or full.');return}
   return Explorer.go('studio',null,{film:NAME})
  }).catch(()=>note('Discovery records unavailable. Reconnect and retry.'))
 }

 // ---- Panel, sky overlay and system rings ---------------------------------------------------------------------
 const read=()=>{try{return JSON.parse(sessionStorage.getItem('gx.timeline'))||{}}catch{return {}}};
 const saved=read(),query=new URLSearchParams(globalThis.location?.search||'');
 const navigation=globalThis.performance?.getEntriesByType?.('navigation')[0]?.type;
 const state={open:false,year:null,method:'',playing:false,map:false};
 if(query.has('tl')){state.open=true;state.year=+query.get('tl')||null;state.method=GROUPS.some(g=>g[0]===query.get('tlm'))?query.get('tlm'):''}
 else if(saved.open&&navigation!=='navigate'){state.open=true;state.year=saved.year;state.method=saved.method||''}
 else{state.year=saved.year??null;state.method=saved.method||''}
 const keep=()=>{try{sessionStorage.setItem('gx.timeline',JSON.stringify({open:state.open,year:state.year,method:state.method}))}catch{}};

 const CSS=`
#tlOpen{position:fixed;z-index:6;top:calc(var(--chrome) + 66px);right:var(--pad);min-height:44px;padding:0 16px;border-radius:24px;border:1px solid var(--edge);background:#0d1c2eea;color:#d5e6f5;font:600 14px Inter,sans-serif}
body[data-tl="systems"] #tlOpen{right:auto;left:var(--pad);top:calc(var(--chrome) + 6px)}
@media(max-width:749px){body[data-tl="sky"] #tlOpen{right:auto;left:calc(var(--pad) + 124px);top:calc(var(--chrome) + 10px)}}
#tlSky,#tlRings{position:fixed;inset:0;width:100%;height:100%;pointer-events:none}
#tlRings{z-index:6}
#tl{position:fixed;z-index:8;left:50%;transform:translateX(-50%);bottom:calc(8px + env(safe-area-inset-bottom));width:min(760px,calc(100vw - 16px));max-height:min(56dvh,calc(100dvh - var(--chrome) - 70px));overflow-y:auto;padding:10px 16px 14px;border-radius:22px;border:1px solid var(--edge);background:linear-gradient(150deg,#122134f2,#080f1df5 70%);box-shadow:0 12px 60px #0008;color:var(--ink);font:13px Inter,sans-serif;text-align:left}
#tl[hidden],#tlOpen[hidden]{display:none}
#tl button{min-height:44px;min-width:44px;border-radius:22px;border:1px solid var(--edge);background:#ffffff0d;color:#dce8f5;padding:0 12px;font:13px Inter,sans-serif;touch-action:manipulation}
#tl button[aria-pressed="true"]{background:#1d4a4d;border-color:#96ffde66;color:#b4ffed}
#tl button:disabled{opacity:.35}
#tl a{color:var(--a)}
.tlHead{display:flex;align-items:center;gap:10px}
.tlHead b{font-size:34px;letter-spacing:-1.5px;min-width:86px}
.tlHead span{flex:1;color:#b9cadd}
.tlScrub{display:flex;align-items:center;gap:8px}
.tlScrub input{flex:1;min-width:0;height:44px;accent-color:var(--a)}
.tlRow{display:flex;gap:6px;overflow-x:auto;padding:4px 0;scrollbar-width:thin}
.tlRow button{flex:0 0 auto}
.tlRow i{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:6px}
@media(min-width:1000px){body[data-tl="systems"] #tl{left:12px;transform:none;width:420px}}
#tlMap[hidden]{display:none}
#tlMap{display:block;width:100%;max-width:520px;margin:6px auto;aspect-ratio:2/1;border-radius:10px;cursor:crosshair}
#tlNote,.tlKey{color:#a7bbd2;font-size:12px;line-height:1.45;margin:6px 0 0}
#tlPick,#tlSystem{margin:6px 0;line-height:1.5}
#tlSystem ul{list-style:none;margin:4px 0;padding:0}
#tlSystem li.later{opacity:.45}
@media(max-height:760px){#tlMap{max-width:340px}}
`;
 let ui=null,raf=0,signature='',pulseAt=0,playAt=0,picked=null;
 const view=()=>{
  if(typeof Explorer==='undefined'||window.Desk?.researching||cinema?.active)return '';
  if(observatory?.active){const a=observatory.snapshot();return a.kind==='systems'?'systems':''}
  return Explorer.top()==='sky'&&!$('chrome').hidden?'sky':''
 };
 function el(tag,attrs={},...kids){
  const e=document.createElement(tag);
  for(const [k,v] of Object.entries(attrs)){if(k==='text')e.textContent=v;else e.setAttribute(k,v)}
  e.append(...kids);return e
 }
 function address(){
  const q=new URLSearchParams(location.search),on=state.open&&data&&view();
  if(on){q.set('tl',state.year);state.method?q.set('tlm',state.method):q.delete('tlm')}
  else if(!state.open){q.delete('tl');q.delete('tlm')}else return;
  const next=(q.size?'?'+q:'')||'';
  if(next!==location.search)history.replaceState(history.state,'',location.pathname+next+location.hash)
 }
 function setYear(y,fromPlay=false){
  state.year=clampYear(y);if(!fromPlay)stopPlay();
  pulseAt=reduced()?0:performance.now();keep();paintPanel();address()
 }
 function stopPlay(){
  if(!state.playing)return;
  state.playing=false;if(ui)paintPlay()
 }
 function paintPlay(){ui.play.textContent=state.playing?'Pause':'Play';ui.play.setAttribute('aria-pressed',String(state.playing))}
 function build(){
  if(ui)return;
  const root=el('section',{id:'tl','aria-label':'Discovery timeline',hidden:''});
  const year=el('b',{'aria-live':'off'}),count=el('span',{role:'status'}),close=el('button',{type:'button','aria-label':'Close timeline'},'×');
  const play=el('button',{type:'button',id:'tlPlay'},'Play');
  const range=el('input',{type:'range',id:'tlYear',min:FIRST,max:last(),step:1,'aria-label':'Discovery year'});
  const methods=el('div',{class:'tlRow',role:'group','aria-label':'Discovery methods'});
  const marks=el('div',{class:'tlRow',role:'group','aria-label':'Milestones'});
  const chips=GROUPS.map(([id,label,color])=>{
   const dot=el('i');dot.style.background=color;const text=el('span');
   const b=el('button',{type:'button','data-method':id},dot,text);
   b.onclick=()=>{state.method=state.method===id?'':id;keep();paintPanel();address();signature=''};
   methods.append(b);return {b,text,label,id}
  });
  const flags=MILESTONES.map(m=>{const b=el('button',{type:'button',title:m[1]},String(m[0]));b.onclick=()=>setYear(m[0]);marks.append(b);return b});
  const milestone=el('p',{class:'tlKey',id:'tlMilestone'});
  const canvas=el('canvas',{id:'tlMap',width:720,height:360,role:'img',hidden:'','aria-label':'All-sky map of the planet hosts known by the chosen year'});
  const pick=el('div',{id:'tlPick'}),system=el('div',{id:'tlSystem'});
  const film=el('button',{type:'button',id:'tlFilm'},'Make a film in Studio');
  const atlas=el('button',{type:'button',id:'tlAtlas','aria-pressed':'false','aria-controls':'tlMap'},'All-sky map');
  const note_=el('p',{id:'tlNote'});
  root.append(el('div',{class:'tlHead'},year,count,close),el('div',{class:'tlScrub'},play,range),methods,marks,milestone,system,canvas,pick,el('div',{class:'tlRow'},film,atlas),note_);
  const open=el('button',{id:'tlOpen',type:'button',hidden:''},'Discoveries');
  const sky=el('canvas',{id:'tlSky','aria-hidden':'true',hidden:''}),rings=el('canvas',{id:'tlRings','aria-hidden':'true',hidden:''});
  // The sky dots sit just above the Sky canvas and below every control.
  $('space').after(sky);
  document.body.append(el('style',{text:CSS}),rings,open,root);
  ui={root,year,count,play,range,chips,flags,milestone,canvas,pick,system,note:note_,open,sky,rings};
  open.onclick=()=>show();
  atlas.onclick=()=>{state.map=!state.map;canvas.hidden=!state.map;atlas.setAttribute('aria-pressed',String(state.map));if(state.map)canvas.scrollIntoView?.({block:'nearest'})};close.onclick=hide;film.onclick=()=>openFilm();
  play.onclick=()=>{
   if(state.playing)return stopPlay();
   if(state.year>=last())setYear(FIRST);
   state.playing=true;playAt=performance.now();paintPlay()
  };
  range.oninput=()=>setYear(+range.value);
  root.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape')hide()});
  canvas.onclick=e=>{
   const r=canvas.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;
   let best=null,d=14/r.width;
   eachHost(state.year,state.method,h=>{const q=Math.hypot((180-h.l)/360-x,((90-h.b)/180-y)/2);if(q<d){d=q;best=h}});
   picked=best;paintPick()
  }
 }
 function paintPick(){
  ui.pick.replaceChildren();
  const h=picked;if(!h)return;
  const known=h.planets.filter(p=>p.year<=state.year);if(!known.length)return;
  const first=known[0];
  ui.pick.append(el('div',{text:h.name+' · '+known.length+' planet'+(known.length>1?'s':'')+' known by '+state.year+' · first: '+first.year+', '+first.method+', '+first.facility}));
  if(h.app){const b=el('button',{type:'button'},'Open '+h.name+' in Systems');b.onclick=()=>Desk.system(h.name);ui.pick.append(b)}
  else ui.pick.append(el('small',{text:'Not in the Explorer system catalog.'}))
 }
 const systemHost=()=>view()==='systems'?data?.byName.get(observatory.snapshot().host)||null:null;
 function paintSystem(){
  ui.system.replaceChildren();
  if(view()!=='systems')return;
  const h=systemHost();
  if(!h){ui.system.textContent='No archive discovery record under this star’s name.';return}
  const list=el('ul');
  for(const p of h.planets){
   const known=p.year<=state.year,dot=el('i');
   dot.style.cssText='display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:6px;background:'+(known?GROUPS[p.group][2]:'#56677b');
   list.append(el('li',known?{}:{class:'later'},dot,p.name+' · '+(known?p.year+' · '+p.method+' · '+p.facility+(p.controversial?' · disputed (archive flag)':''):'not yet known in '+state.year)))
  }
  ui.system.append(el('strong',{text:'In this system'}),list,el('div',{class:'tlKey',text:'Rings: colour = known by '+state.year+', dashed = not yet. The system is drawn as known today.'}))
 }
 function paintPanel(){
  if(!ui||!data)return;
  const y=state.year,n=tally(y,state.method);
  ui.year.textContent=y;
  ui.count.textContent=fmt(n.total)+' planets known · '+fmt(n.fresh)+' new in '+y+(y===last()?' (to '+data.accessed+')':'');
  if(+ui.range.value!==y)ui.range.value=y;
  ui.chips.forEach((c,i)=>{c.text.textContent=c.label+' '+fmt(n.per[i]);c.b.setAttribute('aria-pressed',String(state.method===c.id))});
  const m=MILESTONES.filter(m=>m[0]<=y).at(-1);
  ui.flags.forEach((b,i)=>b.setAttribute('aria-pressed',String(MILESTONES[i]===m)));
  ui.milestone.replaceChildren();
  if(m)ui.milestone.append(m[0]+' · '+m[1]+'. ',el('a',{href:m[3],target:'_blank',rel:'noopener'},m[2]));
  const source=el('a',{href:SOURCE_URL,target:'_blank',rel:'noopener'},'NASA Exoplanet Archive');
  ui.note.replaceChildren('Observed: year, method, facility and position as recorded by the ',source,' (accessed '+data.accessed+'). Derived: the counts. Illustration: colours and glows. The record gives a year, not a date.'+(data.undated?' '+data.undated+' planets have no recorded year and are left out.':''));
  map(ui.canvas.getContext('2d'),0,0,720,360,y,state.method,1.8,1);
  paintPick();paintSystem();paintPlay();signature=''
 }
 function canvasFor(c){
  const dpr=Math.min(2,window.devicePixelRatio||1),w=innerWidth,h=innerHeight;
  if(c.width!==Math.round(w*dpr)||c.height!==Math.round(h*dpr)){c.width=Math.round(w*dpr);c.height=Math.round(h*dpr)}
  const g=c.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,w,h);return g
 }
 // Same linear projection as app.js drawSky.
 function paintSky(pulse){
  const g=canvasFor(ui.sky),k=Math.max(W,H)/fov,C=Math.cos(roll),S=Math.sin(roll);
  dots(g,state.year,state.method,h=>{
   const x=wrap180(lon-h.l)*k,y=(lat-h.b)*k,sx=W/2+C*x-S*y,sy=H/2+S*x+C*y;
   return sx<-20||sx>W+20||sy<-20||sy>H+20?null:[sx,sy]
  },Math.max(3,Math.min(5,Math.sqrt(300/fov))),pulse,true)
 }
 function paintRings(marks){
  const g=canvasFor(ui.rings),h=systemHost();if(!h)return;
  const box=$('obCanvas').getBoundingClientRect();
  for(const m of marks){
   const p=h.planets.find(p=>p.name===m.name);if(!p)continue;
   const known=p.year<=state.year,x=box.left+m.x,y=box.top+m.y,r=Math.max(12,m.r+7);
   if(x<box.left||x>box.right||y<box.top||y>box.bottom)continue;
   g.beginPath();g.arc(x,y,r,0,7);g.lineWidth=known?2.4:1.2;g.strokeStyle=known?GROUPS[p.group][2]:'#8699ad';
   g.setLineDash(known?[]:[3,4]);g.stroke();g.setLineDash([]);
   if(!state.method||GROUPS[p.group][0]===state.method){
    g.font='600 12px Inter, sans-serif';g.textAlign='center';g.fillStyle=known?GROUPS[p.group][2]:'#8699ad';
    g.fillText(String(known?p.year:'not yet'),x,y+r+14)
   }
  }
 }
 function frame(now){
  raf=requestAnimationFrame(frame);
  const where=view();
  document.body.dataset.tl=where;
  const panel=state.open&&!!where&&!!data;
  // On a phone the open Controls panel takes this spot.
  ui.open.hidden=!where||state.open||!!record||where==='sky'&&innerWidth<750&&!$('layers').classList.contains('closed');
  if(ui.root.hidden===panel){ui.root.hidden=!panel;if(panel){paintPanel();address()}else stopPlay()}
  ui.sky.hidden=!(panel&&where==='sky');ui.rings.hidden=!(panel&&where==='systems');
  if(!panel)return;
  if(state.playing&&now-playAt>=700){
   playAt=now;
   if(state.year>=last())stopPlay();else setYear(state.year+1,true)
  }
  const pulse=pulseAt?Math.min(1,(now-pulseAt)/700):1;
  if(where==='sky'){
   const s=[lon,lat,fov,roll,W,H,state.year,state.method,pulse].join();
   if(s!==signature){signature=s;paintSky(pulse)}
  }else{
   const marks=observatory.marks?.()||[],a=observatory.snapshot(),s=[a.host,state.year,state.method,innerWidth,innerHeight,...marks.map(m=>Math.round(m.x)+':'+Math.round(m.y))].join();
   if(s!==signature){
    if(!signature.startsWith(a.host+','))paintSystem();
    signature=s;paintRings(marks)
   }
  }
  if(pulse===1)pulseAt=0
 }
 function show(){
  state.open=true;picked=null;
  return load().then(()=>{state.year=clampYear(state.year??last());ui.range.max=last();keep();signature='';address()})
   .catch(()=>{state.open=false;note('Discovery records unavailable. Reconnect and retry.')})
 }
 function hide(){
  state.open=false;stopPlay();keep();ui.root.hidden=ui.sky.hidden=ui.rings.hidden=true;ui.open.hidden=false;address();ui.open.focus?.({preventScroll:true})
 }
 // Called once the whole shell is loaded: the address keeps the year on every view it applies to.
 function wire(){
  build();
  const {sync,href}=ExplorerURL;
  const add=(q,a)=>{
   if(!state.open||state.year==null||!q||a?.kind!=='sky'&&a?.kind!=='systems')return q;
   return q+'&tl='+state.year+(state.method?'&tlm='+state.method:'')
  };
  ExplorerURL.href=(a,keepQuery)=>add(href(a,keepQuery),a);
  ExplorerURL.sync=a=>{sync(a);if(state.open)address()};
  if(state.open)show();
  raf=requestAnimationFrame(frame)
 }
 if(globalThis.document?.addEventListener&&typeof MutationObserver!=='undefined')
  addEventListener('DOMContentLoaded',()=>{if(typeof ExplorerURL!=='undefined'&&typeof Explorer!=='undefined'&&$('space').after)wire()});

 return {NAME,GROUPS,MILESTONES,load,prepare,tally,valid,sequence,filmYear,render,provenance,openFilm,show,hide,
  ready:()=>!!data,get state(){return {...state}}}
})();
if(typeof window!=='undefined')window.Timeline=Timeline;
