// GPU planet surfaces (dist/explorer/planet-gl.js) against the CPU paths in
// planet-art.js paint() and tours.js disk(). Part 1 runs in Node (flag off,
// uniforms, the Part B feature table). Part 2 needs Playwright + Chromium
// (software WebGL, so it checks correctness, not device speed); without a
// browser it skips with a message and never fails CI.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const dist=path.join(__dirname,'../dist');
const read=name=>fs.readFileSync(path.join(dist,name),'utf8');

// ---- Part 1: Node ----
const document={createElement(){return {getContext:()=>null,addEventListener(){}}}};
const G=Function('document',read('explorer/star-gl.js')+';'+read('explorer/planet-art.js')+';'+read('explorer/planet-gl.js')+';return {StarGL,PlanetGL}')(document);
assert.equal(G.PlanetGL.active(),false,'Default remains the CPU path');
assert.equal(G.PlanetGL.disk({}),null,'Disabled renderer declines without throwing');
// Part B feature table: taxonomy thresholds on catalog fields, measured
// values only where a source is cited, volume-preserving tidal shape.
const catalog=JSON.parse(read('planets.json')),body=n=>({name:n,...catalog[n]});
const F=n=>G.PlanetGL.features(body(n));
const w12=F('WASP-12 b'),a=w12.shape.axes;
assert(Math.abs(a[0]*a[1]*a[2]-1)<1e-12,'volume equals the catalog sphere');
assert(a[0]>1.09&&a[0]<1.13&&a[1]<a[2]&&a[2]<1,'WASP-12 b: about 11% long axis toward the star (Li et al. 2010: ~10%)');
assert(w12.notes.some(n=>n.evidence==='observed'&&/202348502/.test(n.source)&&/catalog sphere/.test(n.effect)),'WASP-12 b shape cites Akinsanmi et al. 2024 and keeps the transit sphere');
const hd=F('HD 189733 b');
assert(hd.hot.offset===16&&hd.hot.day===1212&&hd.hot.night===973&&!hd.hot.ultra&&!hd.shape&&/nature05782/.test(hd.notes[0].source),'HD 189733 b: measured offset and temperatures');
const k9=F('KELT-9 b');
assert(k9.hot.ultra&&k9.hot.offset===30&&k9.notes[0].evidence==='illustrative'&&!k9.shape,'KELT-9 b: ultra-hot, illustrative offset, below Roche threshold');
assert(F('55 Cnc e').rockSpot===41&&!F('55 Cnc e').hot,'55 Cnc e: measured rocky hot spot');
assert(!F('K2-141 b').shape&&!F('GJ 436 b').hot&&!F('GJ 436 b').notes.length,'small worlds and warm Neptunes get none of these');
const tidal=Object.keys(catalog).filter(n=>F(n).shape).sort();
for(const n of ['WASP-12 b','WASP-19 b','WASP-103 b','WASP-121 b','HAT-P-32 b','WASP-76 b'])assert(tidal.includes(n),n+' fills >= 0.6 of its Roche lobe');
const hot=Object.keys(catalog).filter(n=>F(n).hot),ultra=hot.filter(n=>F(n).hot.ultra);
assert(G.PlanetGL.uniforms({map:{field:[],width:2,height:2,bands:0,offset:0,art:null},style:{tint:[1,1,1]},t:0,body:body('WASP-12 b'),phase:0,light:0}).extent===a[0],'tile extent is the long semi-axis');
console.log('PlanetGL Node checks: off by default, declines without throwing; '+hot.length+' hot and '+ultra.length+' ultra-hot giants, '+tidal.length+' tidal giants ('+tidal.join(', ')+').');
if(typeof module!=='undefined')module.exports.G=G;

