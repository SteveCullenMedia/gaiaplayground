// Variable stars (task 068). Part 1 (Node): the packed data against itself and the shipped sample. Part 2 (headless
// Chromium, SwiftShader; skipped without Playwright): marks, card, link, reload, keyboard, reduced motion, phone.
// Nothing printed here is a device measurement.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),zlib=require('node:zlib'),{spawn}=require('node:child_process');
const dist=path.join(__dirname,'../dist'),dir=path.join(dist,'explorer/variables');
const json=n=>JSON.parse(fs.readFileSync(path.join(dir,n),'utf8'));
const index=json('index.json');

assert.equal(index.release,'Gaia DR4');assert.match(index.licence,/CC BY-NC 3\.0 IGO/);
const ids=new Set(index.stars.map(s=>s.id));assert.equal(ids.size,index.stars.length,'one entry per star');
for(const [cls,c] of Object.entries(index.counts))assert.equal(index.stars.filter(s=>s.c===cls).length,c.shown,cls+' count');
assert.deepEqual(Object.keys(index.counts),['cep','rrl','eb','lpv']);
const shards=new Map();let points=0;const aligned={cep:[0,0],rrl:[0,0],eb:[0,0]};
for(const s of index.stars){
 assert.match(s.id,/^\d{1,20}$/);assert.ok(s.P>0&&s.A>0&&s.pc>0&&s.n>=20,'values '+s.id);
 if(!shards.has(s.shard))shards.set(s.shard,json(s.shard+'.json'));
 const c=shards.get(s.shard)[s.id];
 assert.ok(c,'curve '+s.id);assert.equal(c.p.length,s.n);assert.equal(c.m.length,s.n);points+=s.n;
 assert.ok(c.p.every((v,i)=>Number.isInteger(v)&&v>=0&&v<10000&&(!i||v>=c.p[i-1])),'phases sorted '+s.id);
 assert.ok(c.m.every(v=>v>0&&v<30000),'magnitudes '+s.id);
 // Folding check: a wrong time system or period would scatter the extreme of the curve over all phases.
 if(aligned[s.c]){
  const bins=Array.from({length:20},()=>[]);c.p.forEach((p,i)=>bins[Math.floor(p/500)].push(c.m[i]));
  const med=bins.map(b=>b.length?b.sort((a,b)=>a-b)[b.length>>1]:NaN),sign=s.c==='eb'?-1:1;
  let best=0;med.forEach((m,i)=>{if(Number.isFinite(m)&&(!Number.isFinite(med[best])||m*sign<med[best]*sign))best=i});
  aligned[s.c][1]++;if(best<=2||best>=17)aligned[s.c][0]++
 }
}
for(const [cls,[ok,n]] of Object.entries(aligned))assert.ok(ok>=n*(cls==='eb'?.8:.95),cls+': phase 0 holds the '+(cls==='eb'?'eclipse':'maximum')+' for '+ok+'/'+n);
assert.equal([...fs.readdirSync(dir)].length,shards.size+1,'no stale shard');

// Every packed star is the sample's own row: same source ID, same direction and distance.
async function sampleRows(){
 const app=fs.readFileSync(path.join(dist,'app.js'),'utf8'),tiers=JSON.parse(app.match(/^const tiers=(\[.*\]);$/m)[1]);
 let decoded;const self={postMessage:d=>{decoded=d}};
 vm.runInNewContext(fs.readFileSync(path.join(dist,'decode.js'),'utf8'),{self,Blob,Response,DecompressionStream});
 let start=0,checked=0;
 for(const t of tiers)for(const {path:file,n} of t.parts){
  const mine=index.stars.filter(s=>s.row>=start&&s.row<start+n);
  if(mine.length){
   const b=fs.readFileSync(path.join(dist,file.split('?')[0]));decoded=null;
   await self.onmessage({data:[b.buffer.slice(b.byteOffset,b.byteOffset+b.length),n,start]});
   const groups=new Uint32Array(decoded,0,4)[2],off=16+32*groups,v=new Float32Array(decoded,off,n*7),id=new BigUint64Array(decoded,off+28*n,n);
   for(const s of mine){
    const i=s.row-start,[x,y,z]=[v[i*7],v[i*7+1],v[i*7+2]],pc=Math.hypot(x,y,z);
    assert.equal(id[i].toString(),s.id,'row '+s.row);assert.ok(Math.abs(pc-s.pc)<.2,'distance '+s.id);
    assert.ok(Math.abs(Math.asin(z/pc)*180/Math.PI-s.b)<.01,'latitude '+s.id);checked++
   }
  }
  start+=n
 }
 assert.equal(checked,index.stars.length);
 console.log('OK · variable pack: '+index.stars.length+' stars, '+points+' transits, rows match the sample; phase 0 '+JSON.stringify(aligned))
}

