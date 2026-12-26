// Task 071: Studio formats, share card and GIF loop in real headless Chromium (software WebGL, so this proves
// pixels and repeatability, never device speed or device memory). Skips cleanly (exit 0) without Playwright.
// Usage: node scripts/studio-formats-test.cjs [--shots dir] [--uhd]   (--uhd also encodes a real 6 s 4K film)
const {spawn}=require('child_process'),fs=require('fs'),path=require('path'),crypto=require('crypto');
let chromium;try{({chromium}=require('playwright'))}catch{}
const PORT=8793,BASE='http://127.0.0.1:'+PORT+'/explorer/';
const shotDir=process.argv.includes('--shots')?process.argv[process.argv.indexOf('--shots')+1]:null;
const fail=[];const check=(ok,msg)=>{console.log((ok?'ok   ':'FAIL ')+msg);if(!ok)fail.push(msg)};
const errors=[];
async function boot(browser,viewport={width:1366,height:1024},query='?studio=1'){
 const context=await browser.newContext({viewport});
 const page=await context.newPage();
 page.on('pageerror',e=>errors.push(e.message.slice(0,200)));
 await page.goto(BASE+query,{waitUntil:'load'});
 await page.waitForFunction(()=>typeof cinema!=='undefined'&&cinema.active&&!previewStars&&requested===tier&&starCount>0,null,{timeout:120000});
 return page
}
const wait=(page,ms)=>page.waitForTimeout(ms);
const seek=(page,t)=>page.evaluate(t=>{const s=document.getElementById('csSeek');s.value=Math.round(t*10000);s.oninput({target:s});cinema.tick(performance.now())},t);
const click=(page,id)=>page.evaluate(id=>document.getElementById(id).click(),id);
const openExport=async page=>{await click(page,'csOutput');await page.waitForFunction(()=>!document.getElementById('csRender').disabled,null,{timeout:30000})};
async function make(page,button){
 await openExport(page);await click(page,button);
 await page.waitForFunction(()=>!document.getElementById('csResult').hidden||document.getElementById('csError').textContent,null,{timeout:300000,polling:300});
 const out=await page.evaluate(async()=>{
  const href=document.getElementById('csDownload').href,error=document.getElementById('csError').textContent;
  if(error||!href)return {error:error||'no file'};
  const blob=await (await fetch(href)).blob(),bytes=new Uint8Array(await blob.arrayBuffer());
  let text='';for(let i=0;i<bytes.length;i+=32768)text+=String.fromCharCode(...bytes.subarray(i,i+32768));
  return {type:blob.type,name:document.getElementById('csDownload').download,size:document.getElementById('csSize').textContent,data:btoa(text)}
 });
 await click(page,'csClose');
 if(!out.error){out.bytes=Buffer.from(out.data,'base64');out.hash=crypto.createHash('sha1').update(out.bytes).digest('hex')}
 return out
}
const png=b=>[b.readUInt32BE(16),b.readUInt32BE(20)];
const save=(name,bytes)=>{if(shotDir){fs.mkdirSync(shotDir,{recursive:true});fs.writeFileSync(path.join(shotDir,name),bytes)}};
(async()=>{
 if(!chromium){console.log('SKIP studio-formats: playwright not available');return}
 const srv=spawn('python3',['-m','http.server',String(PORT),'--bind','127.0.0.1','--directory',path.join(__dirname,'..','dist')],{stdio:'ignore'});
 await new Promise(r=>setTimeout(r,800));
 let browser;
 try{browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})}catch(e){console.log('SKIP studio-formats: no browser ('+e.message.split('\n')[0]+')');srv.kill();return}
 try{
  let page=await boot(browser);
  const films=[
   ['planet',async()=>{await page.evaluate(()=>cinema.documentary('HD 189733 b'))},.8],
   ['tess',async()=>{await page.evaluate(()=>cinema.documentary('GJ 436 b',1650))},.8],
   ['route',async()=>{await page.evaluate(()=>cinema.route(['TRAPPIST-1']))},.55],
   ['sol',async()=>{await page.evaluate(()=>cinema.documentary('Saturn'))},.7],
   ['star',async()=>{await page.evaluate(async()=>{let cut=null;for(const key of [1,2,3,4,5,100,500]){cut=await FlightStory.create({catalog:'hyg',key}).catch(()=>null);if(cut)break}cinema.openProject(cut)})},.72],
   ['field',async()=>{await click(page,'csBuild')},.4]
  ];
  for(const [name,open,t] of films){
   await open();await wait(page,1500);
   for(const format of ['Feed','Tall','Wide','Square']){
    await click(page,'cs'+format);await seek(page,t);await wait(page,500);await seek(page,t);
    if(shotDir&&(format==='Feed'||name==='planet'||name==='tess')){await wait(page,800);await seek(page,t);save(name+'-'+format.toLowerCase()+'.png',await page.locator('#csStage').screenshot())}
    if(shotDir&&format==='Feed'){await seek(page,1);await wait(page,300);save(name+'-feed-closing.png',await page.locator('#csStage').screenshot());await seek(page,t)}
    if(format!=='Feed'&&name!=='planet')continue;
    const card=await make(page,'csCard'),want={Feed:[1080,1350],Tall:[1080,1920],Wide:[1920,1080],Square:[1080,1080]}[format];
    check(!card.error&&card.type==='image/png'&&String(png(card.bytes))===String(want),name+' '+format+' share card '+(card.error||png(card.bytes).join('×')));
    if(!card.error)save('card-'+name+'-'+format.toLowerCase()+'.png',card.bytes)
   }
   await click(page,'csFeed');await seek(page,t);
   const a=await make(page,'csCard'),b=await make(page,'csCard');
   check(!a.error&&a.hash===b.hash,name+': share card repeats byte for byte');
  }
  // Facts the catalogs hold must not read "Unknown".
  await page.evaluate(()=>cinema.route(['TRAPPIST-1']));await wait(page,1200);
  const facts=await page.evaluate(()=>ShareCard.facts(cinema.project(false),{hypothesis:[]},{t:.5,tall:true,years:0,stars:starCount,eye:1}).rows);
  check(facts.length>3&&facts.every(r=>r.value!=='Unknown'&&r.kind!=='unknown')&&/40\.\d+ light-years/.test(facts[0].value),'route card: TRAPPIST-1 distance and planet values are filled in ('+facts[0].value+')');
  // The GIF loop: repeatable, the right size, loops, ends before the source card, and the playhead is put back.
  await page.evaluate(()=>cinema.documentary('HD 189733 b'));await wait(page,1500);
  await click(page,'csFeed');await seek(page,.5);
  const a=await make(page,'csGif'),b=await make(page,'csGif');
  check(!a.error&&a.type==='image/gif'&&a.bytes.readUInt16LE(6)===432&&a.bytes.readUInt16LE(8)===540,'4:5 GIF is 432×540 '+(a.error||a.size));
  check(!a.error&&a.hash===b.hash,'GIF repeats byte for byte');
  if(!a.error)save('loop-planet-feed.gif',a.bytes);
  check(await page.evaluate(()=>Math.abs(cinema.project(false).playhead-.5)<.001&&cinema.project(false).titles===true),'playhead and titles are restored after a loop and a card');
  // Cancelling a loop part-way leaves the preview exactly as it was, source tag included.
  await seek(page,.5);await wait(page,400);await seek(page,.5);
  const grab=()=>page.evaluate(()=>{dirty=true;cinema.tick(performance.now());return cv.toDataURL()});
  const before=await grab();
  await openExport(page);await click(page,'csGif');await wait(page,600);await click(page,'csAbort');await wait(page,600);
  check(await grab()===before&&await page.evaluate(()=>document.getElementById('csShade').hidden),'cancelled loop: preview is unchanged');
  // 4:5 survives a reload (autosaved project) and Undo returns the previous format.
  await click(page,'csBuild');await click(page,'csFeed');await wait(page,400);
  await page.reload({waitUntil:'load'});
  await page.waitForFunction(()=>typeof cinema!=='undefined'&&cinema.active&&starCount>0,null,{timeout:120000});
  await click(page,'csMine');await wait(page,500);
  check(await page.evaluate(()=>W===720&&H===900&&cinema.project(false).feed===true),'4:5 cut survives a reload');
  check(await page.evaluate(()=>{const v={kind:'studio',tier,project:cinema.project(false),title:'Four five'};return Journeys.decode(Journeys.encode(v)).project.feed===true}),'4:5 survives a Library link');
  await click(page,'csTall');await click(page,'csUndo');await wait(page,500);
  check(await page.evaluate(()=>H===900),'Undo returns from 9:16 to 4:5');
  // 4K: what this browser says, and the fallback message on a device reporting 4 GB.
  await click(page,'csWide');
  await openExport(page);
  await page.evaluate(()=>{const e=document.getElementById('csPixels');e.value='3';e.onchange()});
  await page.waitForFunction(()=>!document.getElementById('csRender').disabled,null,{timeout:30000});
  const uhd=await page.evaluate(()=>({summary:document.getElementById('csSummary').textContent,support:document.getElementById('csSupport').textContent,value:document.getElementById('csPixels').value}));
  console.log('     4K here:',uhd.summary,'|',uhd.support);
  check(uhd.value==='3'?/3840 × 2160/.test(uhd.summary):/4K is not available/.test(uhd.support),'4K is offered, or refused with its reason');
  if(shotDir)save('export-4k.png',await page.screenshot());
  if(process.argv.includes('--uhd')&&uhd.value==='3'){
   await page.evaluate(()=>{const d=document.getElementById('csDuration');d.value='6';d.onchange({target:d})});
   await click(page,'csClose');await openExport(page);
   const started=Date.now();await click(page,'csRender');
   await page.waitForFunction(()=>!document.getElementById('csResult').hidden||document.getElementById('csError').textContent,null,{timeout:900000,polling:1000});
   const r=await page.evaluate(async()=>{const v=document.getElementById('csVideo');await new Promise(d=>v.readyState>0?d():v.onloadedmetadata=d);return {w:v.videoWidth,h:v.videoHeight,s:v.duration,size:document.getElementById('csSize').textContent,error:document.getElementById('csError').textContent}});
   check(!r.error&&r.w===3840&&r.h===2160&&Math.abs(r.s-6)<.1,'real 4K encode: '+r.w+'×'+r.h+', '+r.s+' s, '+r.size+' ('+Math.round((Date.now()-started)/1000)+' s in software)')
  }
  await click(page,'csClose');
  await page.context().close();
  await (await browser.newContext()).close();
  const small=await browser.newContext({viewport:{width:1366,height:1024}});
  await small.addInitScript(()=>Object.defineProperty(navigator,'deviceMemory',{get:()=>4}));
  const low=await small.newPage();low.on('pageerror',e=>errors.push(e.message));
  await low.goto(BASE+'?studio=1');await low.waitForFunction(()=>typeof cinema!=='undefined'&&cinema.active&&!previewStars&&starCount>0,null,{timeout:120000});
  await openExport(low);await low.evaluate(()=>{const e=document.getElementById('csPixels');e.value='3';e.onchange()});
  await low.waitForFunction(()=>/4K is not available/.test(document.getElementById('csSupport').textContent)&&!document.getElementById('csRender').disabled,null,{timeout:30000});
  check(await low.evaluate(()=>document.getElementById('csPixels').value==='1.5'),'4 GB device: 4K falls back to 1080p and says why');
  await small.close();
  // The editor and the export dialog at the four layout sizes.
  for(const [w,h] of [[390,844],[1024,1366],[1366,1024],[1512,982]]){
   page=await boot(browser,{width:w,height:h},'?film=HD%20189733%20b');
   await wait(page,2500);await seek(page,.8);await wait(page,600);
   const out=await page.evaluate(()=>['csWide','csTall','csFeed','csSquare','csOutput'].filter(id=>{const r=document.getElementById(id).getBoundingClientRect();return !r.width||r.left<0||r.right>innerWidth+.5}));
   check(!out.length,w+'×'+h+': format buttons and Export are inside the screen '+out.join(','));
   if(shotDir)save('ui-'+w+'x'+h+'.png',await page.screenshot());
   await openExport(page);await wait(page,300);
   const box=await page.evaluate(()=>{const d=document.getElementById('csShade');document.getElementById('csPng').scrollIntoView({block:'nearest'});const r=document.getElementById('csPng').getBoundingClientRect(),s=d.getBoundingClientRect();return r.bottom<=s.bottom+.5&&r.left>=0&&r.right<=innerWidth});
   check(box,w+'×'+h+': every export choice can be reached');
   if(shotDir){await page.evaluate(()=>{document.getElementById('csShade').scrollTop=0});save('export-'+w+'x'+h+'.png',await page.screenshot())}
   await page.context().close()
  }
  check(!errors.length,'no page errors '+errors.slice(0,3).join(' | '))
 }finally{await browser.close();srv.kill()}
 if(fail.length){console.log(fail.length+' failures');process.exit(1)}
 console.log('studio-formats passed')
})().catch(e=>{console.error(e);process.exit(1)});
