// Task 029: spot coverage from measurements (activity.js). Node, no browser; shipped data files.
// AU Mic's drawn spot coverage matches Waalkes et al. 2024 (39 ± 4 %); unmeasured convective stars keep
// the task 020 class default (same draw, labelled illustrative); hot stars and white dwarfs get no spots.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=n=>fs.readFileSync(path.join(__dirname,'../dist',n),'utf8');
const document={addEventListener(){},createElement(){return {getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){}})}}};
const fetchStub=async url=>({ok:true,status:200,json:async()=>JSON.parse(read(url.replace(/^\//,'')))});
const files=['sightlines.js','geometry.js','photometry.js','orbits.js','sight.js','explorer/stellar-class.js','explorer/activity.js','explorer/host-params.js','explorer/star-gl.js','explorer/tours.js','explorer/space-ephemeris.js'];
const load=list=>Function('document','get','clamp','fetch',list.map(read).join('\n')+';return [Tours,StellarClass,StarGL,typeof Activity==="undefined"?null:Activity]')(document,async n=>JSON.parse(read(n)),(x,a,b)=>Math.min(b,Math.max(a,x)),fetchStub);
(async()=>{
 const [T,SC,G,A]=load(files),[T0]=load(files.filter(f=>!/activity/.test(f)));
 await T.ready();await T0.ready();
 // ---- Measured: AU Mic.
 const au=T.system('AU Mic').star,ph=T.photosphere(au),m=A.MEASURED['AU Mic'].spots;
 assert(ph.spotScale>1,'AU Mic spots enlarged to the measured coverage');
 const tol=m.up;   // within the published ±4 % (tours.js matches the baked mask itself)
 assert(Math.abs(ph.spotCoverage-m.fill)<tol,'AU Mic drawn coverage '+(100*ph.spotCoverage).toFixed(1)+' % vs measured '+100*m.fill+' %');
 const s=A.spots(au);
 assert.equal(s.evidence,'observed');assert(s.ref.url==='https://doi.org/10.3847/1538-4357/ad0bed');
 const notes=G.features(au).notes,n=notes.find(x=>x.effect==='Spot coverage from measurements');
 assert(n&&n.evidence==='observed'&&/39 ± 4 %/.test(n.text)&&n.credit==='Waalkes et al. 2024','AU Mic evidence note');
 // ---- Unmeasured convective stars: class default, identical draw to the build without activity.js, labelled.
 const rows=[];
 for(const host of ['TRAPPIST-1','Proxima Cen','eps Eri','HD 189733','WASP-12']){
  const b=T.system(host).star,p=T.photosphere(b),p0=T0.photosphere(T0.system(host).star);
  assert.equal(p.spotScale,1,host+': class default size');
  assert.deepEqual(p.regions,p0.regions,host+': same regions as without activity.js');
  assert.equal(A.spots(b).evidence,'illustrative',host+': labelled illustrative');
  const g=G.features(b).notes.find(x=>x.effect==='Starspots (class default)');
  assert(g&&g.evidence==='illustrative',host+': illustrative note');
  rows.push(host+' '+(100*p.spotCoverage).toFixed(1)+' %')
 }
 // Expected-coverage model agrees with the drawn default to within a factor of two (it calibrates AU Mic).
 const tr=T.photosphere(T.system('TRAPPIST-1').star),est=1-Math.exp(-A.expected(tr.strength));
 assert(tr.spotCoverage>est/2&&tr.spotCoverage<est*2,'model '+(100*est).toFixed(2)+' % vs drawn '+(100*tr.spotCoverage).toFixed(2)+' %');
 // ---- No convective spots on hot stars or white dwarfs.
 for(const host of ['KELT-9','WASP-33','WD 1856+534']){
  const b=T.system(host).star;
  assert.equal(A.spots(b).evidence,'none',host+': no spots');
  assert(!G.features(b).notes.some(x=>/Spot/.test(x.effect)),host+': no spot note')
 }
 // ---- Deterministic: the same star bakes the same map (films repeat).
 const [T2]=load(files);await T2.ready();
 const q=T2.photosphere(T2.system('AU Mic').star);
 assert.equal(q.spotCoverage,ph.spotCoverage);assert.deepEqual(q.regions,ph.regions);
 // ---- Task 033: spot contrast from the measured spot temperature (Planck ratio at 550 nm).
 const R=A.contrast(3000,4000),Rv=(Math.exp(26160/4000)-1)/(Math.exp(26160/3000)-1);
 assert(Math.abs(R-Rv)<1e-12&&R>.1&&R<.13,'AU Mic V-band contrast '+R);
 assert(Math.abs(ph.spotFloor-(.8504*R-1))<1e-12&&ph.spotClamped>0,'AU Mic umbra floor from T_spot');
 assert(/blackbody ratio for 3000 K spots on a 4000 K photosphere: 0\.11/.test(A.spots(au).text),'contrast in the note');
 for(const host of ['TRAPPIST-1','Proxima Cen','eps Eri','HD 189733'])assert.equal(T.photosphere(T.system(host).star).spotFloor,null,host+': no floor');
 // ---- Task 033: field model notes (ZDI where published), heterogeneity reported not drawn, loops labelled.
 const note=(host,effect)=>G.features(T.system(host).star).notes.find(x=>x.effect===effect);
 let f=note('AU Mic','Magnetic field (model)');
 assert(f&&f.evidence==='inferred'&&f.credit==='Klein et al. 2021'&&f.source==='https://doi.org/10.1093/mnras/staa3702'&&/450 G tilted 19°/.test(f.text),'AU Mic ZDI dipole');
 f=note('Proxima Cen','Magnetic field (model)');
 assert(f&&f.evidence==='inferred'&&f.source==='https://doi.org/10.1093/mnras/staa3396'&&/135 G tilted 51°/.test(f.text),'Proxima ZDI dipole');
 f=note('eps Eri','Magnetic field (model)');
 assert(f&&f.evidence==='illustrative'&&f.credit==='Petit et al. 2021'&&/12\.5 ± 1\.7 %/.test(f.text)&&/no dipole strength or tilt/.test(f.text),'eps Eri: no dipole drawn as measured');
 assert.equal(note('HD 189733','Magnetic field (model)').evidence,'illustrative');
 f=note('TRAPPIST-1','Measured surface heterogeneity (not drawn)');
 assert(f&&f.source==='https://doi.org/10.3847/1538-3881/aaf04d'&&/35 % at 3000 K/.test(f.text)&&/not drawn/.test(f.text),'TRAPPIST-1 heterogeneity reported');
 for(const host of ['AU Mic','TRAPPIST-1','HD 189733'])assert.equal(note(host,'Coronal loops and prominences').evidence,'illustrative');
 assert(note('HD 189733','Faculae toward the limb')&&!note('TRAPPIST-1','Faculae toward the limb'),'faculae note on Sun-like, not on flare M dwarfs');
 for(const host of ['KELT-9','WASP-33','WD 1856+534'])assert(!G.features(T.system(host).star).notes.some(x=>/Magnetic|loops|Faculae/.test(x.effect)),host+': no field model');
 // ---- Overlay: off by default, deterministic, CPU frame only (?gl=1 draws the same 2D layer), none on hot stars.
 const ctx=()=>{const log=[];return {log,save(){},restore(){},beginPath(){log.push('b')},moveTo(x,y){log.push(x.toFixed(4),y.toFixed(4))},lineTo(x,y){log.push(x.toFixed(4),y.toFixed(4))},stroke(){log.push('s')},fillText(t){log.push(t)},
  set strokeStyle(v){log.push(v)},set lineWidth(v){},set lineCap(v){},set font(v){},set textAlign(v){},set textBaseline(v){},set fillStyle(v){},set globalCompositeOperation(v){}}};
 const frame=T.starFrame({rotation:.3},0),draw=(host,r,t)=>{const c=ctx();for(const side of [-1,1])A.drawField(c,T.system(host).star,T.photosphere(T.system(host).star),r,t,frame,side,(m,x,y,z)=>[m[0]*x+m[1]*y+m[2]*z,m[3]*x+m[4]*y+m[5]*z,m[6]*x+m[7]*y+m[8]*z]);return c.log};
 assert.equal(A.overlay,false,'overlay off by default');assert.equal(draw('AU Mic',120,3).length,0,'nothing drawn while off');
 A.overlay=true;
 const one=draw('AU Mic',120,3);
 assert(one.length>500&&one.includes('Derived: magnetic field · ZDI dipole 450 G, 19° tilt'),'AU Mic overlay labelled derived');
 assert.deepEqual(draw('AU Mic',120,3),one,'repeatable at the same time');
 assert.notDeepEqual(draw('AU Mic',120,40),one,'turns with the star');
 assert(draw('HD 189733',120,3).includes('Illustration: magnetic field'),'unmeasured: labelled illustration');
 assert(draw('AU Mic',30,3).length<one.length/2,'low tier at small radius');
 for(const host of ['KELT-9','WD 1856+534'])assert.equal(draw(host,120,3).length,0,host+': no overlay');
 let t0=process.hrtime.bigint();for(let i=0;i<200;i++)draw('AU Mic',300,i*.1);
 const ms=Number(process.hrtime.bigint()-t0)/2e8;
 A.overlay=false;
 console.log('Activity: AU Mic drawn spot coverage '+(100*ph.spotCoverage).toFixed(1)+' % (measured 39 ± 4 %, Waalkes et al. 2024; radius ×'+ph.spotScale.toFixed(2)+'); class defaults unchanged: '+rows.join(', ')+'; none on KELT-9, WASP-33, WD 1856+534. Task 033: AU Mic umbra '+R.toFixed(3)+' of the photosphere (Planck 550 nm, 3000/4000 K); ZDI field notes AU Mic, Proxima Cen; eps Eri and TRAPPIST-1 reported, not drawn as measured; overlay path '+ms.toFixed(2)+' ms per star in Node with a recording context (not device).')
})().catch(e=>{console.error(e);process.exitCode=1});
