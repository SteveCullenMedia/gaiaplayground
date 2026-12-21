// Review 002 harness. Read-only: loads shipped science modules into a VM and
// compares them with independent brute-force or textbook calculations.
// Run from the repo root: node docs/reviews/002/science-check.mjs
import fs from 'node:fs';
import vm from 'node:vm';
const root=new URL('../../../dist/',import.meta.url);
const read=f=>fs.readFileSync(new URL(f,root),'utf8');
const ctx=vm.createContext({Math,console});
for(const f of ['geometry.js','sightlines.js','orbits.js','sight.js','photometry.js','explorer/space-ephemeris.js'])
 vm.runInContext(read(f).replace(/^const (\w+)=/m,'var $1=').replace(/\nconst (\w+)=\(\(\)=>/g,'\nvar $1=(()=>'),ctx);
const {Photometry,Sight,Orbits,SpaceEphemeris,Sightlines,OrbitData}=ctx;
const hosts=JSON.parse(read('hosts7.json')),planets=JSON.parse(read('planets.json'));
const byName=new Map(hosts.map(h=>[h.name,h]));
const out=(k,v)=>console.log(k.padEnd(34),typeof v==='string'?v:JSON.stringify(v));
const r4=x=>Number(x.toPrecision(4));

// A. Linear limb-darkened occultation vs a 2D grid integral.
function brute(k,d,u,n=1200){
 let num=0,den=0;const h=2/n;
 for(let i=0;i<n;i++)for(let j=0;j<n;j++){
  const x=-1+(i+.5)*h,y=-1+(j+.5)*h,r2=x*x+y*y;if(r2>=1)continue;
  const I=1-u*(1-Math.sqrt(1-r2));den+=I;if((x-d)**2+y*y<k*k)num+=I
 }
 return num/den
}
let worst=0;
for(const k of [.02,.1,.2])for(const d of [0,.5,.9,1,1+k/2])for(const u of [0,.3,.54,.8]){
 const a=Photometry.blocked(k,d,u),b=brute(k,d,u);
 if(b>1e-5)worst=Math.max(worst,Math.abs(a/b-1))
}
out('A blocked() max rel. error',r4(worst));

// B. Depth sensitivity to the single linear coefficient (central, k=0.1).
for(const u of [0,.3,.54,.7])out('B central depth/k^2, u='+u,r4(Photometry.blocked(.1,0,u)/.01));

// C. Transit duration: Photometry (eccentric contact search), SpaceEphemeris
// (independent solver) and the catalog T14 for eccentric transiting planets.
function model(host){return Orbits.system(byName.get(host),planets)}
for(const [host,name] of [['HD 80606','HD 80606 b'],['HD 17156','HD 17156 b'],['HD 189733','HD 189733 b'],['WASP-107','WASP-107 b'],['KELT-9','KELT-9 b']]){
 const m=model(host);if(!m){out('C '+name,'host missing');continue}
 const p=m.planets.find(q=>q.name===name);
 const g=Photometry.configure(Sight.geometry(m.star,p));
 SpaceEphemeris.prepare(m);const info=SpaceEphemeris.info(p);
 out('C '+name+' T14 h',{photometry:g.unit?r4(g.unit*24):null,ephemeris:info.duration?r4(info.duration*24):null,catalog:Sightlines[name]?.hours??null,e:p.ecc,b:Sightlines[name]?.b??null})
}

// D. Ring hypothesis enters the chart (by design, labelled). Does any ring
// loss occur before the planet-body first contact used for chart markers?
for(const [host,name] of [['WASP-107','WASP-107 b'],['HIP 41378','HIP 41378 f']]){
 const m=model(host);const p=m?.planets.find(q=>q.name===name);if(!p){out('D '+name,'missing');continue}
 const g=Photometry.configure(Sight.geometry(m.star,p,true),0),c=g.contacts[0];
 const before=c!=null?Photometry.forceModel(g,c*1.08,false):null;
 const plain=Photometry.configure(Sight.geometry(m.star,p),0);
 out('D '+name+' ring',{contact1_h:c!=null?r4(c*24):null,lossBeforeContact1:before!=null?r4(before):null,
  depthRing:r4(Photometry.forceModel(g,0,false)),depthPlain:r4(Photometry.forceModel(plain,0,false))})
}

// E. hotSurface() decision for the same star with and without a radius, as
// the Systems view (radius present) and portrait/flight-story (no radius) call it.
const src=read('explorer/tours.js'),body=src.match(/function hotSurface\(body\)\{([\s\S]*?)\n \}/)[1];
const hotSurface=new Function('body',body);
const firstRs=h=>h.planets.map(n=>planets[n]).find(p=>p.rs>0)?.rs;
const flips=[];let hotCount=0,unknownTemp=[];
for(const h of hosts){
 const temp=h.temp||h.planets.map(n=>planets[n]).find(p=>p.ts>0)?.ts;
 if(!temp){unknownTemp.push(h.name);continue}
 const a=hotSurface({name:h.name,temp,rs:firstRs(h)}),b=hotSurface({name:h.name,temp});
 if(a)hotCount++;if(a!==b)flips.push(h.name+' '+temp+'K');
}
out('E hosts on wave model (Systems)',hotCount);
out('E differ w/o radius (portrait)',flips);
out('E hosts with no temperature',unknownTemp);

// F. Tanner Helland blackbody ramp (tours.js) vs CIE 1931 2-degree colour of a
// Planck spectrum, using the Wyman, Sloan & Shirley (2013, JCGT 2:2) multi-lobe
// CMF fit, linear sRGB (IEC 61966-2-1) scaled to max channel 255, then gamma.
function helland(K){const T=Math.min(300,Math.max(18,K/100));
 return [T<=66?255:329.7*(T-60)**-.133,T<=66?99.47*Math.log(T)-161.12:288.1*(T-60)**-.0755,T>=66?255:138.52*Math.log(T-10)-305].map(v=>Math.round(Math.min(255,Math.max(0,v))))}
const g1=(x,m,s1,s2)=>Math.exp(-.5*((x-m)*(x<m?s1:s2))**2);
const cmf=l=>[1.056*g1(l,599.8,.0264,.0323)+.362*g1(l,442,.0624,.0374)-.065*g1(l,501.1,.049,.0382),
 .821*g1(l,568.8,.0213,.0247)+.286*g1(l,530.9,.0613,.0322),1.217*g1(l,437,.0845,.0278)+.681*g1(l,459,.0385,.0725)];
function cie(K){let X=0,Y=0,Z=0;for(let l=380;l<=780;l+=1){const L=l*1e-9,B=1/(L**5*(Math.exp(1.4388e-2/(L*K))-1)),[x,y,z]=cmf(l);X+=B*x;Y+=B*y;Z+=B*z}
 let rgb=[3.2406*X-1.5372*Y-.4986*Z,-.9689*X+1.8758*Y+.0415*Z,.0557*X-.2040*Y+1.0570*Z].map(v=>Math.max(0,v));
 const m=Math.max(...rgb);return rgb.map(v=>v/m).map(v=>v<=.0031308?12.92*v:1.055*v**(1/2.4)-.055).map(v=>Math.round(255*v))}
for(const K of [2600,3500,4500,5772,6500,7800,10000,15000,30000])out('F '+K+' K helland | cie',helland(K).join(',')+' | '+cie(K).join(','));

// G. Illustrative quadratic limb darkening in the star texture, I(mu)/I(1).
const ramp=x=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x)};
for(const K of [3000,5772,7800,10000]){const T=Math.min(300,Math.max(18,K/100)),a=.48-.19*ramp((T-45)/55);
 const I=(b,mu)=>r4(1-a*(1-mu)-b*(1-mu)**2);
 out('G '+K+' K texture a,b; I(.5),I(.2)',{cool:[r4(a),.23,I(.23,.5),I(.23,.2)],wave:[r4(a),.16,I(.16,.5),I(.16,.2)],linear54:[I(0,.5)-(.54*.5)+a*.5,0].slice(0,1).map(()=>r4(1-.54*.5)).concat(r4(1-.54*.8))})}

