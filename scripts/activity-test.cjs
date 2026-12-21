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
 console.log('Activity: AU Mic drawn spot coverage '+(100*ph.spotCoverage).toFixed(1)+' % (measured 39 ± 4 %, Waalkes et al. 2024; radius ×'+ph.spotScale.toFixed(2)+'); class defaults unchanged: '+rows.join(', ')+'; none on KELT-9, WASP-33, WD 1856+534.')
})().catch(e=>{console.error(e);process.exitCode=1});
