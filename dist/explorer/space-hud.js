// The dock belongs to the Space canvas. Keep selects and focus stable as the
// camera and orbital clock advance, including when a fly-through changes stops.
const SpaceHUD=(()=>{
 const eph=SpaceEphemeris;
 let root,controls={},last={},act,expanded=false;
 // The measured spin-orbit angle arrives with the planets file: redraw the star caption once.
 if(typeof HostParams!=='undefined')HostParams.onChange((kind,phase)=>{if(kind==='planets'&&phase==='applied')last.star=undefined});
 function chart(p,days){
  const c=eph.curve(p,days);if(!c)return;
  const g=controls.graph.getContext('2d'),points=c.points;
  const x=t=>12+616*t,y=f=>10+82*(1-f)/Math.max(1e-10,c.depth);
  g.clearRect(0,0,640,112);
  g.beginPath();g.moveTo(12,10);g.lineTo(628,10);g.strokeStyle='#57748b';g.lineWidth=1.8;g.stroke();
  g.beginPath();
  points.forEach((f,i)=>g.lineTo(x(i/(points.length-1)),y(f)));
  g.strokeStyle='#92f5d7';g.lineWidth=3.2;g.stroke();
  if(c.cursor!=null){
   const t=x(c.cursor);
   g.beginPath();g.moveTo(t,0);g.lineTo(t,110);g.strokeStyle='#ffcc7f';g.stroke();
   g.fillStyle='#ffdd99';g.beginPath();g.arc(t,y(c.flux),7,0,2*Math.PI);g.fill();
   controls.scrub.value=Math.round(c.cursor*10000)
  }
  const offset=Math.round(c.offset*1440);
  text('loss',((1-c.flux)*100).toFixed(c.depth<.001?4:2)+'% blocked');
  text('clock',(offset>0?'+':'')+offset+' min from center');
  text('window',units(24*c.span,'h')+' window');
  text('error',c.minutesError!=null?'Timing fit uncertainty ≈ '+units(c.minutesError,'min')+'. Excludes timing variations.':'')
 }
 const text=(id,value)=>{if(controls[id].textContent!==value)controls[id].textContent=value};
 const attr=(id,key,value)=>controls[id].setAttribute(key,String(value));
 const number=v=>Number(v.toPrecision(3));
 const units=(v,unit)=>number(v)+' '+unit;
 // Sourced "Measured values" (HostParams, NASA Exoplanet Archive and Gaia DR3)
 // for the selected star and planet. Built when the options open and rebuilt
 // only when the selection changes; the data files load on first selection.
 let shown={};
 function measured(){
  if(!current.model)return;
  if(current.model.sol){shown={};controls.measured.replaceChildren(SolSpace.panel(current.star?current.model.star:current.planet,current.days));return}
  if(typeof HostParams==='undefined')return;
  const star=current.model.star.name,planet=current.planet?.name;
  if(shown.star===star&&shown.planet===planet)return;
  shown={star,planet};
  const kind=StellarClass.of(current.model.star);
  controls.measured.replaceChildren(HostParams.panel(star,{planet,caption:kind.caption,captionRef:{label:kind.source.label,url:kind.source.url}}))
 }
 let current={},told=0;
 const now=()=>typeof performance!=='undefined'?performance.now():Date.now();
 function options(open){
  expanded=open;controls.options.hidden=!open;
  attr('more','aria-expanded',open);
  if(open)measured()
 }
 function build(){
  root=document.createElement('div');root.id='spaceHUD';root.hidden=true;
  root.innerHTML=`
   <div class="sh-location">
    <button type="button" data-sh="exit" title="Pull back to the surrounding stars">${icon('chev')}Star field</button>
    <button data-sh="film" type="button" title="Record a shot for Studio" aria-label="Space camera roll"></button><div class="sh-place"><b data-sh="host"></b><span data-sh="camera"></span></div>
   </div>
   <div class="sh-nav">
    <button type="button" data-sh="star" title="Fly to the host star">Star</button>
    <button type="button" data-sh="earth" title="Align the orbits to our line of sight">From Earth</button>
    <button type="button" data-sh="transit" title="Watch the transit and modeled light curve">Transit</button>
    <button type="button" data-sh="free" title="Steer and move independently">Free flight</button>
   </div>
   <div data-sh="pilot" hidden>
    <button type="button" data-sh="ahead">Ahead</button>
    <button type="button" data-sh="reverse">Back</button>
   </div>
   <section class="sh-dock"  aria-label="Planetary system">
    <div data-sh="light" hidden>
     <div><strong>Model light curve</strong><span data-sh="loss"></span></div>
     <canvas data-sh="graph" width="640" height="112" aria-label="Relative starlight across the selected transit"></canvas>
     <input data-sh="scrub" type="range" min="0" max="10000" aria-label="Position along transit">
     <div><span data-sh="clock"></span><span data-sh="window"></span></div>
    </div>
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
     <div data-sh="measured"></div>
     <p data-sh="finding"></p>
     <div class="sh-switches">
      <button type="button" data-sh="size">True size</button>
      <button type="button" data-sh="labels">Labels</button>
      <button type="button" data-sh="effects">Gas &amp; dust</button>
     </div>
     <div data-sh="scenario" hidden>
      <button data-sh="rings" type="button">Hypothetical rings</button>
      <p>Alternative smaller body with rings. <a data-sh="study" rel="noopener" target="_blank"></a></p>
     </div>
     <p data-sh="geometry"></p><p data-sh="error"></p>
     <div data-sh="dated" hidden>
      <label><span data-sh="calendar">Model date · BJD (TDB)</span><input type="datetime-local" data-sh="date" min="1000-01-01T00:00" max="2999-12-31T23:59"></label>
      <div class="sh-switches"><button type="button" data-sh="apply">Set date</button><button type="button" data-sh="now">Today</button></div>
      <p data-sh="caveat">Linear projection. Timing can drift, especially in interacting systems. Use Research to plan observations.</p>
     </div>
     <p data-sh="motion"></p>
     <p data-sh="assumed">Unknown sky orientation is assumed. Surfaces, starspots, flares and colored plumes are illustrative. Stellar activity runs on an accelerated visual clock and does not alter the transit model.</p>
     <a data-sh="ref" href="https://science.nasa.gov/image-article/apod-2024-june-15-prominences-and-filaments-on-the-active-sun/" rel="noopener" target="_blank">Solar prominences · NASA</a>
    </div>
   </section>`;
  for(const node of root.querySelectorAll('[data-sh]'))controls[node.dataset.sh]=node;
  for(const n of [.1,.5,1,5,20]){
   const o=document.createElement('option');o.textContent=n+'×';o.value=String(n);controls.rate.append(o)
  }
  controls.select.onchange=()=>act('select',controls.select.value);
  controls.rate.onchange=()=>act('rate',Number(controls.rate.value));
  controls.more.onclick=()=>options(!expanded);
  controls.scrub.oninput=()=>act('scrub',Number(controls.scrub.value)/10000);
  controls.apply.onclick=()=>{if(controls.date.value){act('date',controls.date.value);options(false)}};
  controls.now.onclick=()=>{act('date','today');options(false)};
  for(const key of ['ahead','reverse']){
   const b=controls[key];
   b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);act('thrust',key==='ahead'?1:-1)};
   b.onlostpointercapture=b.onpointerup=b.onpointercancel=()=>act?.('thrust',0);
   b.onkeydown=e=>{if(e.key===' '||e.key==='Enter')act('thrust',key==='ahead'?1:-1)};
   b.onkeyup=b.onblur=()=>act?.('thrust',0)
  }
  controls.film.onclick=()=>current.model?.sol?SolSpace.openFilm(current.planet.name):FlightDirector.menu();
  controls.close.onclick=()=>{options(false);controls.more.focus()};
  for(const key of ['size','effects','labels','play','exit','tour','focus','science','transit','star','free','earth','rings']){
   controls[key].onclick=()=>{
    if(expanded&&!['size','effects','labels','rings'].includes(key))options(false);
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
  // Sol (task 039): real scale is exact, dates are UTC, and nothing about the system is assumed.
  const sol=!!model.sol;
  text('size',sol?'Real scale':'True size');text('calendar',sol?'Date · UTC':'Model date · BJD (TDB)');
  if(!sol)text('caveat','Linear projection. Timing can drift, especially in interacting systems. Use Research to plan observations.');
  controls.assumed.hidden=controls.ref.hidden=sol;controls.earth.hidden=sol;
  controls.effects.hidden=sol;
  if(sol){
   text('host','Solar System  ·  8 planets and Pluto');text('transit','Transit from afar');text('star','Sun');
   controls.rate.disabled=controls.star.disabled=false;return
  }
  text('transit','Transit');text('star','Star');
  // First host selection: start the hosts file; StellarClass uses it once it
  // has loaded and an idle frame has passed.
  if(typeof HostParams!=='undefined')HostParams.want(model.star.name);
  const total=model.planets.length,shown=model.plotted.length;
  text('host',model.star.name+'  ·  '+(shown===total?total+' planet'+(total===1?'':'s'):shown+' of '+total+' plotted'));
  controls.rate.disabled=!model.cycle;
  controls.star.disabled=!model.star.radius;
  // The link belongs to the host's own class (StellarClass source table).
  const source=StellarClass.of(model.star).source;
  controls.ref.href=source.url;
  text('ref',source.label)
  controls.effects.disabled=!model.plotted.some(p=>PlanetPhysics.profile(p).mode)
 }
 function facts(p,model){
  if(model.sol){
   controls.dated.hidden=false;controls.scenario.hidden=controls.finding.hidden=true;controls.transit.disabled=!!p.moon;
   controls.transit.title=p.moon?'The crossing view is for planets':'Watch this planet cross the Sun as a distant star in its orbital plane would see it';
   text('caveat',SolSpace.info(p).source+' For this date.');
   // A followed moon is listed while it is the target; the other entries are the planets.
   let extra=Array.from(controls.select.options||[]).find(o=>o.dataset.moon);
   if(extra&&extra.value!==p.name){extra.remove();extra=null}
   if(p.moon&&!extra){extra=document.createElement('option');extra.value=extra.textContent=p.name;extra.dataset.moon='1';controls.select.append(extra)}
   text('name',p.name);text('details','');text('geometry','');controls.select.value=p.name;controls.select.title=p.name+' · Select a planet';
   attr('science','aria-label','Facts, sources and credits for '+p.name);return
  }
  const m=PlanetPhysics.profile(p),study=typeof Evidence!=='undefined'&&Evidence[p.name];
  const info=eph.info(p),periodDays=info.period||p.period,ring=Sight.ringFor(p);
  controls.dated.hidden=info.epoch==null;
  controls.scenario.hidden=!ring;
  if(ring){controls.study.href=ring.url;text('study',(ring.demo?'Illustrative · ':'Proposed · ')+ring.author)}
  controls.transit.disabled=!info.transit;
  controls.transit.title=info.transit?'Watch the modeled light curve':'Transit geometry unavailable';
  controls.earth.disabled=info.inclination==null;
  controls.earth.title=info.inclination==null?'No measured inclination':'Align system to our line of sight';
  text('geometry',[(info.inclination==null?'Assumed inclination':units(info.inclination,'°')+' inclination'),info.omega==null?'':units(info.omega,'°')+' periapsis',info.source,info.note].filter(Boolean).join(' · '));
  const period=periodDays>0?(p.periodDerived?'Est. ':'')+units(periodDays<1?periodDays*24:periodDays,periodDays<1?'h':'d')+' orbit':'Period unknown';
  const radius=p.r>0?(p.estimated?'Est. ':'')+units(p.r,'R⊕'):'Radius unknown';
  const status=m.status||m.heat||(m.ratio?number(m.ratio)+'× flux swing':'');
  text('name',p.name);
  text('fact',[period,radius,status].filter(Boolean).join('  ·  '));
  text('details',[period,radius,(p.derived?'Est. ':'')+units(p.a,'AU')+' semimajor axis',m.summary].filter(Boolean).join('  ·  '));
  text('finding',study?.short||m.note||'');
  controls.finding.hidden=!controls.finding.textContent;
  controls.select.value=p.name;
  controls.select.title=p.name+' · Select a planet';
  if(typeof HostParams!=='undefined')HostParams.want(null,p.name);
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
  // The Solar System opens on today's date and holds it. A restored or played
  // view has moved off today, or is a transit, and keeps what it was doing.
  if(last.model!==state.model&&state.model.sol&&state.playing&&!state.earth&&
     Math.abs(state.days-SpaceEphemeris.today(Sol.host))<1){state.act('play');state={...state,playing:false}}
  const {model,planet,days,distance,playing,rate,touring,trueSize,effects,labels,focused,star,earth,aligned,free,rings}=state;
  act=state.act;
  if(typeof FlightDirector!=='undefined'){
   const recording=FlightDirector.recording;
   if(recording)text('film','Stop · '+Math.max(0,FlightDirector.elapsed)+'s');
   else if(controls.film.dataset.mode!=='idle')controls.film.innerHTML=icon('film')+'Film';
   controls.film.dataset.mode=recording?'active':'idle';
   attr('film','aria-label',recording?'Stop recording':'Space camera roll')
  }
  current={model,planet,star,days};
  if(last.model!==model){populate(model);options(false)}
  const change=last.model!==model||last.planet!==planet||last.star!==star||last.earth!==earth||last.rings!==rings||last.aligned!==aligned||last.free!==free||last.trueSize!==trueSize;
  const info=eph.info(planet);
  if(change){
   facts(planet,model);text('error','');if(expanded)measured();
   for(const [key,value] of Object.entries({star,earth:aligned,free,transit:earth,rings}))attr(key,'aria-pressed',!!value);
   controls.light.hidden=!earth;controls.pilot.hidden=!free;
   controls.free.disabled=earth;
   controls.scenario.hidden=earth||star||!Sight.ringFor(planet);
   controls.size.disabled=earth||star;controls.labels.disabled=controls.effects.disabled=earth||star;
   controls.effects.disabled||=!model.plotted.some(p=>PlanetPhysics.profile(p).mode);
   if(star){
    const b=model.star;
    const kind=StellarClass.of(b);
    text('fact',[b.name,kind.regime==='pulsar'?'pulsar':kind.temp?Math.round(kind.temp)+' K':'temperature unknown',b.rs?units(b.rs,'R☉'):''].filter(Boolean).join('  ·  '));
    // GPU path only: what the star-class renderer draws and from what.
    const gpu=typeof StarGL!=='undefined'&&StarGL.active()&&StarGL.caption(b);
    const spin=typeof Tours!=='undefined'&&kind.regime!=='unknown'&&kind.regime!=='pulsar'&&!kind.compact?' · '+Tours.spinNote(b,model).text:'';
    text('scale',(gpu?kind.caption+' · '+gpu.replace(/^GPU · /,''):kind.caption)+spin)
   }else if(earth){
    text('fact',planet.name+' · Transit from Earth');text('scale','Modeled disk ratio · quiet-star flux');
    text('motion','At 1× the transit window takes 20 seconds. Drag the slider to inspect a moment. Only the selected planet contributes to the dip.');
    attr('rate','aria-label','Transit speed');controls.rate.title='1× plays one transit window in 20 seconds'
   }else{
    const label=rings?'Hypothetical rings':free?'Drag to steer · Hold to fly':aligned?'Earth sightline':trueSize?'True size where known':'Enlarged bodies';
    text('scale',label+' · '+(info.epoch==null?'Illustrative phase':'Projected phase'))
   }
   if(rings&&!model.sol)text('fact',planet.name+' · Ring scenario · '+units(Sight.ringFor(planet).radius,'R⊕')+' body')
  }
  if(model.sol&&(change||!playing||last.focused!==focused||now()-told>400)){
   told=now();const line=SolSpace.hud(state);text('fact',line.fact);text('scale',line.scale);text('motion',line.motion);controls.rate.title=line.motion;attr('rate','aria-label','Time speed. '+line.motion)
  }
  if(earth)chart(planet,days);
  if(!expanded&&info.epoch!=null&&controls.date.value!==eph.date(days))controls.date.value=eph.date(days);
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
  const range=distance<.001?units(distance*149597870.7,'km'):units(distance,'AU');
  const clock=info.epoch==null?'Illustrative phase':eph.date(days).replace('T',' ')+(model.sol?' UTC':' BJD');
  text('camera',earth?clock:range+' to '+(focused?planet.moon?'moon':'planet':model.sol?'Sun':'star')+(star?' · Simulated':(' · '+clock)));
  last={model,planet,distance,playing,rate,touring,trueSize,effects,labels,focused,star,earth,aligned,free,rings}
 }
 function hide(){
  if(!root||root.hidden)return;
  options(false);root.hidden=true;ui.classList.remove('inSystem');last={};act=null
 }
 // SpaceFlight calls open() for 'The science' in Sol.
 function open(){
  if(!root)return;
  if(current.model?.sol&&typeof TargetInspector!=='undefined'){options(false);return TargetInspector.open(current.star?current.model.star.name:current.planet.name)}
  options(true)
 }
 return {show,hide,open}
})();
