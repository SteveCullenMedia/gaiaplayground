// GPU stellar surface (dist/explorer/star-gl.js) against the CPU path in
// tours.js disk(). Part 1 runs in Node and checks that the shader's UV and
// rotation maths (ported line by line in StarGL.uv) lands on the same map
// texel as starUV()+spin. Part 2 needs Playwright + Chromium (software
// WebGL, so it checks correctness, not device speed); without a browser it
// skips with a message and never fails CI.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const dist=path.join(__dirname,'../dist');
const read=name=>fs.readFileSync(path.join(dist,name),'utf8');
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));

// ---- Part 1: UV and rotation maths (Node) ----
const document={createElement(){
 return {getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){}})}
}};
const tours=read('explorer/tours.js').replace(/return \{(starFrame,)?hotSurface,/,'return {starUV,starFrame,sphere,surface,hotSurface,');
const T=Function('document','get','clamp',read('orbits.js')+'\n'+read('explorer/stellar-class.js')+'\n'+tours+';return Tours')(document,async n=>JSON.parse(read(n)),clamp);
const G=Function('document',read('explorer/star-gl.js')+';return StarGL')(document);
assert.equal(G.active(),false,'Default remains the CPU path');
assert.equal(G.disk({}),null,'Disabled renderer declines without throwing');

let seed=7;
const random=()=>{seed=(Math.imul(seed,1103515245)+12345)>>>0;return seed/4294967296};
const unit=v=>{const d=Math.hypot(...v);return v.map(x=>x/d)};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function camera(){
 // A free camera somewhere around the star, steered off the line of sight.
 const eye=unit([random()-.5,random()-.5,random()-.5]).map(x=>x*(2+20*random()));
 const look=unit(eye.map(x=>-x+(random()-.5)*.075*Math.hypot(...eye)));
 const r=unit(cross(look,[0,1,0])),u=cross(r,look);
 return {eye,f:look,r,u}
}
const W=768,H=384;
function compare(frame,n,turn,label){
 const mesh=T.sphere(n);mesh.axes=null;T.starUV(mesh,frame);
 let worst=0,count=0;
 for(let i=0;i<n*n;i++){
  const k=i*5,col=i%n,row=Math.floor(i/n);
  const port=G.uv(frame,n,col+.5,n-row-.5,turn,W,H);
  const visible=mesh.image.data[i*4+3]>0;
  const x=(col+.5)*2/n-1,y=(row+.5)*2/n-1,edge=Math.abs(1-x*x-y*y+2/n)<1e-9;
  if(!edge)assert.equal(!!port,visible,label+': same silhouette');
  if(!port||!visible)continue;
  const a=mesh.normal,z=a[k+2];
  // Exact pole (atan2 of two zeros) has no defined longitude.
  const q=[frame[0]*a[k]+frame[3]*a[k+1]+frame[6]*z,frame[2]*a[k]+frame[5]*a[k+1]+frame[8]*z];
  if(Math.abs(q[0])+Math.abs(q[1])<1e-9)continue;
  const u=((a[k+3]+turn)*W)%W,v=a[k+4]*(H-1);
  // Surface distance in texels: longitude error shrinks by cos(latitude).
  let du=Math.abs(port[0]-u);du=Math.min(du,W-du)*Math.sqrt(Math.max(0,1-port[2]*port[2]));
  worst=Math.max(worst,du,Math.abs(port[1]-v));count++
 }
 assert(count>n*n*.7,label+': disk covered');
 // The CPU mesh keeps normals and UVs in Float32Array (about 5e-5 texel
 // on a 768 px map, amplified by asin near the frame's pole), so the
 // bound is 5e-3 texel: 1/200 of a texel, far below a visible shift.
 assert(worst<5e-3,label+': texel offset '+worst);
 return worst
}
let worst=0,frames=0;
for(let i=0;i<40;i++){
 const tilt=(random()-.5)*1.12,turn=random(),n=i%3?384:96;
 const view=i%2?camera():{rotation:(random()-.5)*7,tilt:(random()-.5)*3};
 worst=Math.max(worst,compare(T.starFrame(view,tilt),n,turn,'random frame '+i));frames++
}
// Spin: the same wrapped longitude for long and negative times.
for(const star of ['kap And','KELT-9','TRAPPIST-1'].map(n=>({star:true,name:n,temp:{'kap And':11900,'KELT-9':10170,'TRAPPIST-1':2566}[n]}))){
 const map=T.surface(star,true),spin=map.photosphere.spin;
 for(const t of [-71.5,-1,0,.4,3.6,1e4+.123]){
  const turn=G.uniforms({map,t,temp:star.temp}).turn;
  assert(Math.abs(turn-((spin*t)%1+1)%1)<1e-15&&turn>=0&&turn<1,'spin wraps like the CPU flow');
  worst=Math.max(worst,compare(T.starFrame(null,map.photosphere.tilt),96,turn,star.name+' t='+t));frames++
 }
}
// A drag and its exact reverse: every step agrees with the CPU, and the
// reverse lands on the starting surface point bit for bit.
for(const free of [false,true]){
 let view=free?camera():{rotation:.3,tilt:.9};
 const start=T.starFrame(view,.21),steps=[];
 for(let i=0;i<24;i++){
  const d=[(random()-.5)*.2,(random()-.5)*.2];steps.push(d);
  view=free?orbit(view,d[0],d[1]):{rotation:view.rotation+d[0],tilt:view.tilt+d[1]};
  worst=Math.max(worst,compare(T.starFrame(view,.21),96,.37,'drag '+i));frames++
 }
 for(const d of steps.reverse())view=free?orbit(view,-d[0],-d[1],true):{rotation:view.rotation-d[0],tilt:view.tilt-d[1]};
 const end=T.starFrame(view,.21);
 assert(end.every((v,i)=>Math.abs(v-start[i])<1e-9),'reverse drag restores the frame');
 const a=G.uv(start,384,200.5,180.5,.37,W,H),b=G.uv(end,384,200.5,180.5,.37,W,H);
 assert(Math.abs(a[0]-b[0])<1e-6&&Math.abs(a[1]-b[1])<1e-6,'reverse drag restores the surface point')
}
// Rotate a free camera about the star (yaw about its up, pitch about its right).
function orbit(c,yaw,pitch,undo){
 const rot=(v,axis,a)=>{const k=unit(axis),cs=Math.cos(a),sn=Math.sin(a),d=k[0]*v[0]+k[1]*v[1]+k[2]*v[2],x=cross(k,v);return v.map((x0,i)=>x0*cs+x[i]*sn+k[i]*d*(1-cs))};
 const apply=(c,axis,a)=>({eye:rot(c.eye,axis,a),f:rot(c.f,axis,a),r:rot(c.r,axis,a),u:rot(c.u,axis,a)});
 // Fixed world axes so the inverse is the reverse sequence.
 return undo?apply(apply(c,[1,0,0],pitch),[0,1,0],yaw):apply(apply(c,[0,1,0],yaw),[1,0,0],pitch)
}
// Pure zoom keeps the hemisphere: same frame, same texel at every pixel.
{
 const c=camera(),near={...c,eye:c.eye.map(x=>x*.31)},far={...c,eye:c.eye.map(x=>x*7)};
 const f0=T.starFrame(c,.4);
 for(const v of [near,far]){
  const f=T.starFrame(v,.4);
  assert(f.every((x,i)=>Math.abs(x-f0[i])<1e-12),'zoom leaves the frame unchanged');
  for(const [x,y] of [[10.5,190.5],[192.5,192.5],[300.5,40.5]]){
   const a=G.uv(f0,384,x,y,.1,W,H),b=G.uv(f,384,x,y,.1,W,H);
   assert(Math.abs(a[0]-b[0])<1e-6&&Math.abs(a[1]-b[1])<1e-6,'zoom keeps the surface point')
  }
 }
}
// Size: continuous in radius, no 96/384 step, capped and bucketed.
let previous=0;
for(let r=1;r<700;r+=.5){
 const s=G.bucket(G.pixels(r,{getTransform:()=>({a:2,b:0,c:0,d:2})}));
 assert(s>=previous&&s%2===0,'monotone sizes');previous=s;
 if(4*r>=16&&4*r<=1024)assert(s>=4*r-1e-9&&s<=4*r*1.095+2,'tracks the on-screen radius at r='+r);
}
assert.equal(G.bucket(5000),1024);assert.equal(G.bucket(0),16);
console.log('StarGL UV maths matches starUV()+spin in '+frames+' frames (max texel offset '+worst.toExponential(1)+'), incl. drags, reverse drags and zoom.');

// ---- Part 2: CPU vs GPU in Chromium (software WebGL) ----
let playwright;
try{playwright=require('playwright')}catch{
 console.log('StarGL browser checks skipped: Playwright is not installed here (Node-only CI).');
 return
}
(async()=>{
 let browser;
 try{browser=await playwright.chromium.launch()}catch(e){
  console.log('StarGL browser checks skipped: Chromium unavailable ('+String(e.message).split('\n')[0]+').');
  return
 }
 try{await browserChecks(browser)}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

async function browserChecks(browser){
 const page=await browser.newPage();
 const errors=[];
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 page.on('pageerror',e=>errors.push(String(e)));
 await page.route('http://gaia.test/**',route=>{
  const name=new URL(route.request().url()).pathname.slice(1);
  if(name==='test.html')return route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><body><script>const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));const get=n=>fetch(n).then(r=>r.json());</script><script src="orbits.js"></script><script src="explorer/stellar-class.js"></script><script src="explorer/star-gl.js"></script><script src="explorer/tours.js"></script></body>'});
  const file=path.join(dist,name);
  if(!file.startsWith(dist)||!fs.existsSync(file))return route.fulfill({status:404,body:''});
  route.fulfill({contentType:name.endsWith('.js')?'text/javascript':'application/json',body:fs.readFileSync(file)})
 });
 await page.goto('http://gaia.test/test.html?gl=1');
 await page.evaluate(()=>Tours.ready());
 assert(await page.evaluate(()=>StarGL.active()),'?gl=1 enables the GPU path');
 // Frames for the comparison, computed by the CPU code in Node.
 const views=[null,{rotation:-.36,tilt:.88},{rotation:2.1,tilt:-.41},{eye:[0,0,4],f:[0,0,-1],r:[-1,0,0],u:[0,1,0]},camera()];
 // Parity runs the plain port (mode 0); rapid rotators now differ from the
 // CPU on purpose (task 020 drops the fixed gravity term), so the wave
 // stars here are pulsators without it.
 const stars=['WASP-33','HR 8799','TRAPPIST-1'].map(n=>({name:n,catalog:true})).concat([{name:'Sun-like control',temp:5772}]);
 const jobs=[];
 for(const s of stars)for(const [i,v] of views.entries())for(const [t,r] of [[0,192],[3.6,192],[13,40]]){
  const body=s.catalog?null:{star:true,name:s.name,temp:s.temp};
  const tilt=T.surface(s.catalog?await catalogStar(page,s.name):body,true).photosphere.tilt;
  jobs.push({name:s.name,body,frame:T.starFrame(v,tilt),t,r,view:i})
 }
 // Same grid: the GPU renders at the CPU mesh size (384 for r>=58, 96
 // below), so each pixel centre is the same surface point.
 const grid=await page.evaluate(jobs=>{
  const real=StarGL.disk,active=StarGL.active;
  const pixels=(tile,n)=>{const c=document.createElement('canvas');c.width=c.height=n;const g=c.getContext('2d');g.drawImage(tile,0,0,n,n);return Array.from(g.getImageData(0,0,n,n).data)};
  return jobs.map(j=>{
   const p=j.body||Tours.system(j.name).star,n=j.r<58?96:384;
   StarGL.active=()=>false;
   const cpu=pixels(Tours.disk(p,j.r,j.t,true,0,0,undefined,undefined,undefined,j.frame),n);
   StarGL.active=active;StarGL.disk=o=>real({...o,size:n,plain:true});
   const tile=Tours.disk(p,j.r,j.t,true,0,0,undefined,undefined,undefined,j.frame);
   StarGL.disk=real;
   const gpu=tile.width===n?pixels(tile,n):null;
   let sum=0,count=0,max=0,alpha=0;const hist=new Uint32Array(256);
   for(let i=0;i<cpu.length;i+=4){
    alpha=Math.max(alpha,Math.abs(cpu[i+3]-gpu[i+3]));
    if(cpu[i+3]<255)continue;
    for(let c=0;c<3;c++){const d=Math.abs(cpu[i+c]-gpu[i+c]);sum+=d;count++;max=Math.max(max,d);hist[d]++}
   }
   let p99=0;for(let a=0,k=0;k<256;k++){a+=hist[k];if(a>=count*.99){p99=k;break}}
   return {name:j.name,view:j.view,t:j.t,n,mean:sum/count,p99,max,alpha}
  })
 },jobs);
 const report=grid.map(g=>g.name+' v'+g.view+' t='+g.t+' '+g.n+'px: mean '+g.mean.toFixed(3)+' p99 '+g.p99+' max '+g.max+' alpha '+g.alpha);
 // Tolerance (8-bit levels, opaque pixels): mean < 0.1, 99th percentile
 // <= 1, max <= 8, alpha edge <= 1. Expected differences: half-float maps
 // (about 5e-4 relative), GPU atan/asin/sqrt precision, the sampler's
 // fixed-point bilinear weights (8 bits on many GPUs, so real devices can
 // sit above SwiftShader) and float32 against float64 arithmetic. A pixel
 // on a facula or spot threshold can flip by a few levels, hence the max.
 for(const [i,g] of grid.entries())assert(g.mean<.1&&g.p99<=1&&g.max<=8&&g.alpha<=1,'GPU matches CPU: '+report[i]);
 const means=grid.map(g=>g.mean),p99s=grid.map(g=>g.p99),maxes=grid.map(g=>g.max);
 console.log('StarGL parity (plain port), same grid, '+grid.length+' renders (WASP-33, HR 8799, TRAPPIST-1, Sun-like control; 5 poses; t=0, 3.6 at 384 px, t=13 at 96 px): mean |diff| '+Math.min(...means).toFixed(3)+'-'+Math.max(...means).toFixed(3)+' levels, p99 <= '+Math.max(...p99s)+', max '+Math.max(...maxes)+'.');

 // Native size: the GPU follows the radius (no 96/384 step), so its grid
 // differs from the CPU's. Point-sampling one grid at the other's centres
 // measures interpolation of sub-pixel granules, not the renderer, so
 // both are area-averaged to a common 96 px grid (opaque cells only)
 // and compared there, alongside the GPU's own 384 px render.
 const resampled=await page.evaluate(jobs=>jobs.map(j=>{
  const p=j.body||Tours.system(j.name).star,real=StarGL.active,M=96;
  const raw=tile=>{const c=document.createElement('canvas');c.width=c.height=tile.width;const g=c.getContext('2d');g.drawImage(tile,0,0);return {n:tile.width,data:g.getImageData(0,0,tile.width,tile.width).data}};
  const down=({n,data})=>{
   const sum=new Float64Array(M*M*3),count=new Uint32Array(M*M),opaque=new Uint8Array(M*M).fill(1);
   for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=4*(y*n+x),k=Math.floor((y+.5)/n*M)*M+Math.floor((x+.5)/n*M);
    if(data[i+3]<255)opaque[k]=0;
    for(let c=0;c<3;c++)sum[3*k+c]+=data[i+c];count[k]++
   }
   return {sum,count,opaque}
  };
  const render=(gpu,size)=>{
   const disk=StarGL.disk;StarGL.active=gpu?real:()=>false;StarGL.disk=o=>disk({...o,size,plain:true});
   try{return raw(Tours.disk(p,j.r,j.t,true,0,0,undefined,undefined,undefined,j.frame))}finally{StarGL.disk=disk;StarGL.active=real}
  };
  const cpu=render(false),gpu=render(true);
  return {name:j.name,n:cpu.n,N:gpu.n,...compare(down(cpu),down(gpu)),self:compare(down(render(true,cpu.n)),down(gpu))};
  function compare(a,b){
  const hist=new Uint32Array(256);let total=0,count=0;
  for(let k=0;k<M*M;k++){
   if(!a.opaque[k]||!b.opaque[k]||!a.count[k]||!b.count[k])continue;
   for(let c=0;c<3;c++){const d=Math.abs(a.sum[3*k+c]/a.count[k]-b.sum[3*k+c]/b.count[k]);total+=d;count++;hist[Math.min(255,Math.round(d))]++}
  }
  let p99=0;for(let s=0,k=0;k<256;k++){s+=hist[k];if(s>=count*.99){p99=k;break}}
  return {mean:total/count,p99}
  }
 }),jobs.filter(j=>j.r===192&&j.t===0).map(j=>({...j,r:300})));
  // Measured: the CPU-vs-GPU difference equals GPU(384 px)-vs-GPU(native)
 // to about 1e-4 levels, so it comes from sampling density alone (0.2
 // levels for wave stars, 0.8-1.1 for granulated ones). Bound the excess.
 for(const g of resampled)assert(Math.abs(g.mean-g.self.mean)<.02&&Math.abs(g.p99-g.self.p99)<=1&&g.mean<1.5,'resampled GPU matches CPU: '+JSON.stringify(g));
 console.log('StarGL parity, native size ('+resampled[0].N+' px GPU vs '+resampled[0].n+' px CPU, both area-averaged to 96 px): mean |diff| <= '+Math.max(...resampled.map(g=>g.mean)).toFixed(2)+' levels, of which renderer (beyond resolution) <= '+Math.max(...resampled.map(g=>Math.abs(g.mean-g.self.mean))).toExponential(1)+'.');

 // A paused drag, its reverse and playback through Tours.sun() at dpr 2,
 // as Systems draws it. No console errors, no fallback, exact repeats.
 const motion=await page.evaluate(()=>{
  const c=document.createElement('canvas');c.width=c.height=720;const g=c.getContext('2d');
  const star=Tours.system('kap And').star,shot=()=>g.getImageData(0,0,720,720).data;
  const draw=(t,view)=>{g.setTransform(2,0,0,2,0,0);g.clearRect(0,0,360,360);Tours.sun(g,star,180,180,120,t,view)};
  let view={rotation:-.36,tilt:.88};draw(5,view);const first=shot();const sizes=new Set();
  for(let i=0;i<30;i++){view={rotation:view.rotation+.05,tilt:view.tilt-.02};draw(5,view);sizes.add(StarGL.status().size)}
  const moved=shot();
  for(let i=0;i<30;i++){view={rotation:view.rotation-.05,tilt:view.tilt+.02};draw(5,view)}
  const back=shot();
  let same=true,changed=0;for(let i=0;i<first.length;i++){if(first[i]!==back[i])same=false;if(first[i]!==moved[i])changed++}
  for(let f=0;f<60;f++)draw(5+f/30,view);
  draw(5,view);const replay=shot();let repeat=true;for(let i=0;i<first.length;i++)if(first[i]!==replay[i])repeat=false;
  return {same,repeat,changed,status:StarGL.status(),sizes:[...sizes],extent:StarGL.features(star).shape.eq}
 });
 assert(motion.same,'reverse drag restores the frame exactly');
 assert(motion.repeat,'playback then seek back repeats the frame exactly');
 assert(motion.changed>1000,'drag reveals new surface');
 assert.equal(motion.status.state,'ready');assert.deepEqual(motion.sizes,[G.bucket(480*motion.extent)],'dpr 2: 2*120*2 px times the Roche extent, rounded up to a bucket');
 assert.deepEqual(errors,[],'no console errors');
 console.log('StarGL paused drag, reverse drag, 60-frame playback and seek back: exact repeats, no console errors ('+motion.status.textures+' textures cached, '+motion.status.size+' px buffer).');

 // Timing in headless Chromium (SwiftShader, software WebGL on the CPU).
 // NOT device numbers: iPad/Mac Safari must be measured on the device.
 const timing=await page.evaluate(()=>{
  const p=Tours.system('TRAPPIST-1').star,real=StarGL.active,out={};
  const target=document.createElement('canvas');target.width=target.height=640;const g=target.getContext('2d');
  for(const r of [40,120,300])for(const mode of ['cpu','gpu']){
   StarGL.active=mode==='cpu'?()=>false:real;
   Tours.disk(p,r,0,true);g.getImageData(0,0,1,1);
   const t0=performance.now(),k=12;
   for(let i=1;i<=k;i++){g.drawImage(Tours.disk(p,r,i*.1,true),0,0,2*r,2*r)}
   g.getImageData(0,0,1,1);
   out[mode+r]=(performance.now()-t0)/k
  }
  StarGL.active=real;return out
 });
 console.log('StarGL timing, headless Chromium + SwiftShader, not device numbers (ms per frame, disk + drawImage, CPU/GPU): '+[40,120,300].map(r=>'r='+r+' '+timing['cpu'+r].toFixed(1)+'/'+timing['gpu'+r].toFixed(1)).join(', ')+'.');

 // Context loss: the session falls back to the CPU path without throwing.
 const loss=await page.evaluate(async()=>{
  const p=Tours.system('KELT-9').star,tile=Tours.disk(p,100,0,true);
  tile.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext();
  await new Promise(r=>setTimeout(r,50));
  const after=Tours.disk(p,100,0,true);
  return {active:StarGL.active(),state:StarGL.status().state,cpu:after!==tile&&after.width===384}
 });
 assert.deepEqual(loss,{active:false,state:'failed',cpu:true},'context loss falls back to the CPU path');
 assert.deepEqual(errors,[],'no console errors after context loss');
 console.log('StarGL context loss: CPU fallback for the session, no errors.')
}
async function catalogStar(page,name){
 return page.evaluate(n=>{const s=Tours.system(n).star;return {star:true,name:s.name,temp:s.temp,rs:s.rs}},name)
}
