// Task 072: the first-visit guide. A small non-modal card that walks through the real app (sky, a planet,
// Research, Studio) on one live target. The reader sets the pace; nothing plays or advances by itself.
// It is seen once per browser (localStorage), can be replayed from Help, and places itself where it covers
// no control. Loaded before workspace.js, which offers it in place of the first-run card.
window.FirstVisit=(()=>{
 const PLANET='HD 189733 b',HOST='HD 189733';
 const SEEN='gx.guide.seen',STEP='gx.guide.step';
 const store=(area,key,value)=>{try{if(value===undefined)return area().getItem(key);value===null?area().removeItem(key):area().setItem(key,value)}catch{return null}};
 const local=()=>localStorage,tab=()=>sessionStorage;
 // Tags use the app's vocabulary: Measured, Derived, Illustration.
 const STEPS=[
  {title:'This is the Gaia sky',
   text:'Drag to look around. Pinch or scroll to zoom. Search finds a star or a planet. The next four cards show the rest in about a minute.',
   tags:[['measured','Sky maps from Gaia DR4 · ESA/Gaia/DPAC']],
   go:()=>Explorer.go('sky')},
  {title:'A real planet: '+PLANET,
   text:'It crosses its star as seen from Earth. Drag the light curve to move through the transit.',
   tags:[['measured','NASA Exoplanet Archive values; TESS data dots'],['derived','Model light curve'],['illustration','Star surface and spots']],
   more:['Planet card and spectrum',()=>TargetInspector.open(PLANET)],
   go:()=>Desk.system(PLANET,new URLSearchParams({system:PLANET,transit:'1',tess:'1'}))},
  {title:'Research: plan your own look',
   text:'Choose your site and telescope, practise a transit, or compare measured light with a model. The atmosphere spectrum shows published JWST points.',
   tags:[['derived','Predicted times and chances']],
   go:()=>Desk.target(PLANET)},
  {title:'Studio: make the film',
   text:'The same planet, ready to film. Press Play to watch, then Export to keep it.',
   tags:[['derived','Transit model'],['illustration','Star surface and colour']],
   go:()=>Desk.movie(HOST,PLANET)},
  {title:'That is Gaia Explorer',
   text:'Explore, check the evidence, then tell the story. Replay this guide from Help, the ⓘ button.',
   tags:[],go:null}
 ];
 let box,step=0,open=false,busy=false,timers=[],onSkip=null;
 const views=new Map();// history entry → step, so browser Back keeps the card and the view together.

 function build(){
  box=document.createElement('section');box.id='firstGuide';box.hidden=true;
  box.setAttribute('role','region');box.setAttribute('aria-labelledby','fgTitle');
  box.innerHTML='<div class="fg-top"><span id="fgCount"></span><button type="button" id="fgFold"></button><button type="button" id="fgClose" aria-label="Close the guide">×</button></div>'
   +'<div aria-live="polite"><h2 id="fgTitle"></h2><div id="fgBody"><p id="fgText"></p><ul id="fgTags"></ul><button type="button" id="fgMore"></button></div></div>'
   +'<div class="fg-nav"><button type="button" id="fgSkip">Skip</button><button type="button" id="fgBack">Back</button><button type="button" id="fgNext"></button></div>';
  document.body.append(box);
  const on=(id,fn)=>{box.querySelector('#'+id).onclick=fn};
  on('fgNext',()=>step===STEPS.length-1?finish(true):show(step+1));
  on('fgBack',()=>show(step-1));
  on('fgSkip',skip);on('fgClose',skip);
  on('fgFold',()=>{fold(!box.classList.contains('folded'));place(true)});
  on('fgMore',()=>STEPS[step].more?.[1]());
  box.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();skip()}});
  // A tap on the card is not a tap "elsewhere" for the panels and prompts underneath.
  box.addEventListener('pointerdown',e=>e.stopPropagation())
 }
 function fold(on){
  box.classList.toggle('folded',on);
  const b=box.querySelector('#fgFold');b.textContent=on?'Show text':'Hide text';b.setAttribute('aria-expanded',String(!on))
 }
 function paint(){
  const s=STEPS[step],$$=id=>box.querySelector('#'+id),last=step===STEPS.length-1;
  $$('fgCount').textContent='Guide · '+(step+1)+' of '+STEPS.length;
  $$('fgTitle').textContent=s.title;$$('fgText').textContent=s.text;
  $$('fgTags').replaceChildren(...s.tags.map(([kind,label])=>{
   const li=document.createElement('li'),b=document.createElement('b');li.className=kind;
   b.textContent=kind[0].toUpperCase()+kind.slice(1);li.append(b,' '+label);return li
  }));
  $$('fgMore').hidden=!s.more;$$('fgMore').textContent=s.more?.[0]||'';
  $$('fgBack').hidden=!step;$$('fgSkip').hidden=last;$$('fgSkip').textContent='Skip';
  $$('fgNext').textContent=last?'Back to the sky':step?'Next':'Show me';
  $$('fgBack').disabled=$$('fgNext').disabled=busy
 }
 async function show(n){
  if(busy||n<0||n>=STEPS.length)return;
  step=n;store(tab,STEP,String(n));busy=true;paint();place(true);
  try{await STEPS[n].go?.()}catch(e){console.warn('guide step',e)}
  busy=false;
  if(!open)return;
  if(history.state?.gx!=null)views.set(history.state.gx,n);
  paint();settle()
 }
 // Panels arrive after a view opens, so look again a few times.
 function settle(){
  timers.forEach(clearTimeout);timers=[0,400,1200,3000,6000].map(t=>setTimeout(()=>place(),t))
 }

 // ---- Placement: the card goes where it covers no control ------------------------------------------------
 const CONTROLS='button,input,select,textarea,summary,a[href],[role=slider],#obCurve,#csTimeline';
 function controls(){
  const out=[];
  const scan=(doc,dx,dy,clip)=>{
   for(const el of doc.querySelectorAll(CONTROLS)){
    if(box.contains(el)||el.tagName==='IFRAME')continue;
    const r=el.getBoundingClientRect();
    if(r.width<4||r.height<4)continue;
    // Only what a finger could reach now: not hidden, covered, inert or scrolled out of its panel.
    const hit=[[.5,.5],[.15,.3],[.85,.7]].some(([fx,fy])=>{const at=doc.elementFromPoint(r.left+r.width*fx,r.top+r.height*fy);return at&&(el===at||el.contains(at))});
    if(hit)out.push({l:r.left+dx,t:r.top+dy,r:r.right+dx,b:Math.min(r.bottom+dy,clip)})
   }
  };
  scan(document,0,0,Infinity);
  // The transit view's light curve is drawn in the scene canvas, and dragged there.
  const curve=document.querySelector('#observatory.sight-mode:not([hidden]) #obCanvas')?.getBoundingClientRect();
  if(curve&&!document.getElementById('observatory').closest('[inert]')&&!document.querySelector('#bench:not([hidden])'))
   out.push({l:curve.left,t:curve.bottom-Math.min(176,curve.height*.4),r:curve.right,b:curve.bottom});
  const frame=!document.getElementById('bench')?.hidden&&document.querySelector('#bench iframe');
  if(frame&&frame.contentDocument){const f=frame.getBoundingClientRect();scan(frame.contentDocument,f.left,f.top,f.bottom)}
  return out
 }
 const covered=(list,x,y,w,h)=>list.reduce((sum,c)=>sum+Math.max(0,Math.min(x+w,c.r+4)-Math.max(x,c.l-4))*Math.max(0,Math.min(y+h,c.b+4)-Math.max(y,c.t-4)),0);
 function spot(list,w,h){
  const vw=innerWidth,vh=innerHeight,top=(document.getElementById('deck')?.offsetHeight||66)+8;
  const xs=[14,Math.round((vw-w)/2),vw-w-14,Math.round(vw*.25-w/2),Math.round(vw*.75-w/2)].filter(x=>x>=8&&x+w<=vw-8);
  let best=null;
  // Lowest first, then left, centre, right: close to the thumb and away from the middle of the picture.
  for(let y=vh-h-14;y>=top;y-=12)for(const x of xs){
   const score=covered(list,x,y,w,h);
   if(!score)return {x,y,score};
   if(!best||score<best.score)best={x,y,score}
  }
  return best||{x:8,y:top,score:Infinity}
 }
 let folded=false;// folded by place() for want of room, not by the reader
 const undock=()=>{const b=document.getElementById('bench');if(b)b.style.bottom=''};
 function place(fresh){
  if(!open||!box.getBoundingClientRect||!document.elementFromPoint)return;
  if(folded){folded=false;fold(false)}
  // A phone's Research page is controls from top to bottom, so there the page ends above the card instead.
  const bench=document.getElementById('bench');
  if(bench&&!bench.hidden&&innerWidth<700){
   box.classList.remove('narrow');box.style.visibility='';
   const h=box.offsetHeight;bench.style.bottom=(h+16)+'px';
   box.style.left=Math.round((innerWidth-box.offsetWidth)/2)+'px';box.style.top=(innerHeight-h-8)+'px';box.dataset.placed='1';return
  }
  undock();
  box.style.visibility='hidden';
  const list=controls();
  if(fresh)box.classList.remove('narrow');
  let r=box.getBoundingClientRect();
  // Stay put while nothing is underneath, so the card does not wander as panels load.
  if(!fresh&&box.dataset.placed&&!covered(list,r.left,r.top,r.width,r.height)&&r.right<=innerWidth&&r.bottom<=innerHeight){box.style.visibility='';return}
  let at=spot(list,r.width,r.height);
  // Too wide for a phone's gap beside the zoom buttons? Narrow it first; fold the text only as a last resort.
  if(at.score){
   box.classList.add('narrow');r=box.getBoundingClientRect();
   const slim=spot(list,r.width,r.height);
   if(slim.score<at.score)at=slim;else box.classList.remove('narrow')
  }
  if(at.score&&!box.classList.contains('folded')){
   fold(true);folded=true;r=box.getBoundingClientRect();
   const small=spot(list,r.width,r.height);
   if(small.score<at.score)at=small;else{fold(false);folded=false}
  }
  box.style.left=at.x+'px';box.style.top=Math.max(8,at.y)+'px';box.dataset.placed='1';box.style.visibility=''
 }

 function start({auto=false,at=0,skipped=null}={}){
  if(!box)build();
  onSkip=skipped;open=true;busy=false;box.hidden=false;delete box.dataset.placed;box.classList.remove('narrow');fold(false);
  store(local,SEEN,'1');
  const begin=document.getElementById('begin');if(begin)begin.hidden=true;
  document.getElementById('layers')?.classList.add('closed');
  if(auto){
   // The first card describes what is already on screen: no navigation until the reader asks.
   step=at;store(tab,STEP,String(at));paint();settle()
  }else{
   step=0;show(0).then(()=>box.querySelector('#fgNext').focus())
  }
 }
 function close(){
  if(!open)return;
  open=false;timers.forEach(clearTimeout);undock();box.hidden=true;store(tab,STEP,null)
 }
 function skip(){
  const next=step===0?onSkip:null;
  close();next?.()
 }
 function finish(home){close();if(home)Explorer.go('sky')}
 // Called by workspace.js on a plain first load. Returns true when the guide takes the place of the welcome card.
 function offer(welcome){
  if(store(local,SEEN))return false;
  start({auto:true,skipped:welcome});return true
 }

 addEventListener('resize',()=>{if(open)settle()});
 addEventListener('popstate',e=>{
  const n=views.get(e.state?.gx);
  if(open&&!busy&&n!=null){step=n;store(tab,STEP,String(n));paint();settle()}
 });
 // Panels the reader opens (Controls, Edit, a tab) may need the card to move.
 addEventListener('click',e=>{if(open&&!box.contains(e.target))settle()});
 const replay=document.getElementById('replayGuide');
 if(replay)replay.onclick=()=>{document.getElementById('quick').close();start()};
 // A reload mid-guide keeps the card; the view itself is restored by workspace.js.
 const resumed=Number(store(tab,STEP)??NaN);
 if(Number.isInteger(resumed)&&resumed>=0&&resumed<STEPS.length&&globalThis.performance?.getEntriesByType?.('navigation')[0]?.type==='reload')
  setTimeout(()=>start({auto:true,at:resumed}),0);
 return {offer,start,close,get isOpen(){return open},get step(){return step}}
})();
