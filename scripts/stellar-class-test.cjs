// StellarClass: one classifier for every renderer and caption (task 010).
// Covers review 002 findings 2, 3, 5, 8 and 10 without a browser.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'../dist',name),'utf8');
const document={createElement(){
 const tile={getContext:()=>({
  createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
  putImageData:image=>tile.pixels=image.data
 })};
 return tile
}};
const source=['orbits.js','explorer/stellar-class.js','explorer/tours.js'].map(read).join('\n');
const {Tours:T,StellarClass:S}=Function('document','get','clamp',source+';return {Tours,StellarClass}')(
 document,async n=>JSON.parse(read(n)),(x,a,b)=>Math.min(b,Math.max(a,x)));
const hosts=JSON.parse(read('hosts7.json')),planets=JSON.parse(read('planets.json'));
const DOI=/^10\.\d{4,9}\/\S+$/;
function canvas(){
 const log={images:0,halos:[],text:[]};
 const c=new Proxy({
  createRadialGradient:()=>({addColorStop:(at,color)=>log.halos.push(color)}),
  drawImage:()=>log.images++,fillText:t=>log.text.push(t)
 },{get:(o,k)=>o[k]??(()=>{}),set:()=>true});
 return {c,log}
}
(async()=>{
 // Before the catalog loads, a radius-free body can only use its own fields.
 assert.equal(S.of({name:'Lone',temp:17300}).kind,'hot');
 await T.ready();
 // Harness section E: the same host, with and without a radius, classifies
 // identically, because the class fills missing fields from the catalog.
 const firstRs=h=>h.planets.map(n=>planets[n]).find(p=>p?.rs>0)?.rs;
 const flips=[],differ=[],counts={};let waves=0;
 for(const h of hosts){
  const temp=h.temp||h.planets.map(n=>planets[n]).find(p=>p?.ts>0)?.ts;
  const full=T.system(h.name).star,kind=S.of(full);
  counts[kind.kind]=(counts[kind.kind]||0)+1;
  if(!temp)continue;
  const a=T.hotSurface({name:h.name,temp,rs:firstRs(h)}),b=T.hotSurface({name:h.name,temp});
  if(a)waves++;if(a!==b)flips.push(h.name);
  if(S.of({star:true,name:h.name,temp}).kind!==kind.kind)differ.push(h.name)
 }
 assert.deepEqual(flips,[],'differ w/o radius');
 assert.deepEqual(differ,[],'portrait and Systems share one class');
 for(const n of ['ZTF J1230-2655','ZTF J1828+2308','DP Leo','WD 1856+534','WD 0806-661','NN Ser'])assert.equal(S.of({name:n,temp:10000}).kind,'white-dwarf',n);
 for(const n of ['NY Vir','2MASS J19383260+4603591'])assert.equal(S.of({name:n,temp:30000}).kind,'hot-subdwarf',n);
 // Unknown stays unknown: no Sun, no chromosphere, an explicit label.
 const unknown=hosts.filter(h=>!(h.temp||h.planets.some(n=>planets[n]?.ts>0))).map(h=>h.name);
 assert(unknown.length>=8);
 for(const n of unknown){
  const k=S.of(T.system(n).star);
  assert(k.regime==='unknown'||k.regime==='pulsar',n);
  assert.equal(k.tempKnown,false);assert.equal(k.temp,null);assert.equal(k.colourBand,'neutral');
  assert.match(k.caption,/unknown|not to scale/i)
 }
 for(const n of ['PSR B1257+12','PSR B0329+54','PSR J2322-2650']){
  const k=S.of(T.system(n).star);
  assert.equal(k.kind,'pulsar');assert.match(k.caption,/Neutron star.*not to scale/);assert.match(k.source.url,/10\.1038\/355145a0/)
 }
 for(const body of [{star:true,name:'HIP 86221'},{star:true,name:'Nameless'},T.system('PSR B1257+12').star]){
  const {c,log}=canvas();T.sun(c,body,0,0,80,0);
  assert.equal(log.images,0,'No stellar texture for '+body.name);
  assert(!log.halos.some(h=>/255,30,20/.test(h)),'No chromosphere for '+body.name);
  assert(log.text.some(t=>/Temperature unknown|Neutron star · not to scale/.test(t)),body.name)
 }
 assert.equal(S.of({name:'Nameless'}).caption,'Temperature unknown · neutral placeholder disk');
 // Cited rapid rotators and pulsators.
 for(const table of [S.RAPID,S.PULSATORS,S.ACTIVE,S.COMPACT])for(const [name,e] of Object.entries(table)){
  assert.match(e.doi,DOI,name);if(e.also)assert.match(e.also,DOI,name)
 }
 for(const n of ['kap And','KELT-9','WASP-189','KOI-13']){
  const k=S.of(T.system(n).star);
  assert(k.rapid&&k.waves,n);assert(k.source.url.endsWith(S.RAPID[n].doi),n);assert.equal(k.caption,'Illustrative waves and brighter poles')
 }
 for(const n of ['WASP-33','HR 8799']){
  const k=S.of(T.system(n).star);
  assert(k.pulsator&&k.waves,n);assert(k.source.url.endsWith(S.PULSATORS[n].doi));assert.match(k.caption,/^Observed .* pulsator/)
 }
 assert.equal(S.of(T.system('WASP-33').star).pulsator,'δ Scuti');
 // Each host links its class's own source; only convective stars keep the solar analogy.
 assert.equal(S.of(T.system('TRAPPIST-1').star).source.label,'Flares on TRAPPIST-1 · NASA');
 assert.equal(S.of(T.system('51 Peg').star).source.label,'Solar prominences · NASA');
 for(const n of ['KELT-20','ZTF J1230-2655','PSR B1257+12','kap And','HIP 86221'])assert.notEqual(S.of(T.system(n).star).source.label,'Solar prominences · NASA',n);
 // Luminosity class needs evidence beyond Teff.
 const bare=S.of({name:'Bare K star',temp:4100});
 assert.equal(bare.kind,'k');assert.equal(bare.dwarf,null);
 assert.equal(S.of(T.system('alf Tau').star).kind,'giant');
 assert(S.of(T.system('alf Tau').star).basis.includes('log g from catalog M and R'));
 assert.equal(S.of(T.system('TRAPPIST-1').star).kind,'m-active');
 assert.equal(S.of(T.system('51 Peg').star).kind,'solar');
 // Optional parameter lookup (task 009) plugs in without changing callers.
 S.use({params:n=>n==='Param star'?{teff:4800,logg:2.4}:null});
 const param=S.of({name:'Param star'});
 assert.equal(param.kind,'giant');assert.equal(param.temp,4800);assert(param.basis.includes('log g (parameters)'));
 S.use({params:null});
 assert.equal(S.of({name:'Param star'}).kind,'unknown');
 // Frozen and cached per body.
 const body=T.system('51 Peg').star;
 assert(Object.isFrozen(S.of(body))&&S.of(body)===S.of(body));
 assert.equal(S.of({name:'x',temp:7100}).colourBand,S.band(7100));
 // Colour: B-V palette marks its estimate.
 const bv=S.of({name:'Field',temp:S.fromColourIndex(1.1),tempFrom:'B-V colour'});
 assert(bv.tempEstimated&&!bv.tempKnown&&bv.colourBand==='red');
 // No stellar temperature thresholds or per-star name checks outside the classifier.
 for(const f of ['explorer/tours.js','explorer/observatory.js','explorer/flight-story.js','explorer/space-hud.js']){
  const s=read(f);
  for(const re of [/temp\s*[<>]=?\s*\d{4,}/,/\d{4,}\s*[<>]=?\s*\w*\.?temp\b/,/\.temp\s*-\s*\d{4,}/,/\bcolor\s*<\s*[.\d]+\s*\?\s*\d{4,}/,/'kap And'/,/name==='TRAPPIST-1'\|\|/,/==='Proxima Cen'/,/trappist\?/,/hotSurface\(\w+\)\s*\?\s*\(/])
   assert(!re.test(s),f+' contains '+re)
 }
 console.log('StellarClass: '+waves+' wave hosts, '+Object.entries(counts).map(([k,v])=>k+' '+v).join(', ')+'; unknown, pulsar, rapid, pulsator and source checks passed.')
})().catch(e=>{console.error(e);process.exitCode=1});
