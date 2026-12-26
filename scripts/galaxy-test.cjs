// Milky Way context (task 067).
//   node scripts/galaxy-test.cjs                        model checks against the papers (no browser)
//   BASE_URL=http://127.0.0.1:8765 node scripts/galaxy-test.cjs   plus the browser flows (Playwright, headless Chromium)
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync(require('node:path').join(__dirname,'..','dist/explorer/galaxy.js'),'utf8');
const a=source.indexOf('// MilkyModel begin'),b=source.indexOf('// MilkyModel end');
assert.ok(a>=0&&b>a,'MilkyModel markers missing in galaxy.js');
const ctx=vm.createContext({});vm.runInContext(source.slice(a,b)+';this.M=MilkyModel',ctx);
const M=ctx.M,arm=n=>M.arms.find(x=>x.name.startsWith(n));

// Reid et al. 2019, Table 2 column 3: longitude of each inner arm's tangency. The drawn curves must reproduce it,
// which fixes the direction of β, the sign of the pitch angle and the handedness of the coordinates.
for(const x of M.arms.filter(x=>x.tangency!=null))assert.ok(Math.abs(M.tangent(x).l-x.tangency)<.5,x.name+' tangency '+M.tangent(x).l.toFixed(2)+' vs '+x.tangency);
// Toward the anticentre the Perseus Arm lies outside the Sun; toward the centre Sagittarius lies inside.
assert.ok(M.radius(arm('Perseus'),0)>M.R0&&M.radius(arm('Sagittarius'),0)<M.R0);
// The card says: about 1,200 ly inside the fitted centre line of the Local Arm.
const gap=(M.radius(arm('Local'),0)-M.R0)*3261.56*Math.cos(arm('Local').p1*Math.PI/180);
assert.ok(gap>1150&&gap<1300,'Local Arm gap '+gap.toFixed(0)+' ly');
assert.equal(Math.round(M.R0*3261.56/100)*100,26600);
// Frame: the Sun is at the origin, the Galactic centre along +x, rotation (β>0) toward +y.
assert.deepEqual([...M.place(M.R0,0)].map(v=>Number(v.toFixed(4))),[0,0,-.0055]);
assert.ok(M.place(M.R0,10)[1]>0);
console.log('galaxy model: arm tangencies, Local Arm offset and frame match the cited values');

