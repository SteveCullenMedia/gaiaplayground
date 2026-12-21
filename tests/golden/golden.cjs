// Golden-image and smoke suite for Gaia Explorer and Playground. Playwright and Chromium only.
// Usage: BASE_URL=http://127.0.0.1:8765 node tests/golden/golden.cjs [routeName ...]
//   UPDATE_GOLDEN=1  rewrite baselines and print which changed
//   GOLDEN_DIFF_DIR  where failure PNGs go (default /tmp/golden-diff)
// Every route is rendered at 640x480, DPR 1, reduced motion, with Date and timers frozen at CLOCK, so a
// repeat render is identical in software WebGL. These are correctness goldens for headless Chromium with
// SwiftShader, not device GPU output.
const fs=require('fs'),path=require('path');
const {chromium}=require('playwright');
const png=require('./png.cjs'),routes=require('./routes.cjs');

const BASE=process.env.BASE_URL||'http://127.0.0.1:8765';
const CLOCK='2026-12-21T04:00:00Z',VIEW={width:640,height:480};
const TOL=8,MAX_FRACTION=0.002,BLOCK_TOL=4;       // per-channel 8/255, 0.2% of pixels, mean 4/255 in any 8x8 tile
const BASELINES=path.join(__dirname,'baselines'),DIFFS=process.env.GOLDEN_DIFF_DIR||'/tmp/golden-diff';
const UPDATE=process.env.UPDATE_GOLDEN==='1';
const wanted=process.argv.slice(2);

const failures=[],updated=[];
const fail=(route,msg)=>{failures.push(route+': '+msg);console.log('  FAIL '+msg)};

async function settle(page){
  // Frames run on the frozen clock while fetches and decoding finish in real time, so alternate them.
  for(let i=0;i<8;i++){await page.clock.runFor(1000);await page.waitForTimeout(150)}
}

async function visibleInViewport(loc,label,route){
  const el=loc.first();
  if(!(await loc.count())){return fail(route,label+' is missing')}
  if(!(await el.isVisible()))return fail(route,label+' is not visible');
  const b=await el.boundingBox();
  if(!b||b.width<4||b.height<4)return fail(route,label+' has no size');
  if(b.x+b.width<1||b.y+b.height<1||b.x>VIEW.width-1||b.y>VIEW.height-1)fail(route,label+' is outside the viewport');
}

function check(name,shot,sourceRoute){
  const base=path.join(BASELINES,name+'.png'),img=png.halve(png.decode(shot));
  const out=png.encode(img);
  if(UPDATE){
    let note='new';
    if(fs.existsSync(base)){
      const old=png.decode(fs.readFileSync(base)),r=png.compare(old,img,{tol:TOL});
      note=r.sizeMismatch?'changed (size)':r.diffPixels||r.blockMean>BLOCK_TOL?`changed (${(100*r.fraction).toFixed(3)}% pixels, block mean ${r.blockMean.toFixed(2)})`:'unchanged';
    }
    if(note!=='unchanged'){fs.writeFileSync(base,out);updated.push(name+' '+note)}
    console.log('  baseline '+name+': '+note+' ('+(fs.existsSync(base)?fs.statSync(base).size:0)+' bytes)');
    return
  }
  if(!fs.existsSync(base))return fail(sourceRoute,'no baseline for '+name+' (run UPDATE_GOLDEN=1 tools/golden.sh)');
  const expected=png.decode(fs.readFileSync(base)),r=png.compare(expected,img,{tol:TOL});
  const bad=r.sizeMismatch||r.fraction>MAX_FRACTION||r.blockMean>BLOCK_TOL;
  console.log(`  ${name}: ${(100*(r.fraction||0)).toFixed(3)}% pixels differ, worst 8x8 tile mean ${(r.blockMean||0).toFixed(2)}/255${bad?' FAIL':''}`);
  if(bad){
    fs.mkdirSync(DIFFS,{recursive:true});
    const files={expected:path.join(DIFFS,name+'.expected.png'),actual:path.join(DIFFS,name+'.actual.png')};
    fs.writeFileSync(files.expected,fs.readFileSync(base));fs.writeFileSync(files.actual,out);
    if(r.diff){files.diff=path.join(DIFFS,name+'.diff.png');fs.writeFileSync(files.diff,png.encode(r.diff))}
    fail(sourceRoute,`${name} differs from its baseline (${(100*r.fraction).toFixed(3)}% pixels, tile mean ${r.blockMean.toFixed(2)} at ${r.blockAt}). See ${Object.values(files).join(' ')}`)
  }
}

