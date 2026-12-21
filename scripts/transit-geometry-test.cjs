'use strict';
// Task 012: one transit geometry for Photometry and SpaceEphemeris, and per-star
// quadratic limb darkening from Claret (2017, doi:10.1051/0004-6361/201629705).
// Review 002 harness section C, coefficient sanity, and the TESS residual test.
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const read=p=>fs.readFileSync(path.join(__dirname,'../dist',p),'utf8');
const load=p=>JSON.parse(read(p));
const source=['orbits','sightlines','geometry','photometry','sight','explorer/space-ephemeris']
 .map(file=>read(file+'.js')).join('\n');
const {E,O,S,P,G}=Function('Astronomy',source+';return {E:SpaceEphemeris,O:Orbits,S:Sightlines,P:Photometry,G:Sight}')(require('../dist/explorer/astro.js'));
const hosts=load('hosts7.json'),planets=load('planets.json'),grid=load('explorer/limb-darkening.json');
const verbose=process.argv.includes('--verbose');
const r3=x=>Number(x.toPrecision(3));

// C. Both modules, every transiting planet: same duration within 1 %, and
// within 3 % of the catalog T14 unless the catalog columns cannot agree.
const reviewed=['HD 80606 b','HD 17156 b','HD 189733 b','WASP-107 b','KELT-9 b'];
let compared=0,fit=0;const split=[],inconsistent=[],noDuration=[],noOmega=[];
for(const h of hosts){
 const m=E.prepare(O.system(h,planets));
 for(const p of m.plotted){
  const t=S[p.name];if(!t?.transit)continue;
  const g=P.configure(G.geometry(m.star,p)),info=E.info(p);
  const a=g.valid&&g.through?g.unit*24:0,b=info.duration*24;
  if(!a||!b){if(a||b)split.push(p.name+' '+r3(a)+' h vs '+r3(b)+' h');continue}
  compared++;
  // Documented exception: e > 0 with no periastron angle. Space draws the
  // catalog e with ω = 0 assumed; Photometry omits e. Both are labelled.
  if(Math.abs(a/b-1)>.01){assert(p.ecc>0&&g.e===0,p.name+': Photometry '+a+' h vs Space '+b+' h');noOmega.push(p.name);continue}
  assert.deepEqual(info.geometry,g.set.src,p.name);
  if(!(t.hours>0)){noDuration.push(p.name);continue}
  const worst=Math.max(Math.abs(a/t.hours-1),Math.abs(b/t.hours-1));
  if(worst<=.03){fit++;continue}
  // Documented exception: no combination of the archive and catalog a/R★,
  // Rp/R★ and b (or inclination) implies the catalog duration within 3 %.
  assert(g.set.misfit>.025,p.name+' fits the catalog ('+r3(g.set.misfit)+') but the model is '+r3(worst)+' off');
  inconsistent.push([p.name,r3(worst*100)]);
 }
}
for(const name of reviewed){
 const m=E.prepare(O.system(hosts.find(h=>h.planets.includes(name)),planets)),p=m.plotted.find(q=>q.name===name);
 const g=P.configure(G.geometry(m.star,p)),hours=S[name].hours;
 assert(Math.abs(g.unit*24/hours-1)<=.03,name+' '+g.unit*24+' h vs catalog '+hours);
 assert(Math.abs(E.info(p).duration*24/hours-1)<=.03,name);
 console.log('C',name.padEnd(12),'Photometry',r3(g.unit*24),'h · Space',r3(E.info(p).duration*24),'h · catalog',r3(hours),'h ·',Object.values(g.set.src).join(', '));
}
// Planets where only one module finds a crossing are exceptions too; keep them few.
assert(split.length<=12,'one-sided transits: '+split.join('; '));
assert(noOmega.length<=30,noOmega.length+' unknown-ω exceptions');
assert(compared>3000&&fit/compared>.6,fit+' of '+compared);
console.log('C',compared,'transiting planets:',compared-noOmega.length,'agree within 1 % (',noOmega.length,'e > 0 without ω differ by design);',fit,'within 3 % of catalog T14;',
 inconsistent.length,'documented catalog-inconsistent exceptions;',noDuration.length,'without a catalog duration;',split.length,'one-sided:',split.join('; '));
if(verbose)console.log(inconsistent.map(v=>v[0]+' '+v[1]+'%').join('\n'));

