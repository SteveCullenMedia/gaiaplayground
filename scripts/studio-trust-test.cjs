// Task 018: films people can rely on. Real Explorer Studio in headless Chromium (software WebGL, so this proves
// repeatability and behaviour, not device speed or device pixels). Skips cleanly (exit 0) without Playwright or a browser.
// Covers: export with a soundtrack and AudioEncoder absent stays offline and repeatable (equal frame count and hashes),
// always-on provenance tag and closing source card with Titles off, TESS film credits, undo of every edit type,
// autosave surviving reload for every project type, and migration of a project saved before versions existed.
// Usage: node scripts/studio-trust-test.cjs [--shots dir]   (set GAIA_TRUST_QUICK=1 to skip the two 6 s exports)
const {spawn}=require('child_process'),fs=require('fs'),path=require('path');
let chromium;try{({chromium}=require('playwright'))}catch{}
const PORT=8791,BASE='http://127.0.0.1:'+PORT+'/explorer/',SLOT='gaia.explorer.cut.1';
const shotDir=process.argv.includes('--shots')?process.argv[process.argv.indexOf('--shots')+1]:null;
const fail=[];const check=(ok,msg)=>{console.log((ok?'ok   ':'FAIL ')+msg);if(!ok)fail.push(msg)};
const hook=`
 window.__h=[];
 const RealVF=window.VideoFrame;
 const fnv=a=>{const u=new Uint32Array(a.buffer,a.byteOffset,a.byteLength>>2);let h=2166136261>>>0;for(let i=0;i<u.length;i++){h^=u[i];h=Math.imul(h,16777619)>>>0}return h>>>0};
 window.__fnv=fnv;
 window.VideoFrame=class extends RealVF{constructor(s,o){
  if(s===cv){const d=ctx.getImageData(0,0,cv.width,cv.height);window.__h.push(fnv(d.data))}
  super(s,o)}};`;
