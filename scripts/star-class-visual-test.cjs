// Task 020: star classes on the GPU path (dist/explorer/star-gl.js, ?gl=1).
// Part 1 (Node): the Roche / Espinosa Lara & Rieutord (2011) implementation
// against the paper's own closed form and against review 002; projected axis
// ratios; the pole-safe texel-density metric; the flare schedule; granule
// counts from log g; compact classes. Part 2 (Playwright + Chromium, software
// WebGL, so correctness only): rendered silhouettes, gravity-darkened colour,
// pole-on granulation, flare repeatability, reduced motion, no errors.
// `--png DIR` also writes the review frames (docs/design/020/).
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const dist=path.join(__dirname,'../dist');
const read=name=>fs.readFileSync(path.join(dist,name),'utf8');
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const document={createElement(){return {getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){}})}}};
const T=Function('document','get','clamp',read('orbits.js')+'\n'+read('explorer/stellar-class.js')+'\n'+read('explorer/tours.js')+';return Tours')(document,async n=>JSON.parse(read(n)),clamp);
const S=Function('document','StellarClass',read('explorer/star-gl.js')+';return StarGL')(document,undefined);
const C=Function(read('explorer/stellar-class.js')+';return StellarClass')();
const G=Function('document','StellarClass',read('explorer/star-gl.js')+';return StarGL')(document,C);
const hosts=new Map(JSON.parse(read('hosts7.json')).map(h=>[h.name,h]));
const planets=JSON.parse(read('planets.json'));
const star=name=>{const h=hosts.get(name),p=planets[h.planets[0]]||{};return {star:true,name,temp:h.temp,rs:p.rs,ms:p.ms}};
C.use({host:n=>{const h=hosts.get(n);if(!h)return null;const p=planets[h.planets[0]]||{};return {rs:p.rs,ms:p.ms,temp:h.temp}}});
const PI=Math.PI;

// ---- 1. ELR against the paper's closed form (their Eq. 26) ----
for(const w of [.05,.2,.4,.6,.8,.95,.99]){
 const num=G.elr(w,PI/2)/G.elr(w,0),closed=G.elrRatio(w);
 assert(Math.abs(num/closed-1)<1e-4,'ELR numerical vs closed form at ω='+w+': '+num+' vs '+closed)
}
// Slow rotation recovers von Zeipel (T ∝ g^¼): T_eq/T_pole → (g_eq/g_pole)^¼.
{
 const w=.05,r=G.rocheRadius(w,PI/2),rp=G.rocheRadius(w,0),geq=1/r**2-w*w*r,gp=1/rp**2;
 assert(Math.abs(G.elr(w,PI/2)/G.elr(w,0)-(geq/gp)**.25)<2e-4,'von Zeipel limit')
}
// Roche shape: R_eq/R_pol = 1 + ω²/2 (their Roche equation at the pole).
for(const w of [.2,.5,.8])assert(Math.abs(1/G.rocheRadius(w,0)-(1+w*w/2))<1e-9,'Roche pole radius');

