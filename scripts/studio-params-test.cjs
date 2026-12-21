// Film repeatability with sourced parameters (task 019 follow-up, task 026): exporting the same film while any
// asset that changes pixels is still loading must give frame-for-frame the same result as exporting after
// everything has loaded. Each asset is delayed in its own run: the host-params hosts file, the planets file and
// the Claret limb-darkening grid (limb-darkening.json; delayed past the documentary scene build and past the
// export start, the race that made this test flaky after 022 + 021).
// The hosts file is served with HD 189733 re-typed as a white dwarf ("DA" spectral type) so the parameters change
// how the star is drawn; a third run with the files blocked proves the frames really depend on them.
// Headless Chromium with software WebGL: frame hashes are exact, timing is not device speed.
// Skips cleanly (exit 0) without Playwright or a browser.
const {spawn}=require('child_process'),fs=require('fs'),path=require('path'),crypto=require('crypto');
let chromium;try{({chromium}=require('playwright'))}catch{console.log('SKIP: playwright not available');process.exit(0)}
const PORT=8791,BASE='http://127.0.0.1:'+PORT,dist=path.join(__dirname,'..','dist');
const fail=[];const check=(ok,msg)=>{console.log((ok?'ok   ':'FAIL ')+msg);if(!ok)fail.push(msg)};
const hosts=JSON.parse(fs.readFileSync(path.join(dist,'explorer','host-params-hosts.json'),'utf8'));
hosts.hosts['HD 189733'].sp=['DA'];hosts.hosts['HD 189733'].class='WD';hosts.hosts['HD 189733'].classBasis='spectype';
const modified=JSON.stringify(hosts);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
// mode: 'preloaded' | 'blocked' | 'delay:hosts' | 'delay:planets' | 'delay:grid'
const DELAY={hosts:2500,planets:2500,grid:12000};
async function run(browser,mode){
 const page=await browser.newPage({viewport:{width:1366,height:1024}});
 const late=mode.startsWith('delay:')?mode.slice(6):null;
 await page.route('**/explorer/host-params-hosts.json',async route=>{
  if(mode==='blocked')return route.abort();
  if(late==='hosts')await sleep(DELAY.hosts);
  route.fulfill({status:200,contentType:'application/json',body:modified})
 });
 await page.route('**/explorer/host-params-planets.json',async route=>{if(late==='planets')await sleep(DELAY.planets);route.continue()});
 await page.route('**/explorer/limb-darkening.json',async route=>{if(late==='grid')await sleep(DELAY.grid);route.continue()});
 await page.addInitScript(()=>{
  window.__h=[];
  class E{static async isConfigSupported(c){return {supported:true,config:c}}
   constructor(o){this.o=o;this.state='unconfigured';this.encodeQueueSize=0;this.c=document.createElement('canvas')}
   configure(){this.state='configured'}
   encode(f,o){const c=this.c;c.width=f.displayWidth||f.codedWidth;c.height=f.displayHeight||f.codedHeight;const x=c.getContext('2d');x.drawImage(f,0,0);
    const d=x.getImageData(0,0,c.width,c.height).data;let h=2166136261;for(let i=0;i<d.length;i+=7)h=Math.imul(h^d[i],16777619);window.__h.push(f.timestamp+':'+(h>>>0));
    this.o.output({type:o?.keyFrame?'key':'delta',timestamp:f.timestamp,byteLength:1024,copyTo(){}},{decoderConfig:{description:new Uint8Array([1,2,3])}})}
   async flush(){}close(){this.state='closed'}}
  window.VideoEncoder=E});
 await page.goto(BASE+'/explorer/?film=HD+189733+b');await page.waitForTimeout(6000);
 const opened=await page.evaluate(()=>{const b=document.getElementById('csOutput');if(!b)return false;b.click();return true});
 if(!opened){await page.close();return null}
 await page.waitForTimeout(1500);
 if(mode==='preloaded')await page.evaluate(()=>Promise.all([HostParams.settle(),Photometry.load('/explorer/limb-darkening.json')]));
 const before=await page.evaluate(()=>({hosts:HostParams.loaded('hosts'),planets:HostParams.loaded('planets'),grid:!!Photometry.limbs(),applied:HostParams.applied('hosts')&&HostParams.applied('planets')}));
 await page.evaluate(()=>{const s=document.getElementById('csSeconds');if(s&&s.tagName==='INPUT'&&+s.min<=4){s.value=4;s.dispatchEvent(new Event('input',{bubbles:true}))}document.getElementById('csRender').click()});
 const done=await page.waitForFunction(()=>/MB/.test(document.getElementById('csSize')?.textContent||'')||document.getElementById('csError')?.textContent,null,{timeout:600000}).then(()=>true,()=>false);
 const res=await page.evaluate(()=>({h:window.__h,err:document.getElementById('csError')?.textContent,applied:HostParams.applied('hosts')&&HostParams.applied('planets'),grid:!!Photometry.limbs()}));
 await page.close();
 return {...res,done,before}
}
(async()=>{
 const srv=spawn('python3',['-m','http.server',String(PORT),'--bind','127.0.0.1','--directory',dist],{stdio:'ignore'});
 await sleep(800);
 let browser;
 try{browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})}catch(e){console.log('SKIP: no browser ('+e.message.split('\n')[0]+')');srv.kill();process.exit(0)}
 try{
  const preloaded=await run(browser,'preloaded');
  if(!preloaded){console.log('SKIP: Studio output panel not found');return}
  const digest=r=>crypto.createHash('sha256').update(r.h.join(',')).digest('hex').slice(0,16);
  const ok=(n,r)=>check(r.done&&!r.err&&r.h.length>0,n+' export finished: '+r.h.length+' frames'+(r.err?' error '+r.err:''));
  ok('preloaded',preloaded);
  check(preloaded.before.applied&&preloaded.before.grid,'preloaded run: parameters and limb-darkening grid were in place before the export started');
  for(const kind of ['hosts','planets','grid']){
   const r=await run(browser,'delay:'+kind);ok(kind+'-delayed',r);
   check(r.before[kind]===false,kind+'-delayed run: '+kind+' was not loaded when the export started');
   check(r.applied&&r.grid,kind+'-delayed run: the export waited for every asset');
   check(r.h.length===preloaded.h.length&&JSON.stringify(r.h)===JSON.stringify(preloaded.h),'frame hashes identical, '+kind+'-delayed vs preloaded ('+digest(r)+' vs '+digest(preloaded)+', '+r.h.length+' frames)');
  }
  const blocked=await run(browser,'blocked');ok('blocked',blocked);
  check(JSON.stringify(blocked.h)!==JSON.stringify(preloaded.h),'control: frames differ when the parameters never load ('+digest(blocked)+'), so the comparison is sensitive');
 }finally{await browser.close();srv.kill()}
 if(fail.length){console.log('STUDIO_PARAMS_FAIL');process.exit(1)}console.log('STUDIO_PARAMS_OK')
})().catch(e=>{console.error(e);process.exit(1)});
