# Visual taxonomy: stars and planets

Task 007, 2026-12-21. The spec the GPU star renderer (task 008) and later art tasks build from. Rules in machine form: `docs/design/taxonomy-rules.json`. Every reference key in brackets resolves in **References** at the end; each identifier there was resolved against arXiv or Crossref on 2026-12-21 and its title matched (see `sessions/007.md`).

## 0. How to read this

**Evidence levels** (one per effect, never per object):

| Level | Meaning | On screen |
|---|---|---|
| **observed** | Measured for *this* object (image, map, spectrum, light curve) and published | Chip "Observed" + citation |
| **inferred** | Follows from catalog parameters through a published model, or measured for the class but not for this object | Chip "Model" + basis string ("from radius and Teff") |
| **illustrative** | Artistic, chosen for visibility or because nothing is known | Chip "Illustration"; listed in "What is art" |

Exaggeration is always disclosed in the same panel that `PlanetPhysics.describe()` and `Evidence` already feed: one sentence per exaggerated effect, of the form *"Pulsation brightness ×300 and slowed 600× for visibility."* Films carry the same text in the end card and the per-shot caption (Studio already has `fx.Text`). Reduced motion: time-varying effects freeze at a representative phase rather than disappear, so the science content survives.

**Invariants** (from CLAUDE.md, restated because every class below depends on them): artistic effects never change transit photometry, catalog radii, positions, orbital timing or measured flux. Shape distortions (oblateness, tidal elongation) are drawn about the catalog radius as the volume-equivalent radius, and never feed `photometry.js`. A temperature or colour cut alone never sets a luminosity class: that needs spectra, gravity or radius [MK73]. Missing data stays missing: a class that cannot be established renders as the neutral default for its temperature, not as a guess.

