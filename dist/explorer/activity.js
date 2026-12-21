'use strict';
// Magnetic activity per star (task 029): spot coverage from a paper where
// one measures it, otherwise the class default from task 020, labelled
// illustrative. Positions, shapes and lifetimes of spots are always
// illustrative; only the covered fraction of the surface is matched.
// Nothing here changes transit photometry, radii, positions, orbital timing
// or measured flux: it sizes the drawn spots on the illustrative surface.
// See docs/design/ACTIVITY.md for sources and what is not wired yet.
const Activity=(()=>{
 const doi=d=>'https://doi.org/'+d;
 // fill: fraction of the whole stellar surface covered by spots, as
 // published (value, +err, −err). Read from each paper on 2026-12-21.
 const MEASURED=Object.freeze({
  // Waalkes et al. 2024, ApJ (abstract): a 4000 ± 15 K photosphere with
  // cool spots of 3000 ± 70 K covering 39 ± 4 % of the surface, varying by
  // about 5 % through a rotation (LCO NRES spectra, three-component fit).
  'AU Mic':Object.freeze({spots:Object.freeze({fill:.39,up:.04,down:.04,tspot:3000,cite:'Waalkes et al. 2024',doi:'10.3847/1538-4357/ad0bed',
   method:'three-component fit to high-resolution spectra'})})
 });
 // Drawn coverage model of tours.js stellarMap (task 020 regions): 18
 // regions, two footpoints each. Footpoint angular radius s = r·m·(0.62 +
 // 0.55 n), with r the region's base radius, m = 0.53 + 0.5·strength and n
 // uniform; the spot (umbra + penumbra) reaches 1.35 s. E[(0.62 + 0.55 n)²]
 // = 0.8262, Σ E[r²] = 2·0.048² + 0.054² + 15·E[(0.017 + 0.028 n)²] =
 // 0.02291. Expected summed cap area per unit sphere: Σ (1.35 s)²/4 ≈
 // 0.01725 m² (a check on the class default; measured stars use solve()
 // and tours.js then matches the baked mask itself).
 const SUM_R2=.02291,E_SHAPE=.8262,REACH=1.35;
 const expected=strength=>{const m=.53+.5*strength;return 2*SUM_R2*E_SHAPE*REACH*REACH/4*m*m};
 const kindOf=body=>typeof StellarClass!=='undefined'?StellarClass.of(body):null;
 // {evidence:'observed'|'illustrative'|'none', fill, ref, text} for a body.
 function spots(body){
  const name=body?.name||'',k=kindOf(body);
  if(k&&(k.waves||k.compact||k.regime==='unknown'||k.regime==='pulsar'))
   return {evidence:'none',fill:0,ref:null,text:k.compact?'No starspots drawn: no magnetic white-dwarf data for this star.':'No convective starspots: radiative envelope (hot star).'};
  const m=Object.prototype.hasOwnProperty.call(MEASURED,name)?MEASURED[name].spots:null;
  if(m)return {evidence:'observed',fill:m.fill,up:m.up,down:m.down,ref:{label:m.cite,url:doi(m.doi)},cite:m.cite,method:m.method,tspot:m.tspot,
   text:'Spots cover '+Math.round(100*m.fill)+' ± '+Math.round(100*m.up)+' % of the surface, measured ('+m.cite+', '+m.method+'). Drawn coverage matches that fraction; where each spot sits and its shape are illustrative.'};
  return {evidence:'illustrative',fill:null,ref:null,
   text:'Spot sizes and number are the class default (illustrative): no published spot coverage for this star is wired in.'}
 }
 // Exact radius scale for the drawn footpoints feet = [{lat, lon, s}]
 // (s: angular radius before scaling; the spot reaches 1.35 s): bisection
 // on the area-weighted union of spherical caps, on a 128 × 64 grid.
 // Deterministic (no random draws), so films and exports repeat.
 function solve(feet,fill){
  const W=128,H=64,cells=[];
  for(let j=0;j<H;j++){const la=((j+.5)/H-.5)*Math.PI;for(let i=0;i<W;i++){const lo=((i+.5)/W-.5)*2*Math.PI;cells.push([Math.cos(la)*Math.cos(lo),Math.cos(la)*Math.sin(lo),Math.sin(la),Math.cos(la)])}}
  const c=feet.map(f=>[Math.cos(f.lat)*Math.cos(f.lon),Math.cos(f.lat)*Math.sin(f.lon),Math.sin(f.lat),f.s*REACH]);
  const union=k=>{let on=0,all=0;for(const p of cells){all+=p[3];for(const q of c)if(p[0]*q[0]+p[1]*q[1]+p[2]*q[2]>Math.cos(Math.min(Math.PI,k*q[3]))){on+=p[3];break}}return on/all};
  let lo=.25,hi=12;
  if(union(hi)<fill)return hi;
  for(let n=0;n<18;n++){const m=(lo+hi)/2;if(union(m)<fill)lo=m;else hi=m}
  return (lo+hi)/2
 }
 // Area-weighted fraction of an equirectangular mask (1 = spot).
 function coverage(mask,width,height){
  let on=0,all=0;
  for(let j=0;j<height;j++){
   const w=Math.cos((j/(height-1)-.5)*Math.PI);let row=0;
   for(let i=0;i<width;i++)row+=mask[j*width+i];
   on+=w*row;all+=w*width
  }
  return all?on/all:0
 }
 // Note for the evidence panel (StarGL.features notes, Inspector).
 function note(body,drawn){
  const s=spots(body);
  if(s.evidence==='none')return null;
  return {effect:s.evidence==='observed'?'Spot coverage from measurements':'Starspots (class default)',evidence:s.evidence,
   credit:s.cite||null,source:s.ref?.url||null,text:s.text+(Number.isFinite(drawn)?' Drawn: '+(100*drawn).toFixed(0)+' % of the surface.':'')}
 }
 return {spots,coverage,note,solve,expected,MEASURED}
})();
