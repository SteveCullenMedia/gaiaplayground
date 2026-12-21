'use strict';
// One evidence-based stellar class per body, shared by every renderer and
// caption. The class chooses an illustration and its wording; it never
// changes catalog radii, positions, timing, photometry or measured flux.
// Temperature bands below are temperature classes only. A temperature or
// colour cut alone never establishes a luminosity class: "giant" needs
// log g (catalog M and R, or a supplied parameter), and compact remnants
// need log g, a small radius at high Teff, or a designation.
const StellarClass=(()=>{
 const doi=d=>'https://doi.org/'+d;
 // Illustration switches, in kelvin. HOT keeps the existing wave look for
 // radiative envelopes; BLUE and RED pick the glow tint used everywhere.
 const HOT=7800,BLUE=7200,RED=4600;
 // Approximate dwarf Teff bands (Pecaut & Mamajek 2013,
 // doi:10.1088/0067-0049/208/1/9); 6250 K is the Kraft (1967,
 // doi:10.1086/149359) break where outer convection thins.
 const KRAFT=6250,G=5300,K=3900;
 // Rapid rotators with gravity darkening measured in their own data.
 const RAPID=Object.freeze({
  'kap And':{doi:'10.3847/2041-8205/822/1/L3',cite:'Jones et al. 2016',evidence:'interferometric rotation near 85 % of critical, i ≈ 30°'},
  'KELT-9':{doi:'10.3847/1538-3881/ab8fa3',cite:'Ahlers et al. 2020',evidence:'gravity-darkened TESS transit'},
  'WASP-189':{doi:'10.1051/0004-6361/202038677',cite:'Lendl et al. 2020',evidence:'gravity-darkened CHEOPS transit'},
  'KOI-13':{doi:'10.1088/0067-0049/197/1/10',also:'10.1088/0004-637X/805/1/28',cite:'Barnes et al. 2011; Masuda 2015',evidence:'gravity-darkened Kepler transit'}
 });
 // Hosts with observed pulsations.
 const PULSATORS=Object.freeze({
  'WASP-33':{type:'δ Scuti',doi:'10.1111/j.1365-2966.2010.16922.x',cite:'Collier Cameron et al. 2010'},
  'HR 8799':{type:'γ Doradus',doi:'10.1086/301134',cite:'Gray & Kaye 1999'}
 });
 // Flaring M dwarfs drawn with the strongest magnetic activity.
 const ACTIVE=Object.freeze({
  'TRAPPIST-1':{label:'Flares on TRAPPIST-1 · NASA',url:'https://science.nasa.gov/astrophysics/programs/cosmic-origins/community/ir-stig-seminar-nov-06-2023/',doi:'10.3847/1538-3881/ae28cb'},
  'Proxima Cen':{label:'Superflare · Howard et al. 2018',doi:'10.3847/2041-8213/aacaf3'}
 });
 // Compact hosts named without a catalog radius.
 const COMPACT=Object.freeze({
  'NN Ser':{kind:'white-dwarf',doi:'10.1111/j.1365-2966.2009.16072.x',cite:'Parsons et al. 2010'}
 });
 const SOURCES={
  solar:{label:'Solar prominences · NASA',url:'https://science.nasa.gov/image-article/apod-2024-june-15-prominences-and-filaments-on-the-active-sun/'},
  hot:{label:'Stellar oscillations · Aerts 2021',url:doi('10.1103/RevModPhys.93.015001')},
  'white-dwarf':{label:'White-dwarf atmospheres · Tremblay et al. 2013',url:doi('10.1051/0004-6361/201322318')},
  'hot-subdwarf':{label:'Hot subdwarfs · Heber 2016',url:doi('10.1088/1538-3873/128/966/082001')},
  pulsar:{label:'Pulsar planets · Wolszczan & Frail 1992',url:doi('10.1038/355145a0')},
  unknown:{label:'Host parameters · NASA Exoplanet Archive',url:'https://exoplanetarchive.ipac.caltech.edu/'}
 };
 const ramp=x=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x)};
 let hostLookup=null,paramLookup=null,generation=0;
 const cache=new WeakMap(),recent=new Map();
 // host(name) -> {rs, ms, temp} from the bundled catalog. params(name) ->
 // optional flat record from HostParams.peek (task 019): {teff, logg, rs, ms,
 // lum, sptype, hint, hintBasis, lumClass, lumBasis, vsini, prot, ruwe, mult}.
 function use(o={}){
  if('host' in o)hostLookup=typeof o.host==='function'?o.host:null;
  if('params' in o)paramLookup=typeof o.params==='function'?o.params:null;
  generation++;recent.clear()
 }
 const positive=x=>Number.isFinite(x)&&x>0?x:undefined;
 // Illustrative B-V palette for field stars without a catalog Teff.
 function fromColourIndex(bv){
  return bv==null||!Number.isFinite(bv)?0:bv<0?18000:bv<.4?9000:bv<.9?5700:bv<1.4?4400:3200
 }
 function band(temp){return !temp?'neutral':temp>BLUE?'blue':temp>RED?'yellow':'red'}
 function classify(body,name){
  const host=name&&hostLookup?hostLookup(name):null,par=name&&paramLookup?paramLookup(name):null;
  const basis=[];
  const rs=positive(body.rs)??positive(host?.rs),ms=positive(body.ms)??positive(host?.ms);
  let temp=positive(body.temp),tempKnown=!!temp&&!body.tempFrom,estimated=!!temp&&!!body.tempFrom;
  if(!temp&&positive(host?.temp)){temp=host.temp;tempKnown=true;basis.push('catalog Teff')}
  else if(!temp&&positive(par?.teff)){temp=par.teff;tempKnown=true;basis.push('parameter Teff')}
  else if(tempKnown)basis.push('Teff');
  else if(estimated)basis.push('Teff estimated from '+body.tempFrom);
  let logg=Number.isFinite(par?.logg)?par.logg:null;
  if(logg!=null)basis.push('log g (parameters)');
  else if(rs&&ms){logg=4.438+Math.log10(ms/(rs*rs));basis.push('log g from catalog M and R')}
  // Catalog proxy (inferred): L = R² (T/5772)⁴ in L☉ when no sourced
  // luminosity exists. It never changes a catalog radius or temperature.
  let lum=Number.isFinite(par?.lum)&&par.lum>0?par.lum:undefined,lumFrom=lum?'parameters':null;
  if(!lum&&rs&&temp){lum=rs*rs*Math.pow(temp/5772,4);lumFrom='catalog R and Teff'}
  // Luminosity class: the spectral type when it carries one, else log g. A
  // log g margin is "dwarf-like" or "giant-like", never a class, and
  // temperature alone sets neither.
  const lumClass=par?.lumClass||null;
  const lumBasis=lumClass?par.lumBasis:par?.hint==='dwarf-like'||par?.hint==='giant-like'?'log g':null;
  if(lumClass)basis.push('luminosity class '+lumClass+' (spectral type)');
  const out={kind:'unknown',regime:'unknown',temp:temp||null,tempKnown,tempEstimated:estimated,
   rapid:false,pulsator:null,compact:false,active:false,logg,dwarf:logg!=null?logg>=3.5:null,heat:0,basis,source:SOURCES.unknown,citation:null,
   lum:lum??null,lumFrom,lumClass,lumBasis,sptype:par?.sptype||null,
   surfaceGravityClass:!lumClass&&(par?.hint==='dwarf-like'||par?.hint==='giant-like')?par.hint:null,
   vsini:Number.isFinite(par?.vsini)?par.vsini:null,prot:Number.isFinite(par?.prot)?par.prot:null,
   ruwe:Number.isFinite(par?.ruwe)?par.ruwe:null,multiplicity:par?.mult||null,
   remnantCandidate:par?.candidate||null,remnant:null,earlyType:false};
  if(/^PSR /i.test(name)||par?.hint==='pulsar'){
   basis.length=0;basis.push(/^PSR /i.test(name)?'PSR designation':'pulsar timing (archive)');
   return {...out,kind:'pulsar',regime:'pulsar',temp:null,tempKnown:false,tempEstimated:false,compact:true,dwarf:null,lumClass:null,lumBasis:null,source:SOURCES.pulsar}
  }
  if(!temp)return {...out,basis:basis.concat('no temperature'),remnant:par?.hint==='WD'?'white-dwarf':null};
  out.heat=ramp((temp-5800)/2050);
  // Compact remnants: a designation, log g ≥ 7, or a hot star smaller than
  // 0.3 R☉ (M dwarfs share small radii and log g ≈ 5, so Teff must be hot).
  const named=COMPACT[name],wdType=par?.hint==='WD';
  if(named||wdType||/^WD /i.test(name)||(logg!=null&&logg>=7)||(temp>=HOT&&((rs&&rs<.3)||(logg!=null&&logg>=5)))){
   const wd=named?named.kind==='white-dwarf':wdType||/^WD /i.test(name)||(logg!=null?logg>=7:rs<.05);
   const kind=wd?'white-dwarf':'hot-subdwarf';
   basis.push(named?'literature ('+named.cite+')':wdType?'white-dwarf spectral type':/^WD /i.test(name)?'WD designation':logg!=null?'log g':'radius < 0.3 R☉ at Teff ≥ '+HOT+' K');
   return {...out,kind,regime:'compact',compact:true,dwarf:null,source:named?{label:'White dwarf · '+named.cite,url:doi(named.doi)}:SOURCES[kind],citation:named?named.doi:null}
  }
  const rapid=RAPID[name],puls=PULSATORS[name],active=ACTIVE[name];
  let kind=temp>=HOT?'hot':temp>=KRAFT?'a-f':temp>=G?'solar':temp>=K?'k':'m';
  // A spectral luminosity class outranks a log g margin; both outrank Teff.
  const giantClass=lumClass&&/^(I|II|III|I-II|II-III)$/.test(lumClass);
  if(giantClass){kind='giant';basis.push('luminosity class '+lumClass+' giant')}
  else if(!lumClass&&logg!=null&&logg<3.5){kind='giant';basis.push('log g < 3.5')}
  else if(active){kind='m-active';basis.push('flare literature')}
  // Early type (O, early B) only from a sourced spectral type, or the catalog
  // proxy Teff ≥ 22000 K with R ≥ 2.5 R☉ and log g < 4.5. Never Teff alone.
  const spt=par?.sptype||'';
  const earlyType=/^(O|B[0-2](\.\d)?(?!\d))/.test(spt)&&(!lumClass||/^(III|IV|V|IV-V|III-IV)$/.test(lumClass))||(!spt&&temp>=22000&&rs>=2.5&&logg!=null&&logg<4.5);
  out.earlyType=!!earlyType;
  if(earlyType)basis.push(spt?'early-type spectral type':'catalog proxy: Teff ≥ 22000 K, R ≥ 2.5 R☉, log g < 4.5');
  const waves=temp>=HOT||!!rapid||!!puls;
  let source=waves?SOURCES.hot:SOURCES.solar,citation=null;
  if(rapid){source={label:'Gravity darkening · '+rapid.cite,url:doi(rapid.doi)};citation=rapid.doi;basis.push('measured rapid rotation')}
  else if(puls){source={label:puls.type+' pulsations · '+puls.cite,url:doi(puls.doi)};citation=puls.doi;basis.push('observed pulsator')}
  else if(active){source={label:active.label,url:active.url||doi(active.doi)};citation=active.doi}
  return {...out,kind,regime:waves?'waves':'convective',rapid:!!rapid,pulsator:puls?puls.type:null,active:!!active,source,citation}
 }
 function caption(c){
  if(c.regime==='pulsar')return 'Neutron star · marker, not to scale';
  if(c.regime==='unknown')return 'Temperature unknown · neutral placeholder disk';
  if(c.kind==='white-dwarf')return 'White dwarf · illustrative smooth surface';
  if(c.kind==='hot-subdwarf')return 'Hot subdwarf · illustrative smooth surface';
  if(c.rapid)return 'Illustrative waves and brighter poles';
  if(c.pulsator)return 'Observed '+c.pulsator+' pulsator · illustrative surface waves';
  if(c.regime==='waves')return 'Illustrative surface waves';
  return 'Simulated chromosphere and magnetic activity'
 }
 function of(body){
  if(!body)body={};
  const name=typeof body.name==='string'?body.name:'';
  const key=[name,body.temp,body.rs,body.ms,body.tempFrom,generation].join('|');
  const held=cache.get(body);
  if(held&&held.key===key)return held.value;
  let value=recent.get(key);
  if(!value){
   const c=classify(body,name);
   c.waves=c.regime==='waves';
   c.colourBand=c.regime==='pulsar'||c.regime==='unknown'?'neutral':band(c.temp);
   c.caption=caption(c);
   c.basis=Object.freeze(c.basis.slice());
   value=Object.freeze(c);
   if(recent.size>512)recent.clear();
   recent.set(key,value)
  }
  if(typeof body==='object')cache.set(body,{key,value});
  return value
 }
 return {of,use,band,fromColourIndex,RAPID,PULSATORS,ACTIVE,COMPACT,SOURCES}
})();
