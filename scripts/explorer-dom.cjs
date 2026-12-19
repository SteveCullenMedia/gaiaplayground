// Optional integration test with linkedom 0.18.12 and @napi-rs/canvas 0.1.100.
// Simulated viewports and real canvas methods. No CSS, GPU or browser engine.
const {parseHTML}=require('linkedom'),{readFileSync}=require('fs'),{createContext,runInContext}=require('vm'),{createCanvas,Image}=require('@napi-rs/canvas'),assert=require('assert/strict');
const read=f=>readFileSync('dist/'+f,'utf8'),html=read('explorer/index.html');
const sizes=[[1366,934],[834,1112],[390,800],[844,390],[1440,880]];
async function main([w,h]){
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
 const noop=()=>{},store=new Map(),location=new URL('https://localhost/explorer/');
 const ctx=createContext({document,console,performance,innerWidth:w,innerHeight:h,devicePixelRatio:1,location,history:{replaceState:noop},navigator:{onLine:true},Image:class extends Image{set src(f){super.src=readFileSync('dist/'+f)}},URLSearchParams,URL,Blob,Response,DecompressionStream,AbortController,TextEncoder,TextDecoder,atob,btoa,setTimeout,clearTimeout,requestAnimationFrame:noop,addEventListener:noop,MutationObserver:window.MutationObserver,matchMedia:()=>({matches:true}),localStorage:{setItem:(k,v)=>store.set(k,v),getItem:k=>store.get(k),removeItem:k=>store.delete(k)},fetch:async f=>new Response(readFileSync('dist/'+String(f).split('?')[0]))});
 ctx.window=ctx;ctx.self=ctx;
 const run=(s,f='test')=>runInContext(s,ctx,{filename:f,displayErrors:false});
 for(let a of document.querySelectorAll('script[src]')){const f=a.getAttribute('src').split('?')[0];run(read(f),f)}
 const go=k=>run('Explorer.go("'+k+'")'),snap=()=>run('Journeys.decode(Journeys.encode(Explorer.snapshot()))');
 const tick=()=>run('observatory.tick(performance.now())');
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 await wait(100);run('draw()');assert.equal(snap().kind,'sky');
 await go('space');for(let i=0;i<200&&run('previewStars');i++)await wait(20);assert.equal(run('previewStars'),false);run('draw()');assert.equal(snap().kind,'space');
 run("setStyle(2);year=827");
 await go('discover');await wait(30);run('draw()');assert.equal(snap().population,6);
 await go('space');assert.equal(snap().year,827);assert.equal(snap().starMode,2);
 await go('earth');tick();assert.equal(snap().kind,'earth');
 run("observatory.solar('Moon')");tick();assert.ok(el('solarInfo').textContent.includes('Moon'));
 await go('systems');tick();assert.equal(snap().host,'TRAPPIST-1');
 el('closeOrbit').click();tick();assert.equal(snap().view,1);
 await go('earth');tick();assert.equal(snap().track,'Moon');
 await go('studio');const cut=snap();assert.equal(cut.kind,'studio');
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
 console.log('Passed',w,h,snap().kind)
}
(async()=>{for(const size of sizes)await main(size)})().catch(e=>{console.error(e.stack.slice(-1000));process.exit(1)})
