// Visual interpretation of the local NASA Exoplanet Archive composite snapshot.
// Observations constrain the phenomenon, never the drawn colour, shape or size.
const PlanetPhysics=(()=>{
 const paper='https://arxiv.org/abs/';
 // Detections only (task 025). Kind sets the drawn shape; FLOWS below holds
 // the measured inputs and their papers (docs/design/ESCAPE.md).
 const evidence=new Map(Object.entries({
  'GJ 436 b':['tail','Escaping hydrogen detected by Hubble',paper+'1506.07541'],
  'WASP-69 b':['tail','Hydrogen and helium escape in a tail',paper+'2312.02381'],
  'HD 209458 b':['halo','Hydrogen escape and extended gas detected','https://doi.org/10.1038/nature01448'],
  'WASP-107 b':['tail','Helium in an escaping atmosphere, trailing after transit',paper+'2107.08999'],
  'GJ 3470 b':['halo','Extended hydrogen detected in transit',paper+'1812.05119'],
  'HD 189733 b':['pulse','Variable hydrogen escape detected',paper+'1206.6274'],
  'AU Mic b':['pulse','Variable hydrogen escape ahead of a young planet',paper+'2307.15024'],
  'KELT-9 b':['halo','An extended hydrogen envelope',paper+'1807.00869'],
  'HAT-P-32 b':['twin','Leading and trailing helium detected',paper+'2306.03913'],
  'WASP-121 b':['twin','Helium flows ahead of and behind the planet',paper+'2510.09809'],
  'WASP-12 b':['halo','Extended gas detected in ultraviolet light',paper+'1005.3656'],
  'K2-22 b':['dustPair','Inferred dust ahead of and behind the planet',paper+'1504.04379'],
  'Kepler-1520 b':['dust','Inferred trail of dusty debris',paper+'1208.2988'],
  'BD+05 4868 A b':['dustPair','Inferred dust tails ahead of and behind the planet',paper+'2501.05431']
 }));
 const profiles=new WeakMap(),clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
 const nice=x=>Number(x.toPrecision(3)).toLocaleString('en-US',{maximumSignificantDigits:3});
 function profile(p){
  if(profiles.has(p))return profiles.get(p);
  const flux=p.flux>0?p.flux:null,temp=p.temp>0?p.temp:flux?278.3*flux**.25:null;
  const group=!(p.r>0)?'unknown':p.r>=8?'giant':p.r>=2.1?'neptune':'small';
  const label={giant:'Giant',neptune:'Intermediate size',small:'Small world',unknown:'Radius unknown'}[group];
  const [kind,finding,original]=evidence.get(p.name)||[];
  const story=typeof Evidence!=='undefined'&&Evidence[p.name];
  const source=kind?(story?.source||original):null;
  const dust=!!kind?.startsWith('dust');
  // A screening rule for artwork. Bolometric flux is NOT XUV and this
  // ratio cannot estimate a loss rate. Use only measured, non-minimum masses.
  const binding=p.mass>0&&p.r>0&&p.via==='Mass'&&!p.estimated?p.mass/p.r:null;
  const possible=!kind&&p.a>0&&p.a<=.15&&p.r>=3&&temp>=1050&&flux>=180&&
    (binding?flux/binding>=10:flux>=500);
  const mode=kind||(possible?'possible':null);
  const severity=possible?clamp(.36+.17*Math.log10(flux/180)+.13*Math.log10(28/(binding||28)),.32,.9):1;
  const status=dust?'Dust inferred':kind?'Gas detected':possible?'Possible escape':null;
  const note=finding||(possible?'Intense irradiation may drive an outflow. None has been detected, so none is drawn.':null);
  const eccentric=p.ecc>=.25,ratio=eccentric?((1+p.ecc)/(1-p.ecc))**2:null;
  const heat=temp>=1500?(group==='small'?'Possible molten dayside':'Intense thermal glow'):temp>=850?'Hot dayside':temp&&temp<180?'Cold orbit':null;
  const info={flux,temp,group,label,mode,note,source,story,status,severity,ratio,heat,binding,
   title:status||(ratio?nice(ratio)+'× flux swing':heat||label),
   summary:[temp?nice(temp)+' K '+(p.temp>0?'equilibrium':'est. equilibrium'):null,flux?nice(flux)+'× Earth flux'+(p.fluxDerived?' (derived)':''):null].filter(Boolean).join(' · ')};
  profiles.set(p,info);return info
 }
 // Instantaneous irradiation relative to a circular orbit at the semimajor
 // axis. Thermal response illustrates the r^-1/2 scaling without thermal lag.
 function local(p,xy){
  const meta=profile(p),d=Math.hypot(...xy);
  const ratio=d>0&&p.a>0?(p.a/d)**2:1;
  return {ratio,temp:meta.temp?meta.temp*ratio**.25:null}
 }
 function focus(system,name){
  const all=system.plotted;
  return all.find(p=>p.name===name)||all.find(p=>evidence.has(p.name))||all.find(p=>profile(p).mode)||all[0]
 }
 function caption(p,effects=true){
  const m=profile(p);
  if(effects&&m.mode)return m.note;
  if(m.ratio)return nice(m.ratio)+'× more starlight at closest approach';
  return [m.heat||m.label,m.summary].filter(Boolean).join('   ·   ')
 }
 function describe(p){
  const m=profile(p);
  return [m.note,m.summary,m.ratio?'Starlight varies by '+nice(m.ratio)+'× from farthest to nearest point.':null,
   m.heat==='Possible molten dayside'?'The heat suggests possible surface melting.':null,
   p.estimated?'The radius is estimated.':null,
   !p.temp&&m.temp?'The estimate assumes zero reflectivity and uniform heat distribution.':null,
   m.mode==='possible'?'Screened by orbital distance, irradiation, size and temperature, with mass when reliable. The effect does not model stellar ultraviolet output or wind.':null,
   m.mode&&m.mode!=='possible'?outflow(p).brief:null].filter(Boolean).join(' ')
 }
 // ---- Escaping atmospheres and dust tails (task 025) ----
 // Drawn only where escape or dust is detected; every number in FLOWS is
 // from the paper beside it (docs/design/ESCAPE.md). Geometry is in planet
 // radii in the orbital frame: X points away from the star, Y behind the
 // planet's motion. Shape from measurements:
 //  - head: radius of an opaque disk with the measured line depth,
 //    sqrt(1 + depth / catalog optical depth);
 //  - lead / trail: absorption seen before ingress / after egress, times the
 //    catalog orbital speed 2πa/P, or a length the paper quotes;
 //  - bend: gas launched at speed v from the planet and turned by the
 //    Coriolis force trails on the parabola Y = Ω X² / v, so a tail of
 //    trailing length L reaches X = sqrt(L v a / v_orb) from the planet.
 // Nothing here feeds photometry, radii, positions, timing or flux: trace()
 // paints after the transit model, reads the catalog and returns.
 const doi=id=>'https://doi.org/'+id,TAU=2*Math.PI;
 const LINES={
  H:{tint:[118,176,255],name:'Hydrogen Lyman-alpha (ultraviolet)'},
  He:{tint:[196,146,255],name:'Helium 10830 Å (infrared)'},
  Ha:{tint:[255,112,132],name:'Hydrogen H-alpha (red light)'},
  metal:{tint:[110,226,214],name:'Metal lines (near ultraviolet)'},
  dust:{tint:[255,190,122],name:'Dust'}
 };
 const OWEN={credit:'Owen 2019',source:paper+'1807.07609'};
 // depth: excess line absorption (%); pre / post: hours of absorption before
 // ingress / after egress; trail, span: lengths quoted in planet radii;
 // orbit: fraction of the orbit with absorption (split evenly, illustrative);
 // speed: measured gas speed (km/s); art: illustrative lengths where the
 // paper gives none; vary: [low, high] visit-to-visit amplitude; cloud: a
 // depth measured ahead of the planet (sizes the leading arm, not the head);
 // outward: the leading gas moves away from the star, as measured.
 const FLOWS={
  'GJ 436 b':{line:'H',depth:56.3,pre:2,post:10,refs:[
   {credit:'Ehrenreich et al. 2015',source:doi('10.1038/nature14501'),effect:'Ultraviolet transit 56.3% deep, against 0.69% in visible light; it starts about 2 h before the visible transit'},
   {credit:'Lavie et al. 2017',source:doi('10.1051/0004-6361/201731340'),effect:'Hydrogen in the tail keeps crossing the star 10 to 25 h after the transit (10 h drawn)'}]},
  'WASP-69 b':{line:'He',trail:7.5,speed:23,refs:[
   {credit:'Tyler et al. 2023 (preprint)',source:paper+'2312.02381',effect:'Helium absorption 1.28 h after egress: a tail at least 7.5 planet radii long, blueshifted 23 km/s'},
   {credit:'Nortmann et al. 2018',source:doi('10.1126/science.aat5348'),effect:'Helium absorption continues after transit: a comet-like trailing outflow'}]},
  'HD 209458 b':{line:'H',depth:15,refs:[
   {credit:'Vidal-Madjar et al. 2003',source:doi('10.1038/nature01448'),effect:'Lyman-alpha absorption of 15 ± 4% during transit'}]},
  'WASP-107 b':{line:'He',depth:5.54,trail:7,refs:[
   {credit:'Allart et al. 2019',source:doi('10.1051/0004-6361/201834917'),effect:'Helium excess absorption of 5.54 ± 0.27% in transit, blueshifted'},
   {credit:'Spake et al. 2021',source:doi('10.3847/1538-3881/ac178a'),effect:'Helium absorption for over an hour after transit: a tail out to about 7 planet radii'}]},
  'GJ 3470 b':{line:'H',depth:35,refs:[
   {credit:'Bourrier et al. 2018',source:doi('10.1051/0004-6361/201833675'),effect:'Lyman-alpha absorption of 35 ± 7% in the blue wing and 23 ± 5% in the red wing, in three transits'}]},
  'HD 189733 b':{line:'H',depth:14.4,speed:185,vary:[.12,1],refs:[
   {credit:'Lecavelier des Etangs et al. 2012',source:doi('10.1051/0004-6361/201219363'),effect:'Lyman-alpha absorption of 14.4 ± 3.6% at −230 to −140 km/s in 2011; none detected in 2010'}]},
  'AU Mic b':{line:'H',cloud:30,pre:2.5,speed:61,outward:true,vary:[.12,1],refs:[
   {credit:'Rockcliffe et al. 2023',source:doi('10.3847/1538-3881/ace536'),effect:'No detection in one visit; in the next, hydrogen ahead of the planet absorbed about 30% of the blue wing 2.5 h before transit, moving 61 km/s away from the star'}]},
  'KELT-9 b':{line:'Ha',depth:1.15,refs:[
   {credit:'Yan & Henning 2018',source:doi('10.1038/s41550-018-0503-3'),effect:'H-alpha excess absorption of 1.15% at line centre: an extended hydrogen envelope'}]},
  'HAT-P-32 b':{line:'He',span:53,refs:[
   {credit:'Zhang et al. 2023',source:paper+'2306.03913',effect:'Helium leading and trailing tails spanning a projected length of over 53 planet radii, followed over a full orbit'}]},
  'WASP-121 b':{line:'He',orbit:.6,refs:[
   {credit:'Allart et al. 2025',source:paper+'2510.09809',effect:'Helium absorption for nearly 60% of the orbit, from a leading and a trailing tail'}]},
  'WASP-12 b':{line:'metal',radius:2.69,refs:[
   {credit:'Fossati et al. 2010',source:doi('10.1088/2041-8205/714/2/L222'),effect:'Near-ultraviolet effective radius of 2.69 ± 0.24 Jupiter radii: an absorbing cloud overfilling the Roche lobe'}]},
  'K2-22 b':{line:'dust',art:{lead:8,trail:5},weights:[.55,1],vary:[.05,1],refs:[
   {credit:'Sanchis-Ojeda et al. 2015',source:doi('10.1088/0004-637X/812/2/112'),effect:'Transit depth varies from about 0% to 1.3%; a brightening after egress and a weaker one before ingress suggest a prominent leading dust trail and a trailing one'}]},
  'Kepler-1520 b':{line:'dust',art:{trail:10},vary:[.15,1],refs:[
   {credit:'Rappaport et al. 2012',source:doi('10.1088/0004-637X/752/1/1'),effect:'Transit depth varies from 1.3% to below 0.2% from one 15.685 h orbit to the next'},
   {credit:'Brogi et al. 2012',source:doi('10.1051/0004-6361/201219762'),effect:'A brightening just before ingress (forward scattering by dust) and a light curve fitted by an exponentially fading trailing dust cloud'}]},
  'BD+05 4868 A b':{line:'dust',art:{lead:6,trail:9},vary:[.35,1],refs:[
   {credit:'Hon et al. 2025',source:paper+'2501.05431',effect:'Variable, asymmetric transits from prominent leading and trailing dust tails; grains about 1 to 10 µm'}]}
 };
 const RE=6371,AU=1.495978707e8,RSUN=109.08,RJ=11.209,SEG=12;
 const flows=new WeakMap();
 // Physical description of a detected outflow, or null. Pure catalog math.
 function outflow(p){
  if(flows.has(p))return flows.get(p);
  const f=FLOWS[p.name],kind=profile(p).mode;
  let o=null;
  if(f&&kind&&kind!=='possible'){
   const dust=f.line==='dust',R=p.r>0?p.r*RE:null;
   const v=p.a>0&&p.period>0?TAU*p.a*AU/(p.period*86400):null,aR=R&&p.a>0?p.a*AU/R:null;
   const optical=p.r>0&&p.rs>0?100*(p.r/(p.rs*RSUN))**2:null;
   const hours=h=>h&&v&&R?v*h*3600/R:0;
   let lead=hours(f.pre),trail=f.trail||hours(f.post),split=false;
   if(f.span){lead=trail=f.span/2;split=true}
   if(f.orbit&&aR){lead=trail=f.orbit*Math.PI*aR;split=true}
   const art=!lead&&!trail&&f.art;
   if(art){lead=f.art.lead||0;trail=f.art.trail||0}
   const head=f.depth&&optical?Math.sqrt(1+f.depth/optical):f.radius&&p.r>0?Math.max(1.05,f.radius*RJ/p.r):dust?1.25:1.6;
   const speed=f.speed||(dust?5:10);
   const bend=L=>!(L>0)?0:aR&&v?clamp(Math.sqrt(L*speed*aR/v),.15*L,1.5*L):.6*L;
   const [wLead,wTrail]=f.weights||[1,1];
   const arms=[];
   if(trail>0)arms.push({sign:1,L:trail,H:bend(trail),weight:wTrail});
   if(lead>0)arms.push({sign:-1,radial:f.outward?1:-1,L:lead,H:bend(lead),weight:wLead,width:f.cloud&&optical?Math.sqrt(1+f.cloud/optical):null});
   const reach=Math.max(head,...arms.map(a=>Math.hypot(a.L,a.H)+(a.width||head)));
   // Display compression: true scale up to 8 planet radii, logarithmic beyond,
   // applied uniformly so the measured proportions and bend are kept.
   const k=reach<=8?1:(8+6*Math.log(reach/8))/reach;
   const tag=(art?'illustrative':'inferred');
   const parts=[f.depth&&optical?'cloud '+nice(head)+' planet radii across the line of sight (opaque-disk size for the '+f.depth+'% line depth against the catalog '+nice(optical)+'% transit)':
     f.radius?'cloud '+nice(head)+' planet radii (the measured effective radius)':null,
    f.cloud&&optical?'leading cloud '+nice(Math.sqrt(1+f.cloud/optical))+' planet radii across (opaque-disk size for its '+f.cloud+'% depth)':null,
    !art&&(f.pre||f.post)?[trail?nice(trail)+' planet radii trailing':null,lead?nice(lead)+' leading':null].filter(Boolean).join(' and ')+' (hours of absorption × orbital speed '+nice(v)+' km/s)':null,
    split?'tails of '+nice(lead)+' planet radii each way (the split between them is illustrative)':null,
    arms.length&&!art?'curved along the orbit as gas launched at '+speed+' km/s ('+(f.speed?'measured':'assumed')+') is turned by the orbit\'s Coriolis force':null,
    k<1?'drawn at '+Math.round(100*k)+'% of true size beside the planet':null].filter(Boolean);
   const notes=f.refs.map(r=>({effect:r.effect,evidence:'observed',credit:r.credit,source:r.source}));
   if(parts.length)notes.push({effect:'Drawn: '+parts.join('; '),evidence:tag,credit:f.refs[0].credit,source:f.refs[0].source});
   if(art||!arms.length)notes.push({effect:(arms.length?'Tail lengths':'The envelope\'s outline')+' are illustrative; the paper gives no length',evidence:'illustrative',credit:f.refs[0].credit,source:f.refs[0].source});
   if(f.vary)notes.push({effect:(dust?'Dust amount':'Signal strength')+' changes from orbit to orbit within the observed range; the sequence and rate are illustrative',evidence:'illustrative',credit:f.refs[0].credit,source:f.refs[0].source});
   notes.push({effect:'Colour codes the line ('+LINES[f.line].name+'); '+(f.line==='Ha'?'H-alpha is red light, the only one of these lines in the visible':'the gas is invisible to the eye')+'. Filaments and flow speed are illustrative'+(dust?'; dust brightens when lit from behind (forward scattering, assumed asymmetry g = 0.5)':''),evidence:'illustrative',...OWEN});
   o={kind,dust,line:f.line,tint:LINES[f.line].tint,head,arms,k,reach,vary:f.vary||null,notes,optical,speed,v,
    brief:(f.vary?'The signal changed between visits. ':'')+'Shape from '+f.refs.map(r=>r.credit).join(' and ')+(k<1?', drawn at '+Math.round(100*k)+'% of true size':'')+'. Colour and filaments are illustrative.'}
  }
  flows.set(p,o);return o
 }
 const reduce=(()=>{try{return !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches}catch{return false}})();
 const hash=s=>{let h=2166136261;for(const ch of s)h=Math.imul(h^ch.charCodeAt(0),16777619);return h>>>0};
 const unit=(h,i)=>{let x=Math.imul(h^Math.imul(i|0,0x9e3779b1),0x85ebca6b);x^=x>>>13;x=Math.imul(x,0xc2b2ae35);x^=x>>>16;return (x>>>0)/4294967296};
 // Visit-to-visit amplitude: one value per unit of t (an orbit in Systems),
 // eased over the last fifth. Reduced motion holds the detected level.
 function amplitude(o,name,t){
  if(!o.vary||reduce)return 1;
  const [lo,hi]=o.vary,h=hash(name),i=Math.floor(t),f=t-i,e=clamp((f-.8)/.2,0,1),w=e*e*(3-2*e);
  const at=j=>lo+(hi-lo)*unit(h,j);
  return at(i)*(1-w)+at(i+1)*w
 }
 // Screen-space description shared by the CPU raster and escape-gl.js.
 // Returns null when nothing is drawn. Pure function of its arguments.
 function layout(c,p,x,y,r,out,back,t,ratio=1,phase){
  const o=outflow(p);
  if(!o||!(r>0)||![x,y,out,back].every(Number.isFinite))return null;
  // Low tier: the same shape scaled to fit within 8 planet radii (less fill).
  const s=r*(low?Math.min(o.k,8/o.reach):o.k),cr=Math.cos(out),sr=Math.sin(out),cb=Math.cos(back),sb=Math.sin(back);
  const clock=reduce?0:(Number.isFinite(t)?t:0),amp=amplitude(o,p.name,clock)*clamp((ratio>0?ratio:1)**.26,.42,1.16);
  let boost=1;
  if(o.dust&&Number.isFinite(phase)){
   // Henyey-Greenstein, relative to 90 degrees: forward scattering when the
   // planet is between star and viewer (phase -> -1).
   const g=.5,mu=clamp(-phase,-1,1),hg=x=>(1-g*g)/(1+g*g-2*g*x)**1.5;
   boost=clamp(hg(mu)/hg(0),.35,4)
  }
  const pts=new Float32Array(2*4*16),count=[0,0];
  let x0=x-2.2*o.head*s,x1=x+2.2*o.head*s,y0=y-2.2*o.head*s,y1=y+2.2*o.head*s;
  o.arms.slice(0,2).forEach((a,k)=>{
   const wa=a.width||Math.min(o.head,Math.max(.9,.22*Math.hypot(a.L,a.H)));
   for(let i=0;i<=SEG;i++){
    const u=i/SEG,X=(a.radial||a.sign)*a.H*u,Y=a.sign*a.L*u*u;
    const px=x+s*(X*cr+Y*cb),py=y+s*(X*sr+Y*sb),w=s*wa*(.55+.9*u);
    const d=a.weight*amp*(o.dust?1.5:1.3)*Math.exp(-2.2*u)*(1-u)**.6;
    pts.set([px,py,w,d],k*64+4*i);
    x0=Math.min(x0,px-2.6*w);x1=Math.max(x1,px+2.6*w);y0=Math.min(y0,py-2.6*w);y1=Math.max(y1,py+2.6*w)
   }
   count[k]=SEG+1
  });
  // Clip to the visible canvas (axis-aligned transforms only).
  const m=c?.getTransform?.(),W=c?.canvas?.width,H=c?.canvas?.height;
  let scale=1;
  if(m&&W>0&&H>0&&!m.b&&!m.c&&m.a>0&&m.d>0){
   scale=Math.sqrt(m.a*m.d);
   x0=Math.max(x0,-m.e/m.a);y0=Math.max(y0,-m.f/m.d);x1=Math.min(x1,(W-m.e)/m.a);y1=Math.min(y1,(H-m.f)/m.d)
  }
  if(!(x1>x0&&y1>y0))return null;
  const side=Math.max(x1-x0,y1-y0);
  return {name:p.name,dust:o.dust,tint:o.tint,pts,count,env:[x,y,o.head*s,amp*.85],x0,y0,side,w:x1-x0,h:y1-y0,scale,
   flow:((clock*.9)%1+1)%1,seed:unit(hash(p.name),7)*TAU,streaks:o.dust?9:5,boost}
 }
 // Tile-pixel form of a layout (n x n tile), shared with escape-gl.js as its
 // uniforms so CPU and GPU read identical float32 inputs.
 function prepare(g,n){
  const f=n/g.side,pts=new Float32Array(128),box=new Float32Array([1e9,1e9,-1e9,-1e9,1e9,1e9,-1e9,-1e9]);
  for(let k=0;k<2;k++)for(let i=0;i<g.count[k];i++){
   const o=k*64+4*i,b=4*k;
   pts[o]=(g.pts[o]-g.x0)*f;pts[o+1]=(g.pts[o+1]-g.y0)*f;pts[o+2]=g.pts[o+2]*f;pts[o+3]=g.pts[o+3];
   // Beyond 3.5 widths exp(-12) adds nothing: skip the arm there.
   const m=3.5*pts[o+2];
   box[b]=Math.min(box[b],pts[o]-m);box[b+1]=Math.min(box[b+1],pts[o+1]-m);box[b+2]=Math.max(box[b+2],pts[o]+m);box[b+3]=Math.max(box[b+3],pts[o+1]+m)
  }
  return {pts,box,count:g.count,env:new Float32Array([(g.env[0]-g.x0)*f,(g.env[1]-g.y0)*f,g.env[2]*f,g.env[3]]),tint:g.tint,look:new Float32Array([g.flow,g.seed,g.streaks,g.boost]),size:n}
 }
 // Column density at tile pixel (qx, qy). The GLSL in escape-gl.js is a
 // line-by-line port of this function.
 function field(u,qx,qy){
  const P=u.pts,e=u.env,L=u.look,dx0=qx-e[0],dy0=qy-e[1];
  let dens=e[3]*Math.exp(-(dx0*dx0+dy0*dy0)/(e[2]*e[2]*.9));
  for(let k=0;k<2;k++){
   const nk=u.count[k],o=k*64,B=u.box;
   if(nk<2||qx<B[4*k]||qy<B[4*k+1]||qx>B[4*k+2]||qy>B[4*k+3])continue;
   let best=1e9,bu=0,bd=0,side=0;
   for(let i=0;i<nk-1;i++){
    const j=o+4*i,ax=P[j],ay=P[j+1],abx=P[j+4]-ax,aby=P[j+5]-ay,l2=Math.max(abx*abx+aby*aby,1e-6);
    let h=((qx-ax)*abx+(qy-ay)*aby)/l2;h=h<0?0:h>1?1:h;
    const dx=qx-ax-abx*h,dy=qy-ay-aby*h,w=P[j+2]+(P[j+6]-P[j+2])*h,q=(dx*dx+dy*dy)/(w*w);
    if(q<best){best=q;bu=(i+h)/(nk-1);bd=P[j+3]+(P[j+7]-P[j+3])*h;side=(abx*dy-aby*dx)/(Math.sqrt(l2)*w+1e-6)}
   }
   if(best<12){
    const streak=.72+.28*Math.sin(TAU*(bu*L[2]-L[0])+L[1]),fil=.8+.2*Math.sin(side*7+bu*11+L[1]*1.7);
    dens+=bd*Math.exp(-best)*streak*fil
   }
  }
  return dens*L[3]
 }
 // Tile size in device pixels: coarse, because the gas is soft. Low tier
 // (?escape=low or localStorage gaia.escape=low) halves it.
 let low=false;
 try{low=/[?&]escape=low\b/.test(globalThis.location?.search||'')||globalThis.localStorage?.getItem('gaia.escape')==='low'}catch{}
 function tile(g,cap,div){return Math.max(16,Math.min(low?cap/2:cap,16*Math.ceil(g.side*g.scale/(low?2*div:div)/16)))}
 // CPU path: the same field on the n x n tile, alpha for 'lighter'.
 function raster(u,data){
  const n=u.size,[R,G,B]=u.tint;
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const a=1-Math.exp(-field(u,i+.5,j+.5)),k=4*(j*n+i);
   data[k]=R;data[k+1]=G;data[k+2]=B;data[k+3]=Math.round(255*a)
  }
  return data
 }
 let scratch=null;
 function surface(n,c){
  if(!scratch){
   try{scratch=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(n,n):(c?.canvas?.ownerDocument||globalThis.document)?.createElement('canvas')||null}catch{scratch=null}
   if(!scratch)return null
  }
  if(scratch.width!==n||scratch.height!==n){scratch.width=n;scratch.height=n}
  return scratch
 }
 // Draws the outflow behind the planet. Returns true when something was
 // drawn. Callers paint the planet afterwards, over the head of the flow.
 function trace(c,p,x,y,r,out,back,t,ratio=1,phase){
  const g=layout(c,p,x,y,r,out,back,t,ratio,phase);
  if(!g)return false;
  const gpu=typeof EscapeGL!=='undefined'&&EscapeGL.active(),n=gpu?tile(g,192,8):tile(g,80,10);
  let image=gpu?EscapeGL.draw(prepare(g,n)):null;
  if(!image){
   const cv=surface(n,c);
   if(!cv)return false;
   const x2=cv.getContext('2d'),img=x2.createImageData(n,n);
   raster(prepare(g,n),img.data);x2.putImageData(img,0,0);image=cv
  }
  // Composite only the occupied rectangle of the square tile.
  const f=n/g.side;
  c.save();c.globalCompositeOperation='lighter';c.imageSmoothingEnabled=true;
  c.drawImage(image,0,0,g.w*f,g.h*f,g.x0,g.y0,g.w,g.h);c.restore();
  return true
 }
 return {profile,focus,caption,local,trace,describe,nice,outflow,layout,prepare,field,raster,FLOWS,
  tier:v=>{if(v)low=v==='low';return low?'low':'high'}}
})();