// ---- 2. Curated rotators: ELR ratios, review 002, projected axis ratios ----
const rotators=['kap And','KELT-9','WASP-189'];
const report=[];
for(const name of rotators){
 const f=G.features(star(name)),sh=f.shape,w=sh.omega;
 assert(sh,name+' has a Roche shape');
 // Temperature ratio of the table against the paper's closed form: within 15 % (it is exact).
 assert(Math.abs(sh.teRatio/G.elrRatio(w)-1)<.15&&Math.abs(sh.teRatio/G.elrRatio(w)-1)<1e-4,name+' T_eq/T_pole');
 // Volume-equivalent normalisation: the Roche volume equals the catalog sphere.
 let vol=0;const n=2000;for(let k=0;k<n;k++){const th=(k+.5)*PI/2/n;vol+=(G.rocheRadius(w,th)*sh.eq)**3*Math.sin(th)*PI/2/n}
 assert(Math.abs(vol-1)<1e-3,name+' volume-equivalent radius = catalog radius ('+vol+')');
 // The drawn spheroid's silhouette within 1 % of the exact Roche silhouette at the measured i.
 const drawn=Math.hypot(sh.axis*Math.sin(sh.incl*PI/180),sh.eq*Math.cos(sh.incl*PI/180))/sh.eq;
 assert(Math.abs(drawn/sh.projected-1)<.01,name+' drawn silhouette vs Roche silhouette '+drawn+' '+sh.projected);
 // Shape away from the measured view: spheroid vs Roche radius, max over θ.
 let dev=0;for(let k=0;k<=90;k++){const th=k*PI/180,rr=G.rocheRadius(w,th)*sh.eq,se=1/Math.hypot(Math.sin(th)/sh.eq,Math.cos(th)/sh.axis);dev=Math.max(dev,Math.abs(se/rr-1))}
 report.push(name+': ω='+w.toFixed(3)+' R_eq/R_pol='+(sh.eq/sh.pole).toFixed(3)+' T_eq/T_pole='+sh.teRatio.toFixed(3)+' (closed form '+G.elrRatio(w).toFixed(3)+') V pole/eq='+sh.vRatio.toFixed(2)+' b/a(i='+sh.incl+'°)='+sh.projected.toFixed(4)+' spheroid≤'+(100*dev).toFixed(2)+'%');
 sh.dev=dev
}
// Review 002 harness for kap And (Ω/Ω_crit = 0.85): R_eq/R_pole 1.17, T_eq/T_pole 0.86, V pole/eq ≈ 1.52 at T_pole 11,000 K.
{
 const sh=G.features(star('kap And')).shape;
 assert(Math.abs(sh.eq/sh.pole/1.17-1)<.01,'kap And R_eq/R_pole vs 002');
 assert(Math.abs(sh.teRatio/.86-1)<.15&&Math.abs(sh.teRatio-.86)<.005,'kap And T_eq/T_pole vs 002');
 const v=G.planckV(11000)/G.planckV(11000*sh.teRatio);
 assert(Math.abs(v/1.52-1)<.15,'kap And V pole/eq at T_pole 11,000 K vs 002 ('+v.toFixed(3)+')');
 // Published table check: KELT-9 R_eq/R_pol = 1.089 by construction (Ahlers et al. 2020);
 // its V-band pole/equator contrast here vs their ~38 % local surface-brightness variation (TESS band, not V).
 const k9=G.features(star('KELT-9')).shape;
 assert(Math.abs(k9.eq/k9.pole-1.089)<1e-6,'KELT-9 flattening');
 report.push('kap And vs review 002: V pole/eq '+v.toFixed(2)+' at T_pole 11,000 K (002: 1.52); KELT-9 V pole/eq '+k9.vRatio.toFixed(2)+' (Ahlers et al. 2020: ~1.38 in the TESS band)')
}
// KOI-13: measured in transit, no ω/i wired, so no shape (and no fixed term).
assert.equal(G.features(star('KOI-13')).shape,undefined,'KOI-13 drawn round');
assert(/not wired/.test(G.notes(star('KOI-13'))[0].text));

// ---- 3. Polar pinch: texel density of the pole-safe field lookup ----
{
 let worst=0;
 for(let i=0;i<=400;i++)for(let j=0;j<64;j++){
  const lat=(i/400-.5)*PI,lon=j/64*2*PI,q=[Math.cos(lat)*Math.sin(lon),Math.sin(lat),Math.cos(lat)*Math.cos(lon)];
  worst=Math.max(worst,G.density(q))
 }
 const equirect=1/Math.cos((.5-.5/383)*PI);// bare map one texel row from the pole
 assert(worst<2.5,'pole-safe texel density within 2.5x of the equator ('+worst.toFixed(2)+')');
 report.push('texel density max/equator: pole-safe '+worst.toFixed(2)+' vs bare equirect '+equirect.toFixed(0))
}

