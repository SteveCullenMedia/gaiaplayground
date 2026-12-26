// Task 070: accessibility audit and keyboard smoke test for Explorer and Research (headless Chromium, not a device).
// Test-only: axe-core is not in the repo. tools/check.sh installs it in a temp dir and runs this; by hand:
//   npm install --prefix /tmp/gaia-axe axe-core@4.14.1
//   python3 -m http.server 8765 --bind 127.0.0.1 --directory dist
//   AXE=/tmp/gaia-axe/node_modules/axe-core/axe.min.js node scripts/a11y-audit.cjs
// SIZE=390x844 changes the viewport. Exit 1 on any violation or failed keyboard check.
const {chromium}=require('playwright'),fs=require('fs');
const AXE=process.env.AXE&&fs.readFileSync(process.env.AXE,'utf8');
const B=process.env.BASE_URL||'http://127.0.0.1:8765';
const click=id=>p=>p.evaluate(id=>document.getElementById(id).click(),id);
const states=[
 ['sky-welcome','/explorer/'],
 ['sky','/explorer/',p=>p.evaluate(()=>{document.getElementById('begin').hidden=true})],
 ['sky-search','/explorer/',click('xSearch')],['sky-library','/explorer/',click('xLibrary')],['sky-help','/explorer/',click('deskHelp')],
 ['space','/explorer/?constellation=Orion'],['spaceflight','/explorer/?space=Solar%20System&maps=0'],
 ['systems','/explorer/?system=WASP-12%20b'],['sol','/explorer/?system=Solar%20System&maps=0'],['earth','/explorer/?scene=earth'],
 ['studio','/explorer/?film=HD%20189733%20b'],['research-plan','/explorer/research/?tab=plan'],['research-etz','/explorer/research/?etz=1'],
 ['skyfrom','/explorer/?from=Europa&at=1798300000000&maps=0'],
 ['eclipse-solar','/explorer/?system=Earth&eclipse=s20270802'],['eclipse-lunar','/explorer/?system=Moon&eclipse=l20281231']
];
let failed=0;
const check=(ok,what)=>{console.log((ok?'ok   ':'FAIL ')+what);if(!ok)failed++};
(async()=>{
 const size=(process.env.SIZE||'1366x1024').split('x').map(Number);
 const browser=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
 const open=async url=>{
  const context=await browser.newContext({viewport:{width:size[0],height:size[1]},serviceWorkers:'block',reducedMotion:'reduce'}),page=await context.newPage();
  page.errors=[];page.on('pageerror',e=>page.errors.push(e.message));
  await page.goto(B+url);await page.waitForTimeout(4000);return page
 };
 if(AXE){
  let total=0;
  // Three pages at a time keeps the audit near a minute; the keyboard checks below run alone.
  const audit=async([name,url,after])=>{
   const page=await open(url);if(after){await after(page);await page.waitForTimeout(1500)}
   const found=[];
   for(const frame of page.frames()){
    if(frame.url()==='about:blank')continue;
    await frame.evaluate(AXE);
    const r=await frame.evaluate(()=>axe.run(document,{iframes:false,runOnly:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']}));
    for(const v of r.violations)found.push(v.id+'×'+v.nodes.length+' '+v.nodes[0].target.join(' '))
   }
   check(!found.length&&!page.errors.length,'axe '+name+' '+[...found,...page.errors].join(' | '));total+=found.length;
   await page.context().close()
  };
  for(let i=0;i<states.length;i+=3)await Promise.all(states.slice(i,i+3).map(audit));
  console.log('axe rule violations: '+total)
 }else console.log('AXE not set: keyboard checks only');

 let page=await open('/explorer/');
 await page.evaluate(()=>{document.getElementById('begin').hidden=true});
 await page.keyboard.press('Tab');
 check(await page.evaluate(()=>document.activeElement.textContent==='Skip to the view'&&getComputedStyle(document.activeElement).outlineStyle==='solid'),'first Tab is a visible skip link');
 await page.keyboard.press('Enter');
 check(await page.evaluate(()=>document.activeElement.id==='space'),'skip link reaches the star map');
 const sky=()=>page.evaluate(()=>[lon,lat,fov].join());
 let before=await sky();await page.keyboard.press('ArrowRight');await page.keyboard.press('+');
 check(before!==await sky(),'arrows and plus move the sky map');
 await page.click('#dest-space');await page.waitForTimeout(2500);
 check(/^Space/.test(await page.evaluate(()=>document.getElementById('gxLive').textContent)),'view change is announced');
 const orbit=()=>page.evaluate(()=>[yaw,dist].join());
 await page.focus('#space');before=await orbit();await page.keyboard.press('ArrowLeft');await page.keyboard.press('-');
 check(before!==await orbit(),'arrows and minus move local space');
 await page.context().close();

 page=await open('/explorer/?system=WASP-12%20b');
 check(await page.evaluate(()=>/WASP-12 b/.test(gxAboutTitle.textContent)&&/Orbital period: /.test(gxAbout.textContent)),'selected planet has a text description');
 const view=()=>page.evaluate(()=>{const s=observatory.snapshot();return [s.rotation,s.zoom].join()});
 await page.focus('#obCanvas');before=await view();await page.keyboard.press('ArrowRight');await page.keyboard.press('+');
 check(before!==await view(),'arrows and plus move the system view');
 await page.context().close();

 page=await open('/explorer/?film=HD%20189733%20b');
 await page.waitForTimeout(2000);await page.click('#csAudio');await page.click('#gxCcToggle');await page.waitForTimeout(900);
 check(await page.evaluate(()=>/HD 189733 b/.test(gxCaptions.textContent)&&/Illustration/.test(gxCaptions.textContent)),'film captions show title and source tag');
 check(await page.evaluate(()=>document.getElementById('space').tabIndex===-1),'one Tab stop for the film preview');
 await page.context().close();
 page=await open('/explorer/?system=Moon&eclipse=l20281231');
 const inside=()=>page.evaluate(()=>!!document.activeElement.closest('#eclipseDialog'));
 check(await inside(),'eclipse panel takes focus');
 await page.keyboard.press('Tab');
 check(await inside()&&await page.evaluate(()=>getComputedStyle(document.activeElement).outlineStyle==='solid'),'Tab stays in the eclipse panel with a visible ring');
 await page.keyboard.press('Escape');await page.waitForTimeout(400);
 check(await page.evaluate(()=>!document.getElementById('eclipseDialog').open),'Escape closes the eclipse panel');
 await page.context().close();
 await browser.close();
 console.log(failed?'A11Y_FAIL '+failed:'A11Y_OK');process.exit(failed?1:0)
})();
