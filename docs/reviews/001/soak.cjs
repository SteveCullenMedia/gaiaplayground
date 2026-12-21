// Review 001 soak harness (read-only). Sustained playback, drags, zoom, view
// switches, resizes, orientation-like flips and zero-size layout boxes across
// kap And, KELT-9 and TRAPPIST-1 in Systems, plus Space star view.
// Usage: python3 -m http.server 8765 --bind 127.0.0.1 --directory dist &
//        node docs/reviews/001/soak.cjs [minutes=11] [variant=current|ee08eba]
// variant=ee08eba serves `git show ee08eba:dist/explorer/observatory.js` in
// place of the current file (everything else current) to test the root cause.
// Headless Chromium + SwiftShader: correctness only, never device timing.
const {chromium}=require('playwright'),{execSync}=require('node:child_process'),fs=require('node:fs'),path=require('node:path');
const minutes=+(process.argv[2]||11),variant=process.argv[3]||'current',base='http://127.0.0.1:8765/explorer/';
const outFile=path.join(__dirname,'soak-'+variant+'.out.txt'),lines=[];
const log=s=>{const l=((Date.now()-t0)/1000).toFixed(1).padStart(7)+'s '+s;lines.push(l);console.log(l);fs.writeFileSync(outFile,lines.join('\n')+'\n')};
const t0=Date.now();
// Wrap every 2D canvas call that can throw a DOMException, recording the
// exact exception, the JS stack and the source canvas size before rethrowing.
const instrument=()=>{
 window.__canvasErrors=[];window.__closes=0;
 const P=CanvasRenderingContext2D.prototype;
 for(const k of ['drawImage','getImageData','putImageData','createImageData','createRadialGradient','createLinearGradient','createPattern','arc','ellipse','arcTo','setTransform'])
  {const f=P[k];P[k]=function(...a){try{return f.apply(this,a)}catch(e){
   const src=a[0]&&a[0].width!==undefined?' source '+a[0].width+'x'+a[0].height:'';
   window.__canvasErrors.push(k+src+' args '+a.slice(src?1:0,7).map(v=>typeof v==='number'?+v.toFixed?.(2):typeof v).join(',')+' -> '+e.name+': '+e.message+'\n'+e.stack);throw e}}}
};
(async()=>{
 const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1180,height:820}});
 await page.addInitScript(instrument);
 if(variant==='ee08eba'){
  const old=execSync('git show ee08eba:dist/explorer/observatory.js',{cwd:path.join(__dirname,'../../..')});
  await page.route('**/explorer/observatory.js*',r=>r.fulfill({body:old,contentType:'text/javascript'}))
 }
 const counts={console:0,warn:0,error:0,pageerror:0,canvas:0,closed:0,frames:0};
 page.on('console',m=>{counts.console++;if(m.type()==='warning'||m.type()==='error'){counts[m.type()==='error'?'error':'warn']++;log('console.'+m.type()+': '+m.text().slice(0,900))}});
 page.on('response',r=>{if(r.status()>=400)log('HTTP '+r.status()+' '+r.url())});
 page.on('pageerror',e=>{counts.pageerror++;log('pageerror: '+e.stack)});
 const isOpen=()=>page.evaluate(()=>typeof observatory!=='undefined'&&observatory.active);
 async function open(url){
  await page.goto(base+'?'+url);
  await page.waitForFunction(()=>typeof observatory!=='undefined'&&observatory.active,null,{timeout:120000,polling:1000});
  await page.waitForTimeout(1500)
 }
 async function drainCanvas(){
  const e=await page.evaluate(()=>window.__canvasErrors.splice(0));
  for(const x of e){counts.canvas++;log('CANVAS THROW '+x)}
 }
 const viewports=[[1180,820],[820,1180],[1366,1024],[1024,1366],[390,844],[844,390]];
 const targets=['system=kap%20And&star=1&close=1','system=KELT-9&star=1&close=1','system=TRAPPIST-1&star=1&close=1','system=kap%20And'];
 let rng=12345;const rand=()=>{rng=(rng*1103515245+12345)%2147483648;return rng/2147483648};
 const end=t0+minutes*60000;let cycle=0;
 while(Date.now()<end){
  const url=targets[cycle%targets.length];log('open '+url);
  await open(url);
  const until=Math.min(end,Date.now()+150000);let step=0;
  await page.keyboard.press('Space');log('play');
  while(Date.now()<until){
   step++;
   const box=await page.evaluate(()=>{const r=observatory.canvas.getBoundingClientRect();return [r.x,r.y,r.width,r.height]});
   const kind=step%9;
   if(box[2]>40&&box[3]>40&&kind<5){
    const x=box[0]+box[2]*(.3+.4*rand()),y=box[1]+box[3]*(.3+.4*rand()),a=rand()*6.283,len=60+200*rand();
    await page.mouse.move(x,y);await page.mouse.down();
    for(let i=1;i<=12;i++)await page.mouse.move(x+Math.cos(a)*len*i/12,y+Math.sin(a)*len*i/12);
    for(let i=11;i>=0;i--)await page.mouse.move(x+Math.cos(a)*len*i/12,y+Math.sin(a)*len*i/12); // reverse
    await page.mouse.up();
    if(kind===2)await page.mouse.wheel(0,rand()<.5?-240:240)
   }else if(kind===5){
    const [w,h]=viewports[Math.floor(rand()*viewports.length)];
    await page.setViewportSize({width:w,height:h});
    await page.evaluate(()=>window.dispatchEvent(new Event('orientationchange')))
   }else if(kind===6){
    // Zero-size layout box for one to three frames, as ResizeObserver can
    // report during iPad viewport and split-view transitions.
    const n=1+Math.floor(rand()*3);
    await page.evaluate(n=>new Promise(res=>{const c=observatory.canvas;c.style.display='none';let k=0;
     const f=()=>{if(++k>=n){c.style.display='';requestAnimationFrame(()=>res())}else requestAnimationFrame(f)};requestAnimationFrame(f)}),n)
   }else if(kind===7){
    await page.keyboard.press('Space');await page.waitForTimeout(300);await page.keyboard.press('Space')
   }else{
    const label=['Orbits','True scale','Sizes'][Math.floor(rand()*3)];
    await page.getByRole('button',{name:label,exact:true}).first().click({timeout:2000}).catch(()=>{})
   }
   await page.waitForTimeout(150+400*rand());
   await drainCanvas();
   if(!(await isOpen())){counts.closed++;log('SYSTEMS CLOSED (returned to Sky)');break}
  }
  cycle++
 }
 // Space star view segment.
 log('open space=kap And view=star');
 await page.goto(base+'?space=kap%20And&view=star');await page.waitForTimeout(25000);
 for(let i=0;i<40;i++){
  const x=300+400*rand(),y=250+300*rand();await page.mouse.move(x,y);await page.mouse.down();
  await page.mouse.move(x+150*(rand()-.5),y+150*(rand()-.5),{steps:10});await page.mouse.up();await page.waitForTimeout(200)
 }
 await drainCanvas();
 const mem=await page.evaluate(()=>performance.memory?{used:performance.memory.usedJSHeapSize,total:performance.memory.totalJSHeapSize}:null);
 log('SUMMARY '+JSON.stringify({variant,minutes,cycles:cycle,...counts,mem}));
 await browser.close()
})().catch(e=>{log('HARNESS ERROR '+e.stack);process.exitCode=1});
