'use strict';
// Point at the sky (task 069): declination model, device orientation math, and the app driven by simulated
// orientation events in headless Chromium. Not a device check: no real sensor or compass is involved.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {spawn}=require('node:child_process');
const near=(a,b,eps,what)=>assert.ok(Math.abs(a-b)<=eps,(what||'value')+' '+a+' != '+b);
const angle=(a,b)=>Math.abs(((a-b)%360+540)%360-180);

// ---- Part 1: pure maths, straight from the shipped file --------------------------------------------------------
const el=()=>({setAttribute(){},append(){},style:{}});
const ctx=vm.createContext({Math,Date,Number,String,console,observatory:{},$:el,note(){},
 document:{createElement:el,head:el()},addEventListener(){}});
ctx.window=ctx;
vm.runInContext(fs.readFileSync(path.join(__dirname,'../dist/explorer/ar-sky.js'),'utf8')+';this.A=ArSky',ctx);
const {magnetic,axes,turn,compassOffset,yearOf}=ctx.A.math;

// NOAA NCEI/BGS WMM2025 test values (WMM2025_TEST_VALUES.txt, doi 10.25921/aqfd-sd83, public domain):
// date, height km, latitude, longitude, H nT, declination deg.
const NOAA=[[2025,0,80,0,6523.2,1.28],[2025,0,0,120,39677.9,-.16],[2025,0,-80,240,16898.1,68.78],
 [2025,100,80,0,6216.7,.85],[2025,100,0,120,37688.7,-.15],[2025,100,-80,240,15917.1,68.21],
 [2027.5,0,80,0,6507.5,2.59],[2027.5,0,0,120,39702,-.24],[2027.5,0,-80,240,16908.3,68.49],
 [2027.5,100,80,0,6201.1,2.16],[2027.5,100,0,120,37711.8,-.23],[2027.5,100,-80,240,15927,67.93]];
for(const [year,h,lat,lon,H,D] of NOAA){
 const m=magnetic(lat,lon,h,year);near(m.dec,D,.006,'declination '+[year,h,lat,lon]);near(m.H,H,.06,'H '+[year,h,lat,lon])
}
assert.equal(magnetic(40,-83,0,2030.1),null,'outside the model years');assert.equal(magnetic(40,-83,0,2024.9),null);
assert.ok(Number.isFinite(magnetic(90,0,0,2026).dec),'the pole does not divide by zero');
near(yearOf(Date.UTC(2027,6,2,12)),2027.5,.002,'decimal year');

const vec=(got,want,what)=>got.forEach((v,i)=>near(v,want[i],1e-9,what+' '+i));
let a=axes(0,0,0);vec(a.f,[0,0,-1],'flat looks down');vec(a.u,[0,1,0],'flat up');vec(a.r,[1,0,0],'flat right');
a=axes(0,90,0);vec(a.f,[0,1,0],'upright looks north');vec(a.u,[0,0,1],'upright up');vec(a.r,[1,0,0],'upright right');
a=axes(-90,90,0);vec(a.f,[1,0,0],'alpha -90 looks east');
a=axes(0,135,0);near(Math.asin(a.f[2])*180/Math.PI,45,1e-9,'tipped back looks up 45');near(a.f[1],Math.SQRT1_2,1e-9,'still north');
// Screen turned to landscape (top of the device to the left): the screen's up is the device's right edge.
a=axes(0,0,0,90);vec(a.u,[1,0,0],'landscape up');vec(a.r,[0,-1,0],'landscape right');
a=axes(0,0,0,270);vec(a.u,[-1,0,0],'other landscape up');
for(const [al,be,ga,sc] of [[10,70,20,0],[200,120,-35,90],[350,-20,80,180]]){
 const {r,u,f}=axes(al,be,ga,sc),dot=(p,q)=>p[0]*q[0]+p[1]*q[1]+p[2]*q[2];
 near(dot(r,u),0,1e-9);near(dot(r,f),0,1e-9);near(dot(u,f),0,1e-9);near(dot(r,r),1,1e-9);
 // right x up points back out of the screen, as in sky-math's camera.
 vec([r[1]*u[2]-r[2]*u[1],r[2]*u[0]-r[0]*u[2],r[0]*u[1]-r[1]*u[0]],f.map(v=>-v),'handedness')
}
vec(turn([0,1,0],90),[1,0,0],'turn clockwise');vec(turn([0,1,.5],180),[0,-1,.5],'turn keeps height');
// iOS: flat device, alpha 40 (relative), compass says the top edge points to 100: the frame is off by 140.
assert.equal(compassOffset(100,40,0,0),140);
const top=turn(axes(40,0,0).u,compassOffset(100,40,0,0));near(Math.atan2(top[0],top[1])*180/Math.PI,100,1e-9,'top edge at compass heading');
assert.equal(compassOffset(100,40,120,0),null,'tipped past vertical: ambiguous, not read');assert.equal(compassOffset(100,40,0,80),null);
console.log('OK · ar-sky declination (12 NOAA test values) and orientation maths');

