// Packed spectra (task 061): the files, the index and the curation agree, every value is a sane published point, and
// the viewer draws no line between points. No dependencies. Run: node scripts/spectra-test.cjs
const fs=require('fs'),assert=require('assert/strict');
const dir='dist/explorer/spectra/',json=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const index=json(dir+'index.json'),curation=json('scripts/spectra-curation.json'),planets=json('dist/planets.json');
assert.deepEqual(Object.keys(index.planets),Object.keys(curation.planets),'index matches the curation: rerun scripts/pack-spectra.py');
assert.deepEqual(fs.readdirSync(dir).filter(f=>f.endsWith('.json')&&f!=='index.json').sort(),Object.values(index.planets).map(p=>p.file).sort());
assert.equal(index.doi,'10.26133/NEA36');assert.match(index.accessed,/^\d{4}-\d\d-\d\d$/);
let sets=0,points=0;
for(const [name,entry] of Object.entries(index.planets)){
 assert.ok(planets[name],name+' is a catalog planet');
 const data=json(dir+entry.file);assert.equal(data.planet,name);
 assert.equal(data.sets.length,curation.planets[name].sets.length,name);
 for(const s of data.sets){
  const at=name+' '+s.name;sets++;points+=s.points.length;
  assert.ok(['transmission','eclipse'].includes(s.kind)&&['JWST','Hubble'].includes(s.telescope),at);
  assert.ok(s.reading&&s.file.endsWith('.tbl')&&s.paper.cite,at);
  for(const p of [s.paper,...s.dissent])assert.match(p.ads||p.arxiv,/^https:\/\//,at);
  for(const f of s.finds){
   assert.ok(['detected','tentative','constrained','notseen'].includes(f.status),at);
   for(const band of f.at)assert.ok(band.length<3&&band.every(w=>w>.2&&w<30),at+' '+f.m);
  }
  let last=0;
  for(const [wl,bw,d,up,down] of s.points){
   assert.ok(wl>=last&&wl>.2&&wl<30,at+' wavelengths rise');last=wl;
   assert.ok(bw===null||bw>0,at);
   // Percent. Eclipse depths can be slightly negative from noise; no depth here reaches 10 %.
   assert.ok(Number.isFinite(d)&&Math.abs(d)<10,at+' depth '+d);
   assert.ok([up,down].every(e=>e===null||e>=0),at);
  }
 }
}
const viewer=fs.readFileSync('dist/explorer/spectra.js','utf8');
assert.ok(!/bezierCurveTo|quadraticCurveTo/.test(viewer),'no curve is drawn through data');
for(const shell of ['dist/explorer/index.html','dist/explorer/research/index.html'])assert.match(fs.readFileSync(shell,'utf8'),/spectra\.js\?v=/,shell);
console.log('Spectra passed: '+Object.keys(index.planets).length+' planets, '+sets+' spectra, '+points+' points.');
