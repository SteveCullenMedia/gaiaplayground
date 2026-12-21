// Reading notes keyed to the archive's exact planet names. These explain
// observations at particular wavelengths. They never supply model parameters,
// change an escape classification, or alter the transit light curve.
const Evidence=(()=>{
 const paper=id=>'https://arxiv.org/abs/'+id;
 const stories={
  'WASP-121 b':{
   title:'Two rivers of helium',
   observation:'Webb followed a full orbit and detected helium absorbing infrared light for nearly 60% of it.',
   interpretation:'Shifts in the helium signal suggest two flows. Gas ahead of the planet moves toward the star, while gas behind it moves away.',
   art:'The ribbons illustrate those flows. Their color and width do not measure how much gas escapes.',
   source:paper('2510.09809'),credit:'Allart et al. (2025)',
   short:'Webb traced helium through nearly 60% of an orbit'
  },
  'K2-22 b':{
   title:'Dust that races ahead',
   observation:'About every nine hours, the star dimmed by a different amount. K2 also saw a slight brightening just after transit and a weaker hint before it.',
   interpretation:'Dust can scatter starlight toward us. The timing of the brightening suggests a prominent dust trail ahead of the planet and a second one behind.',
   art:'The two plumes show one explanation. The observations leave the size of the solid planet uncertain.',
   source:paper('1504.04379'),credit:'Sanchis-Ojeda et al. (2015)',
   short:'Scattered starlight hints at dust ahead of the planet'
  },
  '55 Cnc e':{
   title:'A possible atmosphere over magma',
   observation:'Webb measured the infrared light that disappeared when this rocky planet slipped behind its star. The dayside was cooler than a bare rock model predicted.',
   interpretation:'An atmosphere could carry heat to the nightside. The spectrum suggests carbon dioxide or carbon monoxide, possibly released by molten rock.',
   art:'The glowing terrain imagines a possible surface. Webb measured the combined light from the dayside.',
   source:'https://science.nasa.gov/missions/webb/nasas-webb-hints-at-possible-atmosphere-surrounding-rocky-exoplanet/',
   credit:'NASA Webb (2024)',
   short:'Webb found hints of an atmosphere above a possible magma ocean'
  },
  'HD 80606 b':{
   title:'A heat wave in six hours',
   observation:'Near closest approach, Spitzer saw the planet brighten at 8 microns. In six hours its brightness temperature rose from about 800 to 1,500 K.',
   interpretation:'Its stretched orbit brings it briefly into intense starlight. Brightness temperature describes the heat inferred from light at one wavelength.',
   art:'The colors suggest warming. Spitzer measured the light of the planet as a whole.',
   source:'https://pubmed.ncbi.nlm.nih.gov/19177124/',credit:'Laughlin et al. (2009)',
   short:'Spitzer saw a six-hour surge in infrared light'
  },
  'WASP-76 b':{
   title:'Magnesium high above the planet',
   observation:'Astronomers measured extra absorption in two ultraviolet lines of ionized magnesium during a Hubble transit.',
   interpretation:'The signal suggests gas extends beyond the region the planet can hold by gravity. Atmospheric escape could explain it.',
   art:'The plume is hypothetical. The spectrum alone cannot tell us its shape or direction.',
   source:paper('2610.09128'),credit:'Ramos Rosado et al. (2026)',
   short:'Ultraviolet magnesium absorption hints at escaping gas'
  },
  'GJ 436 b':{
   title:'A transit that starts early',
   observation:'Hubble saw ultraviolet light dim about two hours before the visible transit. In part of a hydrogen line, the dip reached 56%, compared with 0.69% in visible light.',
   interpretation:'A cloud of escaping hydrogen extending far beyond the planet can block that much ultraviolet light.',
   art:'The colored tail makes the invisible gas visible. Its head, reach and bend follow the ultraviolet timing, drawn at reduced scale. The ordinary transit model shows the planet crossing the star.',
   source:paper('1506.07541'),credit:'Ehrenreich et al. (2015)',
   short:'Hydrogen dimmed ultraviolet light two hours early'
  },
  'HD 189733 b':{
   title:'A changing hydrogen signal',
   observation:'Hubble saw fast-moving hydrogen absorb ultraviolet light on one visit. An earlier transit showed no such signal.',
   interpretation:'Changes in the stellar wind or radiation could alter how much escaping hydrogen astronomers see.',
   art:'The pulse suggests variability. Its rhythm is artistic, and the TESS light curve measures a different band of light.',
   source:paper('1206.6274'),credit:'Lecavelier des Etangs et al. (2012)',
   short:'Two Hubble visits revealed a changing hydrogen signal'
  },
  'WASP-69 b':{
   title:'A shadow that lingers',
   observation:'Keck detected helium absorbing infrared light more than an hour after the planet had cleared the star.',
   interpretation:'The timing implies a tail at least seven planetary radii long. Wind from the star could sweep the escaping gas backward.',
   art:'The tail is drawn at the measured minimum length of 7.5 planet radii and bent by the orbit. The gas itself is invisible to the eye.',
   source:paper('2312.02381'),credit:'Tyler et al. (2023 preprint)',
   short:'Helium lingered for over an hour after transit'
  },
  'HD 209458 b':{
   title:'Hydrogen slips away',
   observation:'Across three transits, astronomers measured a dip of about 15% in the star’s ultraviolet Lyman-alpha line, a signature of hydrogen.',
   interpretation:'Models place some absorbing hydrogen beyond the region where the planet can hold onto it.',
   art:'The tail illustrates escaping gas. The ultraviolet measurements leave its exact outline uncertain.',
   source:'https://pubmed.ncbi.nlm.nih.gov/12634780/',credit:'Vidal-Madjar et al. (2003)',
   short:'Three transits revealed an extended cloud of hydrogen'
  },
  'WASP-107 b':{
   title:'A fingerprint of helium',
   observation:'During transit, astronomers found a narrow dip in near-infrared light at 1.0833 microns, where excited helium absorbs light.',
   interpretation:'The strength of the dip suggests helium high in an atmosphere that is gradually escaping.',
   art:'The tail follows the helium seen after transit, about 7 planet radii (Spake et al. 2021). Its color is a code for helium.',
   source:paper('1805.01298'),credit:'Spake et al. (2018)',
   short:'A narrow infrared dip revealed helium high above the planet'
  },
  'GJ 3470 b':{
   title:'Hydrogen on the move',
   observation:'In three transits, Hubble saw repeatable absorption on both sides of the star’s ultraviolet hydrogen line.',
   interpretation:'The shorter-wavelength signal fits hydrogen moving toward us as starlight pushes escaping atoms away from the star.',
   art:'The envelope is sized from the depth of the hydrogen absorption. Its outline is illustrative, and its color does not encode velocity.',
   source:paper('1812.05119'),credit:'Bourrier et al. (2018)',
   short:'Three Hubble visits traced hydrogen in motion'
  },
  'AU Mic b':{
   title:'A cloud ahead of a young planet',
   observation:'On its second visit, Hubble detected hydrogen absorbing ultraviolet light 2½ hours before the visible transit. The first visit showed no clear signal.',
   interpretation:'Gas may escape ahead of the planet. Radiation from the young star can strip electrons from hydrogen and make it harder to detect.',
   art:'The cloud is drawn ahead of the planet, where it was seen. Its changes from visit to visit are illustrative in timing.',
   source:paper('2307.15024'),credit:'Rockcliffe et al. (2023)',
   short:'Hubble detected hydrogen before the planet crossed the star'
  },
  'KELT-9 b':{
   title:'A planet that looks larger in red light',
   observation:'At the center of H-alpha, a red hydrogen line, the transit implied a radius about 1.6 times the planet’s usual radius.',
   interpretation:'Hot hydrogen extends far above the planet, close to the limit where gas can escape its gravity.',
   art:'The halo highlights the extended gas. Its thickness and color are chosen for clarity.',
   source:paper('1807.00869'),credit:'Yan & Henning (2018)',
   short:'Hydrogen makes this world look larger at one red wavelength'
  },
  'HAT-P-32 b':{
   title:'Helium on both sides',
   observation:'The Hobby-Eberly Telescope tracked helium absorption before and after the planet crossed the star.',
   interpretation:'The inferred gas trails span more than 53 planetary radii across the sky. Tidal forces could stretch escaping gas along the orbit.',
   art:'The two ribbons compress this vast structure to keep both flows in view.',
   source:paper('2306.03913'),credit:'Zhang et al. (2023)',
   short:'Helium absorption suggests tails spanning over 53 planet radii'
  },
  'WASP-12 b':{
   title:'A giant wrapped in gas',
   observation:'Hubble measured deeper transits at some near-ultraviolet wavelengths, including where ionized magnesium absorbs light.',
   interpretation:'The absorption suggests a cloud so large that some gas can slip beyond the planet’s gravitational hold.',
   art:'The glow is sized from the cloud measured in near-ultraviolet light. A stream toward the star is possible but not drawn, because these data do not trace it.',
   source:paper('1005.3656'),credit:'Fossati et al. (2010)',
   short:'Ultraviolet light revealed a cloud larger than the planet'
  },
  'BD+05 4868 A b':{
   title:'A planet crumbling into two tails',
   observation:'TESS saw transits of changing depth and lopsided shape every 1.27 days around a bright K dwarf.',
   interpretation:'Dust tails both ahead of and behind a small rocky planet best explain the dimming. Modeling the dust drift suggests grains of about 1 to 10 microns.',
   art:'The two amber tails follow that picture. Their lengths and the size of the solid planet are not measured.',
   source:paper('2501.05431'),credit:'Hon et al. (2025)',
   short:'Dust tails lead and trail a disintegrating world'
  },
  'Kepler-1520 b':{
   title:'A glint before the shadow',
   observation:'Kepler recorded a slight brightening just before the star dimmed. The dips varied in depth and had an uneven shape.',
   interpretation:'Dust grains could briefly scatter light toward us before blocking it. A changing trail of dust fits the pattern.',
   art:'The amber particles illustrate a possible trail. Its color and grain sizes are artistic choices.',
   source:paper('1208.2988'),credit:'Brogi et al. (2012)',
   short:'A glint before transit hints at a trail of dust'
  }
 };
 // What the GPU renderer (planet-gl.js, ?gl=1) draws from these results.
 // A second reading note per planet, under visual; the story above stays
 // the one the panels show. Measured numbers live in planet-gl.js.
 const doi=id=>'https://doi.org/'+id,visual={
  'HD 189733 b':{
   title:'A map of day and night',
   observation:'Spitzer watched this planet for over half an orbit at 8 microns. Its brightness peaked before the planet passed behind its star.',
   interpretation:'The hottest point lies about 16° east of the point facing the star, and the night side is only about 240 K cooler than the day side. Winds appear to carry heat around the planet.',
   art:'The glow follows the measured hot spot and temperatures in false colour. The cloud patterns are artwork.',
   source:doi('10.1038/nature05782'),credit:'Knutson et al. (2007)',evidence:'observed',
   short:'Spitzer mapped a hot spot east of noon'
  },
  'WASP-12 b':{
   title:'A planet stretched by its star',
   observation:'Phase curves from CHEOPS, TESS and Spitzer constrain how much the star’s tide stretches the planet, at 3.2 sigma.',
   interpretation:'The measured Love number is h₂ ≈ 1.55. With that value, a first-order tidal model makes the planet about 11% longer toward the star than a sphere of the same volume.',
   art:'The drawn shape uses that value without exaggeration. The transit chart and light curve keep the catalog sphere.',
   source:doi('10.1051/0004-6361/202348502'),credit:'Akinsanmi et al. (2024)',evidence:'observed',
   short:'Phase curves hint that the star stretches this planet'
  },
  '55 Cnc e':{
   title:'The hottest point is not at noon',
   observation:'A Spitzer phase curve at 4.5 microns put the hottest point about 41° east of the point facing the star, with a large day–night contrast.',
   interpretation:'Something moves heat eastward, perhaps an atmosphere or flowing lava. Later Webb data favour an atmosphere.',
   art:'The glowing terrain follows the measured offset. The surface itself is imagined.',
   source:doi('10.1038/nature17169'),credit:'Demory et al. (2016)',evidence:'observed',
   short:'Spitzer found the hottest point east of noon'
  }
 };
 for(const [name,note] of Object.entries(visual))stories[name].visual=Object.freeze(note);
 // Stellar reading notes for the GPU star classes (star-gl.js, ?gl=1, task
 // 020), keyed by host name. Non-enumerable so the planet stories above
 // stay the only entries. Measured numbers live in stellar-class.js.
 const stars={
  'kap And':{title:'A star flattened by its spin',
   observation:'CHARA interferometry shows kappa Andromedae turning at about 85% of the speed that would tear it apart, with its pole about 30° from our line of sight.',
   interpretation:'A Roche model at that rate makes the equator about 17% wider than the pole. The gravity-darkening model of Espinosa Lara & Rieutord gives an equator about 14% cooler than the poles.',
   art:'The drawn outline and colours follow that model at the measured rate and tilt; the surface ripples are artwork. The light curve keeps the catalog sphere.',
   source:doi('10.3847/2041-8205/822/1/L3'),credit:'Jones et al. (2016)',evidence:'observed',short:'Spinning so fast its equator bulges'},
  'KELT-9':{title:'Hot poles, cooler waist',
   observation:'TESS transits of KELT-9 b are lopsided. Fitting them gives an equator 1.089 times the polar radius and a pole tilted 52° from edge-on.',
   interpretation:'The planet crosses from a hot pole toward the cooler equator, so the dip deepens unevenly.',
   art:'Shape and temperatures follow the measured flattening and tilt. The transit chart keeps the published spherical fit.',
   source:doi('10.3847/1538-3881/ab8fa3'),credit:'Ahlers et al. (2020)',evidence:'observed',short:'A lopsided transit reveals a flattened star'},
  'TRAPPIST-1':{title:'A star that flares every day or two',
   observation:'Kepler’s K2 mission caught 42 flares from TRAPPIST-1 in about 68 days.',
   interpretation:'Flares this frequent could keep changing the planets’ atmospheres.',
   art:'Flares appear at that rate, sped up, with energies drawn from the measured distribution. When and where each flare happens is illustrative, as are the spots. Hubble spectra fit about 35% of the surface as hotter than the rest (Wakeford et al. 2019), but other analyses differ, so that map is not drawn.',
   source:doi('10.3847/1538-4357/aa6f05'),credit:'Vida et al. (2017)',evidence:'observed',short:'42 flares in 68 days'},
  'AU Mic':{title:'A young star blotched with spots',
   observation:'Spectra of this 22-million-year-old M dwarf need cool spots near 3000 K covering about 39% of a 4000 K surface. Zeeman-Doppler imaging maps a large-scale field with a 450 G dipole tilted 19° from the spin axis.',
   interpretation:'Spots this widespread change the starlight a transiting planet filters, so they must be modelled before reading the planets’ atmospheres.',
   art:'The drawn spots cover the measured fraction, at the blackbody brightness of 3000 K against 4000 K. Their places and shapes, the glowing loops and the field lines (Magnetic field, off by default) are illustrative; the dipole tilt and strength are measured (Klein et al. 2021).',
   source:doi('10.3847/1538-4357/ad0bed'),credit:'Waalkes et al. (2024)',evidence:'observed',short:'Spots cover about 39% of the star'},
  'Proxima Cen':{title:'A slow star with a tilted magnet',
   observation:'Polarised HARPS spectra reveal a large-scale field of about 200 G, with a 135 G dipole tilted 51° from the spin axis, turning once in about 90 days.',
   interpretation:'Its nearest planet, Proxima b, likely orbits outside the region where the star’s field would control the wind.',
   art:'Field lines (Magnetic field, off by default) use the measured dipole tilt and strength; the rest of the lines and the spots are illustrative.',
   source:doi('10.1093/mnras/staa3396'),credit:'Klein et al. (2021)',evidence:'observed',short:'A 135 G dipole tilted 51°'},
  'eps Eri':{title:'A field that wraps around the star',
   observation:'Near-infrared spectra show 1.9 kG fields covering about 12.5% of the surface. The large-scale field was weak, mostly symmetric about the spin axis and dominated by a ring-like (toroidal) component.',
   interpretation:'Small strong patches and a weak global field coexist, unlike the Sun’s simple dipole at minimum.',
   art:'No dipole tilt is published there, so the field-line model is drawn aligned and labelled illustrative. Spots are the class default.',
   source:doi('10.1051/0004-6361/202040027'),credit:'Petit et al. (2021)',evidence:'observed',short:'Strong small-scale fields, weak global field'},
  'WASP-33':{title:'A pulsating host',
   observation:'The star’s brightness wobbles by about a thousandth of a magnitude, near 21 cycles a day.',
   interpretation:'These are δ Scuti pulsations: sound waves ringing through the star.',
   art:'The surface pattern is illustrative. Its period is the measured one, slowed and brightened to be seen.',
   source:doi('10.1051/0004-6361/201015875'),credit:'Herrero et al. (2011)',evidence:'observed',short:'A star that rings every 69 minutes'}
 };
 Object.values(stars).forEach(Object.freeze);
 Object.defineProperty(stories,'stars',{value:Object.freeze(stars),enumerable:false});
 // Dust disks (disk.js, task 030), keyed by host. One row per drawn feature:
 // observed = measured in a published image, inferred = from unresolved
 // data, illustrative = artistic. Numbers live in disk.js; docs/design/DISKS.md.
 const O='observed',I='illustrative',R='inferred';
 const disks={
  'bet Pic':[
   {effect:'Edge-on disk first imaged in scattered light',credit:'Smith & Terrile (1984)',source:doi('10.1126/science.226.4681.1421'),evidence:O},
   {effect:'Thin cold and thick hot planetesimal populations, RMS inclinations 1.1° and 8.9°',credit:'Matrà et al. (2019)',source:doi('10.3847/1538-3881/ab06c0'),evidence:O},
   {effect:'Secondary disk tilted about 5°, seen 80-150 AU; main disk traced 40-250 AU, about 10-20% redder than the star',credit:'Golimowski et al. (2006)',source:doi('10.1086/503801'),evidence:O},
   {effect:'Belt radii 50-150 AU, shared node with the orbits, brightness and forward scattering',credit:'Illustration · image: Heap et al. (2000)',source:doi('10.1086/309188'),evidence:I}],
  'AU Mic':[
   {effect:'Millimetre belt out to 40 AU',credit:'MacGregor et al. (2013)',source:doi('10.1088/2041-8205/762/2/L21'),evidence:O},
   {effect:'Aspect ratio 0.031 between about 23 and 41 AU',credit:'Daley et al. (2019)',source:doi('10.3847/1538-4357/ab1074'),evidence:O},
   {effect:'Blue near-infrared colour, disk resolved 8-60 AU',credit:'Fitzgerald et al. (2007)',source:doi('10.1086/521344'),evidence:O},
   {effect:'Five south-east features moving outward at 4-12 km/s',credit:'Boccaletti et al. (2018)',source:'https://arxiv.org/abs/1803.05354',evidence:O},
   {effect:'Belt inner edge 8.8 AU, feature heights and replay loop, forward scattering',credit:'Illustration · image: Kalas et al. (2004)',source:doi('10.1126/science.1093420'),evidence:I}],
  'HR 8799':[
   {effect:'Cold belt 145-429 AU at 40° inclination',credit:'Booth et al. (2016)',source:doi('10.1093/mnrasl/slw040'),evidence:O},
   {effect:'Warm inner belt from infrared excess only: dust present, shape unknown, not drawn',credit:'Su et al. (2009)',source:doi('10.1088/0004-637X/705/1/314'),evidence:R},
   {effect:'Millimetre image, no scattered-light colour: grey tint and forward scattering',credit:'Illustration · image: Faramaz et al. (2021)',source:doi('10.3847/1538-3881/abf4e0'),evidence:I}],
  'eps Eri':[
   {effect:'Narrow ring, 11-13 AU wide',credit:'Booth et al. (2017)',source:doi('10.1093/mnras/stx1072'),evidence:O},
   {effect:'Ring radius 69 AU and 34° inclination (not checked against the paper), grey tint, forward scattering',credit:'Illustration · after MacGregor et al. (2015)',source:doi('10.1088/0004-637X/809/1/47'),evidence:I},
   {effect:'Warm inner dust from infrared excess only: shape unknown, not drawn',credit:'Backman et al. (2009)',source:doi('10.1088/0004-637X/690/2/1522'),evidence:R}],
  'PDS 70':[
   {effect:'Transition disk with a wide gap; b imaged inside it',credit:'Keppler et al. (2018)',source:doi('10.1051/0004-6361/201832957'),evidence:O},
   {effect:'Outer dust ring peaking near 74 AU',credit:'Keppler et al. (2019)',source:doi('10.1051/0004-6361/201935034'),evidence:O},
   {effect:'b and c accrete gas (H-alpha); no accretion glow is drawn',credit:'Haffert et al. (2019)',source:doi('10.1038/s41550-019-0780-5'),evidence:O},
   {effect:'Inner disk within 18 AU, ring edges 54-100 AU, 51.7° inclination (not checked), colour, thickness, forward scattering',credit:'Illustration · image: Benisty et al. (2021)',source:doi('10.3847/2041-8213/ac0f83'),evidence:I}],
  'HD 69830':[
   {effect:'Infrared excess: dust present, shape unknown. No ring is drawn',credit:'Beichman et al. (2005)',source:doi('10.1086/430059'),evidence:R}]
 };
 Object.values(disks).forEach(list=>list.forEach(Object.freeze));
 Object.defineProperty(stories,'disks',{value:Object.freeze(disks),enumerable:false});
 Object.values(stories).forEach(Object.freeze);
 return Object.freeze(stories)
})();
