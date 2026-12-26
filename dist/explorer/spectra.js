'use strict';
// Published exoplanet spectra (task 061). Points come from explorer/spectra/*.json, packed by
// scripts/pack-spectra.py from the NASA Exoplanet Archive. Only measured points are drawn: no model curve, no
// line between points. Molecule marks are the paper's interpretation and sit where the paper puts them.
const Spectra=window.Spectra=(()=>{
 const DIR='/explorer/spectra/',PARAM='spectrum',SET='spectrumSet',BINNED=500,BINS=60;
 const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};
 const button=(cls,text,action)=>{const b=make('button',cls,text);b.type='button';b.onclick=action;return b};
 const extern=(text,href)=>{const a=make('a','spec-link',text);a.href=href;a.target='_blank';a.rel='noopener noreferrer';return a};
 let indexPending,dialog,view,token=0,held,leaving=false;
 const files=new Map();
 const json=async path=>{const r=await fetch(DIR+path);if(!r.ok)throw Error(path);return r.json()};
 const index=()=>indexPending??=json('index.json').catch(e=>{indexPending=null;throw e});
 const load=file=>{if(!files.has(file))files.set(file,json(file).catch(e=>{files.delete(file);throw e}));return files.get(file)};
 // Inside the Research frame the Explorer page owns the viewer, so one link and one dialog serve both.
 const owner=()=>{try{return window.parent!==window&&window.parent.Spectra||null}catch{return null}};

 // ---- Entry points -------------------------------------------------------------------------------------------
 // A button that appears only for a planet with a packed spectrum. Nothing is said about other planets.
 function entry(planet){
  const box=make('div','spec-entry');box.hidden=true;
  if(!planet)return box;
  index().then(list=>{
   const hit=list.planets[planet];if(!hit)return;
   const b=button('spec-open','',()=>open(planet)),what=hit.kinds.length>1?'transit and eclipse':hit.kinds[0]==='eclipse'?'eclipse':'transit';
   b.append(make('strong','','Atmosphere spectrum'),make('small','',hit.telescopes.join(' and ')+' · '+what+' · observed points'));
   box.append(b);box.hidden=false
  }).catch(()=>{});
  return box
 }
 // Research keeps one place for the button and refills it when the planet changes.
 function slot(container,planet){
  if(!container||container.dataset.planet===(planet||''))return;
  container.dataset.planet=planet||'';container.replaceChildren(entry(planet))
 }

 // ---- Address bar --------------------------------------------------------------------------------------------
 // The page behind rewrites the address every second or so from its own view. That view cannot change while the
 // viewer is open, so the rewrite waits until it closes (and Safari's limit on history calls is left alone).
 function hold(){
  if(held||typeof ExplorerURL==='undefined'||!ExplorerURL.sync)return;
  const sync=ExplorerURL.sync;held=true;ExplorerURL.sync=(...a)=>view?undefined:sync(...a)
 }
 // While open the viewer has a history entry of its own on top of the view it covers, so browser Back closes it and
 // nothing else. The address under it never names the spectrum.
 function mark(){
  try{
   const url=new URL(location.href),q=url.searchParams,before=url.search,state=history.state;
   const here=()=>url.pathname+url.search+url.hash;
   q.delete(PARAM);q.delete(SET);
   if(!view){if(url.search!==before)history.replaceState(state,'',here());return}
   if(!state?.spectrum)history.replaceState(state,'',here());
   q.set(PARAM,view.planet);if(view.set)q.set(SET,view.set+1);
   history[state?.spectrum?'replaceState':'pushState']({...state,spectrum:view.planet},'',here())
  }catch{}
 }
 const covering=()=>!!(view&&history.state?.spectrum);
 // This listener is added before the workspace's (this file loads first), so it can keep a step that only opens or
 // closes the viewer from also restoring the view underneath.
 addEventListener('popstate',e=>{
  if(owner())return;
  if(leaving){leaving=false;e.stopImmediatePropagation();mark();return}
  const state=e.state,same=state!=null&&state.gx===window.Desk?.index;
  if(state?.spectrum){
   if(same)e.stopImmediatePropagation();
   open(state.spectrum,(parseInt(new URLSearchParams(location.search).get(SET))||1)-1)
  }else if(dialog?.open){
   if(same)e.stopImmediatePropagation();
   view?.observer?.disconnect();view=null;token++;dialog.close();mark()
  }
 },true);
 const shareURL=()=>{const q=new URLSearchParams({system:view.planet,[PARAM]:view.planet});if(view.set)q.set(SET,view.set+1);return location.origin+'/explorer/?'+q};

 // ---- Dialog -------------------------------------------------------------------------------------------------
 function frame(){
  if(dialog)return dialog;
  dialog=make('dialog');dialog.id='spectrumDialog';dialog.setAttribute('aria-labelledby','specTitle');
  dialog.addEventListener('close',()=>{
   // Closed with its button or Escape: step back off the viewer's history entry too.
   if(!view||dialog.open)return;
   const pop=covering();view.observer?.disconnect();view=null;token++;
   if(pop){leaving=true;history.back()}else mark()
  });
  document.body.append(dialog);
  return dialog
 }
 function close(){if(dialog?.open)dialog.close()}
 // While the viewer is open its keys stay here. This runs before the page's own shortcuts (this file loads first),
 // which would otherwise take Escape for the planet card underneath and the arrows for the scene.
 addEventListener('keydown',e=>{
  if(!dialog?.open)return;
  e.stopImmediatePropagation();
  if(e.key==='Escape'){e.preventDefault();close()}
  else if(e.target===view?.canvas&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&chartKey(e))e.preventDefault()
 },true);
 async function open(planet,set=0){
  const up=owner();if(up)return up.open(planet,set);
  if(!planet)return;
  if(view?.planet===planet&&dialog?.open)return;
  const job=++token,d=frame();
  view?.observer?.disconnect();
  const head=make('header','spec-head'),title=make('h2','',planet),x=button('spec-close','Close',close),body=make('div','spec-body');
  title.id='specTitle';
  const words=make('div');words.append(make('span','spec-over','Atmosphere spectrum'),title);head.append(words,x);
  body.append(make('p','spec-note','Loading published points…'));
  view={planet,set:Math.max(0,set|0)};d.replaceChildren(head,body);if(!d.open)d.showModal();
  hold();mark();
  d.scrollTop=0;x.focus?.({preventScroll:true});
  let data;
  try{const list=await index(),hit=list.planets[planet];if(job!==token)return;
   if(!hit){body.replaceChildren(make('p','spec-note','Explorer carries no spectrum for this planet. That does not mean none has been published.'),extern('Look in the NASA Exoplanet Archive ↗',list.url));return}
   data=await load(hit.file);if(job!==token)return;
   view={planet,set:Math.min(Math.max(0,set|0),data.sets.length-1),data,list,body,sel:-1,find:-1,binned:true};
   build();mark()
  }catch{if(job===token)body.replaceChildren(make('p','spec-note','Spectrum unavailable. Reconnect or refresh your offline pack.'))}
 }

 // ---- Numbers ------------------------------------------------------------------------------------------------
 const current=()=>view.data.sets[view.set];
 // Eclipse depths are tiny, so they read better in parts per million. Files give percent.
 const unit=s=>s.kind==='eclipse'?{k:1e4,name:'ppm',axis:'Eclipse depth (ppm)',digits:0}:{k:1,name:'%',axis:'Transit depth (%)',digits:3};
 const show=(v,u,extra=0)=>(v*u.k).toFixed(u.digits+extra);
 function reading(s,p){
  const u=unit(s),[wl,bw,depth,up,down]=p,extra=u.name==='%'?1:0;
  const error=up==null?'uncertainty not given':up===down?'± '+show(up,u,extra):'+'+show(up,u,extra)+' / −'+show(down,u,extra);
  return wl+' µm'+(bw?' (bin '+bw+')':'')+' · '+show(depth,u,extra)+' '+u.name+' '+error
 }
 // Inverse-variance weighted means, for reading a spectrum of thousands of noisy points. Derived here, not published.
 function bin(points,log){
  const u=log?Math.log:x=>x,lo=u(points[0][0]),width=(u(points.at(-1)[0])-lo)/BINS,cells=new Map();
  for(const [wl,,depth,up,down] of points){
   const sigma=((up||0)+(down||0))/2;if(!(sigma>0))continue;
   const i=Math.min(BINS-1,Math.floor((u(wl)-lo)/width)),w=1/sigma**2,c=cells.get(i)||cells.set(i,{w:0,d:0,x:0,n:0}).get(i);
   c.w+=w;c.d+=w*depth;c.x+=w*wl;c.n++
  }
  return [...cells.values()].map(c=>[c.x/c.w,c.d/c.w,1/Math.sqrt(c.w),c.n]).sort((a,b)=>a[0]-b[0])
 }
 const COLORS=[[/^H₂O/,'#86c8ff'],[/^CO₂ or/,'#ffb86b'],[/^CO₂/,'#ffb86b'],[/^CO/,'#ff9a9a'],[/^CH₄/,'#bdf582'],[/^SO/,'#ecdc6a'],[/^Si[OL]|^Silicate/,'#f6a9d3'],[/^Na/,'#ffd34d'],[/^K$/,'#d7a6ff'],[/^DMS/,'#ffa184']];
 const color=name=>COLORS.find(([re])=>re.test(name))?.[1]||'#b9c9e4';
 const STATUS={detected:['Derived','derived','Reported as detected'],constrained:['Derived','derived','Abundance estimated'],tentative:['Hypothesis','hypothesis','Tentative or suggested'],notseen:['Derived','derived','Not seen or ruled out']};

 // ---- Panel --------------------------------------------------------------------------------------------------
 function badge(text,kind){return make('i','spec-badge spec-'+kind,text)}
 function build(){
  const {data,body}=view,s=current();
  view.observer?.disconnect();
  const lo=s.points[0][0],hi=s.points.at(-1)[0];
  view.log=hi/lo>3.5;view.bins=s.points.length>BINNED?bin(s.points,view.log):null;
  view.full=[lo,hi];view.zoom=null;view.sel=-1;view.find=-1;
  const picker=make('div','spec-sets');picker.setAttribute('role','group');picker.setAttribute('aria-label','Choose a spectrum');
  data.sets.forEach((set,i)=>{
   const b=button('spec-set','',()=>{view.set=i;build();mark();view.body.querySelector('.spec-set[aria-pressed="true"]')?.focus({preventScroll:true})});
   b.setAttribute('aria-pressed',String(i===view.set));
   b.append(make('strong','',set.name),make('small','',set.telescope+' · '+(set.kind==='eclipse'?'eclipse':'transit')));picker.append(b)
  });
  const lead=make('p','spec-lead',s.kind==='eclipse'?'Each point is the light that vanished when the planet passed behind its star: the planet’s own glow at that wavelength.'
   :'Each point is how much starlight the planet blocked at that wavelength. Where its air absorbs, the planet looks slightly bigger.');
  const tags=make('p','spec-tags');
  // A note that the values are shifted changes how they read, so it sits with them and not only under Source.
  const shifted=/offset/i.test(s.archiveNote)?' Archive note: '+s.archiveNote+'.':'';
  tags.append(badge('Observed','observed'),document.createTextNode(' '+s.points.length+' published points from '+s.paper.cite+'. No model curve is drawn.'+shifted));
  const wrap=make('div','spec-plot'),canvas=make('canvas');wrap.append(canvas);
  canvas.tabIndex=0;canvas.setAttribute('role','img');canvas.id='specCanvas';
  canvas.setAttribute('aria-label',view.planet+', '+s.name+': '+unit(s).axis+' against wavelength, '+s.points.length+' points from '+lo+' to '+hi+' µm. Left and right arrows read each point. Plus and minus zoom.');
  const out=make('p','spec-readout','Tap a point, or use the arrow keys, to read it.');out.setAttribute('aria-live','polite');
  const tools=make('div','spec-tools');
  const zoomIn=button('','Zoom in',()=>zoom(.6)),zoomOut=button('','Zoom out',()=>zoom(1/.6)),all=button('','All wavelengths',()=>{view.zoom=null;draw()});
  zoomIn.setAttribute('aria-keyshortcuts','+');zoomOut.setAttribute('aria-keyshortcuts','-');all.setAttribute('aria-keyshortcuts','0');
  tools.append(zoomIn,zoomOut,all);
  if(view.bins){
   const label=make('label','spec-check'),box=make('input');box.type='checkbox';box.checked=view.binned;
   box.onchange=()=>{view.binned=box.checked;draw()};
   label.append(box,document.createTextNode(' Binned view '),badge('Derived','derived'));tools.append(label)
  }
  const key=make('p','spec-key');
  key.textContent='Dots: published depth, bars: published uncertainty'+(view.bins?'. Diamonds: weighted means made here for reading, with published points faint behind (their bars appear when you zoom in)':'')+(s.finds.some(f=>f.at.length)?'. Shaded marks: where the paper points':'')+(lo<.75?'. The colour strip shows visible light':'')+'.';
  const read=make('section','spec-read'),h=make('h3','','What the authors read in it');
  read.append(h,make('p','spec-note','Their interpretation from models, not a measurement.'));
  const chips=make('div','spec-finds');
  s.finds.forEach((f,i)=>{
   const [word,kind,meaning]=STATUS[f.status],b=button('spec-find','',()=>{
    view.find=view.find===i?-1:i;for(const [j,c] of [...chips.children].entries())c.setAttribute('aria-pressed',String(j===view.find));
    // A mark outside the zoomed range is brought into view.
    if(view.find>=0&&f.at.length&&view.zoom&&!f.at.some(a=>a.at(-1)>=view.zoom[0]&&a[0]<=view.zoom[1]))view.zoom=null;
    draw()
   });
   b.setAttribute('aria-pressed','false');b.style.setProperty('--m',color(f.m));
   const at=f.at.map(a=>a.join('–')).join(', ');
   b.append(make('strong','',f.m),badge(word,kind),make('small','',[meaning,f.strength,at&&(f.status==='notseen'?'expected at ':'at ')+at+' µm'].filter(Boolean).join(' · ')));chips.append(b)
  });
  if(s.finds.length)read.append(chips);
  read.append(make('p','spec-reading',s.reading));
  if(data.note)read.append(make('p','spec-caveat',data.note));
  if(s.dissent.length){
   read.append(make('h3','','Other readings'));
   for(const d of s.dissent){const p=make('p','spec-reading',d.text+' ');p.append(extern(d.cite+' ↗',d.ads||d.arxiv));read.append(p)}
  }
  const src=make('section','spec-source');src.append(make('h3','','Source'));
  const links=make('p','spec-links');
  links.append(extern(s.paper.cite+(s.paper.doi?' · doi:'+s.paper.doi:'')+' ↗',s.paper.doi?'https://doi.org/'+s.paper.doi:s.paper.ads||s.paper.arxiv));
  if(s.paper.doi&&s.paper.ads)links.append(extern('ADS ↗',s.paper.ads));
  links.append(extern('Free copy on arXiv ↗',s.paper.arxiv),extern('NASA Exoplanet Archive spectra ↗',view.list.url));
  src.append(links,make('p','spec-note','Points: NASA Exoplanet Archive, Atmospheric Spectroscopy Table (doi:'+view.list.doi+'), file '+s.file+', read '+data.accessed+'.'+(s.archiveNote?' Archive note: '+s.archiveNote+'.':'')),
   make('p','spec-note','Explorer carries a selection. Other reductions and papers may differ.'));
  const numbers=make('details','spec-numbers'),sum=make('summary','','Show the numbers');numbers.append(sum);
  numbers.addEventListener('toggle',()=>{if(numbers.open&&numbers.children.length===1)numbers.append(table(s))});
  const copy=button('spec-copy','Copy link to this spectrum',async()=>{
   const link=shareURL();
   try{await navigator.clipboard.writeText(link);copy.textContent='Link copied'}catch{window.prompt?.('Copy this link',link)}
  });
  body.replaceChildren(picker,lead,tags,wrap,out,tools,key,read,src,numbers,copy);
  view.canvas=canvas;view.out=out;
  wire(canvas);
  if(typeof ResizeObserver!=='undefined'){view.observer=new ResizeObserver(()=>view&&draw());view.observer.observe(wrap)}
  draw()
 }
 function table(s){
  const wrap=make('div','spec-scroll'),t=make('table'),head=make('tr'),u=unit(s);wrap.tabIndex=0;
  for(const text of ['Wavelength µm','Bin width µm',u.axis,'+ error','− error'])head.append(make('th','',text));
  t.append(head);
  for(const [wl,bw,d,up,down] of s.points){
   const row=make('tr');for(const text of [wl,bw??'—',show(d,u,u.name==='%'?2:0),up==null?'—':show(up,u,u.name==='%'?2:0),down==null?'—':show(down,u,u.name==='%'?2:0)])row.append(make('td','',String(text)));t.append(row)
  }
  wrap.append(t);return wrap
 }

 // ---- Chart --------------------------------------------------------------------------------------------------
 const tx=x=>view.log?Math.log(x):x,ux=v=>view.log?Math.exp(v):v;
 function span(){
  const [lo,hi]=view.zoom||view.full,pad=(tx(view.full[1])-tx(view.full[0])||1)*(view.zoom?0:.02);
  const a=tx(lo)-pad,b=tx(hi)+pad;return b>a?[a,b]:[a-.5,a+.5]
 }
 function setSpan(a,b){
  const lo=tx(view.full[0]),hi=tx(view.full[1]),full=hi-lo;
  if(!(full>0))return;
  const w=Math.max(full/60,Math.min(full,b-a));
  if(w>=full*.995){view.zoom=null;return}
  const from=Math.max(lo,Math.min(hi-w,a));view.zoom=[ux(from),ux(from+w)]
 }
 // factor < 1 zooms in, about the point at fraction f across the plot.
 function zoom(factor,f){
  const [a,b]=span(),sel=current().points[view.sel];
  if(f==null)f=sel?Math.max(0,Math.min(1,(tx(sel[0])-a)/(b-a))):.5;
  const at=a+(b-a)*f,w=(b-a)*factor;setSpan(at-w*f,at+w*(1-f));draw()
 }
 function range(points){
  const [a,b]=span(),seen=x=>tx(x)>=a&&tx(x)<=b;
  const list=view.bins&&view.binned?view.bins.filter(p=>seen(p[0])).map(p=>[p[1]-p[2],p[1]+p[2]]):points.filter(p=>seen(p[0])).map(p=>[p[2]-(p[4]||0),p[2]+(p[3]||0)]);
  if(!list.length)return [0,1];
  const lows=list.map(p=>p[0]).sort((x,y)=>x-y),highs=list.map(p=>p[1]).sort((x,y)=>x-y);
  // With hundreds of points a few wild ones would flatten everything; they stay readable and are counted below.
  const cut=list.length>100?Math.floor(list.length*.01):0;
  let lo=lows[cut],hi=highs[highs.length-1-cut];const pad=(hi-lo)*.12||Math.abs(hi)*.1||1e-3;
  return [lo-pad,hi+pad]
 }
 function ticks(lo,hi,count){
  const raw=(hi-lo)/count,mag=10**Math.floor(Math.log10(raw)),step=[1,2,2.5,5,10].find(m=>m*mag>=raw)*mag,out=[];
  for(let v=Math.ceil(lo/step)*step;v<=hi+step*1e-6;v+=step)out.push(+v.toPrecision(10));
  return {out,digits:Math.max(0,Math.ceil(-Math.log10(step)-1e-9))+(Math.round(step/mag*10)===25?1:0)}
 }
 function draw(){
  const c=view?.canvas,ctx=c?.getContext?.('2d');if(!ctx)return;
  const s=current(),u=unit(s),w=Math.max(260,c.clientWidth||600),h=c.clientHeight||320,dpr=Math.min(2,window.devicePixelRatio||1);
  if(c.width!==Math.round(w*dpr)||c.height!==Math.round(h*dpr)){c.width=Math.round(w*dpr);c.height=Math.round(h*dpr)}
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
  const L=w<500?48:62,R=12,T=58,B=46,W=w-L-R,H=h-T-B,[a,b]=span(),[y0,y1]=range(s.points);
  const X=x=>L+(tx(x)-a)/(b-a)*W,Y=v=>T+(1-(v-y0)/(y1-y0))*H;
  view.plot={L,R,T,W,H,X,Y};
  ctx.font='12px Inter,system-ui';ctx.lineWidth=1;
  // Grid and axes.
  const yt=ticks(y0*u.k,y1*u.k,h<300?3:5);
  ctx.textAlign='right';ctx.textBaseline='middle';
  for(const v of yt.out){const y=Y(v/u.k);ctx.strokeStyle='#b7d2f21c';ctx.beginPath();ctx.moveTo(L,y);ctx.lineTo(L+W,y);ctx.stroke();ctx.fillStyle='#a9bdd6';ctx.fillText(v.toFixed(yt.digits),L-7,y)}
  const lo=ux(a),hi=ux(b);
  let xt;
  if(view.log&&hi/lo>2){
   let last=-99;xt=[];
   for(const v of [.3,.4,.5,.6,.8,1,1.5,2,3,4,5,6,8,10,12,15,20]){if(v<lo||v>hi)continue;const x=X(v);if(x-last>26){xt.push([v,String(v)]);last=x}}
  }else{const t=ticks(lo,hi,Math.max(3,Math.floor(W/80)));xt=t.out.map(v=>[v,v.toFixed(t.digits)])}
  ctx.textAlign='center';ctx.textBaseline='top';
  for(const [v,label] of xt){const x=X(v);ctx.strokeStyle='#b7d2f214';ctx.beginPath();ctx.moveTo(x,T);ctx.lineTo(x,T+H);ctx.stroke();ctx.fillStyle='#a9bdd6';ctx.fillText(label,x,T+H+11)}
  ctx.fillStyle='#cddcf0';ctx.fillText('Wavelength (µm)'+(view.log?', logarithmic':''),L+W/2,T+H+28);
  ctx.save();ctx.translate(11,T+H/2);ctx.rotate(-Math.PI/2);ctx.textBaseline='middle';ctx.fillText(u.axis,0,0);ctx.restore();
  ctx.save();ctx.beginPath();ctx.rect(L,T,W,H+7);ctx.clip();
  // Visible light, at its true place on the wavelength axis.
  for(const [from,to,tint] of [[.38,.45,'#7a5cff'],[.45,.495,'#3f8cff'],[.495,.57,'#44d17a'],[.57,.59,'#f2e24a'],[.59,.62,'#ffa13d'],[.62,.75,'#ff5347']])
   if(to>lo&&from<hi){ctx.fillStyle=tint;ctx.fillRect(X(from),T+H+1,X(to)-X(from)+.5,4)}
  ctx.restore();
  // The paper's marks: bands behind the data, labels above the plot.
  const rows=[-99,-99,-99],marks=[];
  s.finds.forEach((f,i)=>f.at.forEach(at=>{
   const from=at[0],to=at.at(-1);
   if(to<view.full[0]*.97||from>view.full[1]*1.03||to<lo||from>hi)return;
   let x0=X(from),x1=X(to);if(x1-x0<7){const m=(x0+x1)/2;x0=m-3.5;x1=m+3.5}
   marks.push({f,i,x0:Math.max(L,x0),x1:Math.min(L+W,x1)})
  }));
  view.labels=[];
  marks.sort((p,q)=>(view.find===q.i)-(view.find===p.i)||p.x0-q.x0);
  for(const {f,i,x0,x1} of marks){
   const hot=view.find===i,tint=color(f.m),no=f.status==='notseen',soft=f.status==='tentative'||no;
   if(x1<=x0)continue;
   ctx.fillStyle=tint;ctx.globalAlpha=no?(hot?.16:.05):hot?.34:.13;ctx.fillRect(x0,T,x1-x0,H);
   ctx.globalAlpha=hot?1:.55;ctx.strokeStyle=tint;ctx.setLineDash(soft?[4,4]:[]);ctx.strokeRect(x0+.5,T+.5,x1-x0-1,H-1);ctx.setLineDash([]);ctx.globalAlpha=1;
   const text=(no?'no ':'')+f.m+(f.status==='tentative'?'?':''),tw=ctx.measureText(text).width+8;
   const cx=Math.max(L+tw/2,Math.min(L+W-tw/2,(x0+x1)/2)),row=rows.findIndex((_,r)=>!view.labels.some(l=>l.row===r&&Math.abs(l.cx-cx)<(l.w+tw)/2));
   if(row<0)continue;
   view.labels.push({row,cx,w:tw,i});
   ctx.fillStyle=no?'#8fa4bd':tint;ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=(hot?'700 ':'600 ')+'12px Inter,system-ui';ctx.fillText(text,cx,T-9-row*17);ctx.font='12px Inter,system-ui'
  }
  // Data.
  ctx.save();ctx.beginPath();ctx.rect(L,T,W,H);ctx.clip();
  const n=s.points.length,binned=view.bins&&view.binned,shown=s.points.filter(p=>tx(p[0])>=a&&tx(p[0])<=b),dense=shown.length>150;let outside=0;
  // Behind the binned view, hundreds of error bars would hide it: draw them again once zoomed in to fewer points.
  const bars=!(binned&&shown.length>BINNED);
  ctx.strokeStyle=binned?'#9fd9d02e':dense?'#bfe9e266':'#d5f7f0b0';ctx.fillStyle=binned?(bars?'#9fd9d066':'#9fd9d033'):'#e8fffb';
  for(const [wl,bw,d,up,down] of shown){
   if(d<y0||d>y1)outside++;
   const x=X(wl),y=Y(d);
   ctx.beginPath();
   if(up!=null&&bars){ctx.moveTo(x,Y(d+up));ctx.lineTo(x,Y(d-(down??up)));if(!dense){ctx.moveTo(x-3,Y(d+up));ctx.lineTo(x+3,Y(d+up));ctx.moveTo(x-3,Y(d-(down??up)));ctx.lineTo(x+3,Y(d-(down??up)))}}
   if(bw&&!dense){ctx.moveTo(X(wl-bw/2),y);ctx.lineTo(X(wl+bw/2),y)}
   ctx.stroke();ctx.beginPath();ctx.arc(x,y,shown.length>BINNED?1.2:dense?2:3,0,7);ctx.fill()
  }
  if(binned){
   ctx.strokeStyle='#ffe2a6';ctx.fillStyle='#ffd98a';
   for(const [wl,d,e] of view.bins){
    const x=X(wl),y=Y(d);ctx.beginPath();ctx.moveTo(x,Y(d+e));ctx.lineTo(x,Y(d-e));ctx.stroke();
    ctx.beginPath();ctx.moveTo(x,y-3.5);ctx.lineTo(x+3.5,y);ctx.lineTo(x,y+3.5);ctx.lineTo(x-3.5,y);ctx.fill()
   }
  }
  const sel=s.points[view.sel];
  if(sel){ctx.strokeStyle='#95efda';ctx.setLineDash([3,3]);ctx.beginPath();ctx.moveTo(X(sel[0]),T);ctx.lineTo(X(sel[0]),T+H);ctx.stroke();ctx.setLineDash([]);ctx.lineWidth=2;ctx.beginPath();ctx.arc(X(sel[0]),Y(sel[2]),6,0,7);ctx.stroke()}
  ctx.restore();
  ctx.strokeStyle='#b7d2f250';ctx.strokeRect(L+.5,T+.5,W-1,H-1);
  view.out.textContent=(sel?reading(s,sel):'Tap a point, or use the arrow keys, to read it.')+(outside?' · '+outside+' published point'+(outside>1?'s':'')+' above or below this view':'')
 }
 function pick(i){
  const s=current();view.sel=Math.max(0,Math.min(s.points.length-1,i));
  const [a,b]=span(),at=tx(s.points[view.sel][0]);
  if(view.zoom&&(at<a||at>b))setSpan(at-(b-a)/2,at+(b-a)/2);
  draw()
 }
 // Nearest published point to a position on screen, weighting the horizontal distance most.
 function nearest(x,y){
  const {X,Y}=view.plot,[a,b]=span();let best=-1,far=Infinity;
  current().points.forEach(([wl,,d],i)=>{if(tx(wl)<a||tx(wl)>b)return;const v=Math.hypot(X(wl)-x,(Y(d)-y)*.35);if(v<far){far=v;best=i}});
  return best
 }
 function wire(canvas){
  const down=new Map();let start,pinch,moved=false;
  const at=e=>{const r=canvas.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]};
  const fraction=x=>Math.max(0,Math.min(1,(x-view.plot.L)/view.plot.W));
  canvas.onpointerdown=e=>{
   if(!view?.plot||e.button>0)return;
   canvas.setPointerCapture?.(e.pointerId);down.set(e.pointerId,at(e));
   if(down.size===1){start={p:at(e),span:span()};moved=false}
   else if(down.size===2){const [p,q]=[...down.values()];pinch={d:Math.abs(p[0]-q[0])||1,span:span(),f:fraction((p[0]+q[0])/2)};moved=true}
  };
  canvas.onpointermove=e=>{
   if(!view?.plot)return;
   if(!down.has(e.pointerId)){if(e.pointerType==='mouse'){const [x,y]=at(e),i=nearest(x,y);if(i>=0&&i!==view.sel){view.sel=i;draw()}}return}
   down.set(e.pointerId,at(e));
   if(pinch&&down.size>=2){
    const [p,q]=[...down.values()],[a,b]=pinch.span,w=(b-a)*pinch.d/(Math.abs(p[0]-q[0])||1),mid=a+(b-a)*pinch.f;
    setSpan(mid-w*pinch.f,mid+w*(1-pinch.f));draw()
   }else if(start){
    const dx=at(e)[0]-start.p[0];if(Math.abs(dx)>6)moved=true;
    if(moved){const [a,b]=start.span,shift=-dx/view.plot.W*(b-a);setSpan(a+shift,b+shift);draw()}
   }
  };
  const up=e=>{
   if(!down.delete(e.pointerId))return;
   if(down.size<2)pinch=null;
   if(!down.size){
    if(e.type==='pointerup'&&!moved&&view?.plot){const [x,y]=at(e),label=view.labels.find(l=>Math.abs(l.cx-x)<l.w/2&&Math.abs(view.plot.T-9-l.row*17-y)<12);
     if(label)view.body.querySelectorAll('.spec-find')[label.i]?.click();else{const i=nearest(x,y);if(i>=0)pick(i)}}
    start=null
   }
  };
  canvas.onpointerup=up;canvas.onpointercancel=up;
  // A trackpad pinch arrives as a control-wheel. A plain wheel keeps scrolling the panel.
  canvas.addEventListener('wheel',e=>{if(!e.ctrlKey||!view?.plot)return;e.preventDefault();zoom(Math.exp(e.deltaY*.01),fraction(at(e)[0]))},{passive:false});
  // Mac Safari's trackpad pinch. On touch screens the two pointers above already do it.
  let scale=1;
  canvas.addEventListener('gesturestart',e=>{e.preventDefault();scale=1});
  canvas.addEventListener('gesturechange',e=>{e.preventDefault();if(down.size||!view?.plot||!(e.scale>0))return;zoom(scale/e.scale,fraction(at(e)[0]));scale=e.scale});
 }
 function chartKey(e){
  const i=view.sel,last=current().points.length-1;
  if(e.key==='ArrowRight')pick(i<0?0:i+(e.shiftKey?10:1));
  else if(e.key==='ArrowLeft')pick(i<0?last:i-(e.shiftKey?10:1));
  else if(e.key==='Home')pick(0);
  else if(e.key==='End')pick(last);
  else if(e.key==='+'||e.key==='=')zoom(.6);
  else if(e.key==='-')zoom(1/.6);
  else if(e.key==='0'){view.zoom=null;draw()}
  else return false;
  return true
 }

 // A link with ?spectrum=Planet opens the viewer once the page has settled. The Research frame leaves this to Explorer.
 const asked=(()=>{try{const q=new URLSearchParams(location.search);return q.get(PARAM)?{planet:q.get(PARAM),set:(parseInt(q.get(SET))||1)-1}:null}catch{return null}})();
 if(asked&&!owner()){
  const go=()=>setTimeout(async()=>{
   try{const names=Object.keys((await index()).planets),fold=n=>String(n).toLowerCase().replace(/[\s_-]+/g,'');
    open(names.find(n=>fold(n)===fold(asked.planet))||asked.planet,asked.set)
   }catch{open(asked.planet,asked.set)}
  },0);
  if(document.readyState==='complete')go();else addEventListener('load',go,{once:true})
 }
 return {entry,slot,open,close,index,bin,covering,cover:mark,get state(){return view&&{planet:view.planet,set:view.set,zoom:view.zoom,sel:view.sel}}}
})();