**Fields.** Today: `hosts7.json` host `{name, d, p, temp, gi, v, rv, id}`; `planets.json` planet `{a, period, r, mass, via, e, i, temp, flux, rs, ms, ts, discovery, method, estimated}` (`rs`, `ms`, `ts` are the host's radius, mass, Teff as carried on each planet row). Task 009 adds `dist/explorer/host-params.json`; this spec names its fields logically (`spt`, `logg`, `lum`, `vsini`, `prot`, `age`, `snum`, `gaia.ruwe`, `gaia.nss`, `gaia.varclass`, `gaia.pWD`, `gaia.pBin`, `gaia.vbroad`, `class`, `classBasis`; planet `dens`, `eqt`, `insol`, `obliq`, `ratror`) and the coordinator maps them to 009's short codes at merge.

**Derived today without 009.** Two quantities can be computed now from archive radius and mass, so they are *not* Teff-only:
- `logg_cat = 4.438 + log10(ms) − 2 log10(rs)` (cgs, solar log g 4.438). Inferred; inherits whatever model produced `ms`.
- `L_cat = rs² (ts/5772)⁴` (L☉). Inferred.
Examples from the current files: alf Tau log g 1.18, L 495; 8 UMi 2.56; kap And 4.23; TRAPPIST-1 5.24; WD 1856+534 7.92; the sdB host 2MASS J19383260+4603591 5.50. These separate dwarfs, giants, subdwarfs and white dwarfs that share a temperature.

**Default when nothing is known:** a main-sequence-looking photosphere coloured by Teff (blackbody tint [HH21]), quadratic limb darkening [CB11], mild granulation, no spots, no wind, no disk; captioned "Class not established from catalog data".

---

## 1. Stars

Time scales below are physical; the "screen" column is the default playback rate (film clock seconds per physical unit) for a hero close-up. All screen rates are illustrative and disclosed.

### 1.1 O and early-B main sequence and giants (O3–B2)
- **Look and motion.** Blue-white (Teff ≈ 25–50 kK). Weak limb darkening in the optical. No convective granulation at the surface. Line-driven wind: a faint, near-spherical, clumpy outflow that brightens in H-alpha close to the star and fades over a few stellar radii [Puls08]. Surface "macroturbulence": broad, non-thermal line broadening interpreted as the collective effect of pulsation or waves [SD14][Aerts21]; render as slow, large-scale (ℓ ≲ 10) brightness ripples of ≤1 % true amplitude. Rapid rotation common: combine with 1.3.
- **Evidence.** Wind existence and mass-loss physics: inferred from class [Puls08]. Macroturbulent velocity field: observed in spectra, *interpreted* (inferred) as waves [SD14][Bowman19]. Clump geometry, ripple pattern: illustrative.
- **Trigger.** 009 `spt` O or B0–B2 with luminosity class V–III; or Gaia `gaia.varclass` BCEP / `spt` plus `logg` < 4.5. Today: `temp ≥ 22000` **and** `rs ≥ 2.5` **and** `logg_cat < 4.5`.
- **Not enough.** Teff alone: the hottest hosts in the catalog (NN Ser 57 kK, NY Vir 33 kK, 2MASS J19383260+4603591 30 kK) are a white dwarf and two hot subdwarfs (§1.21). A blue Gaia colour is not a class.
- **Exaggeration.** Wind opacity ×20, ripple amplitude ×30, ripple speed slowed so one pattern crosses the disk in ~10 s. Disclose: "Wind made visible; ripples enlarged ×30."
- **Showcase.** No O/early-B planet hosts. HIP 77900 (13.6 kK, a Sco-Cen B star, late B) is the hottest non-compact host; use HYG stars Mintaka, Alnitak, Hadar, Mimosa for O/early B.

### 1.2 Be stars (classical, decretion disk)
- **Look.** Rapidly rotating B star (≥ ~75 % of critical [Riv13]) with a thin, gaseous, dust-free, Keplerian *decretion* disk in the equatorial plane; H-alpha emission from the disk. The disk comes and goes over months to decades; outbursts feed it.
- **Evidence.** Disk existence and Keplerian rotation: observed for the class (interferometry, spectroscopy) [Riv13]; for a specific star only when its `spt` carries the "e" flag *and* a source says the disk is present now. Disk extent and density: inferred. Streaks and density waves in the disk: illustrative.
- **Trigger.** 009 `spt` B with "e" (e.g. "B2Ve") or `gaia.varclass` = `BE|GCAS|SDOR|WR` *and* Teff 10–30 kK. Today: curated list only.
- **Not enough.** High vsini alone (most fast B stars show no disk at a given epoch). Emission lines alone (Herbig Ae/Be stars, §1.10, also emit).
- **Exaggeration.** Disk surface brightness ×10, thickness unchanged (they are thin). Rotation of the disk follows Kepler; slowed for visibility.
- **Showcase.** HYG Achernar (alpha Eri; distorted 2a/2b = 1.56 [DdS03]) and Cih (gamma Cas). No catalog planet host.

### 1.3 Rapid rotators with interferometric shapes (Roche oblateness + gravity darkening)
- **Look.** Oblate silhouette; poles hotter and brighter than the equator; equatorial band redder and dimmer. At high inclination the disk looks lopsided in brightness (Vega, seen nearly pole-on, is bright and nearly round [Pet06][Auf06]). Rotation periods of hours to ~1 day.
- **Physics.** Roche model: R_eq/R_pol rises from 1 to 1.5 at critical rotation. Flux follows Espinosa Lara & Rieutord's ω-model [ELR11], which gives *weaker* pole-equator contrast than von Zeipel's T ∝ g^0.25 [vZ24] at high rotation; the latter overpredicts Altair's contrast [Mon07].
- **Evidence.** Shape, inclination and pole/equator temperatures: **observed** for Altair [Mon07], Vega [Pet06][Auf06], Regulus [McA05][Che11], Achernar [DdS03], kap And (shape and rotation from CHARA, [Jones16]). Intermediate latitudes: inferred from the model fit. Anything for other stars with only vsini: inferred (inclination unknown, so the shape is a lower bound).
- **Trigger.** Curated interferometric list today (above). With 009: `vsini` (or `gaia.vbroad`) ≥ 0.5 × v_crit, where v_crit = sqrt(G M / R_eq,crit) with R_eq,crit = 1.5 R_pol, i.e. v_crit ≈ 437 km/s × sqrt(ms / (1.5 rs)) taking the catalog radius as R_pol (an approximation); render as inferred with "inclination unknown".
- **Not enough.** Spectral type A/B alone. `vsini` without radius and mass.
- **Exaggeration.** None to shape for observed stars (draw the measured ratio). Gravity darkening displayed in true relative intensity with tone mapping; disclose "Measured shape; colours tone-mapped".
- **Showcase.** kap And (catalog host; currently the only star with gravity darkening in `tours.js`, but drawn round). HYG Altair, Vega, Regulus, Achernar.

### 1.4 Ap / Bp chemically peculiar stars
- **Look.** Slow-ish rotators with large, stable abundance spots (Si, Fe, Cr, Eu, He) locked to an oblique, mostly dipolar magnetic field. Brightness and colour modulate smoothly with the rotation period (days). No differential rotation, no granulation, no flares.
- **Evidence.** Spot maps: observed via magnetic Doppler imaging for specific stars (alpha2 CVn = Cor Caroli [Koch10]). For others: inferred from class. Spot colours: illustrative (abundance spots are spectral, not broadband colour).
- **Trigger.** 009 `spt` containing "p" with Si/Sr/Cr/Eu or "Bp"/"Ap", or `gaia.varclass` = `ACV|CP|MCP|ROAM|ROT|SXARI` with Teff 7–15 kK.
- **Not enough.** Rotational modulation alone (spots on cool stars also modulate).
- **Exaggeration.** Spot contrast ×5–10; rotation sped up to ~20 s per turn. Disclose.
- **Showcase.** HYG Cor Caroli; Alioth (eps UMa).

### 1.5 Pulsators: delta Scuti, gamma Doradus, beta Cephei, SPB
- **Look.** Non-radial pulsation: the surface breaks into alternating bright/dim sectors (spherical harmonics Y_ℓm) that travel in longitude for m ≠ 0. delta Sct: pressure modes, periods ~0.5–8 h, A–F stars. gamma Dor: gravity modes, ~0.3–3 d, early F. beta Cep: p modes, ~2–8 h, early B. SPB: g modes, ~0.5–5 d, mid B. Amplitudes are millimagnitudes [Aerts21].
- **Evidence.** Pulsation and frequencies: observed for WASP-33 (delta Sct [Herr11]), bet Pic (delta Sct [Mek17]), HR 8799 (gamma Dor [GK99]). Mode geometry (ℓ, m): inferred only where a paper identifies modes; otherwise illustrative. The `waveMap` pattern in `tours.js` is illustrative.
- **Trigger.** 009 `gaia.varclass` `DSCT|GDOR|SXPHE`, `BCEP`, `SPB`; or curated (above). Today: curated.
- **Not enough.** Teff ≥ 7800 K alone (current `hotSurface()` rule). Many A stars do not pulsate detectably, Herbig stars and white dwarfs share the temperature.
- **Exaggeration.** Brightness ×300 (mmag → visible), slowed so one pulsation cycle takes 3–6 s on screen. Disclose with the real period: "Real period 1.1 h; brightened ×300 and slowed."
- **Showcase.** WASP-33, bet Pic, HR 8799 (all catalog hosts). HYG Alfirk (beta Cep itself).

### 1.6 A and F main sequence (thin convection)
- **Look.** White to yellow-white. Shallow surface convection: granulation weaker and finer in contrast than the Sun's; few or no spots; weak chromospheres. Above the Kraft break (~6200 K) rotation is typically fast because magnetic braking is weak [Kraft67]. Limb darkening weaker than solar [CB11].
- **Evidence.** All class-level inferred. vsini observed where 009 supplies it.
- **Trigger.** `temp` 6200–9500 K **and** (`logg_cat ≥ 3.9` or 009 class V/IV).
- **Not enough.** Teff alone (A-type giants and Herbig Ae stars exist).
- **Exaggeration.** Granulation contrast ×3 at hero scale only. Disclose.
- **Showcase.** KELT-9 (B9.5–A0, rapid rotator; KELT-9 b host [Gaudi17]), WASP-33, HAT-P-7, KOI-13.

### 1.7 Solar-type G and K dwarfs (granulation, spots, faculae, loops, flares)
- **Look.** Granulation: bright convective cells ~1 Mm across with dark lanes, lifetimes ~5–10 min [Nord09]. Sunspots: dark umbra, filamentary penumbra, typically in two activity belts that migrate over a cycle [Sol03]. Faculae: bright patches that gain contrast towards the limb. Coronal loops: hot plasma along magnetic arches over active regions, only visible in EUV/X-ray [Reale14]. Flares: minutes-long brightenings at loop footpoints [Benz17]. Younger, faster rotators carry larger and more polar spots [Str09].
- **Evidence.** For the Sun, everything observed. For other G/K stars: spots and flares observed statistically (light curves [Dav16]); spot maps only for a few (Doppler imaging [Str09]). For a specific host: rotational modulation or flares observed only if 009 / literature says so; geometry always illustrative.
- **Trigger.** `temp` 3900–6200 **and** `logg_cat ≥ 4.0` (or 009 class V). Activity level: 009 `prot`, `age` (young/fast → more spots).
- **Not enough.** Teff alone (K giants share the temperature, see 1.12).
- **Exaggeration.** Granules enlarged ×5–20 so they read at hero scale (a true granule is 1/1400 of the solar diameter); loops drawn in a visible-light false colour (they are EUV/X-ray); spot coverage at the solar-maximum level unless a source says more. Disclose each.
- **Showcase.** eps Eri (young active K2), HD 189733 (active K, Evans blue planet), 51 Peg, Kepler-444 (old, quiet).

### 1.8 Active M dwarfs (big spots, frequent flares)
- **Look.** Deep red-orange (Teff 2.3–3.9 kK). Large cool spots covering a big fraction of the surface; fully convective below ~0.35 M☉. Frequent flares: white-light flares several times a day on the most active, with superflares that can multiply optical flux by tens (Proxima ×~68 in one event [How18]). TRAPPIST-1: 42 flares in K2 data, rotation 3.3 d [Vida17]. Flare profile: fast rise, slower exponential decay [Dav16][Gun20]. Some flares last seconds at millimetre wavelengths [MacG21].
- **Evidence.** Flare occurrence and rates: observed for TRAPPIST-1, Proxima, AU Mic, YZ Cet (sources above). Spot maps: not observed; illustrative. Flare *timing* on screen: illustrative but statistically drawn from the published rate.
- **Trigger.** `temp < 3900` **and** `logg_cat ≥ 4.5` **and** `ms ≥ 0.075`. Activity: 009 `prot` < 10 d, Gaia variability flag, or curated flare citation.
- **Not enough.** Being an M dwarf does not establish activity (old M dwarfs like Barnard's star are quiet).
- **Exaggeration.** Flare brightness capped to stay readable (not ×68 on screen); rate shown at published value per film hour, sped up. Disclose: "Flares occur at the measured rate, sped up 2,000×."
- **Showcase.** TRAPPIST-1, Proxima Cen, AU Mic, YZ Cet.

### 1.9 Brown dwarfs (banded, patchy clouds)
- **Look.** Not stars: no sustained hydrogen fusion. L dwarfs (≈ 2300–1300 K) carry silicate/iron cloud decks; at the L/T transition the clouds break into patches [Cross14]. Rotation periods of hours; zonal bands and planetary-scale waves modulate brightness [Apai17]. Young, low-gravity analogues show "roaring storms" changing over days [Zhou22][Vos22]. Colour: deep red-magenta in true colour (alkali absorption), mostly infrared.
- **Evidence.** Luhman 16B global cloud map: observed [Cross14]. Bands and waves: inferred from light curves [Apai17]. For a given catalog object: illustrative unless monitored.
- **Trigger.** 009 `spt` L, T or Y; or `temp < 2300` **and** `ms < 0.075` (13–80 M_Jup).
- **Not enough.** `temp` alone: TRAPPIST-1 (2566 K, 0.09 M☉) is a star.
- **Exaggeration.** Display in a false-colour near-IR palette, disclosed; band contrast ×3.
- **Showcase.** Catalog hosts WISEP J121756.91+162640.2 A (575 K) and CFBDSIR J145829+101343 (580 K); planetary-mass companion VHS 1256 b (catalog host VHS J125601.92-125723.9).

### 1.10 T Tauri and Herbig Ae/Be stars with disks
- **Look.** Young, spotted star fed by magnetospheric accretion: gas falls along field lines in funnels and shocks the surface, making hot spots [Hart16]. Irregular brightness variability. Surrounding disk with rings and gaps (HL Tau [ALMA15]); gaps can host forming planets with their own circumplanetary disks (PDS 70 b, c [Kep18][Haff19][Ben21]).
- **Evidence.** PDS 70 disk, gap, planets, accretion: observed. HL Tau rings: observed (not a catalog host). Accretion funnel geometry on a specific star: inferred. Disk images for HD 100546, AB Aur, HD 97048, HD 169142, HD 135344 A exist in the literature; until each is cited in the curated table, disk shape is illustrative.
- **Trigger.** Curated list (above) today. 009: `age` < 20 Myr, or `gaia.varclass` = `YSO`.
- **Not enough.** Imaging discovery method alone. A low-density imaged planet: HD 100546 b's catalog radius (77 R⊕) reflects modelling of an embedded source, not a puffy planet; never use it to drive "puffy".
- **Exaggeration.** Disk surface brightness ×10; accretion hot spots ×3. Disclose.
- **Showcase.** PDS 70, V1298 Tau (young, four planets), AU Mic (young, debris disk §2.15), HD 100546.

### 1.11 Subgiants
- **Look.** Slightly larger and cooler than their main-sequence progenitors; slower rotation; granulation a bit larger than solar (scale ∝ T/g, §1.12). Mostly a subtle change: the value is in context ("leaving the main sequence").
- **Evidence.** Inferred from `logg_cat`.
- **Trigger.** `logg_cat` 3.5–3.9 **and** `temp` 4800–6500; or 009 class IV.
- **Showcase.** HD 38529 (log g 3.52, R 2.86), HD 27442, HD 11964.

### 1.12 Red giants and red clump
- **Look.** Large, orange-red; granules far larger relative to the star because the pressure scale height grows as T/g, so a giant shows tens to hundreds of cells across the disk rather than millions [Schw75][Mat11]. Solar-like oscillations at hours-to-days periods; red-clump (core helium burning) stars are separable from first-ascent giants only by asteroseismology [Bed11]. Slow rotation; low-level spots.
- **Evidence.** Granulation scale: inferred (models plus Kepler granulation background [Mat11]). Clump status: observed only with asteroseismic classification (8 UMi [Hon23]).
- **Trigger.** `logg_cat < 3.5` **and** `temp < 5500`; clump only via curated or 009 asteroseismic flag.
- **Not enough.** Teff ≈ 4000–5000 K alone (K dwarfs).
- **Exaggeration.** None to cell size (it is the science); contrast ×2. Oscillation brightness ×1000 if shown.
- **Showcase.** 8 UMi (core-He-burning host that should have engulfed its planet [Hon23]), alf Tau (Aldebaran), bet UMi.

### 1.13 AGB stars and red supergiants (few huge convection cells)
- **Look.** A handful of giant convective cells spanning a large fraction of the disk, changing over weeks to months; extended molecular atmosphere and dust; irregular silhouette; pulsation over hundreds of days [Freyt17]. π1 Gru: a few cells, each ~ a quarter of the stellar diameter [Pal18] (ESO eso1741). Antares: vigorous atmospheric motions mapped by VLTI [Ohn17] (ESO eso1726). Betelgeuse: slow rotation (P/sin i ≈ 36 yr) with a hot spot near the pole in ALMA data [Kerv18]; the 2019–20 Great Dimming was a dust veil over part of the disk [Mont21].
- **Evidence.** Observed for π1 Gru, Antares, Betelgeuse (sources above). For others: inferred from class plus `L_cat`. The brief cites "eso1741" for Betelgeuse; eso1741 is π1 Gru. Use [Kerv18] / [Mont21] for Betelgeuse.
- **Trigger.** `rs ≥ 100` or 009 class I/Ib/Iab, or AGB via Gaia `LPV`. Catalog maximum today is HD 18438 (88 R☉): giant, not supergiant.
- **Exaggeration.** Time-lapse ×10⁶ (months → seconds). Disclose.
- **Showcase.** HYG Betelgeuse, Antares, Mira (prototype long-period variable); none are planet hosts.

### 1.14 Blue supergiants
- **Look.** Blue-white, extended, strong winds (1.1 physics) with stochastic low-frequency brightness variation from internal gravity waves [Bowman19].
- **Evidence.** Variability class: observed [Bowman19]; surface pattern: illustrative.
- **Trigger.** 009 class I with `spt` O/B/A, or `temp > 10000` **and** `logg_cat < 3`.
- **Showcase.** HYG Rigel, Deneb.

### 1.15 Wolf-Rayet stars
- **Look.** Hot cores stripped of hydrogen, buried in dense, optically thick winds: the "surface" is the wind. Carbon-rich WC binaries form dust where the winds collide, making spirals (WR 104 [Tuth99]) or nested shells repeated each orbit (WR 140, every 7.93 yr, ≥ 17 shells [Lau22]) [Crow07].
- **Evidence.** Dust geometries: observed for WR 104, WR 140. Others: inferred.
- **Trigger.** 009 `spt` starting "WR"/"WC"/"WN", or Gaia `BE|GCAS|SDOR|WR` with WR spectral type.
- **Showcase.** None in catalog; reference WR 140, WR 104 (outside catalog).

### 1.16 White dwarfs
- **Look.** Earth-sized (≈0.01 R☉), so at a common scale nearly a point; very blue to white when young, reddening as they cool. No granulation on hot DA atmospheres. Planet WD 1856+534 b is ~7× the white dwarf's diameter and transits every 1.4 d [Vand20].
- **Evidence.** Radius and Teff: catalog (observed/inferred). Surface features: none known; render smooth. Magnetic spots on magnetic WDs: hypothesis unless cited.
- **Trigger.** `rs < 0.03` **and** `logg_cat > 7`; or 009 `gaia.pWD` > 0.5; or name prefix "WD".
- **Not enough.** Blue colour or high Teff (subdwarfs, OB stars).
- **Exaggeration.** At system scale a minimum symbol size, disclosed ("Not to scale: the white dwarf is Earth-sized").
- **Showcase.** WD 1856+534, WD 0806-661, NN Ser (WD + M dwarf eclipsing binary [Pars10]), DP Leo (magnetic accreting binary), ZTF J1230-2655, ZTF J1828+2308.

### 1.17 Neutron stars and pulsars (markers)
- **Look.** Do not render a resolved surface. Marker: a point with an optional, explicitly illustrative pair of beam cones. PSR B1257+12 hosts the first confirmed exoplanets [WF92]; PSR J2322-2650 has a planetary-mass companion [Spiew18].
- **Evidence.** Timing: observed. Beam geometry: illustrative.
- **Trigger.** Name prefix "PSR" or `method` = "Pulsar Timing" with `temp` 0/missing.
- **Showcase.** PSR B1257+12, PSR J2322-2650, PSR B0329+54.

### 1.18 Eclipsing, ellipsoidal and contact binaries
- **Look.** Two stars, each with its own colour and limb darkening; in close pairs tidal elongation toward each other (ellipsoidal light variation) and heated inner faces (reflection effect); in contact (W UMa) systems a common envelope through the inner Lagrange point [Lucy68]. Eclipses must occur at the catalogued ephemeris.
- **Evidence.** Eclipse ephemeris and depths: observed (Kepler EB catalog [Prsa11], system papers). Shapes in contact systems: inferred (Roche geometry).
- **Trigger.** 009 `snum` ≥ 2, `gaia.nss`, `gaia.varclass` `ECL`/`ELL`; today `method` = "Eclipse Timing Variations" or curated circumbinary list (§2.14).
- **Not enough.** RUWE > 1.4 alone (indicates unresolved companion or other astrometric excess [Lind21]; not an eclipse).
- **Showcase.** Kepler-16 [Doyle11], TOI-1338 A [Kost20], NN Ser. HYG Algol.

### 1.19 Evolved planet hosts
- Hosts with `logg_cat < 3.5`: 111 in the current catalog. Render with 1.12; add the planet-survival context (8 UMi [Hon23]). Close-in planets around giants receive starlight from a disk that spans a large angle: the planet renderer must use the stellar angular radius (already done in `PlanetArt.direct()`).

### 1.20 Hot subdwarfs (sdB/sdO)
- Compact (≈0.15–0.2 R☉), 25–40 kK, log g 5–6: blue-white small sphere, smooth. Trigger `logg_cat` 5–6.5 **and** `temp > 20000`. Catalog: 2MASS J19383260+4603591, NY Vir. Prevents these from becoming "O stars".

---

## 2. Planets

Group thresholds match `PlanetPhysics.profile()` (giant ≥ 8 R⊕, intermediate 2.1–8, small < 2.1) so evidence chips and art agree.

### 2.1 Hot and ultra-hot Jupiters (day-night contrast, hotspot offset, dissociation)
- **Look.** Tidally locked (assumed; inferred from tidal theory). Bright dayside, dark nightside; the hottest point shifted east of the substellar point by equatorial superrotation [SG02]. HD 189733 b: brightness temperatures ~973 K (night) to ~1212 K (day), hot spot east of substellar [Knut07]. Ultra-hot (dayside ≳ 2200 K): H₂ dissociates on the dayside and recombines on the nightside, carrying heat [BC18]; H⁻ opacity and dissociated water flatten dayside spectra [Arc18][Parm18]; iron condenses on the nightside of WASP-76 b [Ehr20]. Dayside glows like a cool star (KELT-9 b dayside ~4600 K [Gaudi17]).
- **Evidence.** Phase curve and offset: observed for HD 189733 b, and per-planet where published. Elsewhere: inferred (GCMs). Cloud texture: illustrative. Blue reflected colour of HD 189733 b: observed [Evans13] (already in `planet-art.js`).
- **Trigger.** `r ≥ 8` **and** `temp ≥ 1000` (hot); `temp ≥ 2000` (ultra-hot). 632 giants with P ≤ 10 d; 73 ultra-hot today.
- **Not enough.** `period` alone (an inflated brown dwarf or a puffy Saturn can share it).
- **Exaggeration.** Night side lifted to stay visible; offset drawn 20–40° unless published. Disclose: "Hot spot offset from models" or "measured".
- **Showcase.** HD 189733 b, KELT-9 b, WASP-121 b, WASP-76 b, WASP-33 b.

### 2.2 Escaping atmospheres (H, He outflows)
- **Look.** An extended, comet-like envelope shaped by stellar radiation pressure and wind: leading/trailing tails, sometimes both [Owen19]. Detections are absorption in UV Lyman-alpha or in the He 10830 Å line [Okl18].
- **Evidence (observed).** HD 209458 b [VM03]; HD 189733 b (variable, [Lec12]); GJ 436 b (giant comet-like cloud, 56 % UV dip vs 0.69 % optical [Ehr15]); WASP-107 b He [Spake18]; WASP-69 b He [Nort18], tail ≥ 7 R_p [Tyler23]; GJ 3470 b [Bour18]; AU Mic b (variable [Rock23]); KELT-9 b H-alpha envelope [Yan18]; HAT-P-32 b tails > 53 R_p [Zhang23]; WASP-121 b He over ~60 % of orbit [Allart25]. These are all in `planet-physics.js` / `evidence.js` today with matching sources: **keep**.
- **Inferred ("possible").** The existing screening rule (a ≤ 0.15 AU, r ≥ 3, temp ≥ 1050, flux ≥ 180 F⊕, binding check) is a visibility screen, not a rate. Keep, with the existing disclosure. Shape, tail length, colour: illustrative.
- **Exaggeration.** Gas made visible (it is transparent in visible light). Disclose as now.

### 2.3 Tidally distorted giants (WASP-12 b class)
- **Look.** Prolate along the star-planet line, filling much of its Roche lobe; mass may stream toward the star [Li10]. Measured tidal deformation: Love number h₂ = 1.55 (+0.45/−0.49) at 3.2σ from CHEOPS/TESS/Spitzer phase curves [Akin24]. Orbit decaying [Yee20].
- **Evidence.** WASP-12 b deformation: observed (tentative, 3.2σ). Others: inferred from Roche-lobe filling.
- **Trigger.** Roche-lobe filling `f = r / R_L ≥ 0.6`, with R_L from Eggleton's formula [Egg83] using `mass` (only `via` = "Mass", not `estimated`), `ms`, `a`. Current top values: WASP-12 b 0.81, WASP-19 b 0.81, WASP-103 b 0.72, WASP-121 b 0.71, HAT-P-32 b 0.69, WASP-76 b 0.66.
- **Shape.** Triaxial ellipsoid with axes from h₂ and q (or from the Roche equipotential at volume-equivalent radius = catalog r). Volume preserved, so transit depth from `photometry.js` is unchanged. Elongation shown at true value; it is ~10 % for WASP-12 b [Li10] and should not be exaggerated beyond ×2, disclosed.
- **Showcase.** WASP-12 b, WASP-103 b, WASP-19 b.

### 2.4 Inflated and puffy planets
- **Look.** Larger than cooling models allow; inflation correlates with irradiation above ≈ 2×10⁸ erg s⁻¹ cm⁻² (~150 F⊕) [DS11][Laugh11][TF18]. Low density means a deep, extended limb: softer silhouette and more forward scattering at crescent (already `fluff` in `tours.js`). Super-puffs (Kepler-51) have featureless spectra, likely hazes [LR20][Masu14].
- **Evidence.** Radius and mass: observed. Inflation mechanism: inferred/debated. Limb softness: illustrative.
- **Trigger.** `via` = "Mass" **and** not `estimated` **and** density 5.51·mass/r³ < 0.3 g cm⁻³. Lowest today: TOI-791 b/c, HAT-P-67 b (0.057), WASP-193 b, HIP 67522 b, V1298 Tau e/b.
- **Not enough.** Radius alone; `via` = "Msini" or "M-R relationship"; imaged planets whose radius comes from luminosity models (HD 100546 b).
- **Showcase.** HAT-P-67 b, WASP-193 b, WASP-107 b.

### 2.5 Warm and cold giants (bands, storms, rings)
- **Look.** Zonal bands and vortices like Jupiter and Saturn. Colour and cloud chemistry depend on temperature: ammonia clouds (cold, bright), water clouds (~250–350 K), cloud-free and dark (~400–900 K), alkali/silicate clouds above [Sud00].
- **Evidence.** For exoplanets: band count, storm placement and palette illustrative; temperature class inferred from `temp` via [Sud00]. Rings: hypothetical (Kepler search found none confirmed [Heis15]; J1407b's ring system inferred from one eclipse [KM15], not a catalog object).
- **Trigger.** `r ≥ 8` **and** `temp < 1000`; class boundaries as above.
- **Exaggeration.** Band contrast ×2. Rings default **off**; toggled "Hypothetical rings" with caption.
- **Showcase.** HD 80606 b (between passes), Kepler-16 b, eps Ind A b (cold, imaged), 14 Her b.

### 2.6 Sub-Neptunes and super-Earths (radius valley; competing hypotheses)
- **Look.** The radius distribution has a gap at 1.5–2.0 R⊕ [Ful17]: below it, mostly rocky; above it, rock with a gas envelope, or water-rich. Explanations: photoevaporation [OW17] or core-powered mass loss [Gin18]. Around M dwarfs, density rather than radius separates rocky and water-rich worlds [LP22][Zeng19].
- **Hypotheses shown as alternatives, never one truth.** GJ 1214 b: high clouds/haze flatten the spectrum [Kreid14]; JWST phase curve: reflective, metal-rich atmosphere [Kemp23]. K2-18 b: hycean world [Madh23] vs gas-rich mini-Neptune with no habitable surface [Wogan24] vs magma ocean [Short24]. UI: a "Possible worlds" switch with the default neutral (an opaque envelope, no surface).
- **Evidence.** Radius, mass: observed. Composition: inferred, competing. Surfaces/oceans: illustrative.
- **Trigger.** `r` 1.0–4.0. Region: `r < 1.5` rocky-likely; 1.5–2.0 valley; 2.0–4.0 envelope-likely. Use density when `via` = "Mass".
- **Showcase.** GJ 1214 b, K2-18 b, TOI-270 d, LTT 9779 b (in the hot-Neptune desert).

### 2.7 Lava worlds
- **Look.** Rocky, very hot daysides that can be molten (silicate melting near 1500–2000 K [Leger11]); dark nightside; possibly a thin rock-vapour atmosphere. 55 Cnc e: hot spot 41 ± 12° east of substellar [Dem16]; JWST thermal emission favours a secondary atmosphere, ruling out a bare lava world without one [Hu24]. K2-141 b: no significant hot-spot offset, hint of tenuous rock vapour [Zieba22][Malav18]. LHS 3844 b (cooler, 1040 K dayside): no thick atmosphere, nightside near zero K [Kreid19].
- **Evidence.** Dayside temperatures and offsets: observed for those named. Magma surface texture: illustrative ("The glowing terrain imagines a possible surface", already in `evidence.js`).
- **Trigger.** `r < 2.0` **and** `temp ≥ 1500` (55 such planets today). Bare-rock variant when a phase curve shows no redistribution (curated).
- **Showcase.** 55 Cnc e, K2-141 b, CoRoT-7 b, LHS 3844 b (counter-example).

### 2.8 Disintegrating rocky planets (dust tails)
- **Look.** A small rocky body shedding dust into a comet-like tail; transit depth varies orbit to orbit. KIC 12557548 b (catalog name Kepler-1520 b): period 15.685 h, depth 1.3 % to < 0.2 % [Rapp12][Brogi12]. K2-22 b: leading tail and cometary head [SO15].
- **Evidence.** Variable depths and forward-scattering bumps: observed. Tail geometry: inferred. Grain colour: illustrative.
- **Trigger.** Curated (as now in `planet-physics.js`).
- **Showcase.** Kepler-1520 b, K2-22 b.

### 2.9 Tidally locked temperate worlds
- **Look.** Permanent day and night sides; terminator band. Atmospheric circulation can prevent collapse [Joshi97]; a substellar cloud deck can raise albedo [Yang13]; an "eyeball" with open water at the substellar point is a hypothesis [Pierre11]. TRAPPIST-1 b and c show no thick CO₂ atmospheres [Greene23][Zieba23], so "airless" is a live alternative.
- **Evidence.** Synchronous rotation: inferred. Atmospheres: unknown for most; hypotheses shown as switchable alternatives. Default: bare terminator lighting with no surface claim.
- **Trigger.** `r < 1.6` **and** `temp` 180–320 **and** `ts < 4000` (34 planets today). Proxima Cen b/d have only minimum masses and estimated radii: label.
- **Showcase.** TRAPPIST-1 e, TOI-700 d, Proxima Cen b, LHS 1140 b.

### 2.10 Eccentric heating flashes
- **Look.** Flux varies by ((1+e)/(1−e))² between apoastron and periastron. HD 80606 b (e ≈ 0.93): brightness temperature 800 → 1500 K within ~6 h of periastron [Laugh09]; layers heat from < 500 to 1400 K with a ~4 h radiative time scale; rotation period 93 (+85/−35) h [deWit16]. The current renderer uses `PlanetPhysics.local()` without thermal lag: keep for general eccentric planets, add a lag only for planets with a measured time scale.
- **Trigger.** `e ≥ 0.25` (520 planets; 97 with e ≥ 0.6).
- **Showcase.** HD 80606 b, HD 17156 b, HAT-P-2 b.

### 2.11 Circumbinary planets
- Two suns of different colour; two shadows; illumination and seasons change on the binary period. Kepler-16 b [Doyle11], TOI-1338 b [Kost20], Kepler-34/35 [Welsh12] (not in catalog). Orbits must stay Keplerian about the barycentre as `orbits.js` defines; the binary is a host-scene addition. Trigger: curated, or 009 `snum` ≥ 2 with a circumbinary flag.

### 2.12 Debris disks
- Dust belts from colliding planetesimals [Hug18]. beta Pic: edge-on disk, first imaged 1984 [ST84]; AU Mic: fast-moving features in the disk [Bocc18]; Fomalhaut: "planet" b reinterpreted as an expanding dust cloud [GR20]. Trigger: curated table with citation per host (no catalog field). Evidence: disk geometry observed for those three; brightness exaggerated and disclosed.
- **Showcase.** bet Pic, AU Mic, eps Eri, HR 8799 (all hosts); HYG Fomalhaut.

### 2.13 Aurorae and magnetospheres (hypothesis only)
- No confirmed exoplanet aurora. Tentative radio emission from the tau Boo system [Turn21]; star-planet interaction signals used to infer hot-Jupiter fields [Cauley19]. Default **off**; toggle "Hypothetical aurora" with this caption. Never on by default in films.

### 2.14 Moons and rings
- No confirmed exomoon. Kepler-1625 b-i was a candidate [TK18] not supported by a reanalysis [Kreid19m]. Default off; "Hypothetical moon" toggle only. Rings as in 2.5.

---

## 3. Compare with current code (keep / change / add)

| File / function | Current | Verdict |
|---|---|---|
| `planet-physics.js` `evidence` map | 13 escape/dust detections with sources | **Keep.** Sources match §2.2/2.8. |
| `planet-physics.js` `possible` rule | Irradiation + size + binding screen, labelled hypothetical | **Keep.** Already discloses that it is not a loss rate. |
| `planet-physics.js` `heat` labels | "Possible molten dayside" for small, `temp ≥ 1500` | **Keep**, add the LHS 3844 b bare-rock counter-example to captions when curated. |
| `planet-physics.js` group thresholds | 8 / 2.1 R⊕ | **Keep**; add the valley sub-band 1.5–2.0 (§2.6) as a caption, not a new art group. |
| `evidence.js` stories | 15 reading notes, observation/interpretation/art split | **Keep.** It is the model for every disclosure in this spec. **Add** stories for: Altair/kap And shape, WASP-12 b deformation [Akin24], 55 Cnc e offset [Dem16], LHS 3844 b, HD 189733 b phase map [Knut07], TRAPPIST-1 flares [Vida17], 8 UMi [Hon23], WD 1856+534 b [Vand20], K2-18 b alternatives. |
| `planet-art.js` blue HD 189733 b | Observed colour [Evans13] | **Keep.** |
| `planet-art.js` `sunlight()` / `direct()` | Blackbody tint, finite stellar disk | **Keep.** |
| `planet-art.js` palettes, frost, melt | Illustrative, commented as such | **Keep**; route ice-giant vs gas-giant palette through §2.5 temperature classes. |
| `tours.js` `look()` `fluff` | Uses true mass and radius only | **Keep**; switch to density < 0.3 g cm⁻³ (§2.4) for the "puffy" label. |
| `tours.js` `hotSurface()` | `temp ≥ 7800` → wave pattern, excludes `rs < 0.3` and WD/PSR names | **Change.** Waves only for curated or 009-flagged pulsators (§1.5); A/F without a flag get §1.6 thin-convection look. Teff alone sets the pattern today. |
| `tours.js` rapid rotator | Gravity darkening for kap And only, round silhouette | **Change.** Add Roche oblateness and ELR11 flux (§1.3) for the curated interferometric list; keep catalog radius as volume-equivalent. |
| `tours.js` `stellarMap()` active stars | Hard-coded TRAPPIST-1, Proxima | **Change** to the §1.8 rule plus curated flare citations (add AU Mic, YZ Cet). |
| `tours.js` granulation scale | Fixed Voronoi cell count for every star | **Change.** Scale cell count with T/g (`logg_cat`): giants tens-hundreds of cells (§1.12), supergiants a handful (§1.13), dwarfs many. |
| `tours.js` stellar colour | Tanner-Helland-style T→RGB fit (line ~396) and three-colour bucket at line ~663 | **Change** to one blackbody/CIE table [HH21] shared by star disk, label colour and `PlanetArt.sunlight()`. |
| `tours.js` limb darkening | Quadratic, Teff-scaled | **Keep**; when the GPU path lands, use [CB11] coefficients by Teff and logg. |
| `tours.js` comment, TRAPPIST-1 flares | Cites doi:10.3847/1538-3881/ae28cb | **Check.** That DOI resolves to "JWST TRAPPIST-1 e/b Program: Motivation and First Observations" (Allen et al. 2026). It may contain the H-alpha flares; if not, cite [Vida17]. |
| — | No white-dwarf, subdwarf, brown-dwarf, giant, Be, Ap, WR, binary, disk classes | **Add** per §1 and §2, in the order below. |

---

## 4. Build order (GPU renderer 008, then art tasks)

Ordered by (showcase value × evidence strength) ÷ cost, with the class gate first because every later effect depends on it.

1. **Class resolver** (shared, pure JS, no rendering): implements `taxonomy-rules.json` over today's fields plus `logg_cat`/`L_cat`; returns `{class, evidence, basis, effects}`; unit-tested against the showcase list. Unblocks honest labels immediately and removes the Teff-only `hotSurface()` decision.
2. **GPU photosphere core** (008): sphere with per-pixel limb darkening by Teff/logg, blackbody colour table, granulation scale from T/g (dwarfs → giants → supergiants), seekable time. Covers §1.6, 1.7, 1.11, 1.12, 1.13 in one shader.
3. **Roche shape + gravity darkening** for the curated interferometric stars (§1.3). Highest "observed" payoff: Altair, Vega, Regulus, kap And are measured.
4. **Active M dwarfs and flares** (§1.8) with rates from sources, deterministic film-clock flare schedule.
5. **Hot-Jupiter day-night + offset + ultra-hot dissociation** (§2.1), and **tidal ellipsoid** for Roche filling ≥ 0.6 (§2.3) with volume preserved.
6. **Compact objects**: white dwarf, subdwarf, pulsar marker, "not to scale" disclosure (§1.16, 1.17, 1.20). Cheap and fixes current mislabelling risk.
7. **Pulsation modes** (§1.5) driven by the curated list / 009 flags.
8. **Disks**: debris (§2.12), protoplanetary (§1.10), Be decretion (§1.2). Shared volumetric/billboard disk component.
9. **Binaries** (§1.18, 2.11): second star, eclipses at ephemeris, ellipsoidal shape.
10. **Brown dwarf bands**, **AGB/RSG giant cells**, **WR winds/dust spirals** (§1.9, 1.13, 1.15): mostly showcase HYG stars, lower priority for the exoplanet tour.
11. **Hypothesis toggles**: K2-18 b alternatives, eyeball worlds, rings, moons, aurorae (§2.6, 2.9, 2.13, 2.14). Off by default.

Each item ships with: evidence chips, the disclosure sentence, a reduced-motion frame, and a check on iPad/Mac Safari at three scales (system, close-up, hero) per CLAUDE.md. Headless Chromium results are correctness only.

---

## References

Identifiers resolved on 2026-12-21 via arXiv API or Crossref; title checked.

| Key | Reference | Link |
|---|---|---|
| Aerts21 | Aerts 2021, Probing the interior physics of stars through asteroseismology, Rev. Mod. Phys. | https://arxiv.org/abs/1912.12300 |
| Akin24 | Akinsanmi et al. 2024, The tidal deformation and atmosphere of WASP-12b from its phase curve | https://arxiv.org/abs/2402.10486 |
| Allart25 | Allart et al. 2025, Escaping helium spanning more than half the orbit of WASP-121 b | https://arxiv.org/abs/2510.09809 |
| ALMA15 | ALMA Partnership 2015, HL Tau long-baseline results | https://arxiv.org/abs/1503.02649 |
| Apai17 | Apai et al. 2017, Zones, spots, and planetary-scale waves beating in brown dwarf atmospheres, Science | https://doi.org/10.1126/science.aam9848 |
| Arc18 | Arcangeli et al. 2018, H⁻ opacity and water dissociation in WASP-18 b | https://arxiv.org/abs/1801.02489 |
| Auf06 | Aufdenberg et al. 2006, CHARA VII: Vega pole-on rapid rotator | https://arxiv.org/abs/astro-ph/0603327 |
| BC18 | Bell & Cowan 2018, Heat transport through H₂ dissociation/recombination | https://arxiv.org/abs/1802.07725 |
| Bed11 | Bedding et al. 2011, Gravity modes distinguish H- and He-burning red giants, Nature | https://arxiv.org/abs/1103.5805 |
| Ben21 | Benisty et al. 2021, A circumplanetary disk around PDS 70 c | https://arxiv.org/abs/2108.07123 |
| Benz17 | Benz 2017, Flare Observations, Living Rev. Sol. Phys. | https://doi.org/10.1007/s41116-016-0004-3 |
| Bocc18 | Boccaletti et al. 2018, Fast-moving features in the debris disk of AU Mic | https://arxiv.org/abs/1803.05354 |
| Bour18 | Bourrier et al. 2018, Extended neutral hydrogen around GJ 3470 b | https://arxiv.org/abs/1812.05119 |
| Bowman19 | Bowman et al. 2019, Low-frequency gravity waves in blue supergiants | https://arxiv.org/abs/1905.02120 |
| Brogi12 | Brogi et al. 2012, Evidence for the disintegration of KIC 12557548 b | https://arxiv.org/abs/1208.2988 |
| Cauley19 | Cauley et al. 2019, Magnetic field strengths of hot Jupiters from star-planet interactions | https://arxiv.org/abs/1907.09068 |
| CB11 | Claret & Bloemen 2011, Gravity and limb-darkening coefficients | https://doi.org/10.1051/0004-6361/201116451 |
| Che11 | Che et al. 2011, Interferometric imaging of β Cas and α Leo | https://arxiv.org/abs/1105.0740 |
| Cross14 | Crossfield et al. 2014, A global cloud map of the nearest known brown dwarf, Nature | https://arxiv.org/abs/1401.8145 |
| Crow07 | Crowther 2007, Physical properties of Wolf-Rayet stars, ARA&A | https://arxiv.org/abs/astro-ph/0610356 |
| Dav16 | Davenport 2016, The Kepler catalog of stellar flares | https://arxiv.org/abs/1607.03494 |
| DdS03 | Domiciano de Souza et al. 2003, The spinning-top Be star Achernar | https://arxiv.org/abs/astro-ph/0306277 |
| Dem16 | Demory et al. 2016, Day-night temperature map of 55 Cnc e, Nature | https://arxiv.org/abs/1604.05725 |
| deWit16 | de Wit et al. 2016, Radiative and dynamical properties of HD 80606 b | https://arxiv.org/abs/1606.01105 |
| Doyle11 | Doyle et al. 2011, Kepler-16: a transiting circumbinary planet | https://arxiv.org/abs/1109.3432 |
| DS11 | Demory & Seager 2011, Lack of inflated radii for modestly irradiated Kepler giants | https://arxiv.org/abs/1110.6180 |
| Egg83 | Eggleton 1983, Approximations to the radii of Roche lobes, ApJ | https://doi.org/10.1086/160960 |
| Ehr15 | Ehrenreich et al. 2015, Comet-like hydrogen cloud escaping GJ 436 b, Nature | https://arxiv.org/abs/1506.07541 |
| Ehr20 | Ehrenreich et al. 2020, Nightside condensation of iron in WASP-76 b, Nature | https://arxiv.org/abs/2003.05528 |
| ELR11 | Espinosa Lara & Rieutord 2011, Gravity darkening in rotating stars, A&A | https://doi.org/10.1051/0004-6361/201117252 |
| Evans13 | Evans et al. 2013, The deep blue color of HD 189733 b | https://arxiv.org/abs/1307.3239 |
| Freyt17 | Freytag et al. 2017, Global 3D RHD models of AGB stars | https://arxiv.org/abs/1702.05433 |
| Ful17 | Fulton et al. 2017, CKS III: a gap in the radius distribution | https://arxiv.org/abs/1703.10375 |
| Gaudi17 | Gaudi et al. 2017, KELT-9 b, Nature | https://arxiv.org/abs/1706.06723 |
| Gin18 | Ginzburg et al. 2018, Core-powered mass loss | https://arxiv.org/abs/1708.01621 |
| GK99 | Gray & Kaye 1999, HR 8799: γ Dor and λ Boo link, AJ | https://doi.org/10.1086/301134 |
| GR20 | Gáspár & Rieke 2020, Fomalhaut planetesimal collision, PNAS | https://doi.org/10.1073/pnas.1912506117 |
| Greene23 | Greene et al. 2023, Thermal emission from TRAPPIST-1 b, Nature | https://arxiv.org/abs/2303.14849 |
| Gun20 | Günther et al. 2020, Stellar flares from the first TESS data release | https://arxiv.org/abs/1901.00443 |
| Haff19 | Haffert et al. 2019, Two accreting protoplanets around PDS 70 | https://arxiv.org/abs/1906.01486 |
| Hart16 | Hartmann, Herczeg & Calvet 2016, Accretion onto pre-main-sequence stars, ARA&A | https://doi.org/10.1146/annurev-astro-081915-023347 |
| Heis15 | Heising et al. 2015, A search for ringed exoplanets using Kepler photometry | https://arxiv.org/abs/1511.01083 |
| Herr11 | Herrero et al. 2011, WASP-33: the first δ Scuti exoplanet host | https://arxiv.org/abs/1010.1173 |
| HH21 | Harre & Heller 2021, Digital color codes of stars | https://arxiv.org/abs/2101.06254 |
| Hon23 | Hon et al. 2023, A close-in giant planet escapes engulfment (8 UMi), Nature | https://arxiv.org/abs/2306.15877 |
| How18 | Howard et al. 2018, First naked-eye superflare from Proxima | https://arxiv.org/abs/1804.02001 |
| Hu24 | Hu et al. 2024, A secondary atmosphere on 55 Cnc e, Nature | https://arxiv.org/abs/2405.04744 |
| Hug18 | Hughes, Duchêne & Matthews 2018, Debris disks, ARA&A | https://arxiv.org/abs/1802.04313 |
| Jones16 | Jones et al. 2016, Age of κ And from interferometry, ApJL | https://doi.org/10.3847/2041-8205/822/1/L3 |
| Joshi97 | Joshi, Haberle & Reynolds 1997, Synchronously rotating terrestrial planets, Icarus | https://doi.org/10.1006/icar.1997.5793 |
| Kemp23 | Kempton et al. 2023, Reflective metal-rich atmosphere of GJ 1214 b, Nature | https://arxiv.org/abs/2305.06240 |
| Kep18 | Keppler et al. 2018, Planetary-mass companion in the PDS 70 gap | https://arxiv.org/abs/1806.11568 |
| Kerv18 | Kervella et al. 2018, Betelgeuse V: rotation and envelope from ALMA | https://arxiv.org/abs/1711.07983 |
| KM15 | Kenworthy & Mamajek 2015, Giant ring system of J1407b | https://arxiv.org/abs/1501.05652 |
| Knut07 | Knutson et al. 2007, Day-night map of HD 189733 b, Nature | https://arxiv.org/abs/0705.0993 |
| Koch10 | Kochukhov & Wade 2010, Magnetic Doppler imaging of α² CVn | https://arxiv.org/abs/1002.0025 |
| Kost20 | Kostov et al. 2020, TOI-1338: TESS's first circumbinary planet | https://arxiv.org/abs/2004.07783 |
| Kraft67 | Kraft 1967, Studies of stellar rotation V, ApJ (Kraft break) | https://doi.org/10.1086/149359 |
| Kreid14 | Kreidberg et al. 2014, Clouds in GJ 1214 b, Nature | https://arxiv.org/abs/1401.0022 |
| Kreid19 | Kreidberg et al. 2019, No thick atmosphere on LHS 3844 b, Nature | https://arxiv.org/abs/1908.06834 |
| Kreid19m | Kreidberg et al. 2019, No evidence for lunar transit in Kepler-1625 | https://arxiv.org/abs/1904.10618 |
| Lau22 | Lau et al. 2022, Nested dust shells around WR 140 with JWST | https://arxiv.org/abs/2210.06452 |
| Laugh09 | Laughlin et al. 2009, Rapid heating of HD 80606 b, Nature | https://doi.org/10.1038/nature07649 |
| Laugh11 | Laughlin, Crismani & Adams 2011, Anomalous radii of transiting planets | https://arxiv.org/abs/1101.5827 |
| Lec12 | Lecavelier des Etangs et al. 2012, Temporal variations in HD 189733 b escape | https://arxiv.org/abs/1206.6274 |
| Leger11 | Léger et al. 2011, Extreme physical properties of CoRoT-7 b | https://arxiv.org/abs/1102.1629 |
| Li10 | Li et al. 2010, WASP-12b prolate, inflated and disrupting, Nature | https://arxiv.org/abs/1002.4608 |
| Lind21 | Lindegren et al. 2021, Gaia EDR3 astrometric solution (RUWE) | https://arxiv.org/abs/2012.03380 |
| LP22 | Luque & Pallé 2022, Density separates rocky and water-rich M-dwarf planets, Science | https://arxiv.org/abs/2209.03871 |
| LR20 | Libby-Roberts et al. 2020, Featureless spectra of two super-puffs | https://arxiv.org/abs/1910.12988 |
| Lucy68 | Lucy 1968, The structure of contact binaries, ApJ | https://doi.org/10.1086/149510 |
| MacG21 | MacGregor et al. 2021, Extremely short-duration flare from Proxima | https://arxiv.org/abs/2104.09519 |
| Madh23 | Madhusudhan et al. 2023, Carbon-bearing molecules in a possible hycean atmosphere (K2-18 b) | https://arxiv.org/abs/2309.05566 |
| Malav18 | Malavolta et al. 2018, K2-141 b discovery | https://arxiv.org/abs/1801.03502 |
| Masu14 | Masuda 2014, Very low-density planets around Kepler-51 | https://arxiv.org/abs/1401.2885 |
| Mat11 | Mathur et al. 2011, Granulation in red giants (Kepler) | https://arxiv.org/abs/1109.1194 |
| McA05 | McAlister et al. 2005, CHARA I: Regulus | https://arxiv.org/abs/astro-ph/0501261 |
| Mek17 | Mékarnia et al. 2017, δ Scuti pulsations of β Pic from ASTEP | https://arxiv.org/abs/1711.05604 |
| Mon07 | Monnier et al. 2007, Imaging the surface of Altair, Science | https://arxiv.org/abs/0706.0867 |
| Mont21 | Montargès et al. 2021, A dusty veil shading Betelgeuse, Nature | https://doi.org/10.1038/s41586-021-03546-8 |
| MK73 | Morgan & Keenan 1973, Spectral classification, ARA&A (luminosity class needs spectra) | https://doi.org/10.1146/annurev.aa.11.090173.000333 |
| Nord09 | Nordlund, Stein & Asplund 2009, Solar surface convection, Living Rev. | https://doi.org/10.12942/lrsp-2009-2 |
| Nort18 | Nortmann et al. 2018, Helium in WASP-69 b, Science | https://arxiv.org/abs/1812.03119 |
| Ohn17 | Ohnaka et al. 2017, Vigorous atmospheric motion in Antares, Nature (ESO eso1726) | https://arxiv.org/abs/1708.06372 |
| Okl18 | Oklopčić & Hirata 2018, The 10830 Å helium line | https://arxiv.org/abs/1711.05269 |
| OW17 | Owen & Wu 2017, The evaporation valley | https://arxiv.org/abs/1705.10810 |
| Owen19 | Owen 2019, Atmospheric escape and close-in exoplanets, AREPS | https://arxiv.org/abs/1807.07609 |
| Pal18 | Paladini et al. 2018, Large granulation cells on π1 Gru, Nature (ESO eso1741) | https://doi.org/10.1038/nature25001 |
| Parm18 | Parmentier et al. 2018, Thermal dissociation to condensation in ultra-hot Jupiters | https://arxiv.org/abs/1805.00096 |
| Pars10 | Parsons et al. 2010, Masses and radii in NN Ser | https://arxiv.org/abs/0909.4307 |
| Pet06 | Peterson et al. 2006, Vega is a rapidly rotating star, Nature | https://arxiv.org/abs/astro-ph/0603520 |
| Pierre11 | Pierrehumbert 2011, A palette of climates for Gliese 581g, ApJL | https://doi.org/10.1088/2041-8205/726/1/L8 |
| Prsa11 | Prša et al. 2011, Kepler eclipsing binaries I | https://arxiv.org/abs/1006.2815 |
| Puls08 | Puls, Vink & Najarro 2008, Mass loss from hot massive stars, A&ARv | https://arxiv.org/abs/0811.0487 |
| Rapp12 | Rappaport et al. 2012, Disintegrating planet KIC 12557548 | https://arxiv.org/abs/1201.2662 |
| Reale14 | Reale 2014, Coronal loops, Living Rev. Sol. Phys. | https://doi.org/10.12942/lrsp-2014-4 |
| Riv13 | Rivinius, Carciofi & Martayan 2013, Classical Be stars, A&ARv | https://arxiv.org/abs/1310.3962 |
| Rock23 | Rockcliffe et al. 2023, Variable escape from AU Mic b | https://arxiv.org/abs/2307.15024 |
| Schw75 | Schwarzschild 1975, Scale of photospheric convection in red giants and supergiants, ApJ | https://doi.org/10.1086/153313 |
| SD14 | Simón-Díaz & Herrero 2014, IACOB I: rotation and macroturbulence in OB stars | https://arxiv.org/abs/1311.3360 |
| SG02 | Showman & Guillot 2002, Circulation of 51 Peg b-like planets | https://arxiv.org/abs/astro-ph/0202236 |
| Short24 | Shorttle et al. 2024, Water vs magma on K2-18 b | https://arxiv.org/abs/2401.05864 |
| SO15 | Sanchis-Ojeda et al. 2015, K2-22 b disintegrating planet | https://arxiv.org/abs/1504.04379 |
| Sol03 | Solanki 2003, Sunspots: an overview, A&ARv | https://doi.org/10.1007/s00159-003-0018-4 |
| Spake18 | Spake et al. 2018, Helium in WASP-107 b, Nature | https://arxiv.org/abs/1805.01298 |
| Spiew18 | Spiewak et al. 2018, PSR J2322−2650 and its planetary-mass companion | https://arxiv.org/abs/1712.04445 |
| ST84 | Smith & Terrile 1984, A circumstellar disk around β Pic, Science | https://doi.org/10.1126/science.226.4681.1421 |
| Str09 | Strassmeier 2009, Starspots, A&ARv | https://doi.org/10.1007/s00159-009-0020-6 |
| Sud00 | Sudarsky, Burrows & Pinto 2000, Albedo and reflection spectra of giant exoplanets | https://arxiv.org/abs/astro-ph/9910504 |
| TF18 | Thorngren & Fortney 2018, Hot Jupiter radius anomalies | https://arxiv.org/abs/1709.04539 |
| TK18 | Teachey & Kipping 2018, Evidence for a large exomoon orbiting Kepler-1625 b | https://arxiv.org/abs/1810.02362 |
| Turn21 | Turner et al. 2021, Radio search: 55 Cnc, υ And, τ Boo (LOFAR) | https://arxiv.org/abs/2012.07926 |
| Tuth99 | Tuthill, Monnier & Danchi 1999, Dusty pinwheel around WR 104, Nature | https://doi.org/10.1038/19033 |
| Tyler23 | Tyler et al. 2023, WASP-69 b escaping tail ≥ 7 R_p | https://arxiv.org/abs/2312.02381 |
| Vand20 | Vanderburg et al. 2020, A giant planet candidate transiting a white dwarf, Nature | https://arxiv.org/abs/2009.07282 |
| Vida17 | Vida et al. 2017, Frequent flaring in TRAPPIST-1 | https://arxiv.org/abs/1703.10130 |
| VM03 | Vidal-Madjar et al. 2003, Extended upper atmosphere of HD 209458 b, Nature | https://doi.org/10.1038/nature01448 |
| Vos22 | Vos et al. 2022, Spitzer variability of young giant exoplanet analogs | https://arxiv.org/abs/2201.04711 |
| vZ24 | von Zeipel 1924, Radiative equilibrium of a rotating system, MNRAS | https://doi.org/10.1093/mnras/84.9.665 |
| Welsh12 | Welsh et al. 2012, Kepler-34 and Kepler-35, Nature | https://arxiv.org/abs/1204.3955 |
| WF92 | Wolszczan & Frail 1992, Planets around PSR 1257+12, Nature | https://doi.org/10.1038/355145a0 |
| Wogan24 | Wogan et al. 2024, K2-18 b as a gas-rich mini-Neptune | https://arxiv.org/abs/2401.11082 |
| Yan18 | Yan & Henning 2018, Extended hydrogen envelope of KELT-9 b | https://arxiv.org/abs/1807.00869 |
| Yang13 | Yang, Cowan & Abbot 2013, Stabilizing cloud feedback on tidally locked planets | https://arxiv.org/abs/1307.0515 |
| Yee20 | Yee et al. 2020, The orbit of WASP-12 b is decaying | https://arxiv.org/abs/1911.09131 |
| Zeng19 | Zeng et al. 2019, Growth model interpretation of planet sizes, PNAS | https://arxiv.org/abs/1906.04253 |
| Zhang23 | Zhang et al. 2023, Giant tidal tails of helium from HAT-P-32 b | https://arxiv.org/abs/2306.03913 |
| Zhou22 | Zhou et al. 2022, Roaring storms in VHS 1256-1257 b | https://arxiv.org/abs/2210.02464 |
| Zieba22 | Zieba et al. 2022, K2-141 b phase curves, rock vapour | https://arxiv.org/abs/2203.00370 |
| Zieba23 | Zieba et al. 2023, No thick CO₂ atmosphere on TRAPPIST-1 c, Nature | https://arxiv.org/abs/2306.10150 |

Data: NASA Exoplanet Archive (https://exoplanetarchive.ipac.caltech.edu/), HYG v4.1 (CC BY-SA 4.0), Gaia DR3 (Vallenari et al. 2023, https://arxiv.org/abs/2208.00211; Apsis [Creevey et al., https://arxiv.org/abs/2206.05864]; variability [Eyer et al., https://arxiv.org/abs/2206.06416]; non-single stars [https://arxiv.org/abs/2206.05595]).
