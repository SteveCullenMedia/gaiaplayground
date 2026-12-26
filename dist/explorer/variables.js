'use strict';
// Variable stars (task 068). Gaia DR4 classifications, periods and epoch photometry for stars in the shipped sample,
// packed by scripts/pack-variables.py into explorer/variables/ and loaded on demand.
// Marks sit on a canvas of their own above the star view, so a pulsing mark never redraws the star field.
// Nothing here changes a star, a catalog value or a light curve: points are the published transits, the line through
// them is a running median, and everything about the drawn star except the timing and amount of light is illustration.
const Variables=(()=>{
 const BASE='/explorer/variables/';
 const CLASSES={
  cep:{name:'Cepheid',plural:'Cepheids',color:'#ffd873'},
  rrl:{name:'RR Lyrae',plural:'RR Lyrae',color:'#8fd8ff'},
  eb:{name:'Eclipsing binary',plural:'Eclipsing binaries',color:'#9df5a8'},
  lpv:{name:'Long-period variable',plural:'Long-period',color:'#ff8f70'}
 };
 const SUB={DCEP:'classical (δ Cephei type)',T2CEP:'type II',ACEP:'anomalous',RRab:'RRab',RRc:'RRc',RRd:'RRd',C:'carbon-rich',O:'oxygen-rich'};
 const DOC='https://gea.esac.esa.int/archive/documentation/GDR4/Gaia_archive/chap_datamodel/';
 const REF={
  cep:['Gaia DR4 classical pulsators','https://arxiv.org/abs/2612.03531'],
  rrl:['Gaia DR4 classical pulsators','https://arxiv.org/abs/2612.03531'],
  eb:['Gaia DR4 eclipsing-binary table',DOC+'sec_dm_variability/ssec_dm_vari_eclipsing_binary.html'],
  lpv:['Gaia DR4 long-period variables','https://arxiv.org/abs/2612.06074']
 };
 const PHOTOMETRY=['Gaia DR4 epoch photometry',DOC+'sec_dm_photometry/ssec_dm_epoch_photometry.html'];
 const RELEASE=['Gaia Data Release 4','https://arxiv.org/abs/2612.06191'];
 const LICENCE=['Gaia data licence','https://www.cosmos.esa.int/web/gaia-users/license'];
 const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
 const store={get(k){try{return sessionStorage.getItem(k)}catch{return null}},set(k,v){try{sessionStorage.setItem(k,v)}catch{}}};
 const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};
 const mod1=v=>((v%1)+1)%1;

 // ---- data ------------------------------------------------------------------------------------------------
 let index=null,pending=null,byId=new Map();
 const shards=new Map(),waves=new Map();
 function load(){
  return pending||=fetch(BASE+'index.json').then(r=>{if(!r.ok)throw Error(r.status);return r.json()}).then(d=>{
   index=d;byId=new Map(d.stars.map(s=>[s.id,s]));refreshLayers();redraw();return d
  }).catch(e=>{pending=null;throw e})
 }
 function curve(star){
  if(!shards.has(star.shard))shards.set(star.shard,fetch(BASE+star.shard+'.json').then(r=>{if(!r.ok)throw Error(r.status);return r.json()}).catch(e=>{shards.delete(star.shard);throw e}));
  return shards.get(star.shard).then(body=>{
   const c=body[star.id];if(!c)throw Error('missing');
   const data={p:c.p.map(v=>v/1e4),m:c.m.map(v=>v/1e3)};
   // Eclipses are narrow, so an eclipsing binary takes the shorter median.
   if(!waves.has(star.id))waves.set(star.id,wave(data,star.c!=='eb'));
   return data
  })
 }
 // The line through the points, on a fine phase grid: a running median of neighbouring transits (3 for eclipses, so
 // a narrow dip survives; 7 for the others), joined by straight lines. The drawn star follows it (Derived).
 function wave({p,m},smooth=false,steps=400){
  const n=p.length,h=smooth?Math.min(3,(n-1)>>1):1,out=new Float64Array(steps);
  const med=m.map((_,i)=>{const near=[];for(let d=-h;d<=h;d++)near.push(m[(i+d+n)%n]);return near.sort((a,b)=>a-b)[h]});
  for(let i=0,j=0;i<steps;i++){
   const at=i/steps;
   while(j<n&&p[j]<=at)j++;
   const a=(j-1+n)%n,b=j%n,gap=mod1(p[b]-p[a]),f=gap?mod1(at-p[a])/gap:0;
   out[i]=med[a]+(med[b]-med[a])*f
  }
  return out
 }
 const magAt=(w,phase)=>{const x=mod1(phase)*w.length,i=Math.floor(x),f=x-i;return w[i%w.length]*(1-f)+w[(i+1)%w.length]*f};
 // Light relative to the brightest point of the median curve.
 function fluxAt(id,phase){
  const w=waves.get(id);if(!w)return 1;
  let bright=Infinity;for(const v of w)if(v<bright)bright=v;
  return Math.pow(10,-.4*(magAt(w,phase)-bright))
 }

 // ---- time: one clock per selected star, shared by the card and its mark ------------------------------------
 // One cycle takes 2 to 11 s of screen time, longer for longer periods. The card states both.
 const cycleSeconds=s=>Math.round(Math.min(11,2+1.1*Math.log2(1+s.P))*10)/10;
 const clock={id:null,playing:false,phase:0,from:0};
 function tune(star){
  if(clock.id===star.id)return;
  clock.id=star.id;clock.phase=0;clock.from=performance.now();clock.playing=!reduced()
 }
 function phaseOf(star,now=performance.now()){
  if(clock.id!==star.id)return 0;
  return clock.playing?mod1(clock.phase+(now-clock.from)/1000/cycleSeconds(star)):clock.phase
 }
 function setPlaying(star,yes){clock.phase=phaseOf(star);clock.from=performance.now();clock.playing=yes;tick()}
 function scrub(star,phase){clock.phase=mod1(phase);clock.from=performance.now();clock.playing=false;tick()}

 // ---- words -----------------------------------------------------------------------------------------------
 const title=s=>CLASSES[s.c].name+(s.sub&&SUB[s.sub]?' · '+SUB[s.sub]:'');
 const period=P=>P<1?P.toFixed(5)+' days ('+(P*24).toFixed(2)+' h)':P<30?P.toFixed(4)+' days':P.toFixed(1)+' days';
 const ly=s=>(s.pc*3.26156).toLocaleString('en-US',{maximumFractionDigits:0})+' ly';
 const starName=s=>(typeof names!=='undefined'&&names[s.row])||'Gaia DR4 '+s.id;

 // ---- drawing the star ------------------------------------------------------------------------------------
 // Colour from the catalog temperature, or from BP-RP when there is none. Illustrative rendering of both.
 function colour(s){
  const t=s.teff||Math.max(2500,Math.min(12000,8500/(1+Math.max(-.2,s.bp)*.85)));
  const stops=[[2500,255,132,72],[3500,255,171,112],[4500,255,208,156],[5500,255,238,214],[6500,248,246,255],[8000,214,228,255],[12000,178,202,255]];
  let i=1;while(i<stops.length-1&&stops[i][0]<t)i++;
  const [a,b]=[stops[i-1],stops[i]],f=Math.max(0,Math.min(1,(t-a[0])/(b[0]-a[0])));
  return [1,2,3].map(k=>Math.round(a[k]+(b[k]-a[k])*f))
 }
 const rgb=(c,a=1,gain=1)=>'rgba('+c.map(v=>Math.round(Math.min(255,v*gain))).join(',')+','+a+')';
 // Screen light follows G flux through the display's gamma, so half the flux emits half the light.
 const screen=flux=>Math.max(.05,Math.pow(Math.min(1,flux),1/2.2));
 function disc(c,x,y,r,col,light,soft){
  const g=c.createRadialGradient(x,y,0,x,y,r*soft);
  g.addColorStop(0,rgb(col,1,light*1.06));g.addColorStop(.72/soft,rgb(col,1,light*.92));
  g.addColorStop(1/soft,rgb(col,soft>1.3?.4:.85,light*.62));g.addColorStop(1,rgb(col,0,light));
  c.fillStyle=g;c.beginPath();c.arc(x,y,r*soft,0,7);c.fill()
 }
 function glow(c,x,y,r,col,strength){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,rgb(col,.55*strength));g.addColorStop(.45,rgb(col,.16*strength));g.addColorStop(1,rgb(col,0));
  c.fillStyle=g;c.beginPath();c.arc(x,y,r,0,7);c.fill()
 }
 function paintStar(c,w,h,star,phase,time){
  c.clearRect(0,0,w,h);c.fillStyle='#030714';c.fillRect(0,0,w,h);
  const flux=fluxAt(star.id,phase),light=screen(flux),col=colour(star),x=w/2,y=h/2,R=Math.min(h*.3,w*.16);
  c.save();
  if(star.c==='eb')paintPair(c,w,h,star,phase,col,light,R);
  else if(star.c==='lpv'){
   // A wide, soft atmosphere with a few very large patches that drift slowly.
   glow(c,x,y,R*2.5,col,light);disc(c,x,y,R*1.12,col,light,1.5);
   c.beginPath();c.arc(x,y,R*1.12,0,7);c.clip();
   for(let i=0;i<13;i++){
    const a=i*2.39996+time*.04,d=R*1.05*Math.sqrt((i+.5)/13);
    glow(c,x+Math.cos(a)*d,y+Math.sin(a)*d,R*(.34+.09*(i%4)),i%3?[120,34,12]:[255,214,160],i%3?.34:.4*light)
   }
  }else if(star.c==='rrl'){
   // A compact hot disc with a tight halo and four thin rays that lengthen with the light.
   glow(c,x,y,R*1.9,col,light*light*1.2);
   c.strokeStyle=rgb(col,.55*light);c.lineWidth=1.2;const L=R*(.95+1.3*light*light);
   c.beginPath();c.moveTo(x-L,y);c.lineTo(x+L,y);c.moveTo(x,y-L);c.lineTo(x,y+L);c.stroke();
   disc(c,x,y,R*.62,col,light,1.18)
  }else{
   // A yellow supergiant with limb darkening and a layered corona that swells with the light.
   glow(c,x,y,R*(1.6+.9*light),col,light);
   c.strokeStyle=rgb(col,.2*light);c.lineWidth=1.5;
   for(const k of [1.22,1.42]){c.beginPath();c.arc(x,y,R*(k+.07*light),0,7);c.stroke()}
   disc(c,x,y,R,col,light,1.1)
  }
  c.restore()
 }
 // Orbit angle: 0 at primary eclipse, pi at the secondary's measured phase.
 function angle(star,phase){
  const s=star.ph2??.5,p=mod1(phase);
  return p<s?Math.PI*p/s:Math.PI*(1+(p-s)/(1-s))
 }
 function paintPair(c,w,h,star,phase,col,light,R){
  // Left: what Gaia records, one unresolved point of light. Right: a schematic of two stars on the same clock.
  const left=w*.22,mid=h*.46,cx=w*.66;
  glow(c,left,mid,R*1.6,col,light*1.2);disc(c,left,mid,R*.34,col,light,1.6);
  const a=angle(star,phase),sep=Math.min(w*.2,R*1.75),x=Math.sin(a)*sep,front=Math.cos(a)>0;
  const big={x:cx-x*.42,r:R*.72,col},small={x:cx+x*.58,r:R*.52,col:[col[0],Math.round(col[1]*.82),Math.round(col[2]*.66)]};
  for(const s of front?[big,small]:[small,big]){glow(c,s.x,mid,s.r*1.6,s.col,.5);disc(c,s.x,mid,s.r,s.col,.93,1.06)}
  c.font='11px Inter,system-ui';c.fillStyle='#a9bdd6';c.textAlign='center';
  c.fillText('combined light (data)',left,h-8);c.fillText('two stars (schematic)',cx,h-8)
 }

 // ---- drawing the light curve -----------------------------------------------------------------------------
 // The scale follows the shape of the curve and its usual scatter, so one stray transit cannot flatten it.
 function range(star,data,med){
  const off=data.m.map((m,i)=>Math.abs(m-magAt(med,data.p[i]))).sort((a,b)=>a-b),room=Math.max(.02,6*off[off.length>>1]);
  let lo=Infinity,hi=-Infinity;for(const v of med){if(v<lo)lo=v;if(v>hi)hi=v}
  // An eclipse can be too narrow for the median to reach its floor: the published depth sets it.
  if(star.c==='eb'){const mid=data.m.slice().sort((a,b)=>a-b)[data.m.length>>1];hi=Math.max(hi,mid+star.A)}
  lo-=room;hi+=room;
  let min=Infinity,max=-Infinity;for(const m of data.m)if(m>=lo&&m<=hi){if(m<min)min=m;if(m>max)max=m}
  return min<max?[min,max]:[lo,hi]
 }
 const outside=(star,data)=>{const [lo,hi]=range(star,data,waves.get(star.id)),pad=Math.max(.01,(hi-lo)*.08);return data.m.filter(m=>m<lo-pad||m>hi+pad).length};
 function paintCurve(c,w,h,star,data,phase){
  c.clearRect(0,0,w,h);
  const L=46,Rt=8,T=10,B=30,med=waves.get(star.id);
  let [lo,hi]=range(star,data,med);
  const pad=Math.max(.01,(hi-lo)*.08);lo-=pad;hi+=pad;
  const X=p=>L+p/2*(w-L-Rt),Y=m=>T+(m-lo)/(hi-lo)*(h-T-B);
  c.font='11px Inter,system-ui';c.lineWidth=1;c.strokeStyle='#8fb0d52e';c.fillStyle='#a9bdd6';
  c.textAlign='right';c.textBaseline='middle';
  const digits=hi-lo<.3?3:hi-lo<3?2:1;
  for(const m of [lo+pad,(lo+hi)/2,hi-pad]){c.beginPath();c.moveTo(L,Y(m));c.lineTo(w-Rt,Y(m));c.stroke();c.fillText(m.toFixed(digits),L-6,Y(m))}
  c.textAlign='center';c.textBaseline='top';
  for(const p of [0,.5,1,1.5,2]){c.beginPath();c.moveTo(X(p),T);c.lineTo(X(p),h-B);c.stroke();c.fillText(String(p),Math.max(L+4,Math.min(w-Rt-4,X(p))),h-B+5)}
  c.fillText('phase (two cycles)',(L+w-Rt)/2,h-13);
  c.save();c.translate(9,(T+h-B)/2);c.rotate(-Math.PI/2);c.textBaseline='middle';c.fillText('G magnitude',0,0);c.restore();
  c.strokeStyle='#ffd98a';c.lineWidth=1.3;c.beginPath();
  for(let i=0;i<=400;i++){const p=i/200,y=Y(magAt(med,p));if(i)c.lineTo(X(p),y);else c.moveTo(X(p),y)}
  c.stroke();
  c.fillStyle='#8ff0d0';
  for(let i=0;i<data.p.length;i++)for(const off of [0,1]){
   const x=X(data.p[i]+off),m=data.m[i];c.beginPath();
   // A transit beyond the scale stays visible as a triangle on the edge it left by.
   if(m<lo){c.moveTo(x,T-3);c.lineTo(x-3.5,T+3);c.lineTo(x+3.5,T+3)}
   else if(m>hi){c.moveTo(x,h-B+3);c.lineTo(x-3.5,h-B-3);c.lineTo(x+3.5,h-B-3)}
   else c.arc(x,Y(m),1.9,0,7);
   c.fill()
  }
  c.strokeStyle='#ffffffb0';c.lineWidth=1;
  for(const off of [0,1]){c.beginPath();c.moveTo(X(phase+off),T);c.lineTo(X(phase+off),h-B);c.stroke()}
 }

 // ---- the card --------------------------------------------------------------------------------------------
 const views=new Set();
 function fit(canvas,height){
  const w=canvas.clientWidth||canvas.parentElement?.clientWidth||300,d=Math.min(2,devicePixelRatio||1);
  if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(height*d)){canvas.width=Math.round(w*d);canvas.height=Math.round(height*d)}
  const c=canvas.getContext('2d');c.setTransform(d,0,0,d,0,0);return [c,w,height]
 }
 const BADGE={observed:['Observed','observed','Measured by Gaia.'],derived:['Derived','derived','Calculated by the Gaia consortium or by this viewer from measurements.'],illustration:['Illustration','illustrative','Artistic. It never changes a measured value.']};
 const badge=kind=>{const [text,cls,tip]=BADGE[kind],b=el('i','hp-badge hp-'+cls,text);b.title=tip;return b};
 function link([label,url],cls='var-ref'){const a=el('a',cls,label+' ↗');a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a}
 function row(box,label,value,kind){
  const r=el('div','hp-row'),v=el('span','hp-v');v.append(el('b',null,value),badge(kind));
  r.append(el('span','hp-k',label),v);box.append(r)
 }
 // The figure: drawn star, phased light curve, play control. compact is the small card over the star view.
 function figure(star,compact){
  const box=el('div','var-fig'+(compact?' var-compact':''));
  const art=el('canvas','var-star'),plot=el('canvas','var-curve'),controls=el('div','var-controls');
  art.setAttribute('role','img');art.setAttribute('aria-label','Illustration of the star changing brightness with the measured period');
  plot.setAttribute('role','img');plot.setAttribute('aria-label','Phased light curve: Gaia G magnitude against phase. Brighter is higher.');
  const play=el('button','var-play'),slider=el('input'),time=el('p','var-time');
  play.type='button';slider.type='range';slider.min=0;slider.max=1000;slider.step=1;slider.value=0;slider.setAttribute('aria-label','Phase of the light curve');
  controls.append(play,slider);
  const starTag=el('p','var-tag');starTag.append(badge('illustration'),' Screen light follows the measured G flux. Size, colour and surface are artwork.'+(star.c==='eb'?' The pair’s sizes, spacing and tilt are not measured.':''));
  const curveTag=el('p','var-tag');curveTag.append(badge('observed'),' dots: '+star.n+' Gaia transits. ',badge('derived'),' line: running median.');
  time.textContent='One cycle plays in '+cycleSeconds(star)+' s · real period '+period(star.P)+'.';
  const status=el('p','var-tag','Loading light curve…');status.setAttribute('role','status');
  box.append(art,starTag,controls,time,status,plot,curveTag);
  let data=null,shown='';
  const view={box,star,draw(now){
   if(!data)return;
   const phase=phaseOf(star,now);
   const [a,aw,ah]=fit(art,compact?104:150);paintStar(a,aw,ah,star,phase,clock.playing?now/1000:0);
   const [p,pw,ph]=fit(plot,compact?150:200);paintCurve(p,pw,ph,star,data,phase);
   const playing=clock.id===star.id&&clock.playing,state=playing?'Pause':'Play';
   if(shown!==state){shown=state;play.textContent=state;play.setAttribute('aria-label',state+' the pulsation')}
   if(document.activeElement!==slider||playing)slider.value=Math.round(phase*1000);
   slider.setAttribute('aria-valuetext','Phase '+phase.toFixed(2))
  }};
  play.onclick=()=>{tune(star);setPlaying(star,!clock.playing)};
  slider.oninput=()=>{tune(star);scrub(star,Math.min(.999,slider.value/1000))};
  tune(star);views.add(view);
  curve(star).then(d=>{
   data=d;status.remove();
   const off=outside(star,d);if(off)curveTag.append(' '+off+(off===1?' transit lies':' transits lie')+' off this scale (triangles).');
   tick()
  }).catch(()=>{status.textContent='Light curve unavailable. Reconnect or refresh your offline pack.';art.hidden=plot.hidden=true});
  return box
 }
 function details_(star){
  const box=el('div','hp-body');
  row(box,'Class (machine classification)',title(star),'derived');
  if(star.mode&&(star.c==='cep'||star.c==='rrl'))row(box,'Pulsation period shown',star.mode,'derived');
  row(box,star.c==='eb'?'Orbital period':'Period',period(star.P),'derived');
  if(star.c==='eb'){
   row(box,'Primary eclipse depth, G',star.A.toFixed(3)+' mag','derived');
   if(star.d2!=null)row(box,'Secondary eclipse depth, G',star.d2.toFixed(3)+' mag','derived');
  }else row(box,star.c==='lpv'?'Amplitude, peak to peak, G (main period)':'Amplitude, peak to peak, G',star.A.toFixed(3)+' mag','derived');
  row(box,'Transits plotted',star.n+' over '+(star.span/365.25).toFixed(1)+' years','observed');
  row(box,'Mean G in the sample',star.g.toFixed(2),'observed');
  row(box,'Distance (inverse parallax)',ly(star),'derived');
  const zero={cep:'Phase 0 is the published epoch of maximum light.',rrl:'Phase 0 is the published epoch of maximum light.',
   eb:'Phase 0 is the primary eclipse of the published model.',lpv:'Phase 0 is the published reference time.'}[star.c];
  box.append(el('p','hp-note',zero+' Points are the published transits; the variability pipeline’s outlier rejection is not applied to them.'
   +(star.c!=='eb'&&star.sc>.6?' They scatter widely around this single period: the star is not strictly periodic, or one period does not describe it.':'')));
  const links=el('p','hp-note var-sources');for(const r of [REF[star.c],PHOTOMETRY,RELEASE,LICENCE])links.append(link(r),' ');
  box.append(links,el('p','hp-credit','Data: ESA/Gaia/DPAC, Gaia DR4, read '+index.read+'.'));
  return box
 }
 function full(star){
  const card=el('article','hp-panel var-card'),head=el('div','var-head');
  head.append(el('b',null,'Variable star'),el('span',null,title(star)));
  card.append(head,figure(star,false),details_(star));
  return card
 }

 // For TargetInspector: nothing for a star that is not a packed variable; fills in once the index arrives.
 function panel(id){
  if(!id)return [];
  if(index){const s=byId.get(String(id));if(!s)return [];select(s);return [full(s)]}
  const holder=el('div','var-holder');
  load().then(()=>{const s=byId.get(String(id));if(s&&holder.isConnected){select(s);holder.append(full(s));tick()}}).catch(()=>{});
  return [holder]
 }

 // ---- selection, URL, layers ------------------------------------------------------------------------------
 const launch=typeof ExplorerURL!=='undefined'?ExplorerURL.launch.params:new URLSearchParams(location.search);
 const shownClasses=new Set((launch.get('vars')??store.get('variables.marks')??'').split(',').filter(k=>CLASSES[k]));
 let selected=null,wanted=/^\d{1,20}$/.test(launch.get('var')||'')?launch.get('var'):null;
 function address(){
  try{
   const q=new URLSearchParams(location.search);
   if(q.has('from'))return; // sky-from.js owns the address while it is open
   const before=q.toString(),id=selected?.id||wanted,list=Object.keys(CLASSES).filter(k=>shownClasses.has(k)).join(',');
   if(list)q.set('vars',list);else q.delete('vars');
   if(id)q.set('var',id);else q.delete('var');
   if(q.toString()!==before)history.replaceState(history.state,'',(location.pathname||'')+(q.size?'?'+q.toString().replaceAll('%2C',','):'')+(location.hash||''))
  }catch{}
 }
 if(typeof ExplorerURL!=='undefined'){
  const sync=ExplorerURL.sync,href=ExplorerURL.href;
  ExplorerURL.sync=a=>{sync(a);address()};
  ExplorerURL.href=(a,keep)=>{
   const out=href(a,keep),q=new URLSearchParams(out);
   const list=Object.keys(CLASSES).filter(k=>shownClasses.has(k)).join(',');
   if(list)q.set('vars',list);if(selected)q.set('var',selected.id);
   return list||selected?'?'+q.toString().replaceAll('%2C',','):out
  }
 }
 function select(star){
  wanted=null;
  if(selected!==star){selected=star;tune(star);curve(star).then(tick).catch(()=>{});address()}
  redraw()
 }
 function deselect(){if(!selected&&!wanted)return;selected=null;wanted=null;address();redraw()}
 function setClass(key,yes){
  if(yes)shownClasses.add(key);else shownClasses.delete(key);
  store.set('variables.marks',[...shownClasses].join(','));
  if(yes)load().catch(()=>note('Variable stars unavailable. Reconnect and try again.'));
  refreshLayers();address();redraw()
 }

 // The card for a mark or a link: the Space card when its star is loaded, otherwise the full object card.
 const loaded=s=>typeof mode!=='undefined'&&mode&&!previewStars&&s.row<starCount&&starInfo(s.row).id===s.id;
 function open(star){
  select(star);
  if(loaded(star)&&!covered())details({index:star.row});
  else TargetInspector.open(starName(star),{id:star.id,d:star.pc*3.26156,mag:star.g,l:star.l,b:star.b,temp:star.teff||undefined})
 }

 // ---- marks on the sky ------------------------------------------------------------------------------------
 const overlay=el('canvas');overlay.id='varMarks';overlay.setAttribute('aria-hidden','true');
 let spots=[];
 const covered=()=>typeof observatory!=='undefined'&&observatory.active||typeof cinema!=='undefined'&&cinema.active||document.body.dataset.desk==='research';
 const hidden=()=>!index||!shownClasses.size&&!selected||typeof ui==='undefined'||ui.hidden||record||stillShot||covered()||!!window.SpaceFlight?.planet;
 function places(){
  spots=[];
  if(hidden())return;
  let at;
  if(mode){
   const {project}=proj3();
   at=s=>{
    // A loaded row carries its motion; otherwise the packed position holds only at the catalog epoch.
    const p=loaded(s)?xyz(s.row):year===0?packed(s):null;
    return p&&project(p)
   }
  }else{
   const k=Math.max(W,H)/fov,C=Math.cos(roll),S=Math.sin(roll);
   at=s=>{const x=wrap(lon-s.l)*k,y=(lat-s.b)*k;return [W/2+C*x-S*y,H/2+S*x+C*y]}
  }
  for(const s of index.stars){
   if(!shownClasses.has(s.c)&&s!==selected)continue;
   const p=at(s);if(p&&p[0]>-20&&p[0]<W+20&&p[1]>-20&&p[1]<H+20)spots.push([p[0],p[1],s])
  }
 }
 function packed(s){
  const l=s.l*Math.PI/180,b=s.b*Math.PI/180;
  return [s.pc*Math.cos(b)*Math.cos(l),s.pc*Math.cos(b)*Math.sin(l),s.pc*Math.sin(b)]
 }
 // Each class has its own shape, so colour is not the only key.
 function mark(c,key,x,y,r){
  c.beginPath();
  if(key==='cep'){c.moveTo(x,y-r*1.25);c.lineTo(x+r*1.25,y);c.lineTo(x,y+r*1.25);c.lineTo(x-r*1.25,y);c.closePath()}
  else if(key==='rrl'){c.moveTo(x,y-r*1.25);c.lineTo(x+r*1.15,y+r*.8);c.lineTo(x-r*1.15,y+r*.8);c.closePath()}
  else if(key==='eb'){c.arc(x-r*.45,y,r*.72,0,7);c.moveTo(x+r*1.17,y);c.arc(x+r*.45,y,r*.72,0,7)}
  else c.arc(x,y,r*1.1,0,7);
  c.stroke()
 }
 function paintMarks(now){
  const d=Math.min(2,devicePixelRatio||1),w=Math.round(W*d),h=Math.round(H*d);
  if(overlay.width!==w||overlay.height!==h){overlay.width=w;overlay.height=h}
  const c=overlay.getContext('2d');c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,W,H);
  const r=W<750?4.5:5;
  c.lineWidth=1.4;
  for(const [x,y,s] of spots){
   if(s===selected)continue;
   c.strokeStyle=CLASSES[s.c].color;mark(c,s.c,x,y,r)
  }
  const hit=selected&&spots.find(p=>p[2]===selected);
  if(hit){
   const [x,y,s]=hit,light=screen(fluxAt(s.id,phaseOf(s,now))),col=colour(s);
   glow(c,x,y,12+22*light,col,light*1.3);disc(c,x,y,2.5+4.5*light,col,light,1.4);
   c.strokeStyle=CLASSES[s.c].color;c.lineWidth=1.8;mark(c,s.c,x,y,15);
   c.font='13px Inter,system-ui';c.fillStyle='#fff';c.shadowColor='#000';c.shadowBlur=5;
   const text=CLASSES[s.c].name+' · '+(s.P<10?s.P.toFixed(3):s.P.toFixed(1))+' d',wide=c.measureText(text).width;
   // Above the ring: the app writes its own star name beside or below it.
   c.textAlign='left';c.fillText(text,Math.max(8,Math.min(W-wide-8,x-wide/2)),y-24);c.shadowBlur=0
  }
 }
 function redraw(){places();if(typeof W!=='undefined')paintMarks(performance.now());tick()}

 // One animation loop, running only while something visible is moving.
 let raf=0;
 function tick(){if(!raf)raf=requestAnimationFrame(frame_)}
 function frame_(now){
  raf=0;let moving=false;
  for(const v of views){
   if(!v.box.isConnected){views.delete(v);continue}
   if(!v.box.getClientRects().length)continue;
   v.draw(now);
   if(clock.playing&&clock.id===v.star.id)moving=true
  }
  if(selected&&spots.some(p=>p[2]===selected)&&!hidden()&&!document.querySelector('dialog[open]')){
   paintMarks(now);if(clock.playing&&clock.id===selected.id)moving=true
  }
  if(moving)tick()
 }

 // ---- hooks into the app ----------------------------------------------------------------------------------
 const sheet=el('style');sheet.textContent=`
 #varMarks{position:fixed;inset:0;width:100%;height:100%;pointer-events:none}
 .var-fig{display:block;margin:0}
 #targetInspector section .var-card div,.var-fig div{border:0;padding:0}
 #targetInspector .var-card{padding:0 0 2px}
 #targetInspector section .var-card .var-head,.var-head{display:flex;justify-content:space-between;align-items:baseline;gap:10px;flex-wrap:wrap;padding:12px 14px 6px}
 #targetInspector section .var-card .hp-body{display:block;padding:0 14px 12px}
 #targetInspector section .var-card .hp-row{display:flex;padding:6px 0;border-bottom:1px solid #afc8e41f}
 #targetInspector section .var-card .var-fig{display:block;padding:0 14px}
 #targetInspector section .var-card .var-controls,.var-controls{display:flex;align-items:center;gap:12px;padding:6px 0 0}
 .var-star,.var-curve{display:block;position:static;width:100%;border-radius:12px;background:#030714}
 .var-star{height:150px}.var-curve{height:200px;margin-top:8px;background:#06101e}
 .var-compact .var-star{height:104px}.var-compact .var-curve{height:150px}
 #targetInspector .var-controls button,#inspector .var-play,.var-play{min-height:44px;min-width:76px;width:auto;flex:none;justify-content:center;border:1px solid #98ffe840;border-radius:12px;background:#133439;color:#b8fff4;font:14px Inter,system-ui;touch-action:manipulation}
 .var-controls input{flex:1;min-width:0;min-height:44px;accent-color:#95efda;touch-action:pan-y}
 .var-controls :focus-visible,.var-sources a:focus-visible,.var-layers button:focus-visible{outline:2px solid #afffec;outline-offset:2px}
 p.var-tag,p.var-time,#targetInspector .var-card p.var-tag,#targetInspector .var-card p.var-time{margin:5px 0 0;font-size:12px;line-height:1.5;color:#a9bdd6}
 #targetInspector .var-card i.hp-badge,.var-fig i.hp-badge{font-style:normal;font-size:11px;line-height:1;padding:3px 6px;border-radius:999px;border:1px solid currentColor;white-space:nowrap}
 .var-fig p i.hp-badge,.var-card i.hp-badge{display:inline-block;width:auto;height:auto;margin:0 4px 0 0;background:none}
 .var-fig i.hp-observed{color:#8ff0d0}.var-fig i.hp-derived{color:#ffd98a}.var-fig i.hp-illustrative{color:#d9a8ff}
 #targetInspector .var-card .var-fig p i.hp-observed{color:#8ff0d0}#targetInspector .var-card .var-fig p i.hp-derived{color:#ffd98a}#targetInspector .var-card .var-fig p i.hp-illustrative{color:#d9a8ff}
 #targetInspector .var-card a.var-ref,a.var-ref{display:inline-flex;align-items:center;min-height:44px;padding:0 4px;margin:0 8px 0 0;background:none;border:0;color:#98ecd9;font-size:12px;white-space:normal}
 #idata .var-line{font-weight:600;color:#e9f3ff}
 .var-layers button.switch b{width:10px;height:10px;border:0;border-radius:2px}
 .var-layers em{font-style:normal;color:#8fa4bd;font-size:12px}
 .var-layers p{font-size:12px;margin:4px 0}`;
 document.head.append(sheet);
 cv.after(overlay);

 const layers=el('div','var-layers');layers.id='varLayers';
 layers.append(el('div','divider'),el('div','over','Variable stars · Gaia DR4'));
 const switches={};
 for(const [key,info] of Object.entries(CLASSES)){
  const b=el('button','switch');b.type='button';b.id='var-'+key;
  const dot=el('b');dot.style.background=info.color;
  if(key==='cep')dot.style.transform='rotate(45deg)';else if(key==='rrl')dot.style.clipPath='polygon(50% 0,100% 100%,0 100%)';else if(key==='lpv')dot.style.borderRadius='50%';
  const count=el('em');b.append(dot,info.plural+' ',count,el('i'));
  b.onclick=()=>setClass(key,!shownClasses.has(key));switches[key]={b,count};layers.append(b)
 }
 const hint=el('p');layers.append(hint);
 $('layerbody').append(layers);
 function refreshLayers(){
  for(const [key,{b,count}] of Object.entries(switches)){
   const on=shownClasses.has(key);b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));
   count.textContent=index?String(index.counts[key]?.shown??0):''
  }
  if(!index){hint.textContent='Marks real variable stars from the star sample. Tap one for its light curve.';return}
  const total=Object.values(index.counts).reduce((n,c)=>n+c.inSample,0);
  hint.textContent='Tap a mark for its light curve. These are '+index.stars.length+' of the '+total.toLocaleString('en-US')+' stars of these classes that Gaia DR4 lists in the full sample: a selection, not a census.'
 }
 refreshLayers();

 const paint=draw;
 draw=()=>{paint();places();paintMarks(performance.now());tick()};
 const priorPick=pick;
 pick=(x,y)=>{
  const measuring=typeof Asterisms!=='undefined'&&Asterisms.save?.();
  if(!hidden()&&!measuring){
   let best=14,found=null;
   for(const [sx,sy,s] of spots){
    if(!shownClasses.has(s.c))continue;
    const d=Math.hypot(sx-x,sy-y);if(d<best){best=d;found=s}
   }
   if(found){open(found);return}
  }
  priorPick(x,y)
 };
 // The small card over Space: the same figure for a sampled star that is a packed variable.
 const prior=details;
 details=o=>{
  prior(o);
  if(o?.index==null||previewStars||!mode){deselect();return}
  const id=starInfo(o.index).id;
  const fill=()=>{
   const s=byId.get(id);
   if(picked!==o||!s){if(picked===o)deselect();return}
   if($('idata').querySelector('.var-fig'))return;
   select(s);
   const more=el('button','visitSystem','Light curve details');more.type='button';
   more.onclick=()=>TargetInspector.open(starName(s),{id:s.id,d:s.pc*3.26156,mag:s.g,l:s.l,b:s.b,temp:s.teff||undefined});
   $('idata').prepend(el('p','var-line','Variable · '+title(s)),figure(s,true),more);tick()
  };
  if(index)fill();else load().then(fill).catch(()=>{})
 };
 const cleared=clearPick;
 clearPick=()=>{cleared();deselect()};
 $('unpick').addEventListener('click',deselect);
 const dialog=document.getElementById('targetInspector');
 dialog?.addEventListener('close',()=>{if($('inspector').hidden||!$('idata').querySelector('.var-fig'))deselect();else redraw()});
 dialog?.addEventListener('close',tick);
 window.addEventListener('resize',()=>requestAnimationFrame(redraw));
 // Views that cover the map do not redraw it: clear or restore the marks when they open and close.
 const watch=new MutationObserver(()=>redraw());
 for(const id of ['observatory','studio'])if($(id))watch.observe($(id),{attributes:true,attributeFilter:['hidden']});
 watch.observe(document.body,{attributes:true,attributeFilter:['data-desk']});
 new MutationObserver(()=>redraw()).observe(ui,{attributes:true,attributeFilter:['hidden']});

 if(shownClasses.size||wanted)load().then(async()=>{
  if(!wanted)return redraw();
  const star=byId.get(wanted);
  if(!star){note('No light curve is packed for that star.');wanted=null;address();return}
  // Let the shared link finish opening its view first.
  for(let i=0;i<100&&typeof Explorer!=='undefined'&&Explorer.busy;i++)await new Promise(r=>setTimeout(r,100));
  if(wanted===star.id){select(star);TargetInspector.open(starName(star),{id:star.id,d:star.pc*3.26156,mag:star.g,l:star.l,b:star.b,temp:star.teff||undefined})}
 }).catch(()=>{});

 return {load,panel,open,select,deselect,setClass,get index(){return index},get selected(){return selected},
  get spots(){return spots},get shown(){return [...shownClasses]},wave,magAt,fluxAt,cycleSeconds,phaseOf,clock,CLASSES}
})();