// ---- Part 2: the app -----------------------------------------------------------------------------------------
let chromium;try{({chromium}=require('playwright'))}catch{console.log('SKIP: ar-sky browser checks (playwright not available)')}
const SHOTS=process.env.AR_SHOTS;
async function browserChecks(){
 const port=8799,srv=spawn('python3',['-m','http.server',String(port),'--bind','127.0.0.1','--directory',path.join(__dirname,'../dist')],{stdio:'ignore'});
 let browser;
 try{
  await new Promise(r=>setTimeout(r,800));
  try{browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})}catch{console.log('SKIP: ar-sky browser checks (no browser)');return}
  const url='http://127.0.0.1:'+port+'/explorer/?scene=earth';
  const open=async(viewport={width:1024,height:1366},ask='granted')=>{
   const c=await browser.newContext({viewport,hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block',deviceScaleFactor:1});
   // A stand-in for iOS: a permission prompt that records that it was called from a tap, and a screen angle.
   await c.addInitScript(ask=>{
    window.__asked=[];window.__angle=0;
    Object.defineProperty(window,'orientation',{get:()=>window.__angle,configurable:true});
    if(ask==='none'){delete window.DeviceOrientationEvent;window.DeviceOrientationEvent=undefined}
    else DeviceOrientationEvent.requestPermission=async()=>{window.__asked.push(navigator.userActivation?.isActive);return ask};
    window.__feed=(alpha,beta,gamma,compass,accuracy=10,n=1)=>{
     for(let i=0;i<n;i++){
      const e=new Event('deviceorientation');
      const set=(k,v)=>Object.defineProperty(e,k,{value:v});
      set('alpha',alpha);set('beta',beta);set('gamma',gamma);set('absolute',false);
      if(compass!=null){set('webkitCompassHeading',compass);set('webkitCompassAccuracy',accuracy)}
      dispatchEvent(e)
     }
    }
   },ask);
   const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.goto(url);
   await p.waitForFunction(()=>window.ArSky&&observatory.active&&observatory.kind()==='earth'&&!document.getElementById('arUi').hidden,null,{timeout:60000});
   await p.evaluate(()=>{document.getElementById('begin').hidden=true});
   return {c,p,errors}
  };
  const feed=(p,...args)=>p.evaluate(a=>window.__feed(...a),args);
  const frames=p=>p.evaluate(()=>new Promise(r=>setTimeout(()=>requestAnimationFrame(()=>requestAnimationFrame(r)),400)));
  const state=p=>p.evaluate(()=>observatory.earthState());
  const scale=p=>p.evaluate(()=>document.getElementById('obScale').textContent);
  const look=async p=>{const m=(await scale(p)).match(/(-?\d+)° az  ·  (-?\d+)° alt/);return {az:+m[1],alt:+m[2]}};
  const text=(p,id)=>p.evaluate(id=>document.getElementById(id).textContent,id);

  {
   const {p,errors}=await open();
   const before=await state(p);
   await p.tap('#arToggle');
   await p.waitForFunction('ArSky.active');
   assert.deepEqual(await p.evaluate(()=>window.__asked),[true],'permission is asked once, from the tap');
   const now=await state(p);near(now.date,Date.now(),60000,'sky is now');assert.equal(now.clock,true);assert.equal(now.fov,70);
   // Before any flat reading the compass cannot set north: the view starts where it was and says so.
   await feed(p,0,100,0,200,10,3);await frames(p);
   assert.match(await text(p,'arCompass'),/Hold the device flat/);
   assert.equal((await look(p)).az,Math.round(before.az));
   // Flat: relative alpha 0 and compass 90 set east. Raised to 30 degrees above the horizon.
   await feed(p,0,0,0,90,10,3);await feed(p,0,120,0,90,10,40);await frames(p);
   const dec=await p.evaluate(()=>{const s=observatory.earthAr.site();return ArSky.math.magnetic(s.lat,s.lon,0,ArSky.math.yearOf(Date.now())).dec});
   assert.ok(dec<-5&&dec>-10,'Columbus declination '+dec);
   let seen=await look(p);near(angle(seen.az,90+dec),0,1.01,'compass plus declination');near(seen.alt,30,1,'altitude');
   const card=await text(p,'arCompass');
   assert.match(card,/Compass ±10°/);assert.match(card,/True north: WMM2025 declination −\d/);
   assert.match(card,/Observed/);assert.match(card,/Model/);
   assert.match(await text(p,'arTime'),/Live sky/);assert.match(await text(p,'arSite'),/Columbus, OH/);
   // Bad accuracy asks for a figure 8.
   await feed(p,0,120,0,90,60,2);await frames(p);assert.match(await text(p,'arCompass'),/figure 8/);
   // Turning the device turns the view; tipping it below the horizon looks down.
   await feed(p,-90,120,0,90,10,40);await frames(p);near(angle((await look(p)).az,180+dec),0,1.01,'turned right');
   await feed(p,0,60,0,90,10,40);await frames(p);near((await look(p)).alt,-30,1,'below the horizon');
   // Landscape: the same direction of view, whatever way the screen is turned.
   await p.evaluate(()=>{window.__angle=90});await feed(p,0,120,0,90,10,40);await frames(p);
   seen=await look(p);near(angle(seen.az,90+dec),0,1.01,'landscape az');near(seen.alt,30,1,'landscape alt');
   await p.evaluate(()=>{window.__angle=0});await feed(p,0,120,0,90,10,40);await frames(p);
   // Drag nudges the north alignment; Recenter clears it.
   const base=(await look(p)).az,box=await p.locator('#obCanvas').boundingBox(),x=box.x+box.width/2,y=box.y+box.height/2;
   await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x-100,y,{steps:5});await p.mouse.up();
   await feed(p,0,120,0,90,10,40);await frames(p);
   near((await look(p)).az-base,100*70/Math.min(box.width,box.height),1.01,'drag nudge');
   await p.click('#obReset');await feed(p,0,120,0,90,10,40);await frames(p);near((await look(p)).az,base,1.01,'recentred');
   assert.ok(await p.evaluate(()=>ArSky.active),'recentring keeps pointing');
   // A tracked body off screen gets an arrow; the arrow code runs without errors.
   await p.evaluate(()=>observatory.solar('Jupiter'));await feed(p,0,120,0,90,10,3);await frames(p);
   assert.match(await scale(p),/Jupiter/);
   if(SHOTS)await p.screenshot({path:SHOTS+'/pointing-1024.png'});
   // Cost of one frame, in this software browser only.
   const ms=await p.evaluate(async()=>{
    const t=[];for(let i=0;i<60;i++){window.__feed(i*.7,120,3,90,10);observatory.invalidate();const s=performance.now();observatory.tick(s);t.push(performance.now()-s)}
    t.sort((a,b)=>a-b);return {median:t[30],p95:t[57]}
   });
   console.log('ar-sky frame at 1024x1366 (headless, not a device): median '+ms.median.toFixed(1)+' ms, p95 '+ms.p95.toFixed(1)+' ms');
   // Now resumes the live clock after a chosen time.
   await p.evaluate(()=>document.getElementById('earthNight').click());await feed(p,0,120,0,90,10,3);await frames(p);
   assert.match(await text(p,'arTime'),/Your chosen time/);assert.equal((await state(p)).date%60000,0,'10 pm kept');
   await p.evaluate(()=>document.getElementById('earthNow').click());await feed(p,0,120,0,90,10,3);await frames(p);
   assert.match(await text(p,'arTime'),/Live sky/);
   // Stop: the time chosen before pointing returns, the altitude is back in range.
   await feed(p,0,40,0,90,10,40);await frames(p);
   await p.tap('#arToggle');await frames(p);
   const after=await state(p);assert.equal(after.date,before.date,'date restored');assert.equal(after.fov,before.fov);assert.ok(after.alt>=0);
   assert.equal(await p.evaluate(()=>ArSky.active),false);
   const az=(await look(p)).az;await feed(p,120,120,0,10,10,5);await frames(p);assert.equal((await look(p)).az,az,'sensors are released');
   // Escape ends pointing and keeps the view.
   await p.tap('#arToggle');await p.waitForFunction('ArSky.active');await p.keyboard.press('Escape');
   assert.deepEqual(await p.evaluate(()=>[ArSky.active,observatory.active]),[false,true]);
   // Keyboard reaches the button; leaving the Earth view ends pointing and hides the button.
   await p.focus('#arToggle');await p.keyboard.press('Enter');await p.waitForFunction('ArSky.active');
   await p.tap('#dest-systems');await p.waitForFunction(()=>!ArSky.active&&document.getElementById('arUi').hidden,null,{timeout:30000});
   await p.tap('#dest-earth');await p.waitForFunction(()=>observatory.kind()==='earth'&&!document.getElementById('arUi').hidden,null,{timeout:30000});
   assert.equal(await p.evaluate(()=>ArSky.active),false,'coming back does not restart the sensors');
   // Research covers the sky without closing it: pointing still ends.
   await p.tap('#arToggle');await p.waitForFunction('ArSky.active');
   await p.tap('#researchLink');await p.waitForFunction(()=>!ArSky.active,null,{timeout:30000});
   assert.deepEqual(errors,[]);await p.context().close()
  }
  { // No compass and no absolute frame: says so, starts where the view looked.
   const {p,errors}=await open();await p.tap('#arToggle');await feed(p,33,120,0,null,0,5);await frames(p);
   assert.match(await text(p,'arCompass'),/gives no compass/);assert.equal((await look(p)).az,180);
   assert.deepEqual(errors,[]);await p.context().close()
  }
  { // Permission declined.
   const {p,errors}=await open(undefined,'denied');await p.tap('#arToggle');
   await p.waitForFunction(()=>/Motion access was not allowed/.test(document.getElementById('notice')?.textContent||document.body.textContent));
   assert.equal(await p.evaluate(()=>ArSky.active),false);assert.deepEqual(errors,[]);await p.context().close()
  }
  { // No sensor API at all, then a browser whose sensors stay silent (a Mac).
   let s=await open(undefined,'none');await s.p.tap('#arToggle');
   await s.p.waitForFunction(()=>/no motion sensors/.test(document.body.textContent));
   assert.equal(await s.p.evaluate(()=>ArSky.active),false);assert.deepEqual(s.errors,[]);await s.c.close();
   s=await open();await s.p.tap('#arToggle');
   await s.p.waitForFunction(()=>!ArSky.active&&/No motion sensor data/.test(document.body.textContent),null,{timeout:10000});
   const c=await s.p.evaluate(()=>{const b=document.getElementById('obCanvas').getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]});
   const az=(await state(s.p)).az;await s.p.mouse.move(...c);await s.p.mouse.down();await s.p.mouse.move(c[0]-80,c[1],{steps:4});await s.p.mouse.up();
   assert.notEqual((await state(s.p)).az,az,'drag still works');await s.c.close()
  }
  // Layout: the button and the card are on screen, at least 44 px tall, and clear of the zoom buttons and readout.
  for(const [w,h] of [[390,844],[1024,1366],[1366,1024],[1512,982],[844,390]]){
   const {p,errors}=await open({width:w,height:h});
   if(SHOTS)await p.screenshot({path:SHOTS+'/off-'+w+'.png'});
   // obStamp is a wide block: measure the text it holds instead.
   const boxes=()=>p.evaluate(()=>Object.fromEntries(['arToggle','arCard','obZoom','obScale','obScene','arHere','obStamp','obOptions'].map(id=>{
    const el=document.getElementById(id);let r=el.getBoundingClientRect();
    if(id==='obStamp'){const range=document.createRange();range.selectNodeContents(el);const all=[...range.getClientRects()].filter(x=>x.width>0&&x.width<r.width-1);r={x:Math.min(...all.map(x=>x.x)),y:Math.min(...all.map(x=>x.y)),right:Math.max(...all.map(x=>x.right)),bottom:Math.max(...all.map(x=>x.bottom))};r.width=r.right-r.x;r.height=r.bottom-r.y}
    return [id,{x:r.x,y:r.y,r:r.right,b:r.bottom,w:r.width,h:r.height}]})));
   const hits=(a,b)=>a.w&&b.w&&a.x<b.r&&b.x<a.r&&a.y<b.b&&b.y<a.b;
   const check=(b,ids)=>{for(const id of ids){const r=b[id];assert.ok(r.x>=0&&r.r<=w&&r.y>=b.obScene.y&&r.b<=b.obScene.b+1,id+' inside the sky at '+w+'x'+h+' '+JSON.stringify(r))}};
   let b=await boxes();check(b,['arToggle']);assert.ok(b.arToggle.h>=44);assert.ok(!hits(b.arToggle,b.obZoom)&&!hits(b.arToggle,b.obScale),'button clear at '+w+'x'+h+' '+JSON.stringify(b));
   await p.tap('#arToggle');await p.waitForFunction('ArSky.active');await feed(p,0,0,0,90,10,3);await feed(p,0,130,0,90,10,30);await frames(p);
   b=await boxes();check(b,['arToggle','arCard','arHere']);assert.ok(b.arHere.h>=44);
   assert.ok(!hits(b.arCard,b.obOptions)&&!hits(b.arToggle,b.obOptions),'clear of Controls at '+w+'x'+h);assert.ok(!hits(b.arCard,b.obZoom),'card clear of zoom at '+w+'x'+h+' '+JSON.stringify(b));assert.ok(!hits(b.arCard,b.obStamp),'card clear of the place name at '+w+'x'+h+' '+JSON.stringify(b));assert.ok(!hits(b.arCard,b.obScale),'card clear of readout at '+w+'x'+h);
   if(SHOTS)await p.screenshot({path:SHOTS+'/on-'+w+'.png'});
   assert.deepEqual(errors,[]);await p.context().close()
  }
  console.log('OK · ar-sky app: permission, compass, live time, drag, fallbacks and layout (simulated events, headless Chromium)')
 }finally{await browser?.close();srv.kill()}
}
module.exports=chromium?browserChecks():Promise.resolve();
if(require.main===module)module.exports.catch(e=>{console.error(e);process.exitCode=1});
