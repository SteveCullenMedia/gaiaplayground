'use strict';
// Sol (task 035): our Solar System as a Systems target.
// Observed / measured: positions (Astronomy Engine, astro.js, VSOP87 truncated, already shipped), radii, masses,
// rotation, obliquity and orbital elements (NASA NSSDCA Planetary Fact Sheet, read 2026-12-21, page dated
// 13 Nov 2026), spin poles and prime meridians (IAU WGCCRE 2015, Archinal et al. 2018,
// doi:10.1007/s10569-017-9805-5, as implemented in NAIF pck00011.tpc, read 2026-12-21), Saturn/Uranus/Neptune ring
// radii and optical depths (NSSDCA ring fact sheets), Saturn's ring profile (Cassini UVIS and ISS, task 049,
// sol/saturn-rings.js; docs/design/SOL.md). Spacecraft surface maps come from SolMaps (task 036) when
// present; otherwise every surface is a procedural illustration and is labelled so.
// Coordinates: ecliptic J2000 (x to the equinox, z to ecliptic north). Systems' orbital plane gets [x, -y] and the
// height z, so face-on Systems looks down from ecliptic north and the planets move counterclockwise.
const Sol=window.Sol=(()=>{
 const A=typeof Astronomy!=='undefined'?Astronomy:null;
 const AU=149597870.7,D=Math.PI/180,tau=Math.PI*2,EARTH_KM=6378.137,EARTH_KG=5.97;
 const FACT='https://nssdc.gsfc.nasa.gov/planetary/factsheet/',IAU='https://doi.org/10.1007/s10569-017-9805-5';
 const PCK='https://naif.jpl.nasa.gov/pub/naif/generic_kernels/pck/pck00011.tpc';
 // Fact sheet rows (planetary table + per-planet sheets): eq/polar radius km, mass 1e24 kg, sidereal rotation h
 // (negative = retrograde), obliquity deg, orbital period d, distance from Sun 1e6 km (semimajor axis), eccentricity,
 // inclination deg, mean temperature C, moons, rings. Pole: IAU [ra0, ra/century, dec0, dec/century, W0, W/day].
 const BODY={
  mercury:{name:'Mercury',page:'mercuryfact.html',eq:2440.5,polar:2438.3,mass:.330,rot:1407.6,obl:.034,period:88.0,dist:57.9,e:.206,i:7.0,tc:167,moons:0,rings:false,pole:[281.0103,-.0328,61.4155,-.0049,329.5988,6.1385108],kind:'rock'},
  venus:{name:'Venus',page:'venusfact.html',eq:6051.8,polar:6051.8,mass:4.87,rot:-5832.6,obl:177.36,period:224.7,dist:108.2,e:.007,i:3.4,tc:464,moons:0,rings:false,pole:[272.76,0,67.16,0,160.20,-1.4813688],kind:'veil',atmo:[1,.93,.78,.03]},
  earth:{name:'Earth',page:'earthfact.html',eq:6378.137,polar:6356.752,mass:5.97,rot:23.9345,obl:23.44,period:365.2,dist:149.6,e:.017,i:0,tc:15,moons:1,rings:false,pole:[0,-.641,90,-.557,190.147,360.9856235],kind:'earth',atmo:[.35,.6,1,.022],pole2009:true},
  mars:{name:'Mars',page:'marsfact.html',eq:3396.2,polar:3376.2,mass:.642,rot:24.6229,obl:25.19,period:687.0,dist:228.0,e:.094,i:1.8,tc:-65,moons:2,rings:false,pole:[317.269202,-.10927547,54.432516,-.05827105,176.049863,350.891982443297],kind:'mars',mars:true,atmo:[.95,.62,.42,.012]},
  jupiter:{name:'Jupiter',page:'jupiterfact.html',eq:71492,polar:66854,mass:1898,rot:9.9250,obl:3.13,period:4331,dist:778.5,e:.049,i:1.3,tc:-110,moons:95,rings:true,pole:[268.056595,-.006499,64.495303,.002413,284.95,870.5360000],kind:'jupiter',atmo:[.95,.9,.8,.008]},
  saturn:{name:'Saturn',page:'saturnfact.html',eq:60268,polar:54364,mass:568,rot:10.656,obl:26.73,period:10747,dist:1432.0,e:.052,i:2.5,tc:-140,moons:274,rings:true,pole:[40.589,-.036,83.537,-.004,38.90,810.7939024],kind:'saturn',atmo:[.95,.88,.7,.008]},
  uranus:{name:'Uranus',page:'uranusfact.html',eq:25559,polar:24973,mass:86.8,rot:-17.24,obl:97.77,period:30589,dist:2867.0,e:.047,i:.8,tc:-195,moons:28,rings:true,pole:[257.311,0,-15.175,0,203.81,-501.1600928],kind:'uranus',atmo:[.6,.85,.95,.01]},
  neptune:{name:'Neptune',page:'neptunefact.html',eq:24764,polar:24341,mass:102,rot:16.11,obl:28.32,period:59800,dist:4515.0,e:.010,i:1.8,tc:-200,moons:16,rings:true,pole:[299.36,0,43.46,0,249.978,541.1397757],kind:'neptune',atmo:[.45,.6,1,.01],neptuneN:true},
  pluto:{name:'Pluto',page:'plutofact.html',eq:1188,polar:1188,mass:.0130,rot:-153.2928,obl:119.51,period:90560,dist:5906.4,e:.244,i:17.2,tc:-225,moons:5,rings:false,pole:[132.993,0,-6.163,0,302.695,56.3625225],kind:'pluto',dwarf:true,positivePole:true}
 };
 // Moons: radii from the Moon and Jovian satellite fact sheets; poles IAU (Moon: 2009 values kept in pck00011).
 const MOON={
  moon:{name:'Moon',parent:'earth',page:'moonfact.html',eq:1738.1,polar:1736.0,pole:[269.9949,.0031,66.5392,.0130,38.3213,13.17635815],kind:'moon',
   // IAU lunar terms E1-E13 (BODY301_NUT_PREC_*, BODY3_NUT_PREC_ANGLES, pck00011.tpc, read 2026-12-25): without them the
   // pole is up to 1.6 deg off and the libration seen from Earth is wrong. The -1.4e-12 d^2 term of W is 1e-4 deg: omitted.
   nut:[[125.045,-1935.5364525,-3.8787,1.5419,3.5610],[250.089,-3871.072905,-.1204,.0239,.1208],[260.008,475263.3328725,.07,-.0278,-.0642],[176.625,487269.629985,-.0172,.0068,.0158],
    [357.529,35999.0509575,0,0,.0252],[311.589,964468.49931,.0072,-.0029,-.0066],[134.963,477198.869325,0,.0009,-.0047],[276.617,12006.300765,0,0,-.0046],[34.226,63863.5132425,0,0,.0028],
    [15.134,-5806.6093575,-.0052,.0008,.0052],[119.743,131.84064,0,0,.004],[239.961,6003.1503825,0,0,.0019],[25.053,473327.79642,.0043,-.0009,-.0044]]},
  io:{name:'Io',parent:'jupiter',page:'joviansatfact.html',eq:1821.5,polar:1821.5,pole:[268.05,-.009,64.50,.003,200.39,203.4889538],kind:'io'},
  europa:{name:'Europa',parent:'jupiter',page:'joviansatfact.html',eq:1560.8,polar:1560.8,pole:[268.08,-.009,64.51,.003,36.022,101.3747235],kind:'europa'},
  ganymede:{name:'Ganymede',parent:'jupiter',page:'joviansatfact.html',eq:2631.2,polar:2631.2,pole:[268.20,-.009,64.57,.003,44.064,50.3176081],kind:'ganymede'},
  callisto:{name:'Callisto',parent:'jupiter',page:'joviansatfact.html',eq:2410.3,polar:2410.3,pole:[268.72,-.009,64.83,.003,259.51,21.5710715],kind:'callisto'}
 };
 // Charon and Triton (task 060, read 2026-12-26). Radius, mass, albedo and period: NSSDCA Pluto and Neptunian satellite
 // fact sheets. Poles and W: IAU 2015 as in pck00011.tpc (Triton's nine periodic terms in N7 = 177.85 + 52.316 T).
 // Orbits are circles in the shape of Saturn's mean elements below: a, inclination, plane pole, node rate, mean longitude
 // and period fitted by least squares to 302 JPL Horizons vectors per moon (PLU060 about Pluto, NEP098 about Neptune,
 // 1980-2060, every 97 d). Charon's plane is Pluto's equator. `err`: a bound on the largest residual, degrees.
 const TRITON_PLANET=[[-32.35,22.55,22.25],[-6.28,2.10,6.73],[-2.08,.55,2.05],[-.74,.16,.74],[-.28,.05,.28],[-.11,.02,.11],[-.07,.01,.05],[-.02,0,.02],[-.01,0,.01]];
 // Ring zones from the ring fact sheets: [inner km, outer km, normal optical depth, albedo, rgb]. Where the sheet
 // gives a range (C 0.05-0.35, B 0.4-2.5, A 0.4-1.0) the radial structure inside it is illustrative.
 const RINGS={
  saturn:{zones:[[74658,91975,.05,.35,.2,[.62,.58,.52]],[91975,117507,.4,2.5,.5,[.86,.78,.64]],[117507,122340,0,.1,.3,[.6,.56,.5]],[122340,136780,.4,1,.5,[.8,.74,.63]],[139826,139826,.1,.1,.6,[.86,.82,.76]]],
   gaps:[[133410,'Encke'],[136487,'Keeler']],note:'C, B, A rings and the Cassini Division at the NSSDCA radii; structure inside each ring illustrative'},
  uranus:{zones:[[41837,41837,.3,.3,.015,[.8,.82,.85],1.5],[42234,42234,.5,.5,.015,[.8,.82,.85],2],[42571,42571,.3,.3,.015,[.8,.82,.85],2],[44718,44718,.4,.4,.015,[.8,.82,.85],7],[45661,45661,.3,.3,.015,[.8,.82,.85],8],[47176,47176,.4,.4,.015,[.8,.82,.85],1.6],[47627,47627,.3,.3,.015,[.8,.82,.85],2.5],[48300,48300,.5,.5,.015,[.8,.82,.85],5],[50024,50024,.1,.1,.015,[.8,.82,.85],2],[51149,51149,.5,2.3,.018,[.85,.85,.85],58]],
   boost:25,note:'Narrow rings at the NSSDCA radii; albedo about 0.015, brightened ×25 to be visible'},
  neptune:{zones:[[41900,41900,1e-4,1e-4,.015,[.8,.8,.85],2000],[53200,53200,.01,.01,.015,[.8,.8,.85],100],[53200,53200,1e-4,1e-4,.015,[.8,.8,.85],4000],[62933,62933,.01,.1,.015,[.85,.85,.88],15]],
   boost:25,note:'Galle, Le Verrier, Lassell and Adams rings at the NSSDCA radii, brightened ×25 to be visible'},
  jupiter:{zones:[],note:''}
 };
 // Saturn's measured profile (task 049, scripts/pack-saturn.py). Without that file the zones above are drawn.
 const PROFILE=typeof SaturnRings!=='undefined'?SaturnRings:null;
 if(PROFILE)Object.assign(RINGS.saturn,{measured:true,
  note:'Rings: how much light they block is measured by Cassini (UVIS, a star passing behind them, 18 Aug 2008, 10 km steps); their colour and relative brightness are from Cassini mosaics of the sunlit and unlit faces. Overall brightness and the change with viewing angle are modelled',
  credit:['Saturn rings: NASA/JPL/University of Colorado, Cassini UVIS; colour NASA/JPL/Space Science Institute, Cassini ISS PIA11142, PIA08389. Public domain'],
  sources:[{label:'Ring profile: Cassini UVIS, UVIS_HSP_2008_231_BETCEN_I (PDS)',url:'https://pds-rings.seti.org/holdings/volumes/COUVIS_8xxx/COUVIS_8001/'},{label:'How it was measured: Colwell et al. 2010',url:'https://doi.org/10.1088/0004-6256/140/6/1569'},
   {label:'Sunlit ring colour: PIA11142',url:'https://photojournal.jpl.nasa.gov/catalog/PIA11142'},{label:'Unlit ring colour: PIA08389',url:'https://photojournal.jpl.nasa.gov/catalog/PIA08389'}]});
 // The Sun (task 038): IAU WGCCRE 2015 pole and prime meridian (Carrington rate), BODY10_* in pck00011.tpc; obliquity
 // 7.25 deg to the ecliptic, radius and temperature from the NSSDCA Sun fact sheet. Read 2026-12-22.
 const SUN={name:'Sun',page:'sunfact.html',eq:695700,polar:695700,obl:7.25,pole:[286.13,0,63.87,0,84.176,14.18440]};
 // SILSO World Data Center, Royal Observatory of Belgium: monthly mean total sunspot number (V2.0) with its standard
 // deviation, last complete month when read on 2026-12-22 (marked provisional in the file). Shown, not drawn.
 const SUNSPOTS={month:'Nov 2026',value:67.0,sd:12.6,provisional:true,url:'https://www.sidc.be/SILSO/INFO/snmtotcsv.php'};
 // Saturn's major moons (task 038). `rad` and `alb`, `m20` (1e20 kg): NSSDCA Saturnian Satellite Fact Sheet (radii as
 // printed: longest, middle, polar). `pole` and `nut` ([angle, deg/century, dRA sin, dDec cos, dW sin]): IAU 2015 from
 // pck00011.tpc. `el`: JPL SSD Planetary Satellite Mean Elements (SAT441, epoch 2000-01-01.5 TDB, local Laplace plane):
 // a km, e, i deg, period d, argument-of-periapsis and node precession periods in years (0 = undefined there), Laplace
 // pole RA, Dec. The three epoch angles printed on that page (omega, M, node) do not reproduce JPL Horizons at the
 // stated epoch (Titan is 157 deg off), so `fit` replaces them: mean longitude and period, longitude of periapsis and
 // node at J2000, least squares to 302 Horizons SAT441 vectors, 1980-2060. `err`: largest residual on the sky of Saturn,
 // degrees. `lib`: the Mimas-Tethys resonance libration of the IAU W series. `null` periapsis: no equation of centre
 // (Tethys, e = 0.001). All read 2026-12-22. Positions from these are a mean-element approximation, not an ephemeris.
 const S5=[316.45,506.2],EL='https://ssd.jpl.nasa.gov/sats/elem/',HAZE='https://ntrs.nasa.gov/citations/20170002309';
 Object.assign(MOON,{
  mimas:{name:'Mimas',rad:[208,197,191],alb:'0.6',m20:.379,pole:[40.66,-.036,83.52,-.004,333.46,381.9945550],nut:[[177.40,-36505.5,13.56,-1.53,-13.48],[...S5,0,0,-44.85]],kind:'mimas',
   el:[186000,.020,1.6,.942422,.493,.986,40.6,83.5],fit:[159.073,.94242144,155.09,173.82],lib:-44.85,err:5.7},
  enceladus:{name:'Enceladus',rad:[257,251,248],alb:'1.0',m20:1.08,pole:[40.66,-.036,83.52,-.004,6.32,262.7318996],kind:'enceladus',
   el:[238400,.005,0,1.370218,2.916,0,40.6,83.5],fit:[182.241,1.37021808,171.27,0],err:.5},
  tethys:{name:'Tethys',rad:[538,528,526],alb:'0.8',m20:6.18,pole:[40.66,-.036,83.52,-.004,8.95,190.6979085],nut:[[300,-7225.9,9.66,-1.09,-9.60],[...S5,0,0,2.23]],kind:'tethys',
   el:[295000,.001,1.1,1.887802,.005,4.982,40.6,83.5],fit:[188.469,1.88780266,null,259.74],lib:2.23,err:.4},
  dione:{name:'Dione',rad:[563,561,560],alb:'0.7',m20:11.0,pole:[40.66,-.036,83.52,-.004,357.6,131.5349316],kind:'dione',
   el:[377700,.002,0,2.736916,11.698,0,40.6,83.5],fit:[176.905,2.73691558,214.79,0],err:.1},
  rhea:{name:'Rhea',rad:[765,763,762],alb:'0.7',m20:23.1,pole:[40.38,-.036,83.55,-.004,235.16,79.6900478],nut:[[345.20,-1016.3,3.10,-.35,-3.08]],kind:'rhea',
   el:[527200,.001,.3,4.517503,33.939,35.775,40.6,83.5],fit:[52.166,4.51750274,203.11,352.32],err:.1},
  titan:{name:'Titan',rad:[2575,2575,2575],alb:'0.22',m20:1345.5,pole:[39.4827,0,83.4279,0,186.5855,22.5769768],kind:'titan',atmo:[1,.62,.24,45/2575],
   // Haze: aerosol scale height 45 km above 140 km altitude (65 km below), Doose et al. 2016, Icarus 270.
   el:[1221900,.029,.3,15.945448,346.680,687.370,36.4,84.0],fit:[11.724,15.94544793,208.24,24.53],err:.1},
  iapetus:{name:'Iapetus',rad:[746,746,712],alb:'0.05 / 0.5',m20:18.1,pole:[318.16,-3.949,75.03,-1.143,355.2,4.5379572],kind:'iapetus',
   el:[3561700,.028,7.6,79.331002,1662.900,3130.302,288.7,78.9],fit:[200.236,79.33101080,351.37,74.79],err:.2}
 });
 for(const m of Object.values(MOON))if(m.rad)Object.assign(m,{parent:'saturn',page:'saturniansatfact.html',eq:Math.round(Math.sqrt(m.rad[0]*m.rad[1])*10)/10,polar:m.rad[2]});
 Object.assign(MOON,{
  charon:{name:'Charon',parent:'pluto',page:'plutofact.html',sheet:'NASA Pluto Fact Sheet',eq:606,polar:606,mass21:1.586,alb:'0.42',pole:[132.993,0,-6.163,0,122.695,56.3625225],kind:'rock',positivePole:true,
   el:[19596,0,0,6.387222,0,0,132.993,-6.163],fit:[304.122,6.3872221,null,0],err:.1,eph:'PLU060',plane:'Pluto\u2019s equator'},
  triton:{name:'Triton',parent:'neptune',page:'neptuniansatfact.html',sheet:'NASA Neptunian Satellite Fact Sheet',eq:1353.4,polar:1353.4,mass21:21.4,alb:'0.72',pole:[299.36,0,41.17,0,296.53,-61.2572637],kind:'rock',
   nut:TRITON_PLANET.map(([ra,dec,w],k)=>[177.85*(k+1),52.316*(k+1),ra,dec,w]),
   el:[354759,0,156.937,5.876854,0,-684.14,299.405,43.350],fit:[236.250,5.876578,null,177.749],err:.1,eph:'NEP098',plane:'its precessing orbit plane'}
 });
 const SATURNIAN=id=>MOON[id]?.parent==='saturn';
 const ORDER=['mercury','venus','earth','mars','jupiter','saturn','uranus','neptune','pluto'];
 const NAMES=['solar system','sol','sun','the sun','our solar system','solar'];
 const params=new URLSearchParams(typeof location!=='undefined'?location.search:'');
 const useMaps=params.get('maps')!=='0';
 let epoch=Date.now();
 const ECL=A?A.Rotation_EQJ_ECL().rot:[[1,0,0],[0,.9174821430670688,-.3977769691083922],[0,.3977769691083922,.9174821430670688]];
 const toEcl=v=>[ECL[0][0]*v[0]+ECL[1][0]*v[1]+ECL[2][0]*v[2],ECL[0][1]*v[0]+ECL[1][1]*v[1]+ECL[2][1]*v[2],ECL[0][2]*v[0]+ECL[1][2]*v[1]+ECL[2][2]*v[2]];
 const time=days=>new Date(epoch+days*864e5);
 const astroTime=days=>A.MakeTime(time(days));
 // Heliocentric ecliptic J2000 position in AU straight from astro.js.
 function helio(id,days){
  if(id==='sun')return [0,0,0];
  if(typeof id==='string'&&id.startsWith('sb:'))return SmallBodies.helio(id,days);   // task 066, small-bodies.js
  const t=astroTime(days);
  if(MOON[id]?.el){const s=helio(MOON[id].parent,days),e=meanElements(id,days);return [s[0]+e[0],s[1]+e[1],s[2]+e[2]]}
  if(MOON[id]){
   const parent=helio(MOON[id].parent,days);
   const v=id==='moon'?A.GeoMoon(t):A.JupiterMoons(t)[id];
   const e=toEcl([v.x,v.y,v.z]);return [parent[0]+e[0],parent[1]+e[1],parent[2]+e[2]]
  }
  const v=A.HelioVector(BODY[id].name,t);return toEcl([v.x,v.y,v.z])
 }
 // Saturn-centred ecliptic J2000 position (AU) of a major moon from its precessing mean ellipse.
 function meanElements(id,days){
  const m=MOON[id],[a,e0,inc,,pw,pn,ra,dec]=m.el,[l0,P,w0,n0]=m.fit,d=days2000(days),y=d/365.25;
  const nodeRate=pn?-360/pn:0,e=w0==null?0:e0,O=(n0+nodeRate*y)*D,i=inc*D;
  const L=(l0+360*((d/P)%1)+(m.lib?m.lib*Math.sin((S5[0]+S5[1]*d/36525)*D):0))*D;
  const w=w0==null?0:(w0+((pw?360/pw:0)+nodeRate)*y)*D,M=L-w;let E=M;
  for(let k=0;k<6;k++)E-=(E-e*Math.sin(E)-M)/(1-e*Math.cos(E));
  // In-plane angle from the node (u) and radius; the node is measured from the Laplace plane's node on the ICRF equator.
  const r=a*(1-e*Math.cos(E)),v=Math.atan2(Math.sqrt(1-e*e)*Math.sin(E),Math.cos(E)-e),u=v+w-O;
  const x=r*(Math.cos(O)*Math.cos(u)-Math.sin(O)*Math.sin(u)*Math.cos(i)),z=r*(Math.sin(O)*Math.cos(u)+Math.cos(O)*Math.sin(u)*Math.cos(i)),h=r*Math.sin(u)*Math.sin(i);
  const N=[Math.cos(dec*D)*Math.cos(ra*D),Math.cos(dec*D)*Math.sin(ra*D),Math.sin(dec*D)],Q=[-Math.sin(ra*D),Math.cos(ra*D),0],R=cross(N,Q);
  return toEcl([0,1,2].map(k=>(x*Q[k]+z*R[k]+h*N[k])/AU))
 }
 // Systems camera angles that look at a body from another one (the Moon as seen from Earth's centre).
 function from(id,viewer,days){const a=helio(id,days),b=helio(viewer,days),e=unit(b.map((v,k)=>v-a[k]));return {rotation:Math.atan2(e[0],-e[1]),tilt:Math.acos(Math.max(-1,Math.min(1,e[2])))}}
 // The point of a body's surface facing `viewer`: planetocentric longitude and latitude, degrees.
 function facing(id,viewer,days){const a=helio(id,days),b=helio(viewer,days),e=unit(b.map((v,k)=>v-a[k])),F=frame(id,days);return {lon:Math.atan2(dot(e,cross(F.N,F.M)),dot(e,F.M))/D,lat:Math.asin(dot(e,F.N))/D}}
 // Lit fraction of the disc as seen from `viewer`.
 function lit(id,viewer,days){const a=helio(id,days),b=helio(viewer,days);return (1+dot(unit(b.map((v,k)=>v-a[k])),unit(a.map(v=>-v))))/2}
 const plane=e=>[e[0],-e[1],e[2]];
 function position(p,days){return p.star?[0,0,0]:plane(helio(p.id,days))}
 // Spin frame from the IAU elements: pole N, prime meridian M, both ecliptic J2000.
 function frame(id,days){
  const b=id==='sun'?SUN:BODY[id]||MOON[id],[a0,a1,d0,d1,w0,w1]=b.pole,T=days2000(days)/36525,d=days2000(days);
  let ra=a0+a1*T,dec=d0+d1*T,W=w0+w1*d;
  // Mars: the three periodic terms above 0.01 deg from pck00011 (BODY499_NUT_PREC_*, angles 15, 20, 26 of
  // BODY4_NUT_PREC_ANGLES); the remaining terms are below 0.0003 deg and are omitted.
  if(b.mars){ra+=.419057*Math.sin((79.398797+.5042615*T)*D);dec+=1.591274*Math.cos((166.325722+.5042615*T)*D);W+=.584542*Math.sin((95.391654+.5042615*T)*D)}
  if(b.neptuneN){const N=(357.85+52.316*T)*D;ra+=.70*Math.sin(N);dec-=.51*Math.cos(N);W-=.48*Math.sin(N)}
  for(const [g0,g1,dr,dd,dw] of b.nut||[]){const g=(g0+g1*T)*D;ra+=dr*Math.sin(g);dec+=dd*Math.cos(g);W+=dw*Math.sin(g)}
  ra*=D;dec*=D;W=((W%360)+360)%360*D;
  const N=[Math.cos(dec)*Math.cos(ra),Math.cos(dec)*Math.sin(ra),Math.sin(dec)],Q=[-Math.sin(ra),Math.cos(ra),0];
  const NQ=cross(N,Q),M=[0,1,2].map(k=>Q[k]*Math.cos(W)+NQ[k]*Math.sin(W));
  return {N:toEcl(N),M:toEcl(M),ra:ra/D,dec:dec/D,W:W/D}
 }
 const days2000=days=>A?astroTime(days).tt:(epoch+days*864e5-Date.UTC(2000,0,1,12))/864e5;
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 const unit=a=>{const l=Math.hypot(...a)||1;return a.map(x=>x/l)};
 // Obliquity: angle between the orbit normal (ephemeris r x v) and the spin angular momentum. The IAU "north" pole
 // lies on the north side of the invariable plane, so for a retrograde rotator (W decreasing) the spin vector is -N.
 // Dwarf planets (Pluto) use the positive pole (right-hand rule) instead, so their spin vector is +N.
 function obliquity(id,days){
  const r=helio(id,days),r2=helio(id,days+1),n=unit(cross(r,r2.map((x,k)=>x-r[k]))),b=BODY[id]||MOON[id],sign=b.positivePole?1:Math.sign(b.pole[5]);
  return Math.acos(Math.max(-1,Math.min(1,sign*dot(n,frame(id,days).N))))/D
 }
 // Camera basis in ecliptic coordinates for Systems' {rotation, tilt}: right, down (screen) and toward the viewer.
 function camera({rotation=0,tilt=0}){
  const cs=Math.cos(rotation),sn=Math.sin(rotation),ct=Math.cos(tilt),st=Math.sin(tilt);
  return {R:[cs,sn,0],Dn:[sn*ct,-cs*ct,-st],V:[sn*st,-cs*st,ct]}
 }
 // The Sun for Tours.sun (tours.js, unchanged): its free-camera view {r,u,f,eye}, expressed in axes glued to the Sun, so
 // that renderer's own spin axis (its world +Y, about which surface longitude decreases) lands on the IAU south pole and
 // the surface turns eastward about the IAU north pole. `turn` is the phase (turns) the star's activity clock already adds
 // to the surface; it is taken out here, so the surface follows the Carrington W of the date and nothing else.
 function sunView(view,days,turn=0){
  const {N,M}=frame('sun',days),E=cross(N,M),a=turn*tau,cs=Math.cos(a),sn=Math.sin(a),cam=camera(view);
  const x=[0,1,2].map(k=>sn*M[k]+cs*E[k]),z=[0,1,2].map(k=>sn*E[k]-cs*M[k]);
  const to=v=>[dot(v,x),-dot(v,N),dot(v,z)],eye=to(cam.V);
  return {r:to(cam.R),u:to(cam.Dn.map(v=>-v)),f:eye.map(v=>-v),eye,model:{}}
 }
 // Sub-Earth point on the Sun: Carrington longitude L0 and latitude B0, with light time.
 function subEarth(days){
  const e=helio('earth',days),l=Math.hypot(...e),F=frame('sun',days-l*AU/299792.458/86400),u=unit(e);
  return {L0:((Math.atan2(dot(u,cross(F.N,F.M)),dot(u,F.M))/D)%360+360)%360,B0:Math.asin(dot(u,F.N))/D}
 }
 // Tilt of the solar equator to the ecliptic J2000.
 const sunTilt=()=>Math.acos(frame('sun',0).N[2])/D;
 // ---- System model in the shape Orbits.system returns -------------------------------------------------------
 function body(id){
  const b=BODY[id],a=b.dist*1e6/AU;
  return {id,sol:true,name:b.name,dwarf:!!b.dwarf,r:b.eq/EARTH_KM,radius:b.eq/AU,mass:b.mass/EARTH_KG,period:b.period,a,e:b.e,ecc:b.e,i:b.i,
   flux:1/(a*a),fluxDerived:true,temp:b.tc+273.15,method:'',discovery:''}
 }
 function moon(id){const m=MOON[id];return {id,sol:true,moon:true,approx:!!m.el,name:m.name,parent:m.parent,r:m.eq/EARTH_KM,radius:m.eq/AU,a:BODY[m.parent].dist*1e6/AU,period:0,ecc:0}}
 function model(){
  const star={id:'sun',name:'Sun',star:true,sol:true,rs:1,ms:1,temp:5772,radius:695700/AU};
  const planets=ORDER.map(body),plotted=planets;
  const extent=Math.max(...planets.filter(p=>!p.dwarf).map(p=>p.a*(1+p.ecc)));
  return {sol:true,star,planets,plotted,moons:Object.keys(MOON).map(moon),extent,cycle:BODY.neptune.period,band:[Math.sqrt(1/1.1),Math.sqrt(1/.35)]}
 }
 const host={name:'Solar System',sol:true,planets:ORDER.map(id=>BODY[id].name),p:[0,0,0],d:0,temp:5772};
 const norm=s=>String(s??'').toLowerCase().trim().replace(/\s+/g,' ');
 // 'Sun', 'Sol', 'Solar System', or a planet name. Returns {host, planet} like ExplorerURL.resolve, else null.
 function match(name){
  const n=norm(name);if(!n)return null;
  if(n==='sun'||n==='the sun')return {host,planet:'Sun'};
  if(NAMES.includes(n))return {host,planet:null};
  const id=ORDER.find(k=>BODY[k].name.toLowerCase()===n)||Object.keys(MOON).find(k=>MOON[k].name.toLowerCase()===n);
  return id?{host,planet:(BODY[id]||MOON[id]).name}:null
 }
 // ---- Orbit paths sampled from the ephemeris (cached) -------------------------------------------------------
 // One fact-sheet period does not close on the real orbit (perturbations: 4 % of a for Neptune), which left a break at
 // the body. The samples are centred on the date; the middle half of the loop is the ephemeris as computed, and the
 // mismatch is spread over the far half so the two ends meet opposite the body. The loop is resampled when the date has
 // moved by an eighth of a period, though never more often than every ten years of model time (inner planets: mismatch
 // under 0.2 %), so fast playback does not resample every frame.
 const paths=new Map();
 function orbit(p,days){
  if(p.small)return SmallBodies.orbit(p,days);
  let o=paths.get(p.id);
  if(!o||Math.abs(days-o.at)>Math.min(36525,Math.max(3652,p.period/8))){
   const n=240,pts=[];for(let j=0;j<=n;j++)pts.push(position(p,days+p.period*(j/n-.5)));
   const gap=pts[n].map((v,k)=>v-pts[0][k]),far=x=>Math.sign(x)*Math.max(0,Math.abs(x)-.25)*2;
   o={at:days,pts:pts.map((q,j)=>q.map((v,k)=>v-gap[k]*far(j/n-.5)))};paths.set(p.id,o)
  }
  return o.pts
 }
 // The part of the caller's plane that is on its canvas, [x0, y0, x1, y1]; null when it cannot be told.
 function onCanvas(c){
  const m=c.getTransform?.();
  return c.canvas&&m&&!m.b&&!m.c&&m.a>0&&m.d>0?[-m.e/m.a,-m.f/m.d,(c.canvas.width-m.e)/m.a,(c.canvas.height-m.f)/m.d]:null
 }
 // Only the part on screen is stroked. Close to Earth, Pluto's dashed orbit is 10 to 340 million dashes long, and Safari
 // walks every one of them: 0.5 to 6 s a frame on a Mac (task 074). `at` is the length along the line, so the dashes
 // that are drawn keep the places they would have on the whole line.
 const DASH=[4,5],EDGE=16;
 function path(c,p,project,sunZ,front,selected,days){
  const box=onCanvas(c),dash=p.dwarf?DASH:null,turn=DASH[0]+DASH[1];
  c.lineWidth=selected?1.6:1;c.strokeStyle=selected?'#9affedcc':p.dwarf?'#8fa3c055':'#8fb4dc66';
  let last=null,at=0,x0=0,y0=0,pen=false,offset=null;
  const flush=()=>{if(offset==null)return;if(dash){c.setLineDash(dash);c.lineDashOffset=offset}c.stroke();if(dash){c.setLineDash([]);c.lineDashOffset=0}offset=null};
  const start=(x,y,o)=>{o=dash?o%turn:0;if(offset!==o){flush();c.beginPath();offset=o}c.moveTo(x,y);pen=true};
  const move=(x,y)=>{x0=x;y0=y;at=0;pen=false};
  const line=(x,y)=>{
   const dx=x-x0,dy=y-y0,length=Math.hypot(dx,dy);let t0=0,t1=1;
   if(box)for(const [d,near,far] of [[dx,box[0]-EDGE-x0,box[2]+EDGE-x0],[dy,box[1]-EDGE-y0,box[3]+EDGE-y0]]){
    if(d){t0=Math.max(t0,Math.min(near/d,far/d));t1=Math.min(t1,Math.max(near/d,far/d))}else if(near>0||far<0)t1=-1
   }
   if(t0<=t1){
    if(!pen||t0>0)start(x0+dx*t0,y0+dy*t0,at+length*t0);
    if(t1<1)c.lineTo(x0+dx*t1,y0+dy*t1);else c.lineTo(x,y);
    pen=t1===1
   }else pen=false;
   at+=length;x0=x;y0=y
  };
  for(const q of orbit(p,days)){
   const [x,y,z]=project(q),depth=z-sunZ,use=(depth>=0)===front;
   if(last?.use&&!use){const f=last.depth/(last.depth-depth);line(last.x+(x-last.x)*f,last.y+(y-last.y)*f)}
   if(use){if(last?.use)line(x,y);else move(x,y)}
   last={x,y,depth,use}
  }
  flush()
 }
 // ---- Compare overlay: Sol's orbits (Mercury-Jupiter) and the Sun's flux band around any exoplanet host --------
 const COMPARE=['mercury','venus','earth','mars','jupiter'];
 function overlay(c,project,s){
  // Task 075: cut at the canvas edge as path() is, so that zoomed in Safari does not walk millions of unseen dashes.
  const box=onCanvas(c),turn=7;
  c.save();c.setLineDash([3,4]);c.lineWidth=1;c.font='500 11px Inter, system-ui';c.textAlign='left';
  const drawn=[];
  for(const id of COMPARE){
   const a=BODY[id].dist*1e6/AU;let at=0,x0,y0,pen=false,open=false;
   c.strokeStyle=id==='earth'?'#ffd58acc':'#ffd58a73';
   const flush=()=>{if(open)c.stroke();open=false};
   for(let j=0;j<=180;j++){
    const [x,y]=project([a*Math.cos(j*tau/180),a*Math.sin(j*tau/180)]);
    if(j){
     const dx=x-x0,dy=y-y0,length=Math.hypot(dx,dy);let t0=0,t1=1;
     if(box)for(const [d,near,far] of [[dx,box[0]-EDGE-x0,box[2]+EDGE-x0],[dy,box[1]-EDGE-y0,box[3]+EDGE-y0]]){
      if(d){t0=Math.max(t0,Math.min(near/d,far/d));t1=Math.min(t1,Math.max(near/d,far/d))}else if(near>0||far<0)t1=-1
     }
     if(t0<=t1){
      // A new piece starts its dashes where they would fall on the whole line.
      if(!pen||t0>0){flush();c.beginPath();c.lineDashOffset=(at+length*t0)%turn;c.moveTo(x0+dx*t0,y0+dy*t0);open=true}
      if(t1<1)c.lineTo(x0+dx*t1,y0+dy*t1);else c.lineTo(x,y);
      pen=t1===1
     }else pen=false;
     at+=length
    }
    x0=x;y0=y
   }
   flush();
   const [lx,ly]=project([a,0]);c.fillStyle='#ffe2a8';c.fillText(BODY[id].name,lx+4,ly-3);drawn.push({id,a,px:a*s})
  }
  c.restore();return drawn
 }
 // ---- Textures: SolMaps (036) when present, else procedural illustration --------------------------------------
 const tex=new Map(),maps=new Map(),canvases=new Map();
 function hash(i,j,k,seed){let t=Math.imul(i,1274126177)^Math.imul(j,73428767)^Math.imul(k,912367)^seed;t=Math.imul(t^(t>>>16),0x45d9f3b);t=Math.imul(t^(t>>>15),0x2c1b3c6d);return ((t^(t>>>16))>>>0)/4294967296}
 function noise3(x,y,z,seed){
  const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z),u=x-i,v=y-j,w=z-k,a=u*u*(3-2*u),b=v*v*(3-2*v),cc=w*w*(3-2*w);
  const l=(p,q,r)=>hash(i+p,j+q,k+r,seed);
  const x0=(l(0,0,0)*(1-a)+l(1,0,0)*a)*(1-b)+(l(0,1,0)*(1-a)+l(1,1,0)*a)*b,x1=(l(0,0,1)*(1-a)+l(1,0,1)*a)*(1-b)+(l(0,1,1)*(1-a)+l(1,1,1)*a)*b;
  return 2*(x0*(1-cc)+x1*cc)-1
 }
 function fbm(x,y,z,seed,oct=5,f=1){let s=0,amp=.5;for(let o=0;o<oct;o++){s+=amp*noise3(x*f,y*f,z*f,seed+o*101);f*=2.03;amp*=.5}return s}
 const mix=(a,b,t)=>a+(b-a)*t,clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x,smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
 // Herschel (139 km) and Odysseus (445 km): centre latitude, east longitude and angular radius from the IAU/USGS
 // Gazetteer of Planetary Nomenclature (planetarynames.wr.usgs.gov/Feature/2478 and /4406, read 2026-12-22); the
 // profile (bright rim, darker floor, central peak) is illustrative.
 const CRATER={mimas:[-1.38,-111.76,139/2/198.2/D],tethys:[32.82,-128.89,445/2/531/D]};
 function crater(x,y,z,[lat,lon,rad]){
  const q=Math.acos(clamp(Math.cos(lat*D)*(x*Math.cos(lon*D)+y*Math.sin(lon*D))+z*Math.sin(lat*D),-1,1))/(rad*D);
  return q>1.5?0:.16*Math.exp(-(((q-1)/.12)**2))-.14*smooth(1,.75,q)+.2*Math.exp(-((q/.16)**2))
 }
 // One texel generator per kind. Everything here is an illustration of the published look, not a map.
 function texel(kind,lon,lat,x,y,z){
  const n=(f,s,o=5)=>fbm(x,y,z,s,o,f);
  switch(kind){
   case 'rock':{const v=.42+.18*n(3,11)+.1*Math.abs(n(14,12,3))-.12*smooth(.55,.7,n(9,13,2));return [v*1.02,v,v*.96,0]}
   case 'moon':{const m=smooth(.05,.25,n(1.6,21,4)),v=.6-.28*m+.08*n(12,22,3);return [v,v*.99,v*.97,0]}
   case 'veil':{const w=n(2,31,4),band=.04*Math.sin(lat*9+3*w)+.05*Math.cos(lat*4-1.2*Math.abs(Math.sin(lon))*Math.sign(lat||1));const v=.9+band;return [v,v*.95,v*.8,0]}
   case 'mars':{const d=n(1.8,41),v=.62+.12*n(7,42,3)-.22*smooth(.0,.3,d);let r=[v*.86,v*.47,v*.29];const cap=smooth(77,80,Math.abs(lat/D)+3*n(6,43,2));r=r.map((q,k)=>mix(q,[.96,.95,.93][k],cap));return [...r,0]}
   case 'earth':{const L=n(1.5,51,6)+.12*Math.cos(lat*2.2)-.05,land=L>.06,ice=smooth(66,72,Math.abs(lat/D)+6*n(4,52,2));
    const dry=smooth(.15,.45,Math.cos((Math.abs(lat/D)-24)*D*4.5))*smooth(.0,.2,n(3,53,3)+.1);
    let col=land?[mix(.24,.6,dry)+.05*n(8,54,3),mix(.36,.5,dry),mix(.17,.32,dry)]:[.03,.11+.05*n(4,55,2),.27];
    col=col.map((q,k)=>mix(q,[.93,.95,.98][k],ice));return [...col,land||ice>.5?0:1]}
   case 'jupiter':{
     // Illustrative belts and zones (dark belts either side of a bright equatorial zone, thin temperate belts,
     // mottled polar regions), streaked along longitude; a red oval in the southern tropics stands for the Great Red Spot.
     const streak=noise3(Math.cos(lon)*3,Math.sin(lon)*3,lat*16,61)*.6+noise3(Math.cos(lon)*9,Math.sin(lon)*9,lat*40,62)*.3;
     const l=lat/D+2.2*streak+1.2*n(5,63,3);
     const belt=(c,hw)=>smooth(hw,hw*.55,Math.abs(l-c));
     const dark=Math.max(belt(12,5.5),belt(-14,6.5)*.95,belt(25,2.5)*.7,belt(-28,2.5)*.65,belt(36,2)*.5,belt(-38,2)*.45);
     const polar=smooth(42,60,Math.abs(l));
     let col=[.93,.88,.78].map((q,k)=>mix(q,[.62,.45,.33][k],dark));
     col=col.map((q,k)=>mix(q,[.6,.58,.56][k],polar*(.8+.2*n(10,64,3))));
     const eq=smooth(6,2,Math.abs(l))*(.5+.5*n(12,65,2));col=[col[0]+.05*eq,col[1]+.02*eq,col[2]-.05*eq];
     col=col.map(q=>q*(1+.07*streak+.05*n(26,66,2)));
     const gx=(lon/D+60)/11,gy=(lat/D+22)/5,g=Math.exp(-(gx*gx+gy*gy)*1.4),ring=Math.exp(-((Math.sqrt(gx*gx+gy*gy)-1.15)**2)*12)*.5;
     col=[mix(mix(col[0],.97,ring),.8,g),mix(mix(col[1],.93,ring),.42,g),mix(mix(col[2],.85,ring),.3,g)];
     return [...col,0]}
   case 'saturn':{const w=.06*n(2.5,71,3),l=lat/D+10*w,b=Math.sin(l*D*9)+.5*Math.sin(l*D*23),v=.8+.07*b+.03*n(14,72,3),pole=smooth(60,80,Math.abs(lat/D));return [mix(v,.62,pole),mix(v*.86,.66,pole),mix(v*.62,.62,pole),0]}
   case 'uranus':{const v=.86+.03*Math.sin(lat*7)+.015*n(6,81,3);return [v*.72,v*.92,v*.95,0]}
   case 'neptune':{const b=.05*Math.sin(lat*8+n(2,91,3)),cl=smooth(.42,.55,n(6,92,4))*smooth(10,25,Math.abs(lat/D));const v=.74+b;return [mix(v*.33,.95,cl),mix(v*.5,.97,cl),mix(v*1.05,1,cl),0]}
   case 'pluto':{const v=.62+.15*n(2,101,4);return [v*1.0,v*.86,v*.7,0]}
   // Saturn's icy moons: overall brightness is the fact sheet's visual geometric albedo; the markings are illustrative
   // (tectonic wisps on the trailing side of Dione and Rhea, fractures in Enceladus's south, Iapetus's two hemispheres
   // with the published 0.05 and 0.5, the dark one leading, centred on longitude -90 deg).
   case 'mimas':{const v=.6+.09*n(5,151,4)+crater(x,y,z,CRATER.mimas);return [v,v*.99,v*.97,0]}
   case 'enceladus':{const south=smooth(-48,-66,lat/D),f=Math.abs(n(4,161,3)),line=smooth(.05,.0,f)*(.25+.75*south),v=1-.05*Math.abs(n(3,162,3));return [v*(1-.3*line),v*(1-.12*line),v*(1-.05*line),0]}
   case 'tethys':{const v=.8+.07*n(4,171,4)+crater(x,y,z,CRATER.tethys);return [v,v*.985,v*.95,0]}
   case 'dione':case 'rhea':{const trail=smooth(-.1,.7,y),wisp=smooth(.16,0,Math.abs(n(3,kind==='rhea'?181:191,4)))*trail,v=.7+.07*n(6,182,4)-.14*trail+.2*wisp*(kind==='rhea'?.7:1);return [v,v*.98,v*.94,0]}
   case 'titan':{const v=.97+.02*n(1.2,195,2)-.05*smooth(10,60,lat/D);return [v*.86,v*.55,v*.2,0]}
   case 'iapetus':{const lead=smooth(-.12,.18,-y+.22*n(3,196,4)-.35*Math.abs(z)**3),v=mix(.5,.05,lead)*(1+.25*n(9,197,3));return [v*1.05,v*.95,v*.8,0]}
   case 'io':{const v=.8+.1*n(4,111),s=smooth(.35,.5,n(9,112,3));return [v*.95-s*.5,v*.85-s*.6,v*.4,0]}
   case 'europa':{const line=Math.abs(n(5,121,3))<.04?.25:0;const v=.88+.05*n(6,122,3);return [v-line*.6,v*.95-line*.9,v*.88-line,0]}
   case 'ganymede':{const v=.52+.2*smooth(-.1,.2,n(2,131,4))+.06*n(12,132,3);return [v*.95,v*.9,v*.84,0]}
   case 'callisto':{const v=.32+.06*n(5,141,4)+.3*smooth(.62,.8,n(22,142,2));return [v,v*.95,v*.88,0]}
  }
  return [.5,.5,.5,0]
 }
 function clouds(lon,lat,x,y,z){
  // Earth fallback clouds: illustrative storm belts and the equatorial convergence zone.
  const a=Math.abs(lat/D),belt=.35*smooth(30,55,a)*smooth(75,58,a)+.25*Math.exp(-(((lat/D-6)/6)**2));
  return smooth(.42,.72,.5+.45*fbm(x+.3*Math.sin(lat*3),y,z*1.5,201,6,2.2)+belt-.18)
 }
 // Two tiers: 128x64 for small discs (fast first open), 512x256 once a body is drawn large.
 function procedural(id,hi=true){
  const TW=hi?512:128,TH=TW/2,key='p:'+id+':'+TW;if(tex.has(key))return tex.get(key);
  const kind=(BODY[id]||MOON[id]).kind,data=new Float32Array(TW*TH*4),cl=kind==='earth'?new Float32Array(TW*TH):null;
  for(let j=0;j<TH;j++){
   const lat=(.5-(j+.5)/TH)*Math.PI,cl0=Math.cos(lat),zz=Math.sin(lat);
   for(let i=0;i<TW;i++){
    const lon=((i+.5)/TW-.5)*tau,x=cl0*Math.cos(lon),y=cl0*Math.sin(lon),q=texel(kind,lon,lat,x,y,zz),o=4*(j*TW+i);
    data[o]=q[0];data[o+1]=q[1];data[o+2]=q[2];data[o+3]=q[3];
    if(cl)cl[j*TW+i]=clouds(lon,lat,x,y,zz)
   }
  }
  const t={w:TW,h:TH,data,clouds:cl,night:null,source:'procedural'};tex.set(key,t);return t
 }
 // A SolMaps image as bytes on the CPU: RGBA, or one channel for a grey layer. `k` scales a byte to 0..1.
 function readImage(img,maxW,one){
  const W=img.width||img.naturalWidth,H=img.height||img.naturalHeight,w=Math.min(maxW,W),h=Math.round(w*H/W),cv=document.createElement('canvas');cv.width=w;cv.height=h;
  const g=cv.getContext('2d',{willReadFrequently:true});g.drawImage(img,0,0,w,h);const px=g.getImageData(0,0,w,h).data;
  if(!one)return {w,h,data:px,ch:4,k:1/255};
  const out=new Uint8Array(w*h);for(let i=0;i<out.length;i++)out[i]=px[4*i];return {w,h,data:out,ch:1,k:1/255}
 }
 // Mean colour, for discs too small to draw as a map.
 function average(img){
  const cv=document.createElement('canvas');cv.width=8;cv.height=4;const g=cv.getContext('2d',{willReadFrequently:true});g.drawImage(img,0,0,8,4);
  const px=g.getImageData(0,0,8,4).data,m=[0,0,0];for(let i=0;i<px.length;i++)if(i%4<3)m[i%4]+=px[i]/255/32;return m
 }
 let onMap=null,radar=false,infrared=false,heavy=Promise.resolve();
 let asked=false,waiting=false;
 // City lights are a separate layer, off unless the visitor (or a link with lights=1) asks for them.
 let lights=params.get('lights')==='1',nightOn=lights;
 // Venus: the map is Magellan radar (surface, not visible light). The default view is the (illustrative) cloud deck
 // an eye would see; the radar surface is a separate, labelled view.
 // Titan: the same idea. Its haze is what an eye sees (the default); the 938 nm map of the ground is a separate view.
 const mapped=id=>id==='venus'?radar:id!=='titan'||infrared;
 // The manifest's name for the layer that paints a body's globe.
 const stored=(id,layer)=>id==='titan'&&layer==='color'?'infrared':layer;
 const GL=()=>typeof SolGL!=='undefined'?SolGL:null;
 const gpu=id=>!!GL()?.takes(id,BODY[id]||MOON[id]);
 if(GL())GL().onChange=why=>{
  // Graphics lost or back: the copies are gone or belong to the other renderer, so ask for the maps again.
  if(why!=='tile'){for(const [id,m] of [...maps])if(m.gpu!==gpu(id)||m.gpu)drop(id)}
  onMap?.(why)
 };
 // Ask for a body's map layers, large enough for a disc `size` CSS pixels wide. Each layer keeps the copy it has until a
 // larger file has arrived, and is asked for again only when a larger file would be used: zooming re-read every layer
 // at every step before (task 048: 60 reads in one zoom of Earth).
 function want(id,size,maxTier=4096){
  if(!useMaps||!mapped(id))return;
  // Systems can draw before sol-maps.js has run, and nothing redraws a still scene: ask again once the page has loaded.
  if(typeof SolMaps==='undefined'){if(!waiting&&typeof document!=='undefined'&&document.readyState!=='complete'){waiting=true;window.addEventListener('load',()=>onMap?.('scripts'),{once:true})}return}
  // sol-maps.js loads after this file and fetches its manifest on first use: ask once, redraw when it is known.
  if(!SolMaps.has?.(id,stored(id,'color'))){if(!asked){asked=true;SolMaps.ready?.().then(()=>onMap?.('manifest'),()=>{})}return}
  const onGL=gpu(id);let m=maps.get(id);
  if(!m)maps.set(id,m={gpu:onGL,tiers:{},layers:{},waits:0,done:null,credit:[]});
  const jobs=[];
  for(const file of SolMaps.layers?.(id)||['color']){
   const layer=file==='infrared'?'color':file;
   if(layer==='night'&&!nightOn)continue;
   const one=!!GL()?.mono(layer),big=onGL&&(one&&layer!=='relief')?maxTier:Math.min(maxTier,2048),o={layer:file,maxTier:big,copy:(one?1:4)*(onGL?4/3:1)};
   const tier=SolMaps.tierFor?.(id,size,file,o)??1;
   if((m.tiers[layer]||0)>=tier)continue;
   m.tiers[layer]=tier;
   // A 4096 file is 32 MB while it is a picture and 11 MB once on the graphics chip: one at a time, so three of them
   // (Earth with city lights) never stand decoded together (task 074).
   const get=()=>maps.get(id)===m&&m.tiers[layer]===tier?SolMaps.get(id,size,o):null;
   const job=(tier>2048?heavy.then(get):Promise.resolve(get())).then(img=>{
    if(!img||maps.get(id)!==m||m.tiers[layer]!==tier)return;
    if(layer==='color')m.mean=average(img);
    if(onGL){if(GL().upload(id,layer,img)){m.layers[layer]=true;SolMaps.settle?.(id,file)}}
    else m.layers[layer]=readImage(img,2048,one)
   }).catch(()=>{});
   if(tier>2048)heavy=job;
   jobs.push(job)
  }
  if(!jobs.length)return;
  m.waits++;
  m.done=Promise.all([m.done,...jobs]).then(()=>{
   m.waits--;if(maps.get(id)!==m)return;
   if(m.layers.color){m.credit=(SolMaps.layers?.(id)||['color']).filter(l=>m.layers[l==='infrared'?'color':l]).map(l=>SolMaps.credit?.(id,l)).filter(Boolean);tex.delete('m:'+id)}
   if(!m.waits)onMap?.(id)
  })
 }
 // Resolves when every layer asked for so far is in place (or has failed).
 const ready=async id=>{while(maps.get(id)?.waits)await maps.get(id).done};
 // Forget one body's maps, or all; what is drawn next asks for them again.
 function drop(id){
  for(const k of id?[id]:[...maps.keys()]){maps.delete(k);tex.delete('m:'+k);canvases.delete(k)}
  GL()?.release(id)
 }
 // Jupiter's and Mars's maps are ruled in planetocentric latitude, the others in planetographic: up to 3.8 deg apart on
 // Jupiter (PIA07782 caption; manifest `latitude`).
 const centric=id=>SolMaps.info?.(id)?.latitude==='planetocentric';
 function texture(id,hi=true){
  const m=mapped(id)?maps.get(id):null;
  if(m?.layers?.color){
   const key='m:'+id;if(tex.has(key))return tex.get(key);
   if(m.gpu){const t={w:2,h:2,data:null,mean:m.mean,source:'map',gpu:true,centric:centric(id),credit:m.credit};tex.set(key,t);return t}
   const c=m.layers.color,t={w:c.w,h:c.h,data:c.data,k:c.k,mean:m.mean,source:'map',centric:centric(id),credit:m.credit,clouds:null,layers:m.layers};
   tex.set(key,t);return t
  }
  return procedural(id,hi)
 }
 // `rings`: credit of a measured ring profile, which is there whatever the globe shows.
 function surface(id){const t=texture(id,false),rings=RINGS[id]?.credit||[];
  if(t.source==='map')return {kind:'map',credit:t.credit||[],rings};
  // A map that exists but did not arrive is not the same as no map.
  const s=typeof SolMaps!=='undefined'&&mapped(id)?SolMaps.status?.():null,mine=f=>f.body===id&&f.layer===stored(id,'color');
  return {kind:'illustration',rings,missing:!s?null:s.failed.some(mine)||s.manifest==='unavailable'?'failed':s.refused.some(mine)?'memory':null}
 }
 // Bilinear sample at (u,v) in [0,1]; writes into out[0..3].
 function sample(t,u,v,out,ch=4,data=t.data){
  const W=t.w,H=t.h,K=t.k||1,x=u*W-.5,y=clamp(v*H-.5,0,H-1.001),i=Math.floor(x),j=Math.floor(y),fx=x-i,fy=y-j;
  const i0=((i%W)+W)%W,i1=(i0+1)%W,j1=Math.min(H-1,j+1);
  for(let k=0;k<ch;k++){
   const a=data[(j*W+i0)*ch+k],b=data[(j*W+i1)*ch+k],c2=data[(j1*W+i0)*ch+k],d=data[(j1*W+i1)*ch+k];
   out[k]=((a*(1-fx)+b*fx)*(1-fy)+(c2*(1-fx)+d*fx)*fy)*K
  }
  return out
 }
 // ---- Saturn's measured rings (task 049) ----------------------------------------------------------------------
 // Measured: optical depth per 10 km bin, and the colour and relative brightness of each face. Modelled: single
 // scattering in a thin slab (the formula all rings here use) carries that brightness from the geometry of the
 // photographs to the current one, plus a small diffuse term for light scattered many times, without which the
 // unlit B ring would be black where Cassini saw it faintly lit. The photographs are not calibrated, so two scales are
 // chosen here: the sunlit B ring keeps the mean albedo of the fact sheet (0.5), and the two faces agree in the A ring.
 const slab=(t,m0,mu,same)=>same?m0/(m0+mu)*(1-Math.exp(-t*(1/m0+1/mu))):m0/Math.max(1e-3,Math.abs(m0-mu))*Math.abs(Math.exp(-t/m0)-Math.exp(-t/mu));
 const ringLight=(t,m0,mu,same)=>slab(t,m0,mu,same)+(same?.01:.1)*m0*(1-Math.exp(-10*t));
 // Sine of the Sun's and Cassini's height over the ring plane: Sun from astro.js and the IAU pole on 26 Nov 2008 (3.98
 // deg) and 9 May 2007 (12.55 deg); Cassini 10 and 39 deg from the two captions.
 const SCAN={lit:[Math.sin(3.98*D),Math.sin(10*D)],unlit:[Math.sin(12.55*D),Math.sin(39*D)]};
 const ringOut=[0,0,0,0,0];let ringCache=null;
 function ringProfile(){
  if(ringCache)return ringCache;
  const bytes=s=>Uint8Array.from(atob(s),q=>q.charCodeAt(0)),raw=bytes(PROFILE.tau),n=raw.length>>1,tau=new Float32Array(n);
  for(let i=0;i<n;i++)tau[i]=(raw[2*i]|raw[2*i+1]<<8)/5000;
  const P={r0:PROFILE.r0,step:PROFILE.step,n,tau,r1:PROFILE.r0+n*PROFILE.step},per=PROFILE.scanStep/PROFILE.step,at=km=>Math.floor((km-P.r0)/P.step);
  // Brightness per unit of model at the photograph's own geometry, both smoothed over the same width: wider than the
  // sunlit photograph's radius error where the optical depth changes, narrow in the opaque B ring where it cannot matter.
  const factor=(scan,geo,same,width)=>{
   const q=bytes(scan),sums=[0,1,2,3].map(()=>new Float64Array(n+1)),k=new Float32Array(3*n);
   for(let i=0;i<n;i++){
    const j=3*Math.min(q.length/3-1,Math.floor(i/per));
    for(let c=0;c<3;c++)sums[c][i+1]=sums[c][i]+q[j+c];
    sums[3][i+1]=sums[3][i]+ringLight(tau[i],...geo,same)
   }
   for(let i=0;i<n;i++){
    const km=P.r0+i*P.step,h=Math.round((km>92500&&km<117000?20:width)/P.step),a=Math.max(0,i-h),b=Math.min(n,i+h+1),m=sums[3][b]-sums[3][a];
    for(let c=0;c<3;c++)k[3*i+c]=(sums[c][b]-sums[c][a])/Math.max(m,1e-4*(b-a))
   }
   return k
  };
  const mean=(k,a,b)=>{const s=[0,0,0];for(let i=at(a);i<at(b);i++)for(let c=0;c<3;c++)s[c]+=k[3*i+c]/(at(b)-at(a));return s};
  const scale=(k,f)=>{for(let i=0;i<k.length;i++)k[i]*=f;return k};
  P.lit=factor(PROFILE.lit,SCAN.lit,true,240);P.unlit=factor(PROFILE.unlit,SCAN.unlit,false,40);
  scale(P.lit,.5/mean(P.lit,100000,116000)[0]);
  const A=mean(P.lit,124000,133000),U=mean(P.unlit,124000,133000);scale(P.unlit,(A[0]+A[1]+A[2])/(U[0]+U[1]+U[2]));
  // Where almost nothing is there the ratio means nothing: cap it. The F ring wanders by hundreds of km between the
  // three observations, so its brightness is the A ring's mean.
  const cap=2*Math.max(...mean(P.lit,100000,116000));
  for(const [k,m] of [[P.lit,A],[P.unlit,mean(P.unlit,124000,133000)]])for(let i=0;i<n;i++){
   if(i>at(136900))for(let c=0;c<3;c++)k[3*i+c]=m[c];
   const top=Math.max(k[3*i],k[3*i+1],k[3*i+2]);if(tau[i]<.05&&top>cap)for(let c=0;c<3;c++)k[3*i+c]*=cap/top
  }
  return ringCache=P
 }
 // Running sums over radius for one geometry, so a pixel's footprint is averaged exactly: opacity to the viewer, red,
 // green and blue light, and the shadow cast along the sunlight. A narrow gap dims a coarse pixel, never drops out.
 function ringTable(P,m0,mu,same){
  const {n,tau}=P,k=same?P.lit:P.unlit,T=new Float64Array(5*(n+1));
  for(let i=0;i<n;i++){
   const t=tau[i],l=ringLight(t,m0,mu,same),o=5*i;
   T[o+5]=T[o]+1-Math.exp(-t/mu);
   for(let c=0;c<3;c++)T[o+6+c]=T[o+1+c]+l*k[3*i+c];
   T[o+9]=T[o+4]+1-Math.exp(-t/Math.max(m0,.02))
  }
  return {T,P}
 }
 function ringMean({T,P},km,half,out){
  const h=Math.max(.5,half/P.step),x=(km-P.r0)/P.step,a=clamp(x-h,0,P.n),b=clamp(x+h,0,P.n);
  if(b<=a){out.fill(0);return 0}
  const i=Math.min(P.n-1,Math.floor(a)),j=Math.min(P.n-1,Math.floor(b)),f=a-i,g=b-j,o=5*i,q=5*j;
  for(let c=0;c<5;c++)out[c]=((T[q+c]+(T[q+c+5]-T[q+c])*g)-(T[o+c]+(T[o+c+5]-T[o+c])*f))/(2*h);
  return 1
 }
 // ---- Ring profile: normal optical depth, albedo and colour at a radius (in units of the planet's equatorial radius)
 function ringAt(id,rho,eqKm,drho,out){
  const R=RINGS[id];if(!R||!R.zones.length)return 0;
  const km=rho*eqKm,dkm=drho*eqKm;
  if(R.measured){
   const P=ringProfile();if(km<P.r0||km>=P.r1)return 0;
   ringMean(P.normal??=ringTable(P,1,1,true),km,dkm/2,ringOut);
   const j=Math.min(P.n-1,Math.floor((km-P.r0)/P.step)),k=P.lit,m=Math.max(k[3*j],k[3*j+1],k[3*j+2],1e-6);
   out[0]=-Math.log(Math.max(1e-9,1-ringOut[0]));out[1]=m;out[2]=[k[3*j]/m,k[3*j+1]/m,k[3*j+2]/m];return 1
  }
  for(const [r0,r1,t0,t1,alb,rgb,width] of R.zones){
   if(r0===r1){ // narrow ring: coverage of the pixel footprint
    const wk=width||300;if(Math.abs(km-r0)>Math.max(wk,dkm))continue;
    const cov=Math.min(1,wk/Math.max(dkm,1e-9));out[0]=t1*cov;out[1]=alb*(R.boost||1);out[2]=rgb;return 1
   }
   if(km<r0||km>=r1)continue;
   const f=(km-r0)/(r1-r0);
   // Illustrative radial structure inside the sheet's optical-depth range.
   const ripple=.5+.5*Math.sin(km/310+Math.sin(km/1700)*3)*Math.cos(km/97),wave=noise3(km/420,0,0,id.length*7)*.5+.5;
   let tauN=t0+(t1-t0)*clamp(.15+.55*wave+.3*ripple*(f>.35&&r0===91975?1:.5));
   for(const [g] of R.gaps||[])if(Math.abs(km-g)<Math.max(160,dkm*.5))tauN*=Math.min(1,Math.abs(km-g)/Math.max(160,dkm*.5))*.1;
   out[0]=tauN;out[1]=alb*(.8+.4*wave);out[2]=rgb;return 1
  }
  return 0
 }
 // ---- Per-pixel renderer: orthographic ray cast of an oblate spheroid (+ rings) in the body's IAU frame --------
 const zone=[0,0,0],texOut=[0,0,0,0];
 function draw(c,p,x,y,r,view,days,opts={}){
  if(p.small)return SmallBodies.draw(c,p,x,y,r,view,days);
  if(!(r>0))return;
  const id=p.id,b=BODY[id]||MOON[id],ring=RINGS[id]?.zones.length?RINGS[id]:null;
  const ringOuter=ring?Math.max(...ring.zones.map(z=>z[1]+(z[6]||0)))/b.eq:1,atmo=b.atmo?1+b.atmo[3]*3:1;
  const ext=Math.max(ringOuter*1.02,atmo*1.04);
  const pos=helio(MOON[id]?MOON[id].parent:id,days),L=opts.front?camera(view).V:unit(pos.map(v=>-v));
  if(r<1.6){
   const t=texture(id,false),m=t.data;let s=t.mean?t.mean.slice():[0,0,0];if(!t.mean)for(let k=0;k<3;k++)s[k]=m[4*(t.h>>1)*t.w+k]||.6;
   const cam=camera(view),phase=(1+dot(L,cam.V))/2;
   c.fillStyle='rgb('+s.map(v=>Math.round(255*clamp(v*(.35+.65*phase)))).join(',')+')';c.beginPath();c.arc(x,y,Math.max(MOON[id]?1.3:.8,r),0,tau);c.fill();return
  }
  const dpr=Math.min(2,c.getTransform?.().a||1),cap=typeof SolGL!=='undefined'&&SolGL.own(id)&&maps.get(id)?.layers.color?(opts.moving?220:560):opts.moving?300:680;
  const S=Math.max(8,Math.min(cap,Math.ceil(2*r*ext*dpr))),Rpx=S/(2*ext);
  if(opts.load!==false)want(id,2*r);   // Space and films choose the sizes themselves (sol-space.js)
  const cam=camera(view),F=frame(id,days),E2=cross(F.N,F.M),toB=v=>[dot(v,F.M),dot(v,E2),dot(v,F.N)];
  const hi=Rpx>40,tx=texture(id,hi);
  if(tx.gpu){
   const box=opts.box||onCanvas(c);
   const t0=performance.now(),size=GL().draw(c,{id,body:b,x,y,r,dpr,box,moving:!!opts.moving,detail:opts.detail,days:days2000(days),lights:opts.lights??lights,centric:tx.centric,R:toB(cam.R),D:toB(cam.Dn),V:toB(cam.V),L:toB(L)});
   if(size){const cv={gpu:true,...size,key:'',ms:performance.now()-t0};canvases.set(id,cv);return cv}
   drop(id);return draw(c,p,x,y,r,view,days,opts)
  }
  const night=(opts.lights??lights)&&!!tx.layers?.night,own=tx.source==='map'&&GL()?.own(id);
  const key=[id,S,cam.R,cam.Dn,F.M,L].flat().map(v=>typeof v==='number'?v.toFixed(5):v).join()+tx.source+tx.w+(own?[night,days2000(days).toFixed(3),...Object.keys(tx.layers)].join():'');
  let cv=canvases.get(id);
  if(!cv||cv.gpu||cv.key!==key){
   if(!cv||cv.gpu){cv=document.createElement('canvas');canvases.set(id,cv)}
   if(cv.width!==S){cv.width=cv.height=S}
   const t0=performance.now();
   if(own)GL().paint(cv,{id,body:b,R:toB(cam.R),D:toB(cam.Dn),V:toB(cam.V),L:toB(L),S,ext,days:days2000(days),lights:night},tx.layers);
   else render(cv,id,b,ring,toB(cam.R),toB(cam.Dn),toB(cam.V),toB(L),S,Rpx,ext,tx);
   cv.key=key;cv.ms=performance.now()-t0
  }
  c.drawImage(cv,x-r*ext,y-r*ext,2*r*ext,2*r*ext);
  return cv
 }
 function render(cv,id,b,ring,R,Dn,V,L,S,Rpx,ext,t){
  const g=cv.getContext('2d'),img=g.createImageData(S,S),o=img.data;
  const bb=b.polar/b.eq,ib=1/bb,ib2=ib*ib,kind=b.kind,atmo=kind==='titan'&&t.source==='map'?null:b.atmo;
  const gas=['jupiter','saturn','uranus','neptune'].includes(kind),airless=['rock','moon','pluto','io','europa','ganymede','callisto','mimas','enceladus','tethys','dione','rhea','iapetus'].includes(kind)||kind==='titan'&&t.source==='map';
  const Hh=unit([L[0]+V[0],L[1]+V[1],L[2]+V[2]]);
  const vz=V[2],Lz=L[2],avz=Math.max(Math.abs(vz),.02),aLz=Math.abs(Lz);
  const drho=1/(Rpx*avz);
  // Ring segment illumination (single scattering in a thin slab; lit face when Sun and viewer share a side).
  const sameSide=Lz*vz>0,rings=ring?.measured?ringTable(ringProfile(),Math.max(aLz,.005),avz,sameSide):null;
  // How far one pixel reaches along the ring radius: 1/Rpx across the line of sight, more where the plane is foreshortened.
  const vh=Math.hypot(V[0],V[1])||1,spread=1/(avz*avz)-1;
  for(let j=0;j<S;j++){
   const sy=(j+.5-S/2)/Rpx;
   for(let i=0;i<S;i++){
    const sx=(i+.5-S/2)/Rpx,q=4*(j*S+i);
    const ox=sx*R[0]+sy*Dn[0],oy=sx*R[1]+sy*Dn[1],oz=sx*R[2]+sy*Dn[2];
    // Ray o + s V (larger s = nearer the viewer), spheroid x^2+y^2+(z/bb)^2=1.
    const Ax=V[0],Ay=V[1],Az=V[2]*ib,Px=ox,Py=oy,Pz=oz*ib;
    const a2=Ax*Ax+Ay*Ay+Az*Az,b2=Px*Ax+Py*Ay+Pz*Az,c2=Px*Px+Py*Py+Pz*Pz-1,disc=b2*b2-a2*c2;
    let sp=-Infinity,cr=0,cg=0,cb=0,ca=0;
    if(disc>=0){
     sp=(-b2+Math.sqrt(disc))/a2;
     const hx=ox+sp*V[0],hy=oy+sp*V[1],hz=oz+sp*V[2];
     let nx=hx,ny=hy,nz=hz*ib2;const nl=Math.hypot(nx,ny,nz);nx/=nl;ny/=nl;nz/=nl;
     const mu0=nx*L[0]+ny*L[1]+nz*L[2],mu=Math.max(1e-4,nx*V[0]+ny*V[1]+nz*V[2]);
     const lon=Math.atan2(hy,hx),lat=Math.asin(clamp(t.centric?hz/Math.hypot(hx,hy,hz):nz,-1,1));
     const u=(lon+Math.PI)/tau,v=.5-lat/Math.PI;
     sample(t,u,v,texOut);let sr=texOut[0],sg=texOut[1],sbb=texOut[2],water=texOut[3];
     let shade;
     if(airless)shade=mu0>0?2*mu0/(mu0+mu)*(b.rad?.7:.9):0;   // Saturn's bright moons: one common factor, so their albedo ratios hold without clipping
     else if(gas)shade=mu0>0?Math.pow(mu0,.92)*Math.pow(mu,-.08):0;
     else shade=Math.max(0,mu0);
     if(atmo&&!gas)shade=.92*Math.max(0,mu0)+.08*smooth(-.1,.15,mu0);
     // Ring shadow on the planet.
     if(ring&&mu0>0&&Math.abs(Lz)>1e-4){const tt=-hz/Lz;if(tt>0){const rx=hx+tt*L[0],ry=hy+tt*L[1];if(rings){if(ringMean(rings,Math.hypot(rx,ry)*b.eq,.5*b.eq/(Rpx*Math.max(aLz,.05)),ringOut))shade*=1-ringOut[4]}else if(ringAt(id,Math.hypot(rx,ry),b.eq,drho,zone))shade*=Math.exp(-zone[0]/Math.max(aLz,.02))}}
     let cloud=0;
     if(t.clouds)cloud=t.clouds[(Math.floor(v*t.h)%t.h)*t.w+Math.floor(u*t.w)%t.w];
     if(t.source==='map')water=0;   // the fourth channel of a map is its alpha, not water
     sr=mix(sr,.96,cloud);sg=mix(sg,.97,cloud);sbb=mix(sbb,.99,cloud);
     cr=sr*shade;cg=sg*shade;cb=sbb*shade;
     if(water>0&&mu0>0){const ndh=Math.max(0,nx*Hh[0]+ny*Hh[1]+nz*Hh[2]),gl=water*(1-cloud)*(.32*Math.pow(ndh,400)+.06*Math.pow(ndh,40))*smooth(0,.1,mu0);cr+=gl;cg+=gl*.95;cb+=gl*.85}
     if(atmo){const lim=Math.pow(1-mu,3)*smooth(-.15,.3,mu0)*.9;cr+=atmo[0]*lim;cg+=atmo[1]*lim;cb+=atmo[2]*lim}
     ca=1
    }else if(atmo){
     // Limb haze outside the solid disk.
     // Height above the oblate limb: the ray's closest approach in the frame where the spheroid is a unit sphere.
     const rho=Math.hypot(sx,sy),hgt=Math.sqrt(Math.max(1,c2+1-b2*b2/a2))-1;
     if(hgt<atmo[3]*3){const nx=ox/rho,ny=oy/rho,nz=oz/rho,mu0=nx*L[0]+ny*L[1]+nz*L[2],k=Math.exp(-hgt/atmo[3])*smooth(-.25,.35,mu0)*.85;cr=atmo[0]*k;cg=atmo[1]*k;cb=atmo[2]*k;ca=Math.min(1,k)}
    }
    // Rings: plane z=0 of the body frame.
    if(ring&&Math.abs(vz)>1e-5){
     const sr=-oz/vz;
     if(sr>sp){
      const rx=ox+sr*V[0],ry=oy+sr*V[1],rho=Math.hypot(rx,ry);
      const along=(rx*V[0]+ry*V[1])/(rho*vh);
      if(rings?ringMean(rings,rho*b.eq,.5*b.eq/Rpx*Math.sqrt(1+spread*along*along),ringOut)&&ringOut[0]>1e-5:ringAt(id,rho,b.eq,drho,zone)){
       const tauN=zone[0],alb=zone[1],rgb=zone[2],mu=avz,m0=Math.max(aLz,.005);
       let IF=rings?1:alb*slab(tauN,m0,mu,sameSide);
       // Planet shadow on the rings.
       const Qx=rx,Qy=ry,Qz=0,qa=L[0]*L[0]+L[1]*L[1]+L[2]*L[2]*ib2,qb=Qx*L[0]+Qy*L[1],qc=Qx*Qx+Qy*Qy-1,qd=qb*qb-qa*qc;
       if(qd>0&&qb<0)IF*=.03;
       const alpha=rings?ringOut[0]:1-Math.exp(-tauN/mu),k=IF*4.2;
       const lr=k*(rings?ringOut[1]:rgb[0]),lg=k*(rings?ringOut[2]:rgb[1]),lb=k*(rings?ringOut[3]:rgb[2]);
       cr=cr*(1-alpha)+lr;cg=cg*(1-alpha)+lg;cb=cb*(1-alpha)+lb;ca=Math.max(ca,Math.min(1,alpha+(rings?Math.max(lr,lg,lb):k)))
      }
     }
    }
    if(ca>0){o[q]=255*Math.sqrt(clamp(cr))**1.25;o[q+1]=255*Math.sqrt(clamp(cg))**1.25;o[q+2]=255*Math.sqrt(clamp(cb))**1.25;o[q+3]=255*clamp(ca)}
   }
  }
  g.putImageData(img,0,0)
 }
 // ---- Card facts for a body: every value labelled with its kind and source ----------------------------------
 const nice=(x,d=4)=>Number(x.toPrecision(d)).toLocaleString('en-US',{maximumSignificantDigits:d});
 function facts(p,days){
  if(p.small)return SmallBodies.facts(p,days);
  if(p.star){
   const F=frame('sun',days),s=subEarth(days),q=SUNSPOTS;
   return [['Radius','695,700 km · 1 R☉'],['Effective temperature','5772 K'],['Spectral type','G2 V'],['Sidereal rotation','609.12 h at 16° latitude'],
    ['Spin pole (IAU 2015)','RA '+F.ra.toFixed(2)+'°, Dec '+F.dec.toFixed(2)+'°'],['Tilt to the ecliptic',SUN.obl+'° (fact sheet) · '+sunTilt().toFixed(2)+'° from IAU pole'],
    ['Drawn rotation',SUN.pole[5].toFixed(4)+'°/day (Carrington, IAU 2015)'],['Disk centre from Earth','L₀ '+s.L0.toFixed(1)+'°, B₀ '+(s.B0<0?'−':'+')+Math.abs(s.B0).toFixed(1)+'° (derived)'],
    ['Sunspot number, '+q.month,q.value.toFixed(1)+' ± '+q.sd+' monthly mean'+(q.provisional?', provisional':'')],['Spots drawn','Illustrative, not scaled to that number']]
  }
  const b=BODY[p.id]||MOON[p.id],F=frame(p.id,days),rows=[];
  if(b.rad&&b.rad[0]!==b.rad[2])rows.push(['Radii',b.rad.join(' × ')+' km']);
  else rows.push([b.rad?'Radius':'Equatorial radius',nice(b.eq,6)+' km · '+nice(b.eq/EARTH_KM,3)+' R⊕']);
  if(b.polar!==b.eq&&!b.rad)rows.push(['Polar radius',nice(b.polar,6)+' km (oblate)']);
  if(b.mass)rows.push(['Mass',nice(b.mass)+' × 10²⁴ kg · '+nice(b.mass/EARTH_KG,3)+' M⊕']);
  if(b.m20)rows.push(['Mass',b.m20.toLocaleString('en-US')+' × 10²⁰ kg']);
  if(b.mass21)rows.push(['Mass',b.mass21+' × 10²¹ kg']);
  if(b.alb)rows.push(['Visual geometric albedo',b.alb+(p.id==='iapetus'?' (dark / bright side)':'')]);
  if(b.rot){const iau=360/Math.abs(b.pole[5])*24;rows.push(['Sidereal rotation',nice(Math.abs(b.rot),6)+' h'+(b.rot<0?' · retrograde':'')+(Math.abs(iau-Math.abs(b.rot))/Math.abs(b.rot)>2e-3?' (IAU 2015 rate: '+iau.toFixed(3)+' h)':'')])}
  if(b.obl!=null)rows.push(['Axial tilt',b.obl+'° (fact sheet) · '+obliquity(p.id,days).toFixed(1)+'° from IAU pole']);
  rows.push(['Spin pole (IAU 2015)','RA '+F.ra.toFixed(2)+'°, Dec '+F.dec.toFixed(2)+'°']);
  if(MOON[p.id])rows.push(['Orbits',BODY[b.parent].name]);
  if(b.el)rows.push(['Orbital period',b.el[3]+' days'],['Semimajor axis',b.el[0].toLocaleString('en-US')+' km'],['Eccentricity',String(b.el[1])],['Inclination',b.plane?(b.el[2]?nice(b.el[2],4)+'° to Neptune\u2019s invariable plane':'0° to '+b.plane):b.el[2]+'° to its Laplace plane'],
   ['Position','Mean-element approximation, within '+b.err+'° of JPL Horizons (1980–2060)']);
  else if(!MOON[p.id]){
   const h=helio(p.id,days);
   rows.push(['Orbital period',nice(b.period,5)+' days'],['Semimajor axis',nice(b.dist*1e6/AU,4)+' AU'],['Eccentricity',String(b.e)],['Inclination',b.i+'° to the ecliptic'],
    ['Distance now',Math.hypot(...h).toFixed(3)+' AU (ephemeris)'],['Mean temperature',b.tc+' °C'],['Moons',String(b.moons)+(b.rings?' · ring system':'')])
  }
  if(p.id==='moon'){
   const q=facing('moon','earth',days);
rows.push(['Disk centre from Earth',Math.abs(q.lon).toFixed(1)+'° '+(q.lon<0?'W':'E')+', '+Math.abs(q.lat).toFixed(1)+'° '+(q.lat<0?'S':'N')+' (libration) · '+(100*lit('moon','earth',days)).toFixed(0)+'% lit'])
  }
  const s=surface(p.id);
  if(s.kind==='map')layerRows(p.id).forEach(([k,v],i)=>rows.push([i?'':'Map credit',k+': '+v]));
  for(const cr of s.rings)rows.push(['Ring credit',cr]);
  if(s.kind!=='map'){
   if(s.missing)rows.push(['Surface',s.missing==='failed'?'Map unavailable (failed to load): procedural illustration':'Map not loaded (memory limit): procedural illustration']);
   else rows.push(['Surface',p.id==='venus'?'Cloud deck: procedural illustration':'Procedural illustration']);
  }
  return rows
 }
 // One row per map layer in use: what it is, whose, its date and its licence.
 const LAYER={color:'Surface map',cloudday:'Clouds',water:'Water mask',relief:'Relief',night:'City lights'};
 function layerRows(id){
  const m=maps.get(id),got=Object.keys(LAYER).filter(l=>m?.layers?.[l]&&(l!=='night'||lights));
  return got.map(l=>{
   const file=stored(id,l),q=SolMaps.info?.(id,file),credit=SolMaps.credit?.(id,file)||'';
   return [file==='infrared'?'Infrared map (938 nm)':LAYER[l],credit.replace(/^[^:]*: /,'')+(l==='cloudday'?' · derived, one real day (22 Sep 2026), not today':l==='relief'?' · derived slopes, true scale':q?.date?' · '+q.date:'')+' · '+(/^public domain/i.test(q?.licence||'')?'public domain':q?.licence||'')]
  })
 }
 function sources(p){
  if(p.small)return SmallBodies.sources(p);
  const b=p.star?SUN:BODY[p.id]||MOON[p.id];
  if(p.star||b.el){
   const list=[{label:p.star?'NASA Sun Fact Sheet':b.sheet||'NASA Saturnian Satellite Fact Sheet',url:FACT+b.page},{label:'IAU WGCCRE 2015 rotation elements',url:IAU}];
   if(p.star)list.push({label:'Sunspot number: WDC-SILSO, Royal Observatory of Belgium, Brussels',url:SUNSPOTS.url});
   else list.push({label:'Mean elements: JPL SSD ('+(b.eph||'SAT441')+')',url:EL},{label:(b.eph?'Orbit':'Phases')+' fitted to JPL Horizons',url:'https://ssd.jpl.nasa.gov/horizons/'});
   if(p.id==='titan')list.push({label:'Haze scale height: Doose et al. 2016',url:HAZE});
   if(CRATER[p.id])list.push({label:'Crater place and size: IAU/USGS Gazetteer',url:'https://planetarynames.wr.usgs.gov/Feature/'+(p.id==='mimas'?2478:4406)});
   return list
  }
  const list=[...(p.id==='saturn'?[...(RINGS.saturn.sources||[]),...(surface('saturn').kind==='map'?[{label:'Cloud map: Cassini ISS, Trammell et al. 2023 (PDS)',url:'https://doi.org/10.17189/rkkb-6y30'}]:[])]:[]),{label:'NASA Planetary Fact Sheet',url:FACT+b.page},{label:'IAU WGCCRE 2015 rotation elements',url:IAU},{label:'Positions: Astronomy Engine (astro.js)',url:'https://github.com/cosinekitty/astronomy'}];
  if(surface(p.id).kind==='map'&&GL()?.own(p.id))for(const [l,name] of Object.entries(LAYER)){
   const url=maps.get(p.id)?.layers?.[l]&&(l!=='night'||lights)?SolMaps.info?.(p.id,l)?.url:null;if(url)list.push({label:name+' source',url})
  }
  if(p.id==='earth'&&surface('earth').kind==='map')list.push({label:'Atmosphere: Bruneton & Neyret 2008',url:'https://doi.org/10.1111/j.1467-8659.2008.01245.x'},{label:'Sun glint: Cox & Munk 1954',url:'https://doi.org/10.1364/JOSA.44.000838'});
  return list
 }
 // Pluto, Uranus and Neptune: what the map is, its date, and how much of the globe it never saw (from the manifest note).
 const DATED={pluto:'spacecraft map from New Horizons in July 2015, enhanced colour',uranus:'Hubble telescope map of the cloud tops on 19 Oct 2026, not today\u2019s',
  neptune:'Hubble telescope map of the cloud tops on 31 Aug 2026, not today\u2019s'};
 const gap=id=>{const n=(typeof SolMaps!=='undefined'&&SolMaps.info?.(id,'color')?.note||'').match(/([\d.]+) % of the globe was never imaged/);return n?'; '+n[1]+' % was never imaged and is a flat darker tone':''};
 function caption(p){
  if(p.small)return SmallBodies.caption(p);
  if(p.star)return 'Measured: radius, temperature, spin pole and Carrington rotation for this date (IAU 2015), so the 7.25° tilt to the ecliptic shows. Illustrative: granulation, loops and every spot; their number and places are not today\u2019s, and the sunspot number above does not set them. The surface turns as one solid body; the real Sun\u2019s equator turns faster than its poles.';
  const b=BODY[p.id]||MOON[p.id],s=surface(p.id),ring=RINGS[p.id]?.note;
  if(b.el)return 'Measured: radii, albedo, period and spin pole. Position: mean-element approximation ('+(b.eph?'circular orbit fitted to JPL Horizons':'JPL elements, phases fitted to JPL Horizons')+'), not an ephemeris. '+
   (s.kind==='map'?(p.id==='titan'?'Surface: INFRARED map (938 nm, Cassini), which sees through the haze to the ground; not what an eye would see. ':
     p.id==='charon'?'Surface: spacecraft map, monochrome, from New Horizons in July 2015'+gap(p.id)+'. ':
     p.id==='triton'?'Surface: spacecraft map from Voyager 2 in August 1989, colour enhanced'+gap(p.id)+'. ':
     'Surface: spacecraft map (Cassini), enhanced colour from infrared, green and ultraviolet images: stronger than an eye would see. '):
    s.missing?'Map '+(s.missing==='failed'?'unavailable (failed to load)':'not loaded (memory limit)')+'; the surface shown is a procedural illustration. ':
    p.id==='titan'?'Titan\u2019s orange haze hides the ground: the disk is an illustration of that haze with no surface map, and the glow at the limb fades with the measured 45 km aerosol scale height. An infrared map of the ground is a separate view. ':
    p.id==='iapetus'?'Surface: procedural illustration; the dark leading side and bright trailing side use the measured albedos, the border between them is drawn. ':
    'Surface: procedural illustration at the measured albedo'+(p.id==='mimas'?', with the crater Herschel at its measured place and size':p.id==='tethys'?', with the crater Odysseus at its measured place and size':'')+'. ')+'Lighting follows the real Sun direction'+(SATURNIAN(p.id)?'; eclipses by Saturn are not drawn.':'; eclipses are not drawn.');
  return 'Measured: position for this date (astro.js ephemeris), radius, oblateness and spin pole (IAU 2015). '+
   (s.kind==='map'&&DATED[p.id]?'Surface: '+DATED[p.id]+gap(p.id)+'. ':s.kind==='map'?'Surface: spacecraft map'+(p.id==='venus'?' from Magellan radar, the ground below the clouds, not visible light. ':p.id==='mercury'?', colour enhanced. ':p.id==='saturn'?', the clouds of 11 August 2011, not today\u2019s; no data near the poles, along the equator and from 2° to 18° south, where smooth tone fills in. ':p.id==='earth'?' (July 2004), with true-scale relief. Clouds are one real day, 22 September 2026, on their own layer 10 km up; they are not today\u2019s weather and their slow drift is illustrative. Modelled: the air (single scattering, assumed haze) and the Sun\u2019s glint, which appears on water only. The night side is dark; '+(lights?'city lights (DMSP composite) are switched on and brightened. ':'city lights are off. '):p.id==='moon'?' (LRO), lit by the real Sun over slopes measured by laser altimeter, not exaggerated. Shadows cast by one feature on another, and earthshine, are not drawn. ':'. '):
    p.id==='venus'?'Surface: the cloud deck is a procedural illustration'+(typeof SolMaps!=='undefined'&&SolMaps.has?.('venus')?'; the radar surface is available below. ':'. '):s.missing==='failed'?'Map unavailable (failed to load); the surface shown is a procedural illustration. ':s.missing==='memory'?'Map not loaded (memory limit); the surface shown is a procedural illustration. ':'Surface: procedural illustration, no spacecraft map for this body. ')+
   (ring?ring+'. ':'')+(b.kind==='jupiter'||b.kind==='saturn'?'Clouds turn at the IAU System III rate. ':'')+'Lighting follows the real Sun direction.'
 }
 const dateLabel=days=>time(days).toISOString().slice(0,16).replace('T',' ')+' UTC';
 return {model,host,match,position,helio,frame,camera,from,facing,lit,want,ready,drop,obliquity,sunView,subEarth,sunTilt,meanElements,path,overlay,draw,facts,sources,caption,dateLabel,surface,ringAt,
  BODY,MOON,SUN,SUNSPOTS,RINGS,COMPARE,AU,FACT,IAU,PCK,
  get radar(){return radar},set radar(v){radar=!!v;canvases.clear()},
  get infrared(){return infrared},set infrared(v){infrared=!!v;canvases.clear()},
  get lights(){return lights},set lights(v){lights=!!v;if(lights)nightOn=true},
  needLights(){nightOn=true},
  get epoch(){return epoch},set epoch(v){if(Number.isFinite(v)&&v!==epoch){epoch=v;paths.clear()}},
  set onMap(f){onMap=f},release(){drop();if(typeof SolMaps!=='undefined')SolMaps.release?.()},
  canvas:id=>canvases.get(id),procedural}
})();