// ---- 4. Granulation scale from log g ----
{
 const sun=G.granulation(4.438,1,5772);assert(Math.abs(sun.cells-1400)<1e-6);
 const rows=[['TRAPPIST-1'],['8 UMi'],['alf Tau'],['HD 18438']].map(([n])=>{const s=star(n),k=C.of(s),g=G.granulation(k.logg,s.rs,k.temp);return [n,k.logg,g]});
 const [t1,umi,alf]=rows;
 assert(t1[2].cells>1000&&umi[2].cells>=10&&umi[2].cells<=500&&alf[2].cells<umi[2].cells,'dwarfs many cells, giants tens to hundreds');
 assert(t1[2].shown>umi[2].shown&&umi[2].shown>alf[2].shown,'drawn counts keep the order');
 // π1 Gru (Paladini et al. 2018): ~a quarter of the diameter per cell. With R ≈ 350 R☉, M ≈ 1.5 M☉, T ≈ 3100 K:
 const gru=G.granulation(4.438+Math.log10(1.5/350**2),350,3100);
 // Solar-calibrated T/g gives ~11 across; Paladini et al. observed ~4 (cells
 // larger than this scaling, as in Freytag et al. 2017). Bound: drawn at
 // true count, fewer than 24 across. Reported as an open point.
 assert(gru.cells>2&&gru.cells<24&&gru.shown===gru.cells,'supergiant/AGB: few cells at true count ('+gru.cells.toFixed(1)+')');
 report.push('granules across the disk (true → drawn): '+rows.map(([n,lg,g])=>n+' log g '+lg.toFixed(2)+' '+Math.round(g.cells)+'→'+Math.round(g.shown)).join(', ')+', π1 Gru-like '+gru.cells.toFixed(1))
}

// ---- 5. Flares: deterministic, at the published rate ----
{
 const info=C.ACTIVE['TRAPPIST-1'].flares;
 const a=[],b=[],times=Array.from({length:1100},(_,i)=>i*.37);
 for(const t of times)a.push(JSON.stringify(G.flareAt('TRAPPIST-1',info,t)));
 for(const t of [...times].reverse())b.unshift(JSON.stringify(G.flareAt('TRAPPIST-1',info,t)));
 assert.deepEqual(a,b,'flare schedule identical under reverse seek');
 // Count flare starts over a long clock and compare with 42 per 68.3 d at 4 h per unit.
 let starts=0;const span=60000,step=.05;let prev=null;
 for(let t=0;t<span;t+=step){const f=G.flareAt('TRAPPIST-1',info,t);const s=f&&f.start;if(s!=null&&s!==prev&&f.age<step*1.5)starts++;prev=s??prev}
 const expected=span*info.count/info.days/6;
 assert(Math.abs(starts/expected-1)<.15,'flare rate '+starts+' vs expected '+expected.toFixed(0));
 const still=G.flareAt('TRAPPIST-1',info,123,true);assert(still.light>.2,'reduced motion keeps a frozen flare');
 report.push('TRAPPIST-1 flares: '+starts+' starts in '+span+' clock units (expected '+expected.toFixed(0)+' from Vida et al. 2017)')
}

// ---- 6. Compact objects and pulsar classed right ----
for(const [n,kind] of [['WD 1856+534','white-dwarf'],['NN Ser','white-dwarf'],['2MASS J19383260+4603591','hot-subdwarf'],['PSR B1257+12','pulsar']]){
 const h=hosts.get(n);assert(h,n+' in catalog');
 const k=C.of(star(n));assert.equal(k.kind,kind,n);
 if(kind!=='pulsar'){const f=G.features(star(n));assert.equal(f.regime,'compact');const u=G.classes({body:star(n),frame:[1,0,0,0,1,0,0,0,1],t:3,temp:k.temp});assert.deepEqual(u.gran,[0,0,0,0],n+' featureless');assert(/not to scale/.test(G.caption(star(n))))}
}
// Pulsator: WASP-33 period from Herrero et al. 2011 (21 c/d).
{
 const f=G.features(star('WASP-33'));assert(Math.abs(f.pulse.period*60-68.57)<.1);
 assert.match(G.caption(star('WASP-33')),/Pattern illustrative, period from Herrero et al\. 2011/);
 assert.equal(G.features(star('HR 8799')).pulse,undefined,'HR 8799: no period wired');
 const u0=G.classes({body:star('WASP-33'),frame:[1,0,0,0,1,0,0,0,1],t:7,temp:7430,still:true}),u1=G.classes({body:star('WASP-33'),frame:[1,0,0,0,1,0,0,0,1],t:9.3,temp:7430,still:true});
 assert.deepEqual(u0.pulse,u1.pulse,'reduced motion freezes the pulsation phase')
}
for(const n of rotators)assert(G.notes(star(n)).every(x=>/^https:\/\/doi\.org\/10\./.test(x.source)),n+' notes cite a DOI');
console.log('Star classes (Node): '+report.join('; ')+'.');

