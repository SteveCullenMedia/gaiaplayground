// The dock belongs to the Space canvas. Keep selects and focus stable as the
// camera and orbital clock advance, including when a fly-through changes stops.
const SpaceHUD=(()=>{
 let root,controls={},last={},act,expanded=false;
 const text=(id,value)=>{if(controls[id].textContent!==value)controls[id].textContent=value};
 const attr=(id,key,value)=>controls[id].setAttribute(key,String(value));
 const number=v=>Number(v.toPrecision(3));
 const units=(v,unit)=>number(v)+' '+unit;
 function options(open){
  expanded=open;controls.options.hidden=!open;
  attr('more','aria-expanded',open)
 }
 function build(){
  root=document.createElement('div');root.id='spaceHUD';root.hidden=true;
  root.innerHTML=`
   <div class="sh-location">
    <button type="button" data-sh="exit" title="Pull back to the surrounding stars">${icon('chev')}Star field</button>
    <div class="sh-place"><b data-sh="host"></b><span data-sh="camera"></span></div>
   </div>
   <section class="sh-dock" aria-label="Planetary system">
    <div class="sh-bar">
     <select data-sh="select" aria-label="Selected planet"></select>
     <button type="button" data-sh="focus"></button>
     <button type="button" data-sh="tour"></button>
     <button type="button" data-sh="science">${icon('info')}The science</button>
     <button type="button" data-sh="play"></button>
     <select data-sh="rate" aria-label="Orbit speed"></select>
     <button type="button" data-sh="more" title="Planet information and display options" aria-label="Planet information and display options" aria-expanded="false" aria-controls="spaceHudOptions">${icon('layers')}</button>
    </div>
    <div class="sh-facts"><span data-sh="fact"></span><span data-sh="scale"></span></div>
    <div data-sh="options" id="spaceHudOptions" hidden>
     <div class="sh-title"><b data-sh="name"></b><button type="button" data-sh="close" aria-label="Close options">${icon('close')}</button></div>
     <p data-sh="details"></p>
     <p data-sh="finding"></p>
     <div class="sh-switches">
      <button type="button" data-sh="size">True size</button>
      <button type="button" data-sh="labels">Labels</button>
      <button type="button" data-sh="effects">Gas &amp; dust</button>
     </div>
     <p data-sh="motion"></p>
     <p>Orbit sizes follow the catalog or are calculated from mass and period. The shared plane, phases, surfaces and colored plumes are illustrations.</p>
    </div>
   </section>`;
  for(const node of root.querySelectorAll('[data-sh]'))controls[node.dataset.sh]=node;
  for(const n of [.1,.5,1,5,20]){
   const o=document.createElement('option');o.textContent=n+'×';o.value=String(n);controls.rate.append(o)
  }
  controls.select.onchange=()=>act('select',controls.select.value);
  controls.rate.onchange=()=>act('rate',Number(controls.rate.value));
  controls.more.onclick=()=>options(!expanded);
  controls.close.onclick=()=>{options(false);controls.more.focus()};
  for(const key of ['size','effects','labels','play','exit','tour','focus','science']){
   controls[key].onclick=()=>{
    if(expanded&&!['size','effects','labels'].includes(key))options(false);
    act(key==='focus'&&last.focused?'overview':key)
   }
  }
  document.addEventListener('pointerdown',e=>{
   if(expanded&&!root.contains(e.target))options(false)
  },true);
  document.addEventListener('keydown',e=>{
   if(expanded&&e.key==='Escape'){
    e.stopPropagation();e.preventDefault();options(false);controls.more.focus()
   }
  },true);
  ui.append(root)
 }
 function populate(model){
  controls.select.replaceChildren();
  for(const p of model.planets){
   const item=document.createElement('option');item.value=p.name;
   item.disabled=!(p.a>0);item.textContent=p.name+(item.disabled?' · no orbit':'');
   controls.select.append(item)
  }
  controls.select.disabled=model.planets.length<2;
  const total=model.planets.length,shown=model.plotted.length;
  text('host',model.star.name+'  ·  '+(shown===total?total+' planet'+(total===1?'':'s'):shown+' of '+total+' plotted'));
  controls.rate.disabled=controls.play.disabled=!model.cycle;
  controls.effects.disabled=!model.plotted.some(p=>PlanetPhysics.profile(p).mode)
 }
 function facts(p,model){
  const m=PlanetPhysics.profile(p),study=typeof Evidence!=='undefined'&&Evidence[p.name];
  const period=p.period>0?(p.periodDerived?'Est. ':'')+units(p.period<1?p.period*24:p.period,p.period<1?'h':'d')+' orbit':'Period unknown';
  const radius=p.r>0?(p.estimated?'Est. ':'')+units(p.r,'R⊕'):'Radius unknown';
  const status=m.status||m.heat||(m.ratio?number(m.ratio)+'× flux swing':'');
  text('name',p.name);
  text('fact',[period,radius,status].filter(Boolean).join('  ·  '));
  text('details',[period,radius,(p.derived?'Est. ':'')+units(p.a,'AU')+' semimajor axis',m.summary].filter(Boolean).join('  ·  '));
  text('finding',study?.short||m.note||'');
  controls.finding.hidden=!controls.finding.textContent;
  controls.select.value=p.name;
  controls.select.title=p.name+' · Select a planet';
  let speed='No orbital periods available. Markers stay fixed.';
  if(p.period>0)speed='At 1×, '+p.name+' completes one simulated orbit in 40 seconds.';
  else if(model.cycle)speed='This planet has no period and stays fixed. At 1× the fastest known orbit takes 40 seconds.';
  text('motion',speed);controls.rate.title=speed;
  attr('rate','aria-label','Orbit speed. '+speed);
  attr('science','aria-label','The science behind '+p.name)
 }
 function show(state){
  if(!root)build();
  if(root.hidden){ui.classList.add('inSystem');root.hidden=false}
  const {model,planet,days,distance,playing,rate,touring,trueSize,effects,labels,focused}=state;
  act=state.act;
  if(last.model!==model){populate(model);options(false)}
  if(last.model!==model||last.planet!==planet)facts(planet,model);
  if(last.focused!==focused){
   text('focus',focused?'Overview':'Fly closer');
   controls.focus.title=focused?'Frame the full system':'Follow the selected planet'
  }
  if(last.touring!==touring){
   text('tour',touring?'End tour':'Fly through');attr('tour','aria-pressed',!!touring)
  }
  if(last.playing!==playing){
   controls.play.innerHTML=icon(playing?'pause':'play');
   controls.play.title=playing?'Pause orbits':'Animate orbits';attr('play','aria-label',controls.play.title)
  }
  if(last.rate!==rate)controls.rate.value=String(rate);
  if(last.effects!==effects)attr('effects','aria-pressed',!!effects);
  if(last.labels!==labels)attr('labels','aria-pressed',!!labels);
  if(last.trueSize!==trueSize){
   attr('size','aria-pressed',!!trueSize);
   text('scale',(trueSize?'True size where known':'Enlarged bodies')+'  ·  Illustrative motion')
  }
  // Round the clock for readability. Camera distance is to the active pivot.
  const time=Math.floor(days*10)/10;
  if(last.time!==time||last.distance!==distance||last.focused!==focused){
   const range=distance<.001?units(distance*149597870.7,'km'):units(distance,'AU');
   text('camera',range+' to '+(focused?'planet':'star')+'  ·  Day '+time.toFixed(1))
  }
  last={model,planet,time,distance,playing,rate,touring,trueSize,effects,labels,focused}
 }
 function hide(){
  if(!root||root.hidden)return;
  options(false);root.hidden=true;ui.classList.remove('inSystem');last={};act=null
 }
 return {show,hide}
})();