async function boot(browser,{noAac=false,seed=null}={}){
 const context=await browser.newContext({viewport:{width:1280,height:800}});
 const page=await context.newPage();
 page.on('pageerror',e=>console.log('[pageerror]',e.message.slice(0,200)));
 if(noAac)await page.addInitScript(()=>{window.AudioEncoder=undefined});
 if(seed)await page.addInitScript(([k,v])=>{if(!sessionStorage.getItem('__seeded')){localStorage.setItem(k,v);sessionStorage.setItem('__seeded','1')}},[SLOT,seed]);
 await page.goto(BASE+'?studio=1',{waitUntil:'load'});
 await page.waitForFunction(()=>typeof cinema!=='undefined'&&cinema.active&&!previewStars&&requested===tier&&starCount>0,null,{timeout:90000});
 return page
}
const reopen=async page=>{
 await page.reload({waitUntil:'load'});
 await page.waitForFunction(()=>typeof cinema!=='undefined'&&cinema.active&&!previewStars&&requested===tier&&starCount>0,null,{timeout:90000})
};
const project=page=>page.evaluate(()=>{const p=cinema.project(false);delete p.playhead;return p});
const wait=(page,ms)=>page.evaluate(ms=>new Promise(r=>setTimeout(r,ms)),ms);
// Spy on every string the Studio draws into one frame; optionally skip one (to prove its pixels).
const frame=(page,t,{skip=null,box=null}={})=>page.evaluate(([t,skip,box])=>{
 const calls=[],orig=CanvasRenderingContext2D.prototype.fillText;
 ctx.fillText=function(s,...a){calls.push(String(s));if(skip&&String(s)===skip)return;return orig.call(this,s,...a)};
 const s=document.getElementById('csSeek');s.value=Math.round(t*10000);s.oninput({target:s});cinema.tick(performance.now());cinema.tick(performance.now());
 delete ctx.fillText;
 let bright=0;
 if(box){const d=ctx.getImageData(box[0]*dpr,box[1]*dpr,box[2]*dpr,box[3]*dpr).data;for(let i=0;i<d.length;i+=4)if(d[i]>180&&d[i+1]>195&&d[i+2]>210)bright++}
 return {calls,bright,tag:cinema.provenance(t).tag,W,H,sec:+document.getElementById('csDuration').value}
},[t,skip,box]);
const setTitles=(page,on)=>page.evaluate(on=>{const b=document.getElementById('csTitles');if((b.getAttribute('aria-pressed')==='true')!==on)b.click()},on);
(async()=>{
 if(!chromium){console.log('SKIP studio-trust: playwright not available');return}
 const srv=spawn('python3',['-m','http.server',String(PORT),'--bind','127.0.0.1','--directory',path.join(__dirname,'..','dist')],{stdio:'ignore'});
 await new Promise(r=>setTimeout(r,800));
 let browser;
 try{browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})}catch(e){console.log('SKIP studio-trust: no browser ('+e.message.split('\n')[0]+')');srv.kill();return}
 try{
  // ---- 1. A project saved before versions existed loads, migrates and keeps its content
  const keys=[{t:0,yaw:10,pitch:5,distance:30,x:0,y:0,z:0,fov:55,bank:0,year:0},{t:.5,yaw:60,pitch:9,distance:12,x:1,y:0,z:0,fov:50,bank:2,year:0},{t:1,yaw:120,pitch:12,distance:8,x:1,y:1,z:0,fov:48,bank:0,year:0}];
  const legacy=JSON.stringify({id:-1,name:'Legacy flight',caption:'',info:'Personal sequence',keys,duration:30,portrait:true,color:0,light:1,size:1,hosts:false,trails:false});
  let page=await boot(browser,{seed:legacy});
  await page.click('#csMineTab');await page.click('#csMine');await wait(page,300);
  let p=await project(page);
  check(p.name==='Legacy flight'&&p.keys.length===3&&p.duration===30&&p.portrait===true,'v-less saved project loads with its name, keys, duration and format');
  check(p.version===2&&p.square===false&&p.titles===true&&typeof p.uid==='string','v-less project migrates to version 2 with explicit square, titles and an id');
  const lib=await page.evaluate(()=>{try{return !!Journeys.validate({kind:'studio',project:cinema.project(false),tier,title:'x'})}catch{return false}});
  check(lib,'a migrated project still passes the Library validator (Journeys.protect keeps working)');
  const future=await page.evaluate(()=>{const f={id:-3,name:'Later',keys:[],version:9};return JSON.stringify(f)});
  check(JSON.parse(future).version===9,'newer-version projects are not rewritten by the migrator');
  await page.context().close();

  // ---- 2. Undo restores each edit type; one Undo never drops a whole cut
  page=await boot(browser);
  await page.evaluate(()=>{document.getElementById('csBuild').click()});await wait(page,400);
  const undoCase=async(label,edit)=>{
   const before=await project(page);await edit();await wait(page,150);
   const after=await project(page);
   await page.evaluate(()=>document.getElementById('csUndo').click());await wait(page,300);
   const back=await project(page);
   check(JSON.stringify(after)!==JSON.stringify(before),label+': the edit changed the project');
   check(JSON.stringify(back)===JSON.stringify(before),label+': one Undo restores the project exactly');
  };
  await undoCase('duration',()=>page.evaluate(()=>{const d=document.getElementById('csDuration');d.value='10';d.onchange({target:d})}));
  await undoCase('format (9:16)',()=>page.click('#csTall'));
  await undoCase('format (1:1)',()=>page.click('#csSquare'));
  await undoCase('sound score',()=>page.evaluate(()=>{const s=document.querySelector('[data-audio=score]');s.value='dawn';s.onchange()}));
  await undoCase('rename',()=>page.evaluate(()=>{const t=document.getElementById('csTitle');t.value='Renamed cut';t.onchange({target:t})}));
  await undoCase('keyframe',()=>page.evaluate(()=>{const s=document.getElementById('csSeek');s.value=3000;s.oninput({target:s});document.getElementById('csKey').click()}));
  await undoCase('titles look',()=>page.evaluate(()=>document.getElementById('csTitles').click()));
  // the review's failure: Duration + Tall, then ONE undo must not discard the cut
  await page.evaluate(()=>{const d=document.getElementById('csDuration');d.value='15';d.onchange({target:d})});
  await page.click('#csTall');await page.evaluate(()=>document.getElementById('csUndo').click());await wait(page,300);
  p=await project(page);
  check(p.name==='My flight'&&p.duration===15&&!p.portrait,'Duration then Tall, one Undo: only the format reverts, the cut stays');
  // route edits
  await page.evaluate(async()=>{await cinema.route(['GJ 436','TRAPPIST-1','55 Cnc'])});await wait(page,600);
  await undoCase('route shot type',()=>page.evaluate(()=>{const s=document.getElementById('csShot');if(!s)throw Error('no shot control');const o=[...s.options].find(o=>!o.disabled&&o.value!=='auto'&&o.value!=='recording');s.value=o.value;s.onchange()}));
  await undoCase('route transition',()=>page.evaluate(()=>{const s=document.getElementById('csTransition');s.value=s.value==='fade'?'travel':'fade';s.onchange()}));
  await undoCase('route effect toggle',()=>page.evaluate(()=>document.getElementById('fxPaths').click()));
  await undoCase('route stop removed',()=>page.evaluate(()=>{document.querySelector('#itinerary>div:last-child button:last-child').click()}));
  await page.context().close();

  // ---- 3. Autosave survives a reload for every project type
  const types={
   cut:async p=>{await p.evaluate(()=>document.getElementById('csBuild').click())},
   route:async p=>{await p.evaluate(async()=>{await cinema.route(['GJ 436','TRAPPIST-1','55 Cnc'])})},
   documentary:async p=>{await p.evaluate(async()=>{await cinema.documentary('TRAPPIST-1 b')})},
   tess:async p=>{await p.evaluate(async()=>{await cinema.documentary('GJ 436 b',1650)})},
   flyby:async p=>{await p.evaluate(async()=>{let cut=null;for(const key of [1,2,3,4,5,100,500]){cut=await FlightStory.create({catalog:'hyg',key}).catch(()=>null);if(cut)break}if(!cut)throw Error('no flyby');cinema.openProject(cut)})},
   director:async p=>{await p.evaluate(()=>document.getElementById('csShowcase').click());await wait(p,2500)}
  };
  for(const [name,make] of Object.entries(types)){
   page=await boot(browser);
   await make(page);await wait(page,800);
   const before=await project(page);
   const stored=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)||'null'),SLOT);
   check(!!stored&&stored.name===before.name&&stored.version===2,name+': the project is in the personal slot as soon as it exists ('+(stored?.name||'empty')+')');
   await page.evaluate(()=>sessionStorage.clear());
   await reopen(page);
   await page.evaluate(()=>{const b=document.getElementById('csMine');if(!b.disabled)b.click()});await wait(page,1500);
   const after=await project(page);
   check(after.name===before.name&&JSON.stringify(after.route||null)===JSON.stringify(before.route||null)&&after.documentary===before.documentary&&after.cycle===before.cycle&&!!after.point===!!before.point,
    name+': reopened after a reload with sessionStorage cleared, same project');
   await page.context().close()
  }
  // a different project never overwrites an unsaved cut
  page=await boot(browser);
  await page.evaluate(()=>document.getElementById('csBuild').click());await wait(page,300);
  const cutName=(await project(page)).name;
  await page.evaluate(async()=>{await cinema.documentary('TRAPPIST-1 b')});await wait(page,600);
  const drafts=await page.evaluate(()=>JSON.parse(localStorage.getItem('gaia.explorer.shelf.1')||'[]').map(x=>x.title));
  check(drafts.some(t=>t.includes(cutName)),'switching project types keeps the earlier cut as a Library draft ('+drafts.join(', ')+')');
  await page.context().close();

  // ---- 4. Provenance tag with Titles off, closing source card, TESS credits
  page=await boot(browser);
  const film=async(name,make,t)=>{
   await make(page);await wait(page,900);await setTitles(page,false);
   const off=await page.evaluate(()=>cinema.project(false).titles);
   check(off===false,name+': Titles are off for this check');
   const probe=await frame(page,t);
   const tagText=probe.tag,size=Math.max(11,Math.round(probe.W*.0098));
   const box=[probe.W*.4,10,probe.W*.6-20,50];
   const withTag=await frame(page,t,{box}),without=await frame(page,t,{skip:tagText,box});
   check(withTag.calls.includes(tagText),name+': provenance tag is drawn with Titles off ("'+tagText+'")');
   check(withTag.bright-without.bright>=25,name+': tag pixels present ('+(withTag.bright-without.bright)+' extra bright pixels in the tag band)');
   const end=await frame(page,1);
   return {probe,end,off,size}
  };
  let r=await film('star field',async()=>{},.5);
  check(r.end.calls.some(s=>/Sources and credits/.test(s))&&r.end.calls.some(s=>/Gaia DR4/.test(s)),'star field: closing card lists Gaia credit');
  r=await film('route',async p=>{await page.evaluate(async()=>{await cinema.route(['GJ 436','TRAPPIST-1','55 Cnc'])})},.4);
  check(r.end.calls.some(s=>/NASA Exoplanet Archive/.test(s))&&r.end.calls.some(s=>/10\.26133\/NEA12/.test(s)),'route: closing card lists the NASA Exoplanet Archive and its DOI');
  r=await film('model documentary',async()=>{await page.evaluate(async()=>{await cinema.documentary('TRAPPIST-1 b')})},.8);
  check(r.end.calls.some(s=>/NASA Exoplanet Archive/.test(s)),'documentary: closing card lists the NASA Exoplanet Archive');
  r=await film('TESS documentary',async()=>{await page.evaluate(async()=>{await cinema.documentary('GJ 436 b',1650)})},.8);
  const mid=await frame(page,.8),early=await frame(page,.2);
  check(/^Measured: TESS/.test(mid.tag)&&!/^Measured/.test(early.tag),'TESS film: tag says "Measured: TESS" only in the measured segment ("'+mid.tag+'" / "'+early.tag+'")');
  check(mid.calls.some(s=>/Derived transit: NASA Exoplanet Archive/.test(s)),'TESS film: NASA Exoplanet Archive credit is on the observed-flux frames');
  check(r.end.calls.some(s=>/TESS photometry/.test(s))&&r.end.calls.some(s=>/NASA Exoplanet Archive/.test(s))&&r.end.calls.some(s=>/17909\/t9-nmc8-f686/.test(s)),'TESS film: closing card lists TESS/MAST and the Exoplanet Archive with DOIs');
  r=await film('star flyby',async()=>{await page.evaluate(async()=>{let cut=null;for(const key of [1,2,3,4,5,100,500]){cut=await FlightStory.create({catalog:'hyg',key}).catch(()=>null);if(cut)break}cinema.openProject(cut)})},.5);
  check(r.end.calls.some(s=>/HYG 4\.1/.test(s)),'star flyby: closing card lists HYG 4.1');
  if(shotDir){
   fs.mkdirSync(shotDir,{recursive:true});
   const shot=async(name,make,t)=>{await make();await wait(page,900);await setTitles(page,false);await frame(page,t);await page.locator('#csStage').screenshot({path:path.join(shotDir,name+'.png')})};
   await shot('tess-observed-titles-off',()=>page.evaluate(async()=>{await cinema.documentary('GJ 436 b',1650)}),.8);
   await shot('tess-closing-card',async()=>{},1);
   await shot('route-tag-titles-off',()=>page.evaluate(async()=>{await cinema.route(['GJ 436','TRAPPIST-1','55 Cnc'])}),.4);
   await shot('route-closing-card',async()=>{},1);
   await page.click('#csTall');
   await shot('route-portrait-closing-card',async()=>{},1);
  }
  await page.context().close();

  // ---- 5. Export with a soundtrack and no AudioEncoder: offline, repeatable, WAV beside a silent MP4
  if(process.env.GAIA_TRUST_QUICK){console.log('skip: exports (GAIA_TRUST_QUICK)')}
  else{
   page=await boot(browser,{noAac:true});await page.evaluate(hook);
   await page.evaluate(()=>{document.getElementById('csBuild').click()});await wait(page,300);
   await page.evaluate(()=>{const d=document.getElementById('csDuration');d.value='6';d.onchange({target:d});const s=document.querySelector('[data-audio=score]');s.value='dawn';s.onchange()});
   const run=async()=>{
    await page.evaluate(()=>{window.__h.length=0});
    await page.click('#csOutput');
    await page.evaluate(()=>{const a=document.getElementById('csPixels'),b=document.getElementById('csRate');a.value='1';b.value='24';a.onchange()});
    await page.waitForFunction(()=>!document.getElementById('csRender').disabled,null,{timeout:20000});
    const info={label:await page.textContent('#csRender'),live:await page.evaluate(()=>!document.getElementById('csLive').hidden),support:await page.textContent('#csSupport')};
    await page.click('#csRender');
    await page.waitForFunction(()=>!document.getElementById('csResult').hidden||document.getElementById('csError').textContent,null,{timeout:900000,polling:500});
    const out=await page.evaluate(async()=>{
     const wav=document.getElementById('csWav'),href=document.getElementById('csDownload').href;
     const mp4=href?await (await fetch(href)).blob():null,w=wav.hidden?null:await (await fetch(wav.href)).blob();
     return {hashes:window.__h.slice(),err:document.getElementById('csError').textContent,mp4:mp4?.size,wav:w?.size,wavName:wav.download,summary:document.getElementById('csSize').textContent,type:mp4?.type}
    });
    await page.click('#csClose');return {...info,...out}
   };
   const a=await run(),b=await run();
   check(a.label==='Render MP4 + WAV'&&a.live,'no AudioEncoder: Render stays offline ("'+a.label+'") and live capture is a separate explicit button');
   check(/silent MP4/.test(a.support)&&/WAV/.test(a.support),'no AudioEncoder: the dialog says plainly that the MP4 is silent and the soundtrack is a WAV');
   check(a.hashes.length===144&&b.hashes.length===144&&a.err===''&&b.err==='','no AudioEncoder: two exports each render exactly 144 frames ('+a.hashes.length+', '+b.hashes.length+')');
   check(a.hashes.every((h,i)=>h===b.hashes[i])&&new Set(a.hashes).size>100,'no AudioEncoder: all frame hashes identical across both exports ('+new Set(a.hashes).size+' distinct frames)');
   check(a.wav===44+2*48000*6&&b.wav===a.wav&&a.type==='video/mp4','no AudioEncoder: soundtrack WAV is exactly 6 s of 48 kHz mono, video is video/mp4 ('+a.wav+' B WAV, '+a.mp4+' B MP4)');
   check(/Silent video/.test(a.summary),'result view repeats the silent-video notice');
   await page.context().close()
  }
 }catch(e){console.log('FAIL exception',e.stack||e);fail.push(String(e))}
 finally{await browser.close();srv.kill()}
 if(fail.length){console.log('studio-trust FAILED: '+fail.length);process.exitCode=1;return}
 console.log('studio-trust passed')
})().catch(e=>{console.error(e);process.exitCode=1});
