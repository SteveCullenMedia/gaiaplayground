// Escaping atmospheres and dust tails (task 025): PlanetPhysics.outflow /
// layout / field / trace and dist/explorer/escape-gl.js. Part 1 runs in
// Node. Part 2 needs Playwright + Chromium (software WebGL: correctness and
// relative cost, not device speed); without a browser it skips and never
// fails CI.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const dist=path.join(__dirname,'../dist');
const read=name=>fs.readFileSync(path.join(dist,name),'utf8');
const catalog=JSON.parse(read('planets.json'));

// ---- Part 1: Node ----
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const P=Function('clamp',read('explorer/evidence.js')+';'+read('explorer/planet-physics.js')+';return PlanetPhysics')(clamp);
const body=n=>Object.freeze({name:n,...catalog[n]});
const detected=Object.keys(P.FLOWS);
// Every flow is a catalog planet with a detection kind and primary sources.
for(const n of detected){
 assert(catalog[n],n+' is in planets.json');
 const o=P.outflow(body(n));
 assert(o,n+' has an outflow');
 assert(o.notes.length>=2&&o.notes.every(x=>['observed','inferred','illustrative'].includes(x.evidence)&&x.credit&&/^https:\/\/(doi\.org|arxiv\.org)\//.test(x.source)),n+': every note is tagged and cites a DOI or arXiv page');
 assert(o.notes.some(x=>x.evidence==='observed'),n+': at least one observed note');
 assert(o.k>0&&o.k<=1&&o.head>=1,n+': compression and head size');
}
// No outflow anywhere else, including planets the irradiation screen calls
// "possible": drawing needs a detection.
let possible=0,none=0;
for(const n of Object.keys(catalog)){
 if(detected.includes(n))continue;
 const p=body(n);
 if(P.profile(p).mode==='possible')possible++;
 assert.equal(P.outflow(p),null,n+' has no detection, so no outflow');
 none++
}
// Mock 2D context: trace draws nothing and returns false without a detection.
const calls=[];
const ctx={canvas:{width:800,height:600},getTransform:()=>({a:1,b:0,c:0,d:1,e:0,f:0}),save(){calls.push('save')},restore(){},drawImage(){calls.push('draw')},set globalCompositeOperation(v){},set imageSmoothingEnabled(v){}};
for(const n of ['HD 149026 b','WASP-76 b','55 Cnc e','TRAPPIST-1 e'])assert.equal(P.trace(ctx,body(n),400,300,40,0,1.5,.3,1),false,n+': trace declines');
assert.equal(calls.length,0,'no drawing calls for undetected planets');
// Measured inputs reach the geometry.
const gj=P.outflow(body('GJ 436 b')),w69=P.outflow(body('WASP-69 b')),hat=P.outflow(body('HAT-P-32 b')),au=P.outflow(body('AU Mic b'));
assert(Math.abs(gj.head-Math.sqrt(1+56.3/gj.optical))<1e-12&&gj.head>8.9&&gj.head<9.1,'GJ 436 b head: opaque-disk size of the 56.3% depth (about 9 planet radii)');
const v=2*Math.PI*0.0291*1.495978707e8/(2.64388312*86400),Rp=4.17*6371;
assert(Math.abs(gj.arms[0].L-v*10*3600/Rp)<1e-9&&Math.abs(gj.arms[1].L-v*2*3600/Rp)<1e-9,'GJ 436 b: 10 h trailing, 2 h leading at the catalog orbital speed');
assert(w69.arms.length===1&&w69.arms[0].sign===1&&w69.arms[0].L===7.5,'WASP-69 b: one trailing tail, 7.5 planet radii (Tyler et al.)');
assert(hat.arms.length===2&&hat.arms[0].L+hat.arms[1].L===53,'HAT-P-32 b: leading plus trailing span 53 planet radii');
assert(au.arms.length===1&&au.arms[0].sign===-1&&au.arms[0].radial===1&&au.vary,'AU Mic b: leading gas moving away from the star, variable');
for(const n of ['HD 209458 b','KELT-9 b','WASP-12 b','GJ 3470 b','HD 189733 b'])assert.equal(P.outflow(body(n)).arms.length,0,n+': detection without a measured length draws an envelope, not a tail');
// Coriolis bend: Y = Omega X^2 / v at the tip, held within 0.15 to 1.5 L.
{const a=w69.arms[0],aR=0.0453*1.495978707e8/(11.21*6371),vo=2*Math.PI*0.0453*1.495978707e8/(3.86813881*86400);assert(Math.abs(a.H-Math.min(1.5*a.L,Math.sqrt(a.L*23*aR/vo)))<1e-9,'WASP-69 b bend from the measured 23 km/s')}
// Determinism and direction: the CPU field is a pure function; the trailing
// tail lies behind the motion and away from the star.
const hashOf=(g,n)=>crypto.createHash('sha256').update(P.raster(P.prepare(g,n),new Uint8ClampedArray(4*n*n))).digest('hex').slice(0,16);
const lay=(n,t,out=0,back=Math.PI/2,phase)=>P.layout(ctx,body(n),400,300,30,out,back,t,1,phase);
const frames={};
for(const n of ['WASP-69 b','GJ 436 b','Kepler-1520 b','HD 189733 b'])for(const t of [0,.37,5.2]){
 const a=hashOf(lay(n,t),96),b=hashOf(lay(n,t),96);
 assert.equal(a,b,n+' t='+t+': repeat frames identical');frames[n+'@'+t]=a
}
assert.notEqual(frames['WASP-69 b@0'],frames['WASP-69 b@0.37'],'the flow moves with time');
{const g=lay('WASP-69 b',0),n=96,f=n/g.side,u=P.prepare(g,n);let sx=0,sy=0,sw=0;
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){const d=P.field(u,i+.5,j+.5);sx+=d*((i+.5)/f+g.x0-400);sy+=d*((j+.5)/f+g.y0-300);sw+=d}
 assert(sx/sw>3&&sy/sw>3,'WASP-69 b: column density centroid is anti-stellar (+x) and trailing (+y): '+(sx/sw).toFixed(1)+', '+(sy/sw).toFixed(1))}
// Forward scattering brightens dust seen against the star, not gas.
{const k=lay('Kepler-1520 b',0,0,Math.PI/2,-.9),s=lay('Kepler-1520 b',0,0,Math.PI/2,.9),g=lay('GJ 436 b',0,0,Math.PI/2,-.9);
 assert(k.boost>2&&s.boost<1&&g.boost===1,'dust forward scattering only (HG g = 0.5)')}
// Variable escape: visit-to-visit amplitude, repeatable for the same time.
{const a=[0,1,2,3,4,5].map(t=>lay('HD 189733 b',t+.5).env[3]);assert(new Set(a.map(x=>x.toFixed(6))).size>3&&a.every(x=>x>0),'HD 189733 b varies between visits');
 assert.equal(lay('HD 189733 b',3.5).env[3],lay('HD 189733 b',3.5).env[3],'and repeats at the same time')}
// Drawing never touches the planet record (frozen), and photometry does not
// read the outflow code at all.
assert(!/PlanetPhysics|EscapeGL/.test(read('photometry.js'))&&!/PlanetPhysics|EscapeGL/.test(read('orbits.js')),'photometry.js and orbits.js do not read the outflow');
// escape-gl.js takes PlanetPhysics.prepare() as its uniforms.
const G=Function('document',read('explorer/star-gl.js')+';'+read('explorer/escape-gl.js')+';return {StarGL,EscapeGL}')({createElement(){return {getContext:()=>null,addEventListener(){}}}});
assert.equal(G.EscapeGL.active(),false,'GPU outflows off by default');
assert.equal(G.EscapeGL.draw(P.prepare(lay('GJ 436 b',0),64)),null,'disabled renderer declines');
{const g=lay('GJ 436 b',0),u=P.prepare(g,64);assert(Math.abs(u.env[2]-Math.fround(g.env[2]*64/g.side))<1e-9&&u.count[0]===13&&u.size===64,'uniforms in tile pixels')}
console.log('Escape Node checks: '+detected.length+' detected outflows; '+none+' other planets draw none ('+possible+' screened "possible", label only); frame hashes repeat; WASP-69 b trails anti-stellar; dust forward scattering; photometry independent.');

// ---- Part 2: CPU vs GPU in Chromium (software WebGL) ----
let playwright;
try{playwright=require('playwright')}catch{console.log('Escape browser checks skipped: Playwright is not installed here.');return}
(async()=>{
 let browser;
 try{browser=await playwright.chromium.launch()}catch(e){console.log('Escape browser checks skipped: Chromium unavailable ('+String(e.message).split('\n')[0]+').');return}
 try{await browserChecks(browser)}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

async function browserChecks(browser){
 const page=await browser.newPage();
 const errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 await page.route('http://gaia.test/**',route=>{
  const name=new URL(route.request().url()).pathname.slice(1);
  if(name==='test.html')return route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><body><script>const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));const get=n=>fetch(n).then(r=>r.json());</script><script src="orbits.js"></script><script src="explorer/evidence.js"></script><script src="explorer/planet-physics.js"></script><script src="explorer/planet-art.js"></script><script src="explorer/star-gl.js"></script><script src="explorer/planet-gl.js"></script><script src="explorer/escape-gl.js"></script><script src="explorer/tours.js"></script></body>'});
  const file=path.join(dist,name);
  if(!file.startsWith(dist)||!fs.existsSync(file))return route.fulfill({status:404,body:''});
  route.fulfill({contentType:name.endsWith('.js')?'text/javascript':'application/json',body:fs.readFileSync(file)})
 });
 await page.goto('http://gaia.test/test.html?gl=1');
 await page.evaluate(()=>Tours.ready());
 assert(await page.evaluate(()=>EscapeGL.active()),'?gl=1 enables GPU outflows');
 const r=await page.evaluate(()=>{
  const PLANETS=[['WASP-69 b','WASP-69'],['GJ 436 b','GJ 436'],['HAT-P-32 b','HAT-P-32'],['K2-22 b','K2-22'],['Kepler-1520 b','Kepler-1520'],['HD 189733 b','HD 189733']];
  const view=document.createElement('canvas');view.width=1280;view.height=720;const c=view.getContext('2d');
  const grab=(img,n)=>{const k=document.createElement('canvas');k.width=k.height=n;const g=k.getContext('2d');g.drawImage(img,0,0);return g.getImageData(0,0,n,n).data};
  const parity=[],timing=[],repeat=[];
  for(const [name,host] of PLANETS){
   const p=Tours.system(host).planets.find(q=>q.name===name);
   // Same tile size: CPU raster vs GPU fragment shader.
   for(const [out,back,t] of [[.4,2.1,0],[-2.6,-1.1,.63],[1.2,2.8,7.25]]){
    const g=PlanetPhysics.layout(c,p,640,360,60,out,back,t,1,-.4),n=96,u=PlanetPhysics.prepare(g,n);
    const cpu=PlanetPhysics.raster(u,new Uint8ClampedArray(4*n*n)),gpu=grab(EscapeGL.draw(u),n);
    let max=0,sum=0;for(let i=3;i<cpu.length;i+=4){const d=Math.abs(cpu[i]-gpu[i]);sum+=d;if(d>max)max=d}
    parity.push({name,t,max,mean:sum/(n*n)})
   }
   // Repeat frames through trace(): identical pixels.
   const shot=()=>{c.clearRect(0,0,1280,720);PlanetPhysics.trace(c,p,640,360,150,.3,2,.41,1);return c.getImageData(0,0,1280,720).data};
   const a=shot(),b=shot();let same=a.length===b.length;for(let i=0;same&&i<a.length;i++)same=a[i]===b[i];
   repeat.push({name,same});
   // Close-up cost (r = 150 px of 720): planet alone vs its outflow, GPU and CPU.
   const local=PlanetPhysics.local(p,[p.a,0]),star=Tours.system(host).star;
   const time=f=>{for(let i=0;i<3;i++)f();c.getImageData(0,0,1,1);const t0=performance.now();for(let i=0;i<12;i++)f();c.getImageData(0,0,1,1);return (performance.now()-t0)/12};
   const world=()=>Tours.world(c,p,640,360,150,.41,.3,.3,local.temp,star,p.a);
   const flow=()=>PlanetPhysics.trace(c,p,640,360,150,.3,2,.41,1);
   const planet=time(world),gpu=time(flow),act=EscapeGL.active;EscapeGL.active=()=>false;const cpu=time(flow);EscapeGL.active=act;
   PlanetPhysics.tier('low');const lowGpu=time(flow);EscapeGL.active=()=>false;const lowCpu=time(flow);EscapeGL.active=act;PlanetPhysics.tier('high');
   timing.push({name,planet,gpu,cpu,lowGpu,lowCpu})
  }
  return {parity,timing,repeat,status:EscapeGL.status()}
 });
 for(const x of r.parity)assert(x.max<=2&&x.mean<.05,'CPU/GPU field parity '+x.name+' t='+x.t+': max '+x.max+' mean '+x.mean.toFixed(4));
 for(const x of r.repeat)assert(x.same,x.name+': repeat frames are identical');
 assert.equal(errors.length,0,'no page errors: '+errors.join(' | '));
 const worst=Math.max(...r.parity.map(x=>x.max));
 console.log('Escape browser checks: CPU/GPU parity on 96 px tiles (alpha levels) max '+worst+'; repeat frames identical; status '+r.status.state+'.');
 console.log('Close-up cost, SwiftShader, 1280x720, r = 150 px (ms per frame, not device numbers):');
 for(const x of r.timing)console.log('  '+x.name.padEnd(14)+' planet '+x.planet.toFixed(2)+'  outflow GPU '+x.gpu.toFixed(2)+' ('+(100*x.gpu/x.planet).toFixed(0)+'%)  CPU '+x.cpu.toFixed(2)+' ('+(100*x.cpu/x.planet).toFixed(0)+'%)  low tier GPU '+x.lowGpu.toFixed(2)+' CPU '+x.lowCpu.toFixed(2)+' ('+(100*x.lowCpu/x.planet).toFixed(0)+'%)');
}