// ---- Part 2: CPU vs GPU in Chromium (software WebGL) ----
let playwright;
try{playwright=require('playwright')}catch{
 console.log('PlanetGL browser checks skipped: Playwright is not installed here (Node-only CI).');
 return
}
(async()=>{
 let browser;
 try{browser=await playwright.chromium.launch()}catch(e){
  console.log('PlanetGL browser checks skipped: Chromium unavailable ('+String(e.message).split('\n')[0]+').');
  return
 }
 try{await browserChecks(browser)}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

// Catalog planets covering every branch: blue and hot gas giants, an
// ultra-hot giant, a Neptune, a hot and a frosty rocky world, and a planet
// without a radius (the plain rock branch of disk()).
const BODIES=[['HD 189733 b','HD 189733'],['WASP-12 b','WASP-12'],['KELT-9 b','KELT-9'],['GJ 436 b','GJ 436'],['55 Cnc e','55 Cnc'],['TRAPPIST-1 e','TRAPPIST-1'],['HD 219134 d','HD 219134']];
const POSES=[[.62,-.4],[-.55,2.1],[.97,.3],[0,1.2]];

async function browserChecks(browser){
 const page=await browser.newPage();
 const errors=[];
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 page.on('pageerror',e=>errors.push(String(e)));
 await page.route('http://gaia.test/**',route=>{
  const name=new URL(route.request().url()).pathname.slice(1);
  if(name==='test.html')return route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><body><script>const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));const get=n=>fetch(n).then(r=>r.json());</script><script src="orbits.js"></script><script src="explorer/evidence.js"></script><script src="explorer/planet-physics.js"></script><script src="explorer/planet-art.js"></script><script src="explorer/star-gl.js"></script><script src="explorer/planet-gl.js"></script><script src="explorer/tours.js"></script></body>'});
  const file=path.join(dist,name);
  if(!file.startsWith(dist)||!fs.existsSync(file))return route.fulfill({status:404,body:''});
  route.fulfill({contentType:name.endsWith('.js')?'text/javascript':'application/json',body:fs.readFileSync(file)})
 });
 // glq=high: the StarGL frame-time governor (task 021) must not change tiers mid-test.
 await page.goto('http://gaia.test/test.html?gl=1&glq=high');
 await page.evaluate(()=>Tours.ready());
 assert(await page.evaluate(()=>PlanetGL.active()),'?gl=1 enables the GPU planet path');
 const jobs=[];
 for(const [name,host] of BODIES)for(const [k,[phase,light]] of POSES.entries())for(const [t,r] of [[0,120],[.53,120],[13.7,40],[-4.2,20]]){
  if(k>1&&r!==120)continue;
  jobs.push({name,host,phase,light,t,r})
 }
 // Same grid: the GPU renders at the CPU mesh size (256, 144, 72 or 32 px
 // by radius), so each pixel centre is the same surface point.
 const grid=await page.evaluate(jobs=>{
  const real=PlanetGL.disk,active=PlanetGL.active;
  const pixels=(tile,n)=>{const c=document.createElement('canvas');c.width=c.height=n;const g=c.getContext('2d');g.drawImage(tile,0,0,n,n);return g.getImageData(0,0,n,n).data};
  return jobs.map(j=>{
   const m=Tours.system(j.host),p=m.planets.find(q=>q.name===j.name),star=m.star,n=j.r>55?256:j.r>29?144:j.r>12?72:32;
   const local=PlanetPhysics.local(p,[p.a,0]),args=[p,j.r,j.t,false,j.phase,j.light,local.temp,star,p.a];
   PlanetGL.active=()=>false;
   const cpu=pixels(Tours.disk(...args),n);
   PlanetGL.active=active;PlanetGL.disk=o=>real({...o,size:n,parity:true});
   const tile=Tours.disk(...args);
   PlanetGL.disk=real;
   const gpu=tile.width===n&&PlanetGL.status().state==='ready'?pixels(tile,n):null;
   if(!gpu)return {name:j.name,failed:PlanetGL.status()};
   let sum=0,count=0,max=0,alpha=0,at=null,flips=0;const hist=new Uint32Array(256);
   for(let i=0;i<cpu.length;i+=4){
    alpha=Math.max(alpha,Math.abs(cpu[i+3]-gpu[i+3]));
    if(cpu[i+3]<255)continue;
    for(let c=0;c<3;c++){const d=Math.abs(cpu[i+c]-gpu[i+c]);sum+=d;count++;if(d>8)flips++;if(d>max){max=d;at=[(i/4)%n,Math.floor(i/4/n),cpu[i+c],gpu[i+c]]}hist[d]++}
   }
   let p99=0;for(let a=0,k=0;k<256;k++){a+=hist[k];if(a>=count*.99){p99=k;break}}
   return {name:j.name,pose:[j.phase,j.light],t:j.t,n,mean:sum/count,p99,max,alpha,at,flips}
  })
 },jobs);
 const report=g=>g.failed?g.name+' failed '+JSON.stringify(g.failed):g.name+' pose '+g.pose+' t='+g.t+' '+g.n+'px: mean '+g.mean.toFixed(3)+' p99 '+g.p99+' max '+g.max+' alpha '+g.alpha+' flips '+g.flips+(g.max>2?' at '+g.at:'');
 // Tolerance (8-bit levels, opaque pixels): mean < 0.1, p99 <= 1, alpha
 // edge <= 1, as for StarGL, and at most 16 "flips" (> 8 levels, 3e-4 of a 256 px disk) per render.
 // The CPU relief and cloud-shadow gradients are constant per texel cell
 // (planet-art.js du, dv, rise), so they jump at cell edges. The CPU keeps
 // longitude in a Float32Array and adds the spin in float64; the GPU works
 // in float32 with its own atan. A pixel whose texel coordinate sits within
 // that rounding of a cell edge (measured: TRAPPIST-1 e at u = 316.00000)
 // takes the neighbouring cell's gradient. Either side is a correct sample.
 if(process.env.PLANET_GL_VERBOSE)grid.forEach(g=>console.log("  "+report(g)));
 for(const g of grid)assert(!g.failed&&g.mean<.1&&g.p99<=1&&g.flips<=16&&g.alpha<=1,'GPU matches CPU: '+report(g));
 const means=grid.map(g=>g.mean);
 console.log('PlanetGL parity, same grid, '+grid.length+' renders ('+BODIES.length+' planets, '+POSES.length+' light poses, t from -4.2 to 13.7, 256/144/72 px): mean |diff| '+Math.min(...means).toFixed(3)+'-'+Math.max(...means).toFixed(3)+' levels, p99 <= '+Math.max(...grid.map(g=>g.p99))+', max '+Math.max(...grid.map(g=>g.max))+' in '+grid.reduce((a,g)=>a+g.flips,0)+' cell-edge pixels of '+(grid.length)+' renders, alpha <= '+Math.max(...grid.map(g=>g.alpha))+'.');
 if(process.env.PLANET_GL_VERBOSE)grid.forEach(g=>console.log('  '+report(g)));

 // Native size: area-average the CPU 256 px tile and the GPU tile at its
 // own size (r=300 at dpr 1: 600 px) to 96 px, alongside the GPU forced to
 // 256 px, so resolution and renderer differences separate.
 const resampled=await page.evaluate(([bodies])=>bodies.map(([name,host])=>{
  const m=Tours.system(host),p=m.planets.find(q=>q.name===name),M=96,real=PlanetGL.active;
  const args=[p,300,.53,false,.62,-.4,PlanetPhysics.local(p,[p.a,0]).temp,m.star,p.a];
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
   const disk=PlanetGL.disk;PlanetGL.active=gpu?real:()=>false;PlanetGL.disk=o=>disk({...o,size,parity:true});
   try{return raw(Tours.disk(...args))}finally{PlanetGL.disk=disk;PlanetGL.active=real}
  };
  const cpu=render(false),gpu=render(true);
  return {name,n:cpu.n,N:gpu.n,...compare(down(cpu),down(gpu)),self:compare(down(render(true,cpu.n)),down(gpu))};
  function compare(a,b){
   const hist=new Uint32Array(256);let total=0,count=0;
   for(let k=0;k<M*M;k++){
    if(!a.opaque[k]||!b.opaque[k]||!a.count[k]||!b.count[k])continue;
    for(let c=0;c<3;c++){const d=Math.abs(a.sum[3*k+c]/a.count[k]-b.sum[3*k+c]/b.count[k]);total+=d;count++;hist[Math.min(255,Math.round(d))]++}
   }
   let p99=0;for(let s=0,k=0;k<256;k++){s+=hist[k];if(s>=count*.99){p99=k;break}}
   return {mean:total/count,p99}
  }
 }),[BODIES]);
 for(const g of resampled)assert(Math.abs(g.mean-g.self.mean)<.05&&g.mean<3,'resampled GPU matches CPU: '+JSON.stringify(g));
 console.log('PlanetGL parity, native size ('+resampled[0].N+' px GPU vs '+resampled[0].n+' px CPU, both area-averaged to 96 px): mean |diff| '+Math.min(...resampled.map(g=>g.mean)).toFixed(2)+'-'+Math.max(...resampled.map(g=>g.mean)).toFixed(2)+' levels; GPU 256 px vs GPU native '+Math.min(...resampled.map(g=>g.self.mean)).toFixed(2)+'-'+Math.max(...resampled.map(g=>g.self.mean)).toFixed(2)+'; renderer beyond resolution <= '+Math.max(...resampled.map(g=>Math.abs(g.mean-g.self.mean))).toExponential(1)+'.');

 // A "drag" of the light direction (as when the camera orbits a planet in
 // Systems or Space), its reverse, playback and a seek back, through
 // Tours.world() at dpr 2. Exact repeats, no console errors.
 const motion=await page.evaluate(()=>{
  const c=document.createElement('canvas');c.width=c.height=720;const g=c.getContext('2d');
  const m=Tours.system('WASP-12'),p=m.planets[0],shot=()=>g.getImageData(0,0,720,720).data;
  const draw=(t,phase,light)=>{g.setTransform(2,0,0,2,0,0);g.clearRect(0,0,360,360);Tours.world(g,p,180,180,120,t,phase,light,p.temp,m.star,p.a)};
  let phase=.4,light=-.3;draw(5,phase,light);const first=shot();const sizes=new Set();
  for(let i=0;i<30;i++){phase-=.03;light+=.05;draw(5,phase,light);sizes.add(PlanetGL.status().size)}
  const moved=shot();
  for(let i=0;i<30;i++){phase+=.03;light-=.05;draw(5,phase,light)}
  const back=shot();
  let same=true,changed=0;for(let i=0;i<first.length;i++){if(first[i]!==back[i])same=false;if(first[i]!==moved[i])changed++}
  for(let f=0;f<60;f++)draw(5+f/30,phase,light);
  draw(5,phase,light);const replay=shot();let repeat=true;for(let i=0;i<first.length;i++)if(first[i]!==replay[i])repeat=false;
  return {same,repeat,changed,status:PlanetGL.status(),sizes:[...sizes]}
 });
 assert(motion.same,'reverse drag restores the frame exactly (float rounding in the 2D drag sum aside)');
 assert(motion.repeat,'playback then seek back repeats the frame exactly');
 assert(motion.changed>1000,'drag moves the terminator');
 assert.equal(motion.status.state,'ready');
 const box=await shapeChecks(page),ratio=box.wide/box.tall;
 assert(ratio>1.15&&ratio<1.25,'WASP-12 b silhouette stretched toward the star: '+JSON.stringify(box));
 console.log('PlanetGL WASP-12 b tidal silhouette at r=100 px: '+box.wide+' x '+box.tall+' px (axis ratio '+ratio.toFixed(3)+'; the transit model keeps the catalog sphere).');
 assert.deepEqual(errors,[],'no console errors');
 console.log('PlanetGL light drag, reverse drag, 60-frame playback and seek back through Tours.world at dpr 2: exact repeats, no console errors ('+motion.status.textures+' textures cached, buffer '+motion.sizes.join('/')+' px).');

 const timing=await page.evaluate(()=>{
  const m=Tours.system('WASP-12'),p=m.planets[0],real=PlanetGL.active,out={};
  const target=document.createElement('canvas');target.width=target.height=640;const g=target.getContext('2d');
  for(const r of [20,60,250])for(const mode of ['cpu','gpu']){
   PlanetGL.active=mode==='cpu'?()=>false:real;
   Tours.disk(p,r,0,false,.5,.3,p.temp,m.star,p.a);g.getImageData(0,0,1,1);
   const t0=performance.now(),k=12;
   for(let i=1;i<=k;i++)g.drawImage(Tours.disk(p,r,i*.1,false,.5,.3,p.temp,m.star,p.a),0,0,2*r,2*r);
   g.getImageData(0,0,1,1);
   out[mode+r]=(performance.now()-t0)/k
  }
  PlanetGL.active=real;return out
 });
 console.log('PlanetGL timing, headless Chromium + SwiftShader, not device numbers (ms per frame, disk + drawImage, CPU/GPU): '+[20,60,250].map(r=>'r='+r+' '+timing['cpu'+r].toFixed(1)+'/'+timing['gpu'+r].toFixed(1)).join(', ')+'.');

 // Context loss: stars and planets both fall back to the CPU path.
 const loss=await page.evaluate(async()=>{
  const m=Tours.system('KELT-9'),p=m.planets[0],tile=Tours.disk(p,100,0,false,.5,.2,p.temp,m.star,p.a);
  tile.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext();
  await new Promise(r=>setTimeout(r,50));
  const after=Tours.disk(p,100,0,false,.5,.2,p.temp,m.star,p.a);
  return {active:PlanetGL.active(),state:PlanetGL.status().state,cpu:after!==tile&&after.width===256}
 });
 assert.deepEqual(loss,{active:false,state:'failed',cpu:true},'context loss falls back to the CPU path');
 assert.deepEqual(errors,[],'no console errors after context loss');
 console.log('PlanetGL context loss: CPU fallback for the session, no errors.')
}
async function shapeChecks(page){
 // WASP-12 b with the star to the left: the silhouette is longer along the
 // star line than across it, by the axis ratio; with the flag off it is the
 // catalog circle.
 return page.evaluate(()=>{
  const m=Tours.system('WASP-12'),p=m.planets[0],c=document.createElement('canvas');c.width=c.height=400;const g=c.getContext('2d');
  g.clearRect(0,0,400,400);Tours.world(g,p,200,200,100,0,0,0,p.temp,m.star,p.a);
  const d=g.getImageData(0,0,400,400).data;let x0=400,x1=0,y0=400,y1=0;
  for(let y=0;y<400;y++)for(let x=0;x<400;x++)if(d[4*(y*400+x)+3]>200){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}
  return {wide:x1-x0+1,tall:y1-y0+1}
 })
}
