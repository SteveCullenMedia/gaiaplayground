// Visual interpretation of the local NASA Exoplanet Archive composite snapshot.
// Observations constrain the phenomenon, never the drawn colour, shape or size.
const PlanetPhysics=(()=>{
 const nasa='https://science.nasa.gov/',paper='https://arxiv.org/abs/';
 const evidence=new Map(Object.entries({
  'GJ 436 b':['tail','Escaping hydrogen detected by Hubble',nasa+'asset/hubble/polar-view-of-gj-436b-system/'],
  'WASP-69 b':['tail','Hydrogen and helium escape in a tail',nasa+'universe/exoplanets/discovery-alert-a-planet-with-a-tail/'],
  'HD 209458 b':['tail','Hydrogen escape and extended gas detected',nasa+'universe/exoplanets/exoplanet-atmosphere/happy-anniversary-osiris/'],
  'WASP-107 b':['halo','Helium in an escaping atmosphere',nasa+'asset/hubble/wasp-107b/'],
  'GJ 3470 b':['tail','Extended hydrogen detected in transit',paper+'1812.05119'],
  'HD 189733 b':['pulse','Variable hydrogen escape detected',paper+'1206.6274'],
  'AU Mic b':['pulse','Hydrogen escape around a young planet',nasa+'asset/hubble/artists-concept-of-au-mic-b/'],
  'KELT-9 b':['halo','An extended hydrogen envelope',paper+'1807.00869'],
  'HAT-P-32 b':['twin','Leading and trailing helium detected', 'https://pure.psu.edu/en/publications/giant-tidal-tails-of-helium-escaping-the-hot-jupiter-hatp-32-b/'],
  'WASP-121 b':['twin','Helium flows ahead of and behind the planet',paper+'2510.09809'],
  'WASP-12 b':['stream','Extended gas detected in ultraviolet light',nasa+'asset/hubble/artists-view-of-extrasolar-planet-wasp-12b/'],
  'K2-22 b':['dustPair','Inferred dust ahead of and behind the planet','https://www.cfa.harvard.edu/news/disintegrating-exoplanet-k2-22b'],
  'Kepler-1520 b':['dust','Inferred trail of dusty debris',paper+'2104.13684']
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
  const note=finding||(possible?'Intense irradiation may drive an outflow. The plume is hypothetical.':null);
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
   m.mode?'Shape, reach and color are illustrative.':null].filter(Boolean).join(' ')
 }
 // A projected flow follows the star-planet vector and the local tangent.
 // Points and ribbons are deterministic at a supplied time, including export.
 function trace(c,p,x,y,r,out,back,t,ratio=1){
  const m=profile(p),k=m.mode;
  if(!k||!(r>0))return;
  const dust=k==='dustPair'||k==='dust',pair=k==='twin'||k==='dustPair';
  const tint=dust?'255,183,96':k==='possible'?'117,202,235':k==='twin'?'171,151,255':'73,186,255';
  const size=clamp(r,4,160),sin=Math.sin,cos=Math.cos;
  const mix=(a,b,f)=>Math.atan2(sin(a)+f*sin(b),cos(a)+f*cos(b));
  const turn=k==='stream'?out+Math.PI:out;
  const strength=(k==='pulse'?.73+.24*sin(t*12):1)*m.severity*clamp(ratio**.26,.42,1.16);
  c.save();c.globalCompositeOperation='lighter';c.globalAlpha*=Math.min(1,strength);
  const glow=c.createRadialGradient(x,y,r*.7,x,y,r+size*(k==='halo'?2.1:1.35));
  glow.addColorStop(0,'rgba('+tint+',.52)');glow.addColorStop(.3,'rgba('+tint+',.20)');glow.addColorStop(1,'rgba('+tint+',0)');
  c.fillStyle=glow;const side=r+size*2.2;c.fillRect(x-side,y-side,2*side,2*side);
  const count=r<15?13:38;
  function wind(direction,sign){
   c.save();c.translate(x,y);c.rotate(direction);
   const length=size*(k==='halo'?2.4:k==='stream'?4.8:dust?8:pair?6:7.4);
   const curl=sign*(dust?.78:1.2)*size;
   const g=c.createLinearGradient(0,0,length,0);
   g.addColorStop(0,'rgba('+tint+','+1.35/count+')');g.addColorStop(.32,'rgba('+tint+','+.78/count+')');g.addColorStop(1,'rgba('+tint+',0)');
   c.strokeStyle=g;c.lineCap='round';
   for(let j=0;j<count;j++){
    const f=2*(j+.5)/count-1,wave=sin(8.1*j+t*13)*.22;
    c.lineWidth=size*(.11+.15*(1-Math.abs(f)));c.beginPath();
    c.moveTo(0,size*f*.74);
    c.bezierCurveTo(size*1.6,size*(f+wave),length*.52,size*(1.25*f+wave)+.24*curl,length,size*(1.8*f+wave)+curl);c.stroke()
   }
   if(size>=5&&k!=='halo'){
    const n=dust?count*4:count;
    for(let j=0;j<n;j++){
     const u=((j*.618+t*.89)%1+1)%1,v=sin(j*82.73);
     c.fillStyle='rgba('+tint+','+(1-u)*(dust?.84:.44)+')';
     const d=Math.min(2,size*.018+.6);c.fillRect(u*length,curl*u*u+size*v*(.6+u)+sin(t*10+j)*size*.09,d,d)
    }
   }
   c.restore()
  }
  wind(mix(turn,back,pair||dust?3:k==='stream'?.22:.54),1);
  if(pair)wind(mix(turn,back+Math.PI,3),-1);
  c.restore()
 }
 return {profile,focus,caption,local,trace,describe,nice}
})();
