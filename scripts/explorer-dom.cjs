// Optional integration test with linkedom 0.18.12 and @napi-rs/canvas 0.1.100.
// Simulated viewports and real canvas methods. No CSS, GPU or browser engine.
let parseHTML,createCanvas,Image;
try{({parseHTML}=require('linkedom'));({createCanvas,Image}=require('@napi-rs/canvas'))}
catch(e){console.log('SKIP explorer-dom: linkedom and @napi-rs/canvas are not installed (see README, set NODE_PATH to a temp install).');process.exit(0)}
const {readFileSync}=require('fs'),{createContext,runInContext}=require('vm'),assert=require('assert/strict');
const read=f=>readFileSync('dist/'+f,'utf8'),html=read('explorer/index.html');
const sizes=[[1366,934],[834,1112],[390,800],[844,390],[1440,880]];
async function main([w,h],spine){
 const {document,window}=parseHTML(html),el=id=>document.getElementById(id);
 Object.defineProperty(window.HTMLSelectElement.prototype,'value',{get(){return this._v||this.children[this.selectedIndex||0]?.getAttribute('value')||''},set(v){this._v=String(v)},configurable:true});
 for(const [k,v] of Object.entries({clientWidth:w,clientHeight:h,offsetWidth:w,offsetHeight:h}))Object.defineProperty(window.HTMLElement.prototype,k,{configurable:true,get(){return v}});
 const cv=window.HTMLCanvasElement.prototype;
 for(const attr of ['width','height'])Object.defineProperty(cv,attr,{get(){return this['_'+attr]||300},set(x){this['_'+attr]=x;if(this.buf)this.buf[attr]=x},configurable:true});
 cv.getContext=function(t){
  if(t!=='2d')return null;
  const width=+this.width||300,height=+this.height||150;
  if(this.buf)return this.ctx;
  this.buf=createCanvas(width,height);const c=this.ctx=this.buf.getContext('2d'),draw=c.drawImage.bind(c);
  c.drawImage=(a,...args)=>draw(a.buf||a,...args);return c
 };
 el('drawer').showModal=function(){this.open=true};el('drawer').close=function(){this.open=false};
 // Minimal session history: pushState/replaceState/back with an asynchronous popstate, as a browser delivers it.
 const popListeners=[],stack=[{state:null}];let pos=0;
 const history={get state(){return stack[pos].state},pushState(st){stack.length=pos+1;stack.push({state:st});pos++},replaceState(st){stack[pos]={state:st}},
  back(){if(pos>0){pos--;const state=stack[pos].state;setTimeout(()=>popListeners.forEach(fn=>fn({state})),0)}}};
 const keyListeners=[],noop=()=>{},store=new Map(),location=new URL('https://localhost/explorer/');
 const ctx=createContext({document,Math,console,performance,innerWidth:w,innerHeight:h,devicePixelRatio:1,location,history,navigator:{onLine:true},Image:class extends Image{set src(f){super.src=readFileSync('dist/'+f)}},URLSearchParams,URL,Blob,Response,DecompressionStream,AbortController,TextEncoder,TextDecoder,atob,btoa,setTimeout,clearTimeout,setInterval,clearInterval,queueMicrotask,requestAnimationFrame:noop,addEventListener:(name,fn,capture)=>{if(name==='keydown'&&capture===true)keyListeners.push(fn);if(name==='popstate')popListeners.push(fn)},MutationObserver:window.MutationObserver,matchMedia:()=>({matches:true}),localStorage:{setItem:(k,v)=>store.set(k,v),getItem:k=>store.get(k),removeItem:k=>store.delete(k)},fetch:async f=>new Response(readFileSync('dist/'+String(f).split('?')[0]))});
 ctx.window=ctx;ctx.self=ctx;
 const run=(s,f='test')=>runInContext(s,ctx,{filename:f,displayErrors:false});
 for(let a of document.querySelectorAll('script[src]')){const f=a.getAttribute('src').split('?')[0];run(read(f),f)}
 const go=k=>run('Explorer.go("'+k+'")'),snap=()=>run('Journeys.decode(Journeys.encode(Explorer.snapshot()))');
 const tick=()=>run('observatory.tick(performance.now())');
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 await wait(100);run('draw()');assert.equal(snap().kind,'sky');
 if(spine){
  // Task 053 (review 051 M3, M1, N6). The Research frame is a stand-in that only reports a target.
  const chip=()=>el('xTarget').parentElement.hidden?'':el('xTargetText').textContent
  const until=async(f,what)=>{for(let i=0;i<300&&!f();i++)await wait(20);assert.ok(f(),what)}
  const dialog=el('handoff');dialog.showModal=function(){this.open=true};dialog.close=function(){this.open=false}
  el('goMovie').onclick()
  const picks=[...el('handoffActions').querySelectorAll('button')]
  assert.ok(dialog.open);assert.deepEqual(picks.map(b=>b.textContent.split(' · ')[0]),['HD 189733 b','TRAPPIST-1 e','55 Cnc e'])
  assert.equal(chip(),'','asking sets no target')
  picks[1].click();await until(()=>snap().project?.documentary==='TRAPPIST-1 e','the picked planet is filmed')
  run('Desk.after(false)');assert.match(chip(),/^TRAPPIST-1 e · /)
  await go('sky');el('goMovie').onclick();assert.ok(!dialog.open,'a chosen planet needs no question')
  await until(()=>snap().kind==='studio'&&snap().project.documentary==='TRAPPIST-1 e','the chosen planet is filmed')
  await run("Explorer.go('systems',null,{host:'Kepler-16 b'})");tick();run('Desk.after(false)')
  assert.match(chip(),/^Kepler-16 b · K-type host, 247 ly$/)
  assert.match(el('obMeta').textContent,/^247\.5 ly/,'chip and Systems card use one distance')
  assert.match(el('xTarget').title,/247\.5 ly \(Gaia parallax distance, J2017\.5/)
  let shown={planet:'HAT-P-32 b',host:'HAT-P-32',chosen:false}
  const make=document.createElement.bind(document)
  document.createElement=(tag,...rest)=>{const e=make(tag,...rest);if(tag==='iframe')Object.defineProperty(e,'contentWindow',{value:{activeTarget:()=>shown,savePlan:noop,dispatchEvent:noop}});return e}
  run('Desk.research()');await wait(20)
  assert.match(chip(),/^Kepler-16 b · /,'a planner pick leaves the chip alone')
  shown={...shown,chosen:true};run('Desk.after(false)');assert.match(chip(),/^HAT-P-32 b · /,'the user\'s pick moves it')
  console.log('Film a planet, chosen-target pinning and chip distance passed');return
 }
 await go('space');for(let i=0;i<200&&run('previewStars');i++)await wait(20);assert.equal(run('previewStars'),false);run('draw()');assert.equal(snap().kind,'space');
 run("setStyle(2);year=827");
 await go('discover');await wait(30);run('draw()');assert.equal(snap().population,1);
 await go('space');assert.equal(snap().year,827);assert.equal(snap().starMode,2);
 await go('earth');tick();assert.equal(snap().kind,'earth');
 run("observatory.solar('Moon')");tick();assert.ok(el('solarInfo').textContent.includes('Moon'));
 await go('systems');tick();assert.equal(snap().host,'TRAPPIST-1');
 const dialog=el('targetInspector');dialog.showModal=function(){this.open=true};dialog.close=function(){this.open=false}
 el('sysBodies').firstElementChild.click();await el('sysDetails').onclick()
 assert.match(dialog.textContent,/Catalog planets/);assert.match(dialog.textContent,/TRAPPIST-1 b/)
 let prevented=false
 for(const fn of keyListeners)fn({key:'Escape',preventDefault(){prevented=true},stopImmediatePropagation(){}})
 assert.ok(prevented&&!dialog.open);assert.equal(snap().kind,'systems')
 el('sysBodies').children[1].click()
 el('closeOrbit').click();tick();assert.equal(snap().view,1);
 // Continuity: leaving Systems carries its host star into Earth, which replaces the earlier Moon track.
 await go('earth');tick();assert.equal(snap().pointing,'TRAPPIST-1');assert.equal(snap().track,'');
 await go('studio');const cut=snap();assert.equal(cut.kind,'studio');
 el('csSubject').value='HD 189733 b'
 // The Story handler no longer returns its promise, so poll until the documentary has loaded.
 el('csStory').onclick();for(let i=0;i<100&&snap().project.documentary!=='HD 189733 b';i++)await wait(20)
 assert.equal(snap().project.documentary,'HD 189733 b')
 run('cinema.tick(performance.now())')
 el('csAnnotation').value='A planetary shadow';el('csAnnotation').onchange()
 assert.equal(snap().project.annotation,'A planetary shadow')
 el('csTall').click();run('cinema.tick(performance.now())')
 assert.equal(run('W+"/"+H'),'720/1280')
 el('csSquare').click();run('cinema.tick(performance.now())')
 assert.equal(run('W+"/"+H'),'720/720')
 assert.ok(JSON.parse(store.get('gaia.explorer.cut.1')).square)
 const scrub=value=>{el('csSeek').value=value;el('csSeek').oninput({target:el('csSeek')})}
 scrub(7950);el('csSquare').click();scrub(1000);el('csMine').click()
 assert.equal(snap().project.playhead,.795)
 const story=snap()
 await go('sky');await run('Explorer.go("studio",'+JSON.stringify(story)+')')
 assert.equal(snap().project.annotation,'A planetary shadow')
 assert.ok(snap().project.square);assert.equal(run('W+"/"+H'),'720/720')
 el('csWide').click();assert.equal(run('W+"/"+H'),'1280/720')
 el('csSquare').click()
 assert.equal(snap().project.documentary,'HD 189733 b')
 run('cinema.tick(performance.now())')
 el('xStudio').click();el('xSave').click();assert.ok(store.has('gaia.explorer.shelf.1'),el('xStatus').textContent);
 await go('sky');await run('Explorer.go("studio",'+JSON.stringify(cut)+')');assert.equal(snap().project.keys.length,cut.project.keys.length);
 await go('sky');el('xSearch').click();await wait(20);assert.ok(el('xHits').textContent.includes('TRAPPIST-1'));
 el('xClose').click();await run('Explorer.go("space",null,{host:"TRAPPIST-1"})');run('arrive();draw()');assert.equal(snap().pivot,'TRAPPIST-1');
 await run('Explorer.go("earth",null,{locate:"TRAPPIST-1"})');tick();
 assert.equal(snap().pointing,'TRAPPIST-1');assert.equal(el('tripLaunch').hidden,false);
 await el('tripLaunch').onclick();run('arrive();draw()');
 assert.equal(snap().pivot,'TRAPPIST-1');assert.equal(el('tripVisit').hidden,false);
 await run('Explorer.go("systems",null,{host:"TRAPPIST-1"})');tick();
 assert.equal(snap().host,'TRAPPIST-1');el('xBack').click();await wait(60);
 assert.equal(snap().pivot,'TRAPPIST-1');
 el('xBack').click();await wait(60);tick();assert.equal(snap().pointing,'TRAPPIST-1')
 const planet=name=>run('Explorer.go("systems",null,{host:'+JSON.stringify(name)+'})')
 const click=k=>{el(k).click();tick()}
 const seek=n=>{el('sysSeek').value=n;el('sysSeek').oninput({target:el('sysSeek')});tick()}
 if(w===1366||w===834){
  await run("Explorer.go('systems',null,{host:'HD 189733 b',link:new URLSearchParams('system=HD+189733+b&transit=1&tess=1&cycle=2622')})")
  await wait(50);click('jumpMiddle');assert.equal(snap().visit,1)
  assert.match(el('sampleRead').textContent,/97.4314%.*residual/)
  assert.match(el('transitReadout').textContent,/TESS 2622/)
  assert.equal(el('transitReadout').hidden,false)
  assert.match(el('toVisit').href,/cycle=2622/)
  await go('studio');assert.equal(el('csSubject').value,'HD 189733 b')
 }
 await run("Explorer.go('systems',null,{host:'WASP-12 b',link:new URLSearchParams('system=WASP-12+b&transit=1')})");tick()
 assert.equal(snap().view,3);click('sysOrbit')
 assert.equal(snap().host,'WASP-12')
 await run('observatory.restore({...observatory.snapshot(),tilt:1.39,zoom:1.42})');tick()
 click('sysEye');assert.equal(snap().view,3)
 assert.ok(parseFloat(el('sightDepth').textContent)>1.37);click('limb');assert.equal(el('sightDepth').textContent,'1.37%');click('limb');click('jumpFirst');assert.ok(snap().phase<.25);click('jumpMiddle')
 await wait(30);assert.equal(el('tessBox').hidden,false);el('systemVisit').value='0';el('systemVisit').onchange();tick();assert.match(el('visitStatus').textContent,/TESS/)
 assert.match(el('obScale').textContent,/In transit/)
 assert.match(el('sampleRead').textContent,/residual|No sample/)
 el('linearU').value='.35';el('linearU').oninput();tick();assert.equal(snap().linearU,.35)
 el('planetPpm').value='180';el('planetPpm').onchange();tick();assert.equal(snap().planetPpm,180)
 el('linearU').value='.54';el('linearU').oninput()
 el('planetPpm').value='100';el('planetPpm').onchange()
 el('sysRate').value='1';click('jumpFirst');click('stepContact')
 run('for(let i=1,now=performance.now();i<120;i++){observatory.tick(now+120*i);if(document.getElementById("contactRead").textContent==="End of ingress")break}')
 assert.match(el('contactRead').textContent,/End of ingress/);click('jumpMiddle')
 const graph=el('obCanvas'),pointer={pointerId:2,clientX:w/2,clientY:h-65}
 graph.setPointerCapture=()=>{}
 graph.getBoundingClientRect=()=>({left:0,top:0})
 graph.onpointerdown(pointer);graph.onpointermove({...pointer,clientX:0});graph.onpointerup(pointer);tick()
 assert.equal(snap().phase,0)
 seek(100);assert.match(el('obScale').textContent,/Outside/)
 click('sysPlay');run('observatory.tick(performance.now()+65)');assert.ok(snap().phase>.01)
 click('sysWhole');seek(3300)
 assert.equal(snap().wide,true)
 seek(0);assert.match(el('obScale').textContent,/Secondary eclipse/)
 click('sysCross');seek(7750)
 const save=snap()
 await planet('HIP 41378 f');tick()
 assert.equal(snap().body,'HIP 41378 f')
 click('sysEye');assert.equal(el('sysRingBox').hidden,false)
 click('sysRings');assert.equal(snap().ringsOn,true)
 const ring=snap()
 click('closeOrbit');assert.equal(snap().view,1)
 await planet('Proxima Cen b');tick();click('sysEye')
 assert.equal(el('sysAssume').hidden,false);assert.equal(el('sysPlay').disabled,true)
 click('sysAssume');assert.equal(snap().assume,true);assert.match(el('obMeta').textContent,/demo/)
 await run('Explorer.go("systems",'+JSON.stringify(save)+')');tick()
 assert.equal(snap().phase,.775);assert.equal(snap().body,'WASP-12 b')
 await run('Explorer.go("systems",'+JSON.stringify(ring)+')');tick()
 assert.ok(snap().ringsOn);assert.equal(snap().view,3)
 console.log(w,h,'Orbit paths, crossing, playback, occultation, ring and state checks passed')
}
// The page's own setInterval timers keep the process alive, so exit explicitly once every size has passed.
(async()=>{for(const size of sizes)await main(size);await main(sizes[0],true);process.exit(0)})().catch(e=>{console.error(e.stack.slice(-1000));process.exit(1)})