// H. Roche model + gravity darkening for CHARA rapid rotators. w = Omega/Omega_crit.
// Surface (units GM=1, Rpole=1): 1/r + (4/27) w^2 r^2 sin^2(t) = 1.
// von Zeipel: Teff ~ g^0.25. Espinosa Lara & Rieutord (2011): Teff ~ g^0.25 sqrt(tan(v)/tan(t))
// with cos v + ln tan(v/2) = (1/3) W^2 r^3 cos^3 t + cos t + ln tan(t/2), W = Omega/sqrt(GM/Req^3), r in Req.
function roche(w){
 const R=t=>{let r=1;for(let i=0;i<200;i++)r=1/(1-(4/27)*w*w*r*r*Math.sin(t)**2);return r};
 const Req=R(Math.PI/2),O2=(8/27)*w*w; // Omega^2 in GM=1,Rp=1 units
 const g=t=>{const r=R(t),s=Math.sin(t),c=Math.cos(t);const gr=-1/r/r+O2*r*s*s,gt=O2*r*s*c;return Math.hypot(gr,gt)};
 const W2=O2*Req**3;
 const elr=t=>{const x=R(t)/Req,c=Math.cos(t);if(Math.abs(c)<1e-6)return Math.pow(1-W2,-1/3)**.5;
  const rhs=W2*x**3*c**3/3+c+Math.log(Math.tan(t/2));let lo=1e-9,hi=Math.PI/2-1e-9; // solve for v in (0,pi/2)
  for(let i=0;i<100;i++){const m=(lo+hi)/2,f=Math.cos(m)+Math.log(Math.tan(m/2));if(f<rhs)lo=m;else hi=m}
  return Math.sqrt(Math.tan((lo+hi)/2)/Math.tan(t))};
 const tp=1e-3,te=Math.PI/2-1e-4;
 const vz=(g(te)/g(tp))**.25,el=(g(te)/g(tp))**.25*elr(te)/elr(tp);
 return {Req_over_Rpole:r4(Req),Teq_over_Tpole_vonZeipel:r4(vz),Teq_over_Tpole_ELR:r4(el)}
}
const planck=(K,l=550e-9)=>1/(Math.exp(1.4388e-2/(l*K))-1);
for(const [star,w,Tp] of [['kap And (Jones+2016 w~0.85)',.85,null],['Vega-like w=0.91',.91,null],['Regulus-like w=0.86',.86,null]]){
 const r=roche(w);out('H '+star,r);
 for(const Tpole of [11000]){const ratio=planck(Tpole)/planck(Tpole*r.Teq_over_Tpole_ELR);out('H   V-band I_pole/I_eq at Tpole '+Tpole,r4(ratio))}
}
out('H app pole/equator multiplier',r4((1+.32*(1-.33))/(1+.32*(0-.33))));
// Projected axis ratio of an oblate spheroid seen at inclination i (i=0 pole-on).
const proj=(q,i)=>Math.sqrt(Math.cos(i*Math.PI/180)**2/q**2+Math.sin(i*Math.PI/180)**2)*q; // minor/major with major=Req
for(const [s,w,i] of [['kap And',.85,30],['Regulus',.86,90]]){const q=roche(w).Req_over_Rpole;out('H projected b/a '+s+' i='+i,r4(Math.sqrt((Math.cos(i*Math.PI/180)/1)**2+(Math.sin(i*Math.PI/180)/q)**2)))}

// I. G-V polynomial in app.js vs Riello et al. (2021) Table C.2 coefficients.
const app=read('app.js'),vis=app.match(/const visual=\(g,c\)=>(.*?);\n/)[1];
out('I app.js visual()',vis);
out('I Riello+2021 C.2 G-V','-0.02704 + 0.01424 c - 0.2156 c^2 + 0.01426 c^3 (sigma 0.03017, -0.5<c<5)');
