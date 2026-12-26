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
  // Klein et al. 2021, MNRAS 502, 188 (abstract, read 2026-12-21): ZDI with
  // SPIRou, mainly poloidal and axisymmetric field of 475 G with a dipole
  // of 450 G tilted at 19° to the rotation axis.
  'AU Mic':Object.freeze({spots:Object.freeze({fill:.39,up:.04,down:.04,tspot:3000,tphot:4000,cite:'Waalkes et al. 2024',doi:'10.3847/1538-4357/ad0bed',
   method:'three-component fit to high-resolution spectra'}),
   field:Object.freeze({dipole:450,tilt:19,mean:475,cite:'Klein et al. 2021',doi:'10.1093/mnras/staa3702',method:'Zeeman-Doppler imaging (SPIRou)'})}),
  // Klein et al. 2021, MNRAS 500, 1844 (abstract, read 2026-12-21): ZDI with
  // HARPS-Pol, large-scale field of typical strength 200 G, mainly poloidal,
  // dipole component of 135 G tilted at 51° to the rotation axis. No spot
  // filling factor is wired for Proxima: spots stay the class default.
  'Proxima Cen':Object.freeze({field:Object.freeze({dipole:135,tilt:51,mean:200,cite:'Klein et al. 2021',doi:'10.1093/mnras/staa3396',method:'Zeeman-Doppler imaging (HARPS-Pol)'})}),
  // Petit et al. 2021, A&A 648, A55 (abstract, read 2026-12-21): Zeeman
  // broadening gives B = 1.90 ± 0.13 kG with a magnetic filling factor of
  // 12.5 ± 1.7 % (a magnetic, not a spot, filling factor); the large-scale
  // field is weak, mostly axisymmetric and dominated by a toroidal
  // component. No dipole strength or tilt is given there: none is drawn as
  // measured.
  'eps Eri':Object.freeze({field:Object.freeze({dipole:null,tilt:null,fillB:.125,fillBerr:.017,bmono:1900,cite:'Petit et al. 2021',doi:'10.1051/0004-6361/202040027',method:'Zeeman broadening and ZDI, SPIRou and NARVAL'})}),
  // Wakeford et al. 2019, AJ 157, 11 (abstract, read 2026-12-21): a 2400 K
  // photosphere with ~35 % at 3000 K and < 3 % at ~5800 K, i.e. regions
  // hotter (brighter) than the photosphere, from out-of-transit HST spectra.
  // Model dependent: Ducrot et al. 2018 (AJ 156, 218, abstract) favour
  // either a few high-latitude cold spots or a few small hot faculae.
  // Reported, not drawn (docs/design/ACTIVITY.md: a decision for Steve).
  'TRAPPIST-1':Object.freeze({heterogeneity:Object.freeze({tphot:2400,parts:Object.freeze([{fill:.35,t:3000},{fill:.03,t:5800}]),cite:'Wakeford et al. 2019',doi:'10.3847/1538-3881/aaf04d',
   alt:'Ducrot et al. 2018',altDoi:'10.3847/1538-3881/aade94'})})
 });
 // Visual band of the drawn disk: monochromatic Planck at 550 nm
 // (hc/λk = 26160 K, as star-gl.js planckV), so a spot's brightness
 // relative to the photosphere is B_V(T_spot)/B_V(T_phot).
 const planckV=T=>1/(Math.exp(26160/T)-1);
 const contrast=(tspot,tphot)=>planckV(tspot)/planckV(tphot);
 // The field value at which the drawn disk-centre umbra has that contrast
 // (tours.js disk() and star-gl.js: intensity = 1 + activity in the umbra,
 // 0.8504 for the undisturbed photosphere after the soft shoulder;
 // activity = field × convection). Null without a measured T_spot.
 function floor(body){
  const m=Object.prototype.hasOwnProperty.call(MEASURED,body?.name)?MEASURED[body.name].spots:null;
  if(!m?.tspot||!m.tphot)return null;
  const T=Math.min(300,Math.max(18,((kindOf(body)?.temp)||m.tphot)/100));
  const convection=1-.57*Math.min(1,Math.max(0,(T-57)/30));
  return (.8504*contrast(m.tspot,m.tphot)-1)/convection
 }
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
 const own=body=>Object.prototype.hasOwnProperty.call(MEASURED,body?.name)?MEASURED[body.name]:null;
 const kindOf=body=>typeof StellarClass!=='undefined'?StellarClass.of(body):null;
 // {evidence:'observed'|'illustrative'|'none', fill, ref, text} for a body.
 function spots(body){
  const name=body?.name||'',k=kindOf(body);
  if(k&&(k.waves||k.compact||k.regime==='unknown'||k.regime==='pulsar'))
   return {evidence:'none',fill:0,ref:null,text:k.compact?'No starspots drawn: no magnetic white-dwarf data for this star.':'No convective starspots: radiative envelope (hot star).'};
  const m=Object.prototype.hasOwnProperty.call(MEASURED,name)?MEASURED[name].spots||null:null;
  if(m)return {evidence:'observed',fill:m.fill,up:m.up,down:m.down,ref:{label:m.cite,url:doi(m.doi)},cite:m.cite,method:m.method,tspot:m.tspot,
   text:'Spots cover '+Math.round(100*m.fill)+' ± '+Math.round(100*m.up)+' % of the surface, measured ('+m.cite+', '+m.method+'). Drawn coverage matches that fraction; where each spot sits and its shape are illustrative.'+
    (m.tspot&&m.tphot?' Umbra brightness is the visual-band (550 nm) blackbody ratio for '+m.tspot+' K spots on a '+m.tphot+' K photosphere: '+contrast(m.tspot,m.tphot).toFixed(2)+' of the photosphere at disk centre.':'')};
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
 // Large-scale field for the "Magnetic field (model)" overlay: the ZDI
 // dipole where a paper gives one, else an aligned dipole labelled model.
 function field(body){
  const k=kindOf(body);
  if(!k||k.waves||k.compact||k.regime==='unknown'||k.regime==='pulsar')return null;
  const f=own(body)?.field;
  if(f&&f.tilt!=null)return {measured:true,tilt:f.tilt,dipole:f.dipole,ref:{label:f.cite,url:doi(f.doi)},
   text:'Model field lines: a dipole of '+f.dipole+' G tilted '+f.tilt+'° to the spin axis, measured by '+f.method+' ('+f.cite+'), plus loops tied to the drawn spot pairs. Which way the magnetic pole faces as the star turns, the line shapes and the loops are illustrative.'};
  if(f)return {measured:false,tilt:0,dipole:null,ref:{label:f.cite,url:doi(f.doi)},
   text:'Model field lines (illustrative): '+f.cite+' find a weak, mostly axisymmetric large-scale field dominated by a toroidal component ('+f.method+'); no dipole strength or tilt is wired, so an aligned dipole is drawn. Magnetic filling factor '+(100*f.fillB).toFixed(1)+' ± '+(100*f.fillBerr).toFixed(1)+' % at '+(f.bmono/1000).toFixed(2)+' kG.'};
  return {measured:false,tilt:0,dipole:null,ref:null,
   text:'Model field lines (illustrative): an aligned dipole plus loops tied to the drawn spot pairs. No magnetic map of this star is wired.'}
 }
 // Notes for the evidence panel (StarGL.features notes, Inspector).
 function notes(body,drawn){
  const s=spots(body),out=[];
  if(s.evidence==='none')return out;
  out.push({effect:s.evidence==='observed'?'Spot coverage from measurements':'Starspots (class default)',evidence:s.evidence,
   credit:s.cite||null,source:s.ref?.url||null,text:s.text+(Number.isFinite(drawn)?' Drawn: '+(100*drawn).toFixed(0)+' % of the surface.':'')});
  const h=own(body)?.heterogeneity;
  if(h)out.push({effect:'Measured surface heterogeneity (not drawn)',evidence:'observed',credit:h.cite,source:doi(h.doi),
   text:h.cite+' fit the out-of-transit spectrum with a '+h.tphot+' K photosphere, about '+Math.round(100*h.parts[0].fill)+' % at '+h.parts[0].t+' K and under '+Math.round(100*h.parts[1].fill)+' % at about '+h.parts[1].t+' K: regions hotter than the photosphere, not dark spots. '+h.alt+' favour either a few cold high-latitude spots or a few small hot faculae, so the map is model dependent and is not drawn; the spots shown are the class default.'});
  const k=kindOf(body);
  if(k&&!k.active)out.push({effect:'Faculae toward the limb',evidence:'illustrative',credit:null,source:null,
   text:'Bright faculae around active regions gain contrast toward the limb, as on the Sun. Their contrast law is illustrative, not fitted to this star.'});
  out.push({effect:'Coronal loops and prominences',evidence:'illustrative',credit:null,source:null,
   text:'Glowing loops rise from the drawn spot pairs and show at the limb, brighter on flaring M dwarfs than on Sun-like stars. Their heights, brightness and timing are illustrative: no loop size is measured for this star.'});
  const f=field(body);
  if(f)out.push({effect:'Magnetic field (model)',evidence:f.measured?'inferred':'illustrative',credit:f.ref?.label||null,source:f.ref?.url||null,
   text:(overlay?'Shown: ':'Off by default (Systems, Magnetic field): ')+f.text});
  return out
 }
 const note=(body,drawn)=>notes(body,drawn)[0]||null;
 // ---- "Magnetic field (model)" overlay, off by default -------------------
 // Drawn by tours.js sun() in two passes (side −1 before the photosphere,
 // +1 after), on the same spin frame as the spots and arcades, so CPU and
 // ?gl=1 agree. Deterministic in t; quality steps down with radius.
 let overlay=false;
 const unit=v=>{const l=Math.hypot(v[0],v[1],v[2])||1;return [v[0]/l,v[1]/l,v[2]/l]};
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 function drawField(c,body,star,r,t,frame,side,project){
  if(!overlay||!(r>=10)||!star||star.waves||star.compact)return;
  const f=field(body);if(!f)return;
  const turn=star.spin*t*2*Math.PI,beta=f.tilt*Math.PI/180;
  // Magnetic axis in the star's body frame (y = spin axis); its longitude
  // is illustrative (0) and turns with the surface.
  const m=[Math.sin(beta)*Math.sin(-turn),Math.cos(beta),Math.sin(beta)*Math.cos(-turn)];
  const e1=unit(cross(m,Math.abs(m[1])<.9?[0,1,0]:[1,0,0])),e2=cross(m,e1);
  const low=r<44,shells=low?[1.7,2.6]:[1.45,1.9,2.6,3.6],arms=low?6:12,steps=low?24:48;
  const strength=f.dipole?Math.min(1,.45+.2*Math.log10(f.dipole/30)):.5;
  c.save();c.lineCap='round';
  const trace=(pts)=>{
   // Split where the line passes behind the sky plane; draw this side only.
   let open=false;
   for(let k=0;k<pts.length;k++){
    const [x,y,z]=project(frame,pts[k][0],pts[k][1],pts[k][2]);
    if(z*side<0){open=false;continue}
    if(open)c.lineTo(x*r,y*r);else{c.moveTo(x*r,y*r);open=true}
   }
  };
  // One path and one stroke per colour (software rasterisers pay per stroke).
  c.strokeStyle='rgba(120,205,255,'+(.5*strength)+')';c.lineWidth=Math.max(.6,r*.006);c.beginPath();
  for(const L of shells){
   const t0=Math.asin(Math.sqrt(1/L));
   for(let a=0;a<arms;a++){
    const psi=(a+.5)*2*Math.PI/arms,cp=Math.cos(psi),sp=Math.sin(psi),pts=[];
    for(let k=0;k<=steps;k++){
     const th=t0+(Math.PI-2*t0)*k/steps,s=Math.sin(th),rad=L*s*s,q=Math.cos(th);
     pts.push([rad*(q*m[0]+s*(cp*e1[0]+sp*e2[0])),rad*(q*m[1]+s*(cp*e1[1]+sp*e2[1])),rad*(q*m[2]+s*(cp*e1[2]+sp*e2[2]))])
    }
    trace(pts)
   }
  }
  // Loops tied to the drawn spot pairs (the same footpoints as tours.js).
  c.stroke();
  c.strokeStyle='rgba(170,230,255,'+(.62*strength)+')';c.lineWidth=Math.max(.5,r*.0045);c.beginPath();
  for(const g of star.regions||[]){
   const lon=g.lon-turn,feet=[-1,1].map(side=>{
    const q=Math.cos(g.spread),b=side*Math.sin(g.spread);
    const la=Math.asin(q*Math.sin(g.lat)+b*Math.cos(g.lat)*Math.sin(g.angle));
    const lo=lon+Math.atan2(b*Math.cos(g.angle),q*Math.cos(g.lat)-b*Math.sin(g.lat)*Math.sin(g.angle));
    return [Math.sin(lo)*Math.cos(la),Math.sin(la),Math.cos(lo)*Math.cos(la)]
   });
   const [p,q]=feet,dot=Math.max(-1,Math.min(1,p[0]*q[0]+p[1]*q[1]+p[2]*q[2])),w=Math.acos(dot);
   if(!(w>1e-3))continue;
   const lift=Math.max(.06,1.1*g.spread),pts=[];
   for(let k=0;k<=16;k++){
    const u=k/16,A=Math.sin((1-u)*w)/Math.sin(w),B=Math.sin(u*w)/Math.sin(w),h=1+lift*Math.sin(Math.PI*u);
    pts.push([(A*p[0]+B*q[0])*h,(A*p[1]+B*q[1])*h,(A*p[2]+B*q[2])*h])
   }
   trace(pts)
  }
  c.stroke();
  if(side>0&&r>=44){
   // On-canvas label so stills and films carry the evidence word with the lines.
   c.globalCompositeOperation='source-over';
   c.font='500 '+Math.round(Math.min(14,Math.max(10,r*.12)))+'px Inter, system-ui';c.textAlign='center';
   c.fillStyle='rgba(190,232,255,.92)';
   c.textBaseline='top';c.fillText(f.measured?'Derived: magnetic field · ZDI dipole '+f.dipole+' G, '+f.tilt+'° tilt':'Illustration: magnetic field',0,r*1.08+6)
  }
  c.restore()
 }
 // Systems panel switch (index.html #sysField). A resize event asks the
 // open view to redraw (observatory.js and workspace.js already use it).
 if(typeof document!=='undefined'&&document.addEventListener)document.addEventListener('DOMContentLoaded',()=>{
  const b=document.getElementById?.('sysField');if(!b)return;
  b.onclick=()=>{overlay=!overlay;b.classList.toggle('active',overlay);b.setAttribute('aria-pressed',overlay);
   try{window.dispatchEvent(new Event('resize'))}catch(e){}}
 });
 return {spots,coverage,note,notes,solve,expected,contrast,floor,field,drawField,MEASURED,
  get overlay(){return overlay},set overlay(v){overlay=!!v}}
})();
