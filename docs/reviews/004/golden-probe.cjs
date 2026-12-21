// Review 004: is a frozen-clock render repeatable in headless software WebGL? Renders each route twice
// in fresh contexts and reports the fraction of pixels differing by > 8/255 in any channel.
const {chromium}=require('playwright');const {createCanvas,loadImage}=require('@napi-rs/canvas');
const base='http://127.0.0.1:8765',routes=['/explorer/?system=WASP-12','/explorer/?constellation=Orion','/explorer/?earth=1'];
async function shot(b,r){const c=await b.newContext({viewport:{width:640,height:480},deviceScaleFactor:1,reducedMotion:'reduce'});const p=await c.newPage();
 await p.clock.install({time:new Date('2026-12-21T04:00:00Z')});await p.goto(base+r);await p.clock.runFor(8000);await p.waitForTimeout(500);
 const buf=await p.screenshot({animations:'disabled'});await c.close();const img=await loadImage(buf),cv=createCanvas(img.width,img.height),x=cv.getContext('2d');x.drawImage(img,0,0);return x.getImageData(0,0,img.width,img.height).data}
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
 for(const r of routes){const t0=Date.now();const a=await shot(b,r),z=await shot(b,r);let diff=0;for(let i=0;i<a.length;i+=4)if(Math.abs(a[i]-z[i])>8||Math.abs(a[i+1]-z[i+1])>8||Math.abs(a[i+2]-z[i+2])>8)diff++;
  console.log(r,'differing pixels',(100*diff/(a.length/4)).toFixed(3)+'%','pair ms',Date.now()-t0)}
 await b.close()})();
