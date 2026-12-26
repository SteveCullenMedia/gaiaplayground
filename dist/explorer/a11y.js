// Task 070: VoiceOver and keyboard support for Explorer and Research, added from outside so that no view's own code
// changes. It names controls, mirrors on/off state into ARIA, drives the picture from the keyboard through the same
// pointer and wheel handlers a finger or mouse uses, announces view and target changes, and offers the facts on screen
// as text. It reads what the cards already say (with their observed / derived / illustration wording) and adds no
// scientific value of its own.
(()=>{
 'use strict';
 // The DOM test harnesses have no layout engine; there is nothing to do without one.
 if(typeof getComputedStyle!=='function'||typeof MutationObserver!=='function')return;
 const $=id=>document.getElementById(id);
 const all=(q,root=document)=>[...root.querySelectorAll(q)];
 const el=(tag,props={},...kids)=>{const n=Object.assign(document.createElement(tag),props);n.append(...kids);return n};
 const attr=(n,k,v)=>{if(n&&n.getAttribute(k)!==v)n.setAttribute(k,v)};
 const shown=n=>!!n&&!n.closest('[hidden]')&&n.getClientRects().length>0;
 const clean=s=>String(s??'').replace(/\s+/g,' ').trim();
 // textContent glues sibling elements together ("Period1.1 days"); join them with a space instead.
 const words=n=>!n?'':clean(all('*',n).length?[...n.childNodes].map(c=>c.nodeType===3?c.textContent:words(c)).join(' '):n.textContent);
 const research=!!$('hero');

 // ---- Text size: the reader's own setting, else iOS Dynamic Type or a larger browser default -------------------
 const KEY='gaia.explorer.textSize';
 const stored=()=>{try{return +localStorage.getItem(KEY)||0}catch{return 0}};
 function systemScale(){
  let scale=parseFloat(getComputedStyle(document.documentElement).fontSize)/16||1;
  if(navigator.maxTouchPoints>1&&window.CSS?.supports?.('font','-apple-system-body')){
   const probe=el('span',{textContent:'x'});probe.style.font='-apple-system-body';probe.style.position='absolute';
   document.body.append(probe);scale=Math.max(scale,parseFloat(getComputedStyle(probe).fontSize)/17);probe.remove()
  }
  return Math.min(1.6,Math.max(1,scale))
 }
 // The shells size text in px. Only when a larger size is wanted, each px font size in the stylesheets is rewritten
 // as px * --gx-text; at 100% nothing is touched. The Research page sets html{font:16px}, which rem would not scale.
 const done=new WeakSet();
 function scaleRules(rules){
  for(const rule of rules){
   if(rule.cssRules)scaleRules(rule.cssRules);
   const size=rule.style?.fontSize;
   if(!size||done.has(rule))continue;
   const px=/^([\d.]+)px$/.exec(size);
   if(px){done.add(rule);rule.style.setProperty('font-size','calc('+px[1]+'px * var(--gx-text, 1))',rule.style.getPropertyPriority('font-size'))}
  }
 }
 function textSize(){
  const scale=stored()||systemScale();
  if(scale!==1)for(const sheet of document.styleSheets){try{scaleRules(sheet.cssRules)}catch{}}
  document.documentElement.style.setProperty('--gx-text',String(scale))
 }
 function sizeControl(){
  const select=el('select',{id:'gxTextSize'},...[['0','Match device'],['1','Standard'],['1.15','Large'],['1.3','Larger']]
   .map(([value,label])=>el('option',{value,textContent:label})));
  select.value=String(stored());
  select.onchange=()=>{try{localStorage.setItem(KEY,select.value)}catch{}textSize()};
  return el('label',{className:'gx-pref'},el('span',{textContent:'Text size'}),select)
 }
 addEventListener('storage',e=>{if(e.key===KEY)textSize()});

 // ---- Names and states ----------------------------------------------------------------------------------------
 const NAMES={collapse:'Show or hide map layers',deskHelp:'Help',xBack:'Previous view',xNext:'Next view',xSearch:'Search all views',
  xLibrary:'Saved views, projects and sharing',xCapture:'Save image or film',capture:'Capture',info:'Guide and sources',full:'Full screen',
  launchStudio:'Studio',search:'Find a system',viewSwitch:'More views',hide:'Hide controls',play:null,loop:'Loop tour'};
 const REGIONS={chrome:'Map controls',transport:'Tour player',observatory:'Observatory',studio:'Studio',spaceHUD:'Space flight controls',
  skyFrom:'Sky from another world',begin:'Where to first',galaxy:'Galaxy locator',deck:'Explorer navigation',layers:'Map layers'};
 // Buttons whose on/off state is shown only by the "active" class.
 const PRESSED='#light,#density,#confirmed,#candidate,#orbitAll,#starModes button,#fx button';
 // The workspace tabs set their own aria-current (and are styled by it), so they are not listed.
 const CURRENT='#destinations button,nav a#sky,nav a#local';
 const managed=new WeakSet();
 function names(){
  for(const [id,name] of Object.entries(NAMES)){const n=$(id);if(n&&name&&!n.hasAttribute('aria-label'))n.setAttribute('aria-label',name)}
  for(const [id,name] of Object.entries(REGIONS)){const n=$(id);if(!n)continue;
   if(!n.hasAttribute('role')&&!/^(ASIDE|NAV|HEADER|MAIN|DIALOG)$/.test(n.tagName))n.setAttribute('role',id==='deck'?'banner':'region');
   if(id!=='deck'&&!n.hasAttribute('aria-label'))n.setAttribute('aria-label',name)}
  for(const n of all('.pop')){
   if(!n.hasAttribute('role'))n.setAttribute('role','dialog');
   if(!n.hasAttribute('aria-label')&&!n.hasAttribute('aria-labelledby')){
    const title=n.querySelector('.title,h2,h3');attr(n,'aria-label',clean(title?.textContent)||(n.id==='inspector'?'Star details':'Panel'))}
  }
  // The guide's sections sit directly under its title, so they are second-level headings.
  for(const n of all('#guide > h3'))attr(n,'aria-level','2');
  const quick=$('quick');if(quick&&$('helpName'))attr(quick,'aria-labelledby','helpName');
  const drawer=$('drawer');if(drawer&&$('xTitle'))attr(drawer,'aria-labelledby','xTitle');
  for(const n of research?[]:all(PRESSED)){if(!managed.has(n)){if(n.hasAttribute('aria-pressed'))continue;managed.add(n)}attr(n,'aria-pressed',String(n.classList.contains('active')))}
  for(const n of all(CURRENT)){
   const on=n.classList.contains('active')||n.classList.contains('on');
   // Only ever remove what this file added.
   if(on&&!n.hasAttribute('aria-current')){n.setAttribute('aria-current','page');managed.add(n)}
   else if(!on&&managed.has(n)){n.removeAttribute('aria-current');managed.delete(n)}
  }
  const layers=$('layers');if(layers)attr($('collapse'),'aria-expanded',String(!layers.classList.contains('closed')));
  // Research's night buttons: the accessible name must contain the visible text (WCAG 2.5.3).
  for(const b of all('button[aria-label$=" windows"],button[aria-label$=" window"]')){
   // Its parts are separate elements with no space between them; add one so they read as words.
   for(const n of [...b.children].slice(1))if(n.previousSibling?.nodeType!==3)n.before(' ');
   const seen=words(b),label=b.getAttribute('aria-label');
   if(seen&&!label.startsWith(seen))b.setAttribute('aria-label',seen+', '+label)
  }
 }

 // ---- The picture from the keyboard ---------------------------------------------------------------------------
 const KEYS={ArrowLeft:[40,0],ArrowRight:[-40,0],ArrowUp:[0,40],ArrowDown:[0,-40]};
 function steer(node,label){
  if(!node||node.dataset.gxKeys)return;
  node.dataset.gxKeys='1';node.tabIndex=0;
  attr(node,'role','application');attr(node,'aria-roledescription','interactive view');
  attr(node,'aria-label',label+' Arrow keys turn the view, plus and minus zoom.');
  attr(node,'aria-describedby','gxAbout');
  // A scripted pointer has no capture to take; a real one still does.
  const capture=node.setPointerCapture?.bind(node);
  node.setPointerCapture=id=>{try{capture(id)}catch{}};
  node.addEventListener('keydown',e=>{
   if(e.target!==node||e.ctrlKey||e.metaKey||e.altKey)return;
   const box=node.getBoundingClientRect(),x=box.left+box.width/2,y=box.top+box.height/2;
   const move=KEYS[e.key],zoom=e.key==='+'||e.key==='='?-1:e.key==='-'||e.key==='_'?1:0;
   if(move){
    const fire=(type,px,py)=>node.dispatchEvent(new PointerEvent(type,{pointerId:9001,pointerType:'mouse',isPrimary:true,bubbles:true,buttons:type==='pointerup'?0:1,shiftKey:e.shiftKey,clientX:px,clientY:py}));
    fire('pointerdown',x,y);fire('pointermove',x+move[0],y+move[1]);fire('pointerup',x+move[0],y+move[1])
   }else if(zoom)node.dispatchEvent(new WheelEvent('wheel',{bubbles:true,cancelable:true,deltaY:zoom*80,clientX:x,clientY:y}));
   else return;
   e.preventDefault()
  })
 }

 // ---- What is on screen, as words -----------------------------------------------------------------------------
 const VIEWS={sky:'Sky map',space:'Space, stars in three dimensions',discover:'Star groups',earth:'View from Earth',systems:'Planetary system',studio:'Studio'};
 const card=root=>all(':scope > *',root).map(n=>{
  if(!shown(n)||/^(BUTTON|INPUT|SELECT|CANVAS)$/.test(n.tagName)||n.classList.contains('sol-sources'))return '';
  if(n.classList.contains('ob-fact')){const value=n.querySelector('b');return clean(n.firstChild?.textContent)+': '+words(value)}
  if(n.tagName==='DETAILS'||n.querySelector('button,input,select'))return '';
  return words(n)
 }).filter(Boolean);
 function scene(){
  if(research){
   const tab=document.querySelector('nav [id^="tab-"].active'),planet=shown($('hero'))?clean($('planet')?.textContent):'';
   return {view:'Research'+(tab?', '+clean(tab.textContent):''),target:planet,
    facts:shown($('hero'))?card($('hero')):[]}
  }
  if(window.SkyFrom?.isOpen)return {view:'Sky from another world',target:clean($('sfHead')?.querySelector('h1,h2,b')?.textContent||$('sfHead')?.textContent),facts:[words($('sfFoot'))]};
  const desk=!!window.Desk?.researching,kind=document.body.dataset.scene||'sky';
  if(desk)return {view:'Research',target:'',facts:[]};
  if(kind==='studio'){const f=film();return {view:'Studio',target:f.name,facts:f.lines}}
  if(kind==='systems'||kind==='earth'){
   const title=clean($('sysCard')?.querySelector('h2')?.textContent);
   const target=kind==='systems'?title||clean($('obName')?.textContent):clean($('obName')?.textContent);
   return {view:VIEWS[kind],target,facts:[words($('obMeta')),...(kind==='systems'&&shown($('sysCard'))?card($('sysCard')).filter(t=>t!==title):[]),words($('obScale'))].filter(Boolean)}
  }
  const inspector=$('inspector'),shared=$('sharedStar'),flight=document.querySelector('#spaceHUD [data-sh=name]');
  if(shown(inspector))return {view:VIEWS[kind],target:clean($('iname')?.textContent),facts:card($('idata'))};
  if(shown(flight))return {view:VIEWS[kind],target:clean(flight.textContent),facts:[words(document.querySelector('#spaceHUD .sh-title'))]};
  if(shown(shared))return {view:VIEWS[kind],target:clean($('sharedName').textContent),facts:[words($('sharedDistance'))]};
  return {view:VIEWS[kind]||'Explorer',target:shown($('xChip'))?clean($('xTargetText').textContent):'',facts:[]}
 }

 // ---- Film text and captions ----------------------------------------------------------------------------------
 // The words a film puts on screen, as text: its title, caption or note, and the source tag of the current frame.
 // Recorded narration is audio only and has no transcript here.
 function film(){
  let p=null,q=null;
  try{p=typeof cinema!=='undefined'&&cinema?cinema.project(false):null}catch{}
  if(!p)return {name:'',lines:[]};
  try{q=cinema.provenance(p,p.duration?p.playhead/p.duration:0)}catch{}
  const own=p.route&&p.shots?p.shots.map(s=>s.caption).filter(Boolean).join('. '):'';
  const lines=[p.caption,p.annotation,own,q?.tag].map(clean).filter(Boolean);
  const kinds=q?[['Observed',q.observed],['Derived',q.derived],['Hypothesis',q.hypothesis],['Illustration',q.illustrated]]
   .filter(([,a])=>a?.length).map(([k,a])=>k+': '+a.join('; ')+'.'):[];
  return {name:clean(p.name),lines:[...lines,...kinds],caption:[p.caption,p.annotation].map(clean).filter(Boolean).join(' '),tag:clean(q?.tag)}
 }
 const CC='gaia.explorer.captions';
 let captions=false;try{captions=localStorage.getItem(CC)==='1'}catch{}
 let box,ccSignature='';
 function captionUI(){
  const panel=$('csSound');
  if(panel&&!$('gxCcToggle')){
   const b=el('button',{type:'button',id:'gxCcToggle',className:'cs-wide',textContent:'Captions under the preview'});
   b.setAttribute('aria-pressed',String(captions));
   b.onclick=()=>{captions=!captions;b.setAttribute('aria-pressed',String(captions));b.classList.toggle('active',captions);try{localStorage.setItem(CC,captions?'1':'0')}catch{}tick()};
   b.classList.toggle('active',captions);panel.prepend(b)
  }
  const view=$('csViewport');
  if(view&&!box){box=el('div',{id:'gxCaptions',hidden:true});box.setAttribute('role','region');box.setAttribute('aria-label','Film captions');box.setAttribute('aria-live','polite');view.after(box)}
  if(!box)return;
  const on=captions&&document.body.dataset.scene==='studio';
  box.hidden=!on;if(!on){ccSignature='';return}
  const f=film(),signature=[f.name,f.caption,f.tag].join('|');
  if(signature===ccSignature)return;
  ccSignature=signature;
  box.replaceChildren(el('p',{textContent:[f.name,f.caption].filter(Boolean).join('. ')}),el('small',{textContent:f.tag||''}))
 }

 // ---- Announcements, description, skip links ------------------------------------------------------------------
 let live,about,aboutTitle,aboutList,said='',pending='',signature='';
 function build(){
  live=el('div',{className:'gx-sr',id:'gxLive'});live.setAttribute('role','status');live.setAttribute('aria-live','polite');
  aboutTitle=el('h2',{id:'gxAboutTitle'});aboutList=el('ul');
  about=el('section',{id:'gxAbout',className:'gx-sr',tabIndex:-1},aboutTitle,aboutList,el('p',{textContent:
   'The picture is a rendering. Treat surfaces, colours and sizes in it as illustration unless the text says they are measured. Unknown values stay unknown.'}));
  about.setAttribute('aria-labelledby','gxAboutTitle');
  // Research has its own main landmark and real text; there the description would only repeat it.
  if(research){about.hidden=true;document.body.append(live,about)}
  else{
   const main=el('div',{id:'gxMain'},about);main.setAttribute('role','main');document.body.append(live,main)
  }
  if(!document.querySelector('h1')&&!research)about.prepend(el('h1',{textContent:'Gaia Explorer'}));
  const skip=(text,go)=>{const a=el('a',{className:'gx-skip',href:'#',textContent:text});a.onclick=e=>{e.preventDefault();go()};return a};
  const links=research?[skip('Skip to content',()=>{const m=document.querySelector('main');m.tabIndex=-1;m.focus()})]:[
   skip('Skip to the view',()=>[$('csStage'),$('obCanvas'),$('space')].find(shown)?.focus()),
   skip('Read about this view',()=>{about.focus()})];
  // Before the deck, so they are the first two Tab stops. <base href="/"> makes "#..." links leave the page, hence buttons by script.
  // Not a <nav> element: the shells style that tag, which would give the hidden links a visible box.
  const wrap=el('div',{},...links);wrap.setAttribute('role','navigation');wrap.setAttribute('aria-label','Skip links');document.body.prepend(wrap)
 }
 function describe(){
  const s=scene(),next=s.view+(s.target?'. '+s.target:'');
  const sig=JSON.stringify(s);
  if(sig!==signature){
   signature=sig;aboutTitle.textContent='About this view: '+next;
   aboutList.replaceChildren(...s.facts.map(t=>el('li',{textContent:t})))
  }
  // Say a change only once it has held for two ticks, so a flight or a loading card is not read out step by step.
  if(next!==pending){pending=next;return}
  if(next!==said){live.textContent=said===''?'':next;said=next}
 }

 // ---- Focus follows panels opened from the keyboard -----------------------------------------------------------
 let keyboard=false,opener=null;
 addEventListener('keydown',e=>{if(e.key==='Tab'||e.key==='Enter'||e.key===' ')keyboard=true},true);
 addEventListener('pointerdown',e=>{if(e.pointerId!==9001)keyboard=false},true);
 function watchPops(){
  for(const pop of all('.pop')){
   if(pop.dataset.gxPop)continue;pop.dataset.gxPop='1';
   new MutationObserver(()=>{
    if(!keyboard)return;
    if(!pop.hidden&&!pop.contains(document.activeElement)){opener=document.activeElement;requestAnimationFrame(()=>pop.querySelector('button,input,select,a[href]')?.focus())}
    else if(pop.hidden&&(pop.contains(document.activeElement)||document.activeElement===document.body))opener?.focus?.()
   }).observe(pop,{attributes:true,attributeFilter:['hidden']})
  }
 }

 function tick(){
  if(document.hidden)return;
  names();watchPops();
  if(!research){
   steer($('space'),'Star map.');steer($('obCanvas'),'Astronomical view.');steer($('csStage'),'Film preview.');
   captionUI();
   // In Studio the map canvas sits inside the film stage: one Tab stop, not two.
   const map=$('space');if(map)map.tabIndex=map.closest('#csStage')?-1:0
  }
  describe()
 }
 build();
 const quick=$('helpMore');if(quick)quick.before(sizeControl());
 else if(research){const h=[...document.querySelectorAll('h2')].find(h=>clean(h.textContent)==='Observing setup');h?.parentElement.append(sizeControl())}
 textSize();tick();
 setInterval(tick,700);
})();
