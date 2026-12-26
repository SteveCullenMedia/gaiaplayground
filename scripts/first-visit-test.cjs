// Task 072: the first-visit guide in Chromium at the four target sizes (headless software rendering, not a device).
//   BASE_URL=http://127.0.0.1:8765 node scripts/first-visit-test.cjs [screenshot-dir]
const {chromium}=require('playwright'),assert=require('assert/strict');
const BASE=process.env.BASE_URL||'http://127.0.0.1:8765',SHOTS=process.argv[2];
(async()=>{
 const browser=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
 let failed=0;
 for(const [w,h] of [[390,844],[1024,1366],[1366,1024],[1512,982]]){
  const ctx=await browser.newContext({viewport:{width:w,height:h},serviceWorkers:'block',reducedMotion:'reduce',hasTouch:w<1400});
  const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  const card=page.locator('#firstGuide'),wait=ms=>page.waitForTimeout(ms);
  const state=()=>page.evaluate(()=>({open:FirstVisit.isOpen,step:FirstVisit.step,url:location.search,begin:!document.getElementById('begin').hidden}));
  // How much of any reachable control the card hides, in square pixels.
  const hidden=()=>page.evaluate(()=>{
   const box=document.getElementById('firstGuide'),b=box.getBoundingClientRect(),out=[];
   const scan=(doc,dx,dy)=>{for(const el of doc.querySelectorAll('button,input,select,summary,a[href]')){
    if(box.contains(el))continue;const r=el.getBoundingClientRect();if(r.width<4||r.height<4)continue;
    const x=Math.max(0,Math.min(b.right,r.right+dx)-Math.max(b.left,r.left+dx)),y=Math.max(0,Math.min(b.bottom,r.bottom+dy)-Math.max(b.top,r.top+dy));
    if(!x||!y)continue;
    box.style.visibility='hidden';const at=doc.elementFromPoint(r.left+r.width/2,r.top+r.height/2);box.style.visibility='';
    if(at&&(el===at||el.contains(at)))out.push((el.id||el.textContent.trim().slice(0,30))+' '+Math.round(x*y))
   }};
   scan(document,0,0);
   const f=!document.getElementById('bench').hidden&&document.querySelector('#bench iframe');
   if(f){const r=f.getBoundingClientRect();scan(f.contentDocument,r.left,r.top)}
   return {out,inside:b.left>=0&&b.top>=0&&b.right<=innerWidth&&b.bottom<=innerHeight,size:Math.round(b.width)+'x'+Math.round(b.height),folded:box.classList.contains('folded')}
  });
  const look=async n=>{
   await wait(7000);
   const r=await hidden();
   console.log(`${w}x${h} card ${n}: ${r.size}${r.folded?' (folded)':''} covers ${r.out.length?r.out.join(', '):'no controls'}`);
   if(!r.inside){console.log('  FAIL card leaves the viewport');failed++}
   if(r.out.length){console.log('  FAIL card covers controls');failed++}
   if(SHOTS)await page.screenshot({path:`${SHOTS}/guide-${n}-${w}x${h}.png`})
  };
  await page.goto(BASE+'/explorer/');await card.waitFor();
  assert.deepEqual(await state().then(s=>[s.open,s.step,s.begin]),[true,0,false],'first visit opens the guide in place of the welcome card');
  await look(1);
  for(let n=2;n<=5;n++){
   await page.click('#fgNext');await page.waitForFunction(()=>!document.getElementById('fgNext').disabled,null,{timeout:30000});
   await look(n);
   const s=await state();assert.equal(s.step,n-1);
   if(n===2)assert.match(s.url,/system=HD(\+|%20)189733/);
   if(n===3){assert.equal(await page.evaluate(()=>document.body.dataset.desk),'research');
    assert.equal(await page.evaluate(()=>document.querySelector('#bench iframe').contentWindow.activeTarget().planet),'HD 189733 b')}
   if(n===4){
    assert.equal(await page.evaluate(()=>cinema.active&&cinema.project(false).documentary),'HD 189733 b');
    // Reload keeps the card and the film.
    await page.reload();await card.waitFor();await wait(5000);
    assert.equal((await state()).step,3,'reload keeps the step');
    // Browser Back keeps the card and the view together.
   }
  }
  await page.click('#fgNext');await wait(1500);
  assert.equal((await state()).open,false);
  // Seen: a new visit shows the usual starting choices, not the guide.
  await page.evaluate(()=>sessionStorage.clear());await page.goto(BASE+'/explorer/');await wait(2500);
  assert.deepEqual(await state().then(s=>[s.open,s.begin]),[false,true],'seen once');
  // Replay from Help, by keyboard; Escape closes it.
  await page.click('#skip');await page.click('#deskHelp');await page.click('#replayGuide');
  await page.waitForFunction(()=>document.activeElement?.id==='fgNext',null,{timeout:15000});
  await page.keyboard.press('Enter');await page.waitForFunction(()=>FirstVisit.step===1&&!document.getElementById('fgNext').disabled,null,{timeout:30000});
  await page.evaluate(()=>history.back());await wait(2500);
  assert.equal((await state()).step,0,'Back returns the card with the view');
  await page.focus('#fgNext');await page.keyboard.press('Escape');
  assert.equal((await state()).open,false,'Escape skips');
  // A shared link never opens the guide; skipping the first card leaves the starting choices.
  await page.evaluate(()=>{localStorage.clear();sessionStorage.clear()});
  await page.goto(BASE+'/explorer/?system=HD%20189733%20b');await wait(3000);
  assert.equal((await state()).open,false,'links open what they name');
  await page.goto(BASE+'/explorer/');await card.waitFor();await page.click('#fgSkip');
  assert.deepEqual(await state().then(s=>[s.open,s.begin]),[false,true]);
  for(const e of errors){console.log('  FAIL page error: '+e);failed++}
  await ctx.close()
 }
 await browser.close();
 if(failed){console.log('first-visit: '+failed+' failures');process.exit(1)}
 console.log('first-visit: ok at 390x844, 1024x1366, 1366x1024, 1512x982')
})().catch(e=>{console.error(e.message);process.exit(1)});