if(!process.env.BASE_URL)process.exit(0);
const {chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch(),base=process.env.BASE_URL+'/explorer/';
 const errors=[];
 const open=async(query,options={})=>{
  const context=await browser.newContext({viewport:{width:1366,height:1024},serviceWorkers:'block',hasTouch:true,reducedMotion:'reduce',...options});
  const p=await context.newPage();p.on('pageerror',e=>errors.push(e.message));
  await p.goto(base+query);await p.waitForFunction(()=>typeof Desk!=='undefined'&&window.MilkyWay,null,{timeout:60000});
  return p
 };
 const is=(p,f,what)=>p.waitForFunction(f,null,{timeout:30000}).catch(()=>{throw Error('timed out: '+what)});
 const isOpen=(p,what)=>is(p,()=>MilkyWay.isOpen&&!Explorer.busy,what+' opens');
 const isShut=(p,what)=>is(p,()=>!MilkyWay.isOpen&&!Explorer.busy,what+' closes');
 const space=p=>p.evaluate(()=>JSON.stringify([yaw,pitch,dist,base]));
 const settle=p=>p.waitForTimeout(1600);

 let p=await open('?scene=space');
 await is(p,()=>mode===1&&!previewStars&&document.body.dataset.scene==='space','Space');await settle(p);
 // Wheel out past the Space limit: the model opens where the camera is, then keeps zooming.
 await p.mouse.move(700,500);
 for(let i=0;i<40&&!await p.evaluate(()=>MilkyWay.isOpen);i++){await p.mouse.wheel(0,120);await p.waitForTimeout(30)}
 await isOpen(p,'zooming out');
 const before=await space(p);
 const match=await p.evaluate(()=>{const s=proj3().project([0,0,0]),m=MilkyWay.camera;return Math.hypot(s[0]-m.sun[0],s[1]-m.sun[1])});
 assert.ok(match<12,'the Sun jumps '+match+' px on entry');
 for(let i=0;i<30;i++)await p.mouse.wheel(0,120);
 await is(p,()=>MilkyWay.camera.w===1,'full model');
 // Drag turns the model and leaves the Space camera alone.
 const u=await p.evaluate(()=>MilkyWay.camera.u.join());
 await p.mouse.move(700,500);await p.mouse.down();await p.mouse.move(900,560,{steps:5});await p.mouse.up();
 assert.notEqual(await p.evaluate(()=>MilkyWay.camera.u.join()),u);
 await settle(p);assert.match(await p.evaluate(()=>location.search),/galaxy=\d/);
 // Reload keeps the view; the shared link reproduces it in a fresh tab.
 const link=await p.evaluate(()=>location.search),want=await p.evaluate(()=>MilkyWay.param());
 await p.reload();await isOpen(p,'reload');await settle(p);
 assert.equal(await p.evaluate(()=>MilkyWay.param()),want,'reload changes the view');
 const shared=await open(link);await isOpen(shared,'link');assert.equal(await shared.evaluate(()=>MilkyWay.param()),want,'link changes the view');
 await shared.close();
 // Zooming all the way in returns to the same Space camera.
 for(let i=0;i<60&&await p.evaluate(()=>MilkyWay.isOpen);i++)await p.mouse.wheel(0,-120);
 await isShut(p,'zooming in');
 await p.close();

 p=await open('?scene=space');await is(p,()=>mode===1&&!previewStars&&document.body.dataset.scene==='space','Space');await settle(p);
 const camera=await space(p);
 await p.click('#galaxyOpen');await isOpen(p,'button');await settle(p);
 await p.click('#milkyWay .mwBack');await isShut(p,'Back to Space');
 assert.equal(await space(p),camera,'Space camera changed');
 // Browser Back returns to the model; Forward leaves it again.
 await settle(p);await p.goBack();await isOpen(p,'history back');await settle(p);
 await p.goForward();await isShut(p,'history forward');await settle(p);
 // Keyboard: Enter on the button opens, keys stay in the model, Escape closes.
 await p.focus('#galaxyOpen');await p.keyboard.press('Enter');await isOpen(p,'keyboard');
 const d=await p.evaluate(()=>MilkyWay.camera.D);await p.keyboard.press('-');assert.ok(await p.evaluate(()=>MilkyWay.camera.D)>d);
 await p.keyboard.press('a');await p.keyboard.press('ArrowLeft');assert.equal(await space(p),camera,'a key reached the Space camera');
 await p.keyboard.press('Escape');await isShut(p,'Escape');
 // Another destination closes it; returning to Space restores it; choosing Space again goes back to the stars.
 await p.click('#galaxyOpen');await isOpen(p,'button');await settle(p);
 await p.click('#dest-sky');await isShut(p,'Sky');await is(p,()=>Explorer.top()==='sky'&&!Explorer.busy,'Sky view');await settle(p);
 await p.click('#dest-space');await isOpen(p,'returning to Space');await settle(p);
 await p.click('#dest-space');await isShut(p,'the Space tab');await settle(p);
 // A star carried over from Systems is what Space shows next, not the model.
 await p.click('#galaxyOpen');await isOpen(p,'button');await settle(p);
 await p.click('#dest-systems');await isShut(p,'Systems');await is(p,()=>observatory.active&&!Explorer.busy,'Systems view');await settle(p);
 await p.click('#dest-space');await is(p,()=>Explorer.top()==='space'&&!Explorer.busy&&picked?.host?.name==='TRAPPIST-1','carried star');
 assert.equal(await p.evaluate(()=>MilkyWay.isOpen),false);await settle(p);
 // Research covers the model and leaves it locked underneath; coming back shows it again.
 await p.click('#dest-sky');await is(p,()=>Explorer.top()==='sky'&&!Explorer.busy,'Sky view');await p.click('#dest-space');await is(p,()=>Explorer.top()==='space'&&!Explorer.busy,'Space view');await settle(p);
 await p.click('#galaxyOpen');await isOpen(p,'button');await settle(p);
 await p.click('#researchLink');await is(p,()=>Desk.researching&&!MilkyWay.isOpen,'Research');
 assert.equal(await p.evaluate(()=>ui.inert),true);
 await p.click('#exploreTab');await isOpen(p,'leaving Research');await p.click('#milkyWay .mwBack');await isShut(p,'Back to Space');
 assert.equal(await p.evaluate(()=>ui.inert),false);await settle(p);
 await p.click('#dest-studio').catch(()=>p.click('#studioTab'));await is(p,()=>cinema.active&&!MilkyWay.isOpen,'Studio');
 // Search.
 await p.click('#xSearch');await p.fill('#xTerm','milky way');await p.click('#xHits button:has-text("Milky Way")');await isOpen(p,'search');
 await p.close();

 // Pinch: two fingers closing on the Space canvas cross into the model.
 p=await open('?scene=space',{viewport:{width:1024,height:1366}});await is(p,()=>mode===1&&!previewStars&&document.body.dataset.scene==='space','Space');await settle(p);
 const cdp=await p.context().newCDPSession(p),touch=(type,gap)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:gap==null?[]:[{x:512-gap,y:700,id:1},{x:512+gap,y:700,id:2}]});
 for(let i=0;i<12&&!await p.evaluate(()=>MilkyWay.isOpen);i++){
  await touch('touchStart',150);for(let g=150;g>=30;g-=10)await touch('touchMove',g);await touch('touchEnd')
 }
 await isOpen(p,'pinch');
 const near=await p.evaluate(()=>MilkyWay.camera.D);
 await touch('touchStart',150);for(let g=150;g>=30;g-=10)await touch('touchMove',g);await touch('touchEnd');
 assert.ok(await p.evaluate(()=>MilkyWay.camera.D)>near*2,'pinch does not zoom the model');
 await p.close();

 // A link alone, on a phone, with a target beneath it.
 p=await open('?galaxy=1&target=host:TRAPPIST-1',{viewport:{width:390,height:844}});await isOpen(p,'link with target');
 assert.equal(await p.evaluate(()=>MilkyWay.param()),'1');
 await p.setViewportSize({width:844,height:390});await p.waitForTimeout(600);
 assert.equal(await p.evaluate(()=>MilkyWay.param()),'1','rotation loses the framing');
 const small=await p.$$eval('#milkyWay button',list=>list.filter(e=>{const r=e.getBoundingClientRect();return r.width&&(r.width<44||r.height<44)}).map(e=>e.textContent));
 assert.deepEqual(small,[],'targets under 44 px');
 await p.close();
 assert.deepEqual(errors,[]);await browser.close();
 console.log('galaxy browser flows passed (headless Chromium, not a device)')
})().catch(e=>{console.error(e);process.exit(1)});