// ---- Part 2: renders in Chromium (software WebGL) ----
let playwright;
try{playwright=require('playwright')}catch{console.log('Star-class browser checks skipped: Playwright is not installed here.');return}
const png=(()=>{const i=process.argv.indexOf('--png');return i>0?path.resolve(process.argv[i+1]):null})();
(async()=>{
 let browser;
 try{browser=await playwright.chromium.launch()}catch(e){console.log('Star-class browser checks skipped: Chromium unavailable ('+String(e.message).split('\n')[0]+').');return}
 try{await browserChecks(browser)}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

async function browserChecks(browser){
 const page=await browser.newPage({deviceScaleFactor:1});
 const errors=[];
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 page.on('pageerror',e=>errors.push(String(e)));
 await page.route('http://gaia.test/**',route=>{
  const name=new URL(route.request().url()).pathname.slice(1);
  if(name==='test.html')return route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><body style="margin:0;background:#000"><script>const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));const get=n=>fetch(n).then(r=>r.json());</script><script src="orbits.js"></script><script src="explorer/stellar-class.js"></script><script src="explorer/star-gl.js"></script><script src="explorer/tours.js"></script></body>'});
  const file=path.join(dist,name);
  if(!file.startsWith(dist)||!fs.existsSync(file))return route.fulfill({status:404,body:''});
  route.fulfill({contentType:name.endsWith('.js')?'text/javascript':'application/json',body:fs.readFileSync(file)})
 });
 // glq=high: the StarGL frame-time governor (task 021) must not change tiers mid-test.
 await page.goto('http://gaia.test/test.html?gl=1&glq=high');
 await page.evaluate(()=>Tours.ready());
 // Silhouette and colour of the curated rotators in the default edge-on view.
 const res=await page.evaluate(([names,POSE])=>names.map(name=>{
  const p=Tours.system(name).star,N=512,real=StarGL.disk;let ext=1;
  StarGL.disk=o=>{const c=real({...o,size:N});ext=c&&c.starExtent;return c};
  // Task 026: StarGL draws on the caller's frame (no orientation of its own), so the test supplies the pose the
  // removed orient() used to apply: pole at the paper's i★ from the line of sight, turned by POSE[name] on the sky
  // (the former 020 table values, test-only). The silhouette and colour checks are unchanged.
  const lamDeg=POSE[name],i=StarGL.features(p).shape.incl*Math.PI/180,l=lamDeg*Math.PI/180,si=Math.sin(i);
  const sv=[si*Math.sin(l),si*Math.cos(l),Math.cos(i)];let e1=[sv[1],-sv[0],0];const n=Math.hypot(...e1);e1=n>1e-9?e1.map(v=>v/n):[1,0,0];
  const e3=[e1[1]*sv[2]-e1[2]*sv[1],e1[2]*sv[0]-e1[0]*sv[2],e1[0]*sv[1]-e1[1]*sv[0]],R=[e1,sv,e3],frame=[];
  for(let col=0;col<3;col++)for(let row=0;row<3;row++)frame[3*col+row]=R[row][col];
  const tile=Tours.disk(p,N/2,0,true,0,0,undefined,undefined,undefined,frame);
  StarGL.disk=real;
  const c=document.createElement('canvas');c.width=c.height=N;const g=c.getContext('2d');g.drawImage(tile,0,0);
  const d=g.getImageData(0,0,N,N).data;
  const f=StarGL.features(p),sh=f.shape,lam=POSE[name]*Math.PI/180;
  // Extent along the projected pole (sin λ, cos λ) and across it, from alpha.
  let along=0,across=0;
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
   const a=d[4*(y*N+x)+3]/255;if(a<.5)continue;
   const X=(x+.5-N/2),Y=(N/2-y-.5);
   along=Math.max(along,Math.abs(X*Math.sin(lam)+Y*Math.cos(lam)));across=Math.max(across,Math.abs(X*Math.cos(lam)-Y*Math.sin(lam)))
  }
  // Colour at the visible pole vs at the limb-corrected equator: sample
  // the projected pole point and a point the same distance from centre
  // along the equator direction (same μ), 0.45 of the semi-axes.
  const at=(X,Y)=>{const x=Math.round(N/2+X),y=Math.round(N/2-Y),k=4*(y*N+x);return [d[k],d[k+1],d[k+2]]};
  const s=.45*along,pole=at(s*Math.sin(lam),s*Math.cos(lam)),eq=at(.45*across*Math.cos(lam),-.45*across*Math.sin(lam));
  return {name,ext,ratio:along/across,expected:sh.projected,pole,eq}
 }),[['kap And','KELT-9','WASP-189'],{'kap And':0,'KELT-9':-84.8,'WASP-189':86.4}]);
 for(const r of res){
  assert(Math.abs(r.ratio/r.expected-1)<.012,r.name+' rendered b/a '+r.ratio.toFixed(4)+' vs Roche '+r.expected.toFixed(4));
  assert(r.pole[2]/r.pole[0]>=r.eq[2]/r.eq[0]-1e-9,r.name+' pole bluer than equator '+r.pole+' vs '+r.eq);
 }
 console.log('Star classes, rendered silhouettes at 512 px (alpha ≥ 0.5): '+res.map(r=>r.name+' b/a '+r.ratio.toFixed(3)+' (Roche '+r.expected.toFixed(3)+'), pole rgb '+r.pole+' vs equator '+r.eq).join('; ')+'.');

 // Determinism with flares, pulsation and granulation: seek away and back.
 const repeat=await page.evaluate(()=>{
  const c=document.createElement('canvas');c.width=c.height=480;const g=c.getContext('2d'),out={};
  for(const name of ['TRAPPIST-1','WASP-33','kap And','8 UMi']){
   const p=Tours.system(name).star,shot=t=>{g.setTransform(2,0,0,2,0,0);g.clearRect(0,0,240,240);Tours.sun(g,p,120,120,100,t,{rotation:-.3,tilt:.6});return g.getImageData(0,0,480,480).data};
   const a=shot(41.7);for(let t=0;t<30;t++)shot(t*1.9);const b=shot(41.7);
   let same=true;for(let i=0;i<a.length;i++)if(a[i]!==b[i]){same=false;break}
   out[name]=same
  }
  return out
 });
 assert.deepEqual(repeat,{'TRAPPIST-1':true,'WASP-33':true,'kap And':true,'8 UMi':true},'frames repeat exactly after a seek');
 // A flare actually brightens TRAPPIST-1 at a scheduled time.
 const flare=await page.evaluate(()=>{
  const p=Tours.system('TRAPPIST-1').star,info=StellarClass.ACTIVE['TRAPPIST-1'].flares;
  let t=0;for(;t<500;t+=.1){const f=StarGL.flareAt(p.name,info,t);if(f&&f.light>.5&&f.dir[2]>.5)break}
  const mean=tt=>{const real=StarGL.disk;StarGL.disk=o=>real({...o,size:256});const tile=Tours.disk(p,128,tt,true,0,0,undefined,undefined,undefined,[1,0,0,0,1,0,0,0,1]);StarGL.disk=real;const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');g.drawImage(tile,0,0);const d=g.getImageData(0,0,256,256).data;let s=0;for(let i=0;i<d.length;i+=4)s+=d[i]+d[i+1]+d[i+2];return s};
  const f=StarGL.flareAt(p.name,info,t);
  return {t,on:mean(t),off:mean(f.start-.01),light:f.light}
 });
 assert(flare.on>flare.off*1.02,'flare brightens the disk '+JSON.stringify(flare));
 assert.deepEqual(errors,[],'no console errors');
 assert.equal(await page.evaluate(()=>StarGL.status().state),'ready');
 console.log('Star classes: exact repeats after seek (TRAPPIST-1 flares, WASP-33 pulsation, kap And Roche, 8 UMi granules); TRAPPIST-1 flare at t='+flare.t.toFixed(1)+' brightens the disk by '+(100*(flare.on/flare.off-1)).toFixed(1)+'%; no console errors.');

 if(!png)return;
 fs.mkdirSync(png,{recursive:true});
 // Three scales: system (r 14 px), close-up (r 90 px), hero (r 300 px), dpr 2.
 const shots=[['kap And','kap-and'],['KELT-9','kelt-9'],['TRAPPIST-1','trappist-1'],['8 UMi','8-umi-giant'],['WD 1856+534','wd-1856'],['WASP-33','wasp-33']];
 for(const [name,file] of shots){
  const data=await page.evaluate(([name])=>{
   const W=1400,H=700,c=document.createElement('canvas');c.width=W*2;c.height=H*2;const g=c.getContext('2d');g.setTransform(2,0,0,2,0,0);
   g.fillStyle='#03050a';g.fillRect(0,0,W,H);
   const p=Tours.system(name).star,info=StellarClass.ACTIVE[name]?.flares;let t=12.3;
   if(info){for(t=0;t<500;t+=.1){const f=StarGL.flareAt(name,info,t);if(f&&f.light>.45&&f.dir[2]>.4)break}t+=.4}
   const views=[[90,350,14],[330,350,90],[960,350,300]];
   for(const [x,y,r] of views){Tours.sun(g,p,x,y,r,t,{rotation:0,tilt:0})}
   g.font='15px sans-serif';g.fillStyle='#cfe0f0';g.fillText(name+'  ·  ?gl=1  ·  system / close-up / hero  ·  t='+t.toFixed(1),20,28);
   g.fillStyle='#9fc6cc';g.fillText(StarGL.caption(p),20,52);
   return c.toDataURL('image/png')
  },[name]);
  fs.writeFileSync(path.join(png,file+'.png'),Buffer.from(data.split(',')[1],'base64'))
 }
 // Pole-on TRAPPIST-1: the bare equirect map's pinch vs the pole-safe lookup.
 const pole=await page.evaluate(()=>{
  const W=1100,H=560,c=document.createElement('canvas');c.width=W*2;c.height=H*2;const g=c.getContext('2d');g.setTransform(2,0,0,2,0,0);
  g.fillStyle='#03050a';g.fillRect(0,0,W,H);
  const p=Tours.system('TRAPPIST-1').star,frame=[1,0,0,0,0,1,0,-1,0];// body pole toward the viewer
  const real=StarGL.disk;
  for(const [x,plain] of [[280,true],[820,false]]){
   StarGL.disk=o=>real({...o,frame,plain});
   const tile=Tours.disk(p,240,3,true,0,0,undefined,undefined,undefined,frame);g.drawImage(tile,x-240,300-240,480,480)
  }
  StarGL.disk=real;
  g.font='15px sans-serif';g.fillStyle='#cfe0f0';g.fillText('TRAPPIST-1 pole-on  ·  left: CPU-parity map lookup (polar pinch)  ·  right: task 020 (3D granules, pole-safe map)',20,28);
  return c.toDataURL('image/png')
 });
 fs.writeFileSync(path.join(png,'trappist-1-pole.png'),Buffer.from(pole.split(',')[1],'base64'));
 console.log('Star-class review frames written to '+path.relative(process.cwd(),png)+'.')
}
