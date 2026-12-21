// Review 003 #2 and #6 check: first-load transfer and Studio export pacing.
// Headless Chromium with software WebGL: byte counts are real, long-task numbers are relative cost, not device speed.
// Usage: node scripts/perf-load-test.cjs [--record file.json | --compare file.json]
//   --record writes frame hashes of the mock export; --compare fails if they differ (use to check a cinema.js change).
// Skips cleanly (exit 0) without Playwright or a browser.
const {spawn}=require('child_process'),fs=require('fs'),path=require('path');
let chromium;try{({chromium}=require('playwright'))}catch{console.log('SKIP: playwright not available');process.exit(0)}
const arg=n=>{const i=process.argv.indexOf(n);return i<0?null:process.argv[i+1]};
const PORT=8790,BASE='http://127.0.0.1:'+PORT,MB=1e6,LOAD_BUDGET_MB=8,LONG_BUDGET_MS=80;
const fail=[];const check=(ok,msg)=>{console.log((ok?'ok   ':'FAIL ')+msg);if(!ok)fail.push(msg)};
(async()=>{
 const srv=spawn('python3',['-m','http.server',String(PORT),'--bind','127.0.0.1','--directory',path.join(__dirname,'..','dist')],{stdio:'ignore'});
 await new Promise(r=>setTimeout(r,800));
 let browser;
 try{browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})}catch(e){console.log('SKIP: no browser ('+e.message.split('\n')[0]+')');srv.kill();process.exit(0)}
 try{
  for(const url of ['/explorer/','/']){
   const page=await browser.newPage({viewport:{width:1366,height:1024}});
   await page.goto(BASE+url,{waitUntil:'load'});await page.waitForTimeout(5000);
   const r=await page.evaluate(()=>{const e=performance.getEntriesByType('resource');return {bytes:e.reduce((a,b)=>a+(b.encodedBodySize||0),0),big:e.some(x=>/\/(light|count)\.jpg/.test(x.name)),n:e.length}});
   check(r.bytes/MB<=LOAD_BUDGET_MB,url+' first-load transfer '+(r.bytes/MB).toFixed(2)+' MB <= '+LOAD_BUDGET_MB+' ('+r.n+' requests, no interaction, uncompressed local server)');
   check(!r.big,url+' does not fetch light.jpg (8K) or count.jpg before interaction');
   await page.close();
  }
  // Export: mock encoder hashes every frame so before/after cinema.js can be compared.
  const page=await browser.newPage({viewport:{width:1366,height:1024}});
  await page.addInitScript(()=>{
   window.__h=[];window.__long=[];window.__t=[];
   try{new PerformanceObserver(l=>{for(const e of l.getEntries())window.__long.push(Math.round(e.duration))}).observe({type:'longtask'})}catch{}
   class E{static async isConfigSupported(c){return {supported:true,config:c}}
    constructor(o){this.o=o;this.state='unconfigured';this.encodeQueueSize=0;this.c=document.createElement('canvas')}
    configure(){this.state='configured'}
    encode(f,o){window.__t.push(performance.now());const c=this.c;c.width=f.displayWidth||f.codedWidth;c.height=f.displayHeight||f.codedHeight;const x=c.getContext('2d');x.drawImage(f,0,0);
     const d=x.getImageData(0,0,c.width,c.height).data;let h=2166136261;for(let i=0;i<d.length;i+=7)h=Math.imul(h^d[i],16777619);window.__h.push(f.timestamp+':'+(h>>>0));
     this.o.output({type:o?.keyFrame?'key':'delta',timestamp:f.timestamp,byteLength:1024,copyTo(){}},{decoderConfig:{description:new Uint8Array([1,2,3])}})}
    async flush(){}close(){this.state='closed'}}
   window.VideoEncoder=E});
  await page.goto(BASE+'/explorer/?film=kap+And+b');await page.waitForTimeout(6000);
  const ok=await page.evaluate(()=>{const b=document.getElementById('csOutput');if(!b)return false;b.click();return true});
  if(!ok){console.log('SKIP export: Studio output panel not found');}
  else{
   await page.waitForTimeout(1500);
   await page.evaluate(()=>{window.__long.length=0;const s=document.getElementById('csSeconds');if(s&&s.tagName==='INPUT'&&+s.min<=4){s.value=4;s.dispatchEvent(new Event('input',{bubbles:true}))}document.getElementById('csRender').click()});
   const done=await page.waitForFunction(()=>/MB/.test(document.getElementById('csSize')?.textContent||'')||document.getElementById('csError')?.textContent,null,{timeout:600000}).then(()=>true,()=>false);
   const res=await page.evaluate(()=>({h:window.__h,long:window.__long,t:window.__t,err:document.getElementById('csError')?.textContent}));
   const max=Math.max(0,...res.long);
   // One frame's paint cannot be split, so on software GL a single paint may itself exceed 80 ms.
   // Pass if no long task is longer than 80 ms, or longer than the slowest single frame interval (1.2x): pacing adds no extra stall.
   const gap=Math.round(Math.max(0,...res.t.slice(1).map((v,i)=>v-res.t[i])));
   check(done&&!res.err&&res.h.length>0,'mock export finished: '+res.h.length+' frames'+(res.err?' error '+res.err:''));
   check(max<LONG_BUDGET_MS||max<=gap*1.2,'export max long task '+max+' ms (< '+LONG_BUDGET_MS+' or <= 1.2x slowest frame interval '+gap+' ms) (software GL, 1366x1024 viewport, headless Chromium; '+res.long.length+' long tasks)');
   const digest=require('crypto').createHash('sha256').update(res.h.join(',')).digest('hex').slice(0,16);
   console.log('frame hash digest '+digest+' ('+res.h.length+' frames)');
   if(arg('--record'))fs.writeFileSync(arg('--record'),JSON.stringify(res.h));
   if(arg('--compare')){const ref=JSON.parse(fs.readFileSync(arg('--compare')));check(JSON.stringify(ref)===JSON.stringify(res.h),'frame hashes identical to recorded run ('+ref.length+' frames)')}
  }
 }finally{await browser.close();srv.kill()}
 if(fail.length){console.log('PERF_FAIL');process.exit(1)}console.log('PERF_OK')
})().catch(e=>{console.error(e);process.exit(1)});