// Limb darkening grid: physical range and monotone sanity.
assert.equal(grid.doi,'10.1051/0004-6361/201629705');
let nodes=0;
grid.teff.forEach((T,i)=>grid.logg.forEach((lg,j)=>{
 const a=grid.a[i][j],b=grid.b[i][j];
 if(a==null){assert(grid.holes.some(([t,g])=>t===T&&g===lg));return}
 nodes++;
 assert(a>-.2&&a<1.2&&b>-.6&&b<1&&a+b>0&&a+b<1,T+' '+lg+' '+a+' '+b);
 // I(mu) = 1 - a(1-mu) - b(1-mu)^2 is positive and brightest at disk centre.
 assert(a>=0&&a+2*b>=0,'not monotone at '+T+' K, log g '+lg);
}));
assert(nodes>=570);
// Hotter dwarfs have weaker darkening at the limb in the TESS band (4500-12000 K, log g 4.5;
// the tabulated a + b peaks near 4300 K).
const j45=grid.logg.indexOf(4.5);let last=Infinity;
for(const [i,T] of grid.teff.entries())if(T>=4500){const s=grid.a[i][j45]+grid.b[i][j45];assert(s<=last+.01,T+' K');last=s}
P.limbs(grid);
const sun=P.coefficients(5772,4.438);
assert(Math.abs(sun.a-.34)<.03&&Math.abs(sun.b-.23)<.03,JSON.stringify(sun));
assert(P.coefficients(9000,4.2).label.includes('Claret (2017)'));
assert(P.coefficients(2800,6.2).edge&&P.coefficients(30000,4).edge);
assert.equal(P.coefficients(undefined,4.4).label,'assumed linear u = 0.54');
// Quadratic occultation against a brute-force grid integral, and the linear case unchanged.
function brute(k,d,a,b,n=1400){
 let num=0,den=0;const h=2/n;
 for(let i=0;i<n;i++)for(let jj=0;jj<n;jj++){
  const x=-1+(i+.5)*h,y=-1+(jj+.5)*h,r2=x*x+y*y;if(r2>=1)continue;
  const m=1-Math.sqrt(1-r2),I=1-a*m-b*m*m;den+=I;if((x-d)**2+y*y<k*k)num+=I
 }
 return num/den
}
for(const [k,d] of [[.1,0],[.1,.6],[.15,.95],[.05,.3]]){
 const q=P.blocked(k,d,{a:.32,b:.24}),bf=brute(k,d,.32,.24);
 assert(Math.abs(q/bf-1)<.015,k+' '+d+' '+q+' '+bf);
 assert.equal(P.blocked(k,d,.54),P.blocked(k,d,{a:.54,b:0}))
}

// Residual test: every bundled TESS visit (Signals and Research windows).
// RMS of TESS minus model with the star's tabulated law and with u = 0.54:
// "raw" is the chart as drawn (catalog depth); "shape" refits one depth scale
// per target and a baseline per visit, isolating the limb law from catalog
// Rp/R★ errors and dilution by companions.
const visits={...load('explorer/research/windows-0.json'),...load('explorer/research/windows-1.json')};
const rows=[];let pooled=[0,0,0,0],count=0,better=0;
function residuals(g,list){
 const vis=list.map(v=>v.rows.map(([x,y])=>[100*P.forceModel(g,x/1440,false),y]));
 let raw=0,n=0,sxx=0,sxy=0;
 const mean=(r,i)=>r.reduce((s,v)=>s+v[i],0)/r.length;
 for(const r of vis){const mL=mean(r,0),mY=mean(r,1);for(const [L,y] of r){raw+=(y-100+L)**2;n++;sxx+=(L-mL)**2;sxy+=(L-mL)*(y-mY)}}
 const scale=-sxy/sxx;let shape=0;
 for(const r of vis){const mL=mean(r,0),mY=mean(r,1);for(const [L,y] of r)shape+=(y-mY+scale*(L-mL))**2}
 return {raw:Math.sqrt(raw/n),shape:Math.sqrt(shape/n),sum:raw,fit:shape,n}
}
for(const [name,list] of Object.entries(visits)){
 const h=hosts.find(h=>h.planets.includes(name));if(!h)continue;
 const m=O.system(h,planets),p=m.planets.find(q=>q.name===name);
 const geo=()=>G.geometry(m.star,p),tab=P.configure(geo()),old=P.configure(geo(),.54);
 if(!tab.valid||!tab.through)continue;
 const A=residuals(tab,list),B=residuals(old,list);
 pooled[0]+=A.sum;pooled[1]+=B.sum;pooled[2]+=A.fit;pooled[3]+=B.fit;count+=A.n;if(A.raw<B.raw)better++;
 rows.push([name,list.length,tab.ld.label,A,B]);
 assert(tab.ld.label.includes('Claret (2017)'),name);
 // Bounds measured Dec 21, 2026 (sessions/012.md): the shape term may not be
 // worse than 1.5 %; the raw term carries catalog depth errors (WASP-8 b +5.3 %).
 assert(A.shape<=B.shape*1.015,name+': shape RMS '+A.shape+' > '+B.shape);
 assert(A.raw<=B.raw*1.06,name+': raw RMS '+A.raw+' > '+B.raw);
}
assert(rows.length>=30);
const pool=pooled.map(v=>Math.sqrt(v/count)),ratios=rows.map(r=>r[3].raw/r[4].raw).sort((a,b)=>a-b);
// Pooled raw RMS is dominated by KELT-23 A b, whose catalog depth is ~4x the
// TESS dip (diluted); compare the median target and the pooled shape term.
assert(ratios[rows.length>>1]<1&&pool[2]<pool[3],'median raw ratio '+ratios[rows.length>>1]+', pooled shape '+pool);
console.log('LD residuals, RMS in % of flux, tabulated (Claret 2017) vs u = 0.54. Pooled raw',pool[0].toFixed(4),'vs',pool[1].toFixed(4),
 '· pooled shape',pool[2].toFixed(4),'vs',pool[3].toFixed(4),'· median raw ratio',ratios[rows.length>>1].toFixed(4),'·',better,'of',rows.length,'targets improve raw');
console.log('  target          visits  raw tab   raw .54   shape tab shape .54  law');
const pct=(a,b)=>((a/b-1)*100).toFixed(1).padStart(5)+'%';
for(const [n,v,l,A,B] of rows)console.log('  '+n.padEnd(14)+String(v).padStart(4)+'  '+A.raw.toFixed(4)+'  '+B.raw.toFixed(4)+pct(A.raw,B.raw)+'  '+A.shape.toFixed(4)+'  '+B.shape.toFixed(4)+pct(A.shape,B.shape)+'  '+l);
console.log('transit geometry and limb darkening OK');