(async()=>{
  const t0=Date.now();
  const browser=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
  const list=routes.filter(r=>!r.same);
  for(const route of list){
    if(wanted.length&&!wanted.includes(route.name)&&!routes.some(x=>x.same===route.name&&wanted.includes(x.name)))continue;
    const t1=Date.now();console.log('route '+route.name+'  '+route.url);
    const ctx=await browser.newContext({viewport:VIEW,deviceScaleFactor:1,reducedMotion:'reduce',serviceWorkers:'block',timezoneId:'UTC',locale:'en-US'});
    const page=await ctx.newPage(),errors=[];
    page.on('pageerror',e=>errors.push('page error: '+String(e.message).split('\n')[0]));
    await page.addInitScript(()=>{window.__golden=[];window.addEventListener('unhandledrejection',e=>window.__golden.push(String(e.reason&&e.reason.stack||e.reason).split('\n')[0]))});
    await page.clock.install({time:new Date(CLOCK)});
    try{
      await page.goto(BASE+route.url,{waitUntil:'load',timeout:30000});
      await settle(page);
      if(route.after){await route.after(page);await page.clock.runFor(600);await page.waitForTimeout(200)}
      for(const sel of route.controls||[])await visibleInViewport(page.locator(sel),sel,route.name);
      if(route.frameControls){
        const f=page.frames().find(f=>f.url().includes(route.frameControls.match));
        if(!f)fail(route.name,'frame '+route.frameControls.match+' not found');
        else for(const sel of route.frameControls.selectors)await visibleInViewport(f.locator(sel),'frame '+sel,route.name)
      }
      if(route.gl){
        const g=await page.evaluate(()=>({gl:typeof gl!=='undefined'&&gl!==null&&!gl.isContextLost(),picker:typeof picker!=='undefined'&&picker!==null}));
        if(!g.gl)fail(route.name,'WebGL is not active (app.js fell back to the 2D renderer; check the shader compile warning)');
        if(!g.picker)fail(route.name,'the picking shader program is missing');
      }
      const rejections=await page.evaluate(()=>window.__golden||[]);
      for(const r of rejections)errors.push('unhandled rejection: '+r);
      for(const e of errors)fail(route.name,e);
      for(const r of routes.filter(r=>r===route||r.same===route.name)){
        const shot=r.shot?Buffer.from((await r.shot(page)).split(',')[1],'base64'):await page.screenshot({animations:'disabled'});
        check(r.name,shot,route.name)
      }
    }catch(e){fail(route.name,'run error: '+String(e.message).split('\n')[0])}
    await ctx.close();console.log('  '+(Date.now()-t1)+' ms')
  }
  await browser.close();
  console.log('golden total '+((Date.now()-t0)/1000).toFixed(1)+' s');
  if(UPDATE){console.log(updated.length?'Updated baselines:\n  '+updated.join('\n  '):'No baselines changed.');if(failures.length){console.log('Assertion failures while updating:\n  '+failures.join('\n  '));process.exit(1)}process.exit(0)}
  if(failures.length){console.log('\nGOLDEN_FAIL ('+failures.length+')\n  '+failures.join('\n  '));process.exit(1)}
  console.log('GOLDEN_OK')
})().catch(e=>{console.error(e);process.exit(2)});