let chromium;try{({chromium}=require('playwright'))}catch{console.log('SKIP: variable-star browser checks (playwright not available)')}
async function browserChecks(){
 const port=8799,srv=spawn('python3',['-m','http.server',String(port),'--bind','127.0.0.1','--directory',dist],{stdio:'ignore'});
 let browser;
 try{
  await new Promise(r=>setTimeout(r,800));
  try{browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})}catch{console.log('SKIP: variable-star browser checks (no browser)');return}
  const base='http://127.0.0.1:'+port+'/explorer/',errors=[];
  const open=async(viewport,extra={})=>{const p=await browser.newPage({viewport,...extra});p.on('pageerror',e=>errors.push(e.message));return p};
  const p=await open({width:1366,height:1024});
  await p.goto(base);await p.waitForFunction('window.ExplorerURL&&typeof Variables!=="undefined"');
  assert.equal(await p.evaluate(()=>Variables.index),null,'nothing loads until asked');
  if(!await p.locator('#var-rrl').isVisible())await p.click('#collapse');
  await p.click('#var-rrl');await p.waitForFunction('Variables.spots.length>0',null,{timeout:60000});
  assert.match(await p.evaluate(()=>location.search),/vars=rrl/);
  // Tap a mark: the card opens with its curve, plays, and the address names the star.
  const spot=await p.evaluate(()=>{const at=Variables.spots.find(([x,y])=>x>420&&x<innerWidth-120&&y>160&&y<innerHeight-160&&document.elementFromPoint(x,y)===cv);return at&&[at[0],at[1],at[2].id]});
  assert.ok(spot,'a mark in the open sky');
  await p.mouse.click(spot[0],spot[1]);
  await p.waitForSelector('#targetInspector .var-curve',{state:'visible',timeout:30000});
  const id=await p.evaluate(()=>Variables.selected.id);
  await p.waitForFunction(()=>!document.querySelector('.var-fig [role=status]'),null,{timeout:30000});
  assert.match(await p.evaluate(()=>location.search),new RegExp('var='+id));
  const a=await p.locator('#targetInspector .var-controls input').inputValue();await p.waitForTimeout(700);
  assert.notEqual(await p.locator('#targetInspector .var-controls input').inputValue(),a,'the phase moves');
  const text=await p.locator('#targetInspector .var-card').innerText();
  for(const want of ['RR Lyrae','Observed','Derived','Illustration','Gaia DR4','real period'])assert.ok(text.includes(want),'card says '+want);
  // Keyboard: the button pauses, the slider scrubs.
  await p.focus('#targetInspector .var-play');await p.keyboard.press('Enter');
  await p.focus('#targetInspector .var-controls input');await p.keyboard.press('ArrowRight');
  const b=await p.locator('#targetInspector .var-controls input').inputValue();await p.waitForTimeout(500);
  assert.equal(await p.locator('#targetInspector .var-controls input').inputValue(),b,'paused');
  // Reload keeps the marks and the open star; closing drops the star from the address.
  await p.reload();await p.waitForSelector('#targetInspector .var-curve',{state:'visible',timeout:60000});
  assert.equal(await p.evaluate(()=>Variables.selected.id),id);assert.deepEqual(await p.evaluate(()=>Variables.shown),['rrl']);
  await p.keyboard.press('Escape');await p.waitForFunction('!Variables.selected');
  const after=await p.evaluate(()=>location.search);assert.ok(after.includes('vars=rrl')&&!after.includes('var='),after);
  // Systems covers the sky: no marks there, and they come back.
  await p.click('#dest-systems');await p.waitForFunction('observatory.active&&Variables.spots.length===0',null,{timeout:60000});
  // Sky comes back zoomed on the Systems host; Home shows the whole map, marks included.
  await p.click('#dest-sky');await p.waitForFunction('!observatory.active&&!mode',null,{timeout:60000});
  await p.click('#home');await p.waitForFunction('Variables.spots.length>0',null,{timeout:60000});
  // Space: a sampled variable's small card carries the figure.
  await p.click('#dest-space');await p.waitForFunction('mode===1&&!previewStars',null,{timeout:120000});
  const inTier=await p.evaluate(()=>{const s=Variables.index.stars.find(s=>s.row<starCount);if(!s)return null;details({index:s.row});return s.id});
  assert.ok(inTier,'a packed variable in the first tier');
  await p.waitForSelector('#idata .var-curve',{state:'visible',timeout:30000});
  assert.equal(await p.evaluate(()=>Variables.selected.id),inTier);
  await p.click('#unpick');assert.equal(await p.evaluate(()=>Variables.selected),null);
  // Reduced motion: nothing plays until asked.
  const q=await open({width:390,height:844},{hasTouch:true,isMobile:true,reducedMotion:'reduce'});
  await q.goto(base+'?var='+id);await q.waitForSelector('#targetInspector .var-curve',{state:'visible',timeout:60000});
  await q.waitForFunction(()=>!document.querySelector('.var-fig [role=status]'),null,{timeout:30000});
  assert.equal(await q.locator('#targetInspector .var-play').innerText(),'Play');
  const c=await q.locator('#targetInspector .var-controls input').inputValue();await q.waitForTimeout(600);
  assert.equal(await q.locator('#targetInspector .var-controls input').inputValue(),c,'still');
  const small=await q.evaluate(()=>[...document.querySelectorAll('#targetInspector .var-card button,#targetInspector .var-card input,#targetInspector .var-card a')].filter(e=>e.offsetParent&&e.getBoundingClientRect().height<43.5).map(e=>e.textContent||e.type));
  assert.deepEqual(small,[],'touch targets');
  const wide=await q.evaluate(()=>{const d=document.getElementById('targetInspector');return d.scrollWidth-d.clientWidth});
  assert.ok(wide<=0,'no sideways scroll');
  assert.deepEqual(errors,[],'page errors');
  console.log('OK · variable stars in the app: marks, tap, card, link, reload, keyboard, Systems, Space, reduced motion, phone')
 }finally{await browser?.close();srv.kill()}
}
module.exports=sampleRows().then(()=>chromium?browserChecks():undefined);
