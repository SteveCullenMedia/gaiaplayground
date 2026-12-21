# Review 002 · Science accuracy and provenance across Explorer

Reviewer: task 002 worker, Dec 21, 2026. Read-only. Node 22.23.5 (not CI's Node 24). Harness: `node docs/reviews/002/science-check.mjs` (loads shipped `dist/` modules in a Node VM; runs in under 1 s). No browser or device was used for any finding below; nothing here is an iPad or Mac result.

Tags: **MEASURED** = reproduced with the harness or a command shown. **CODE** = read from source, not run. **HYPOTHESIS** = expectation not yet tested.

## 1. Summary for Steve

1. The core transit maths is sound: the limb-darkened occultation agrees with a brute-force integral to better than 0.6 %, the G→V conversion is exactly Riello et al. (2021), the BJD-TDB clock is built correctly, and no artistic effect writes into radii, positions, timing or flux. Keep these.
2. Two transit models in Explorer disagree on the same planet's duration by up to 9 % (HD 80606 b: 13.0 h vs 12.0 h; catalog 12.0 h) because they take a/R★, Rp/R★ and b-or-i from different archive columns. A serious amateur comparing Systems with Space will notice.
3. The hot-star wave look is applied inconsistently: five hot compact stars (white dwarfs and hot subdwarfs) get the wave surface in portraits and flight films but not in Systems. Pulsars and hosts with no temperature are drawn as a 5,600 K Sun-like star with "chromosphere and magnetic activity".
4. The 7,800 K cut is defensible only as an art switch. The stars that really pulsate (δ Scuti: WASP-33, β Pic) sit on both sides of it, and the stars with *measured* gravity darkening in transit (KELT-9, WASP-189, KOI-13) are not flagged; only kap And is.
5. The best upgrade: a small, cited stellar-class table (Teff + log g + v sin i + Gaia DR3 parameters) that drives both the look and the caption, plus per-star limb darkening in the chart and one shared transit geometry.

## 2. Ranked findings

| # | Sev | Area | file:function:line | Tag | What the user sees | Suggested change | Test that catches it | Effort | Risk |
|---|---|---|---|---|---|---|---|---|---|
| 1 | should | Transit geometry | `space-ephemeris.js:build:115-130` vs `sight.js:geometry:22-40` | MEASURED | Same planet, two T14 values: HD 80606 b 13.04 h (Photometry) vs 12.02 h (Space HUD), catalog 11.98 h; KELT-9 b 3.92 vs 4.14 h (catalog 4.16); HD 189733 b 1.82 vs 1.79 h | One geometry builder shared by both: take a/R★, Rp/R★, b, i, e, ω from a single self-consistent parameter set (archive `ps` default row, `default_flag=1`) and record which reference it came from | Harness section C: assert both modules' T14 agree within 1 % and each within 3 % of catalog `hours` for every transiting planet | M | Low: both are model-only paths |
| 2 | should | Star class | `tours.js:hotSurface:95-97`; callers `observatory.js:510`, `flight-story.js:81` pass no `rs` | MEASURED | ZTF J1230-2655, ZTF J1828+2308, DP Leo (white dwarfs), NY Vir, 2MASS J1938+4603 (hot subdwarfs) look different in portrait/flight films vs Systems | Classify once per host from catalog fields (log g, rs, name) and pass the class, not raw temp, to every renderer | Harness section E: `differ w/o radius` must be `[]` | S | Low |
| 3 | should | Unknown stays unknown | `tours.js:disk:~427` `T=(p.temp||5600)/100`; `space-hud.js:199` | CODE + MEASURED (11 hosts lack Teff) | PSR B1257+12, PSR B0329+54, PSR J2322-2650 and 8 other hosts rendered as a Sun-like disk labelled "Simulated chromosphere and magnetic activity" | Neutral grey "temperature unknown" disk and caption; pulsars as a point source with a "neutron star, not drawn to scale" note | Unit test: `look`/`sun` for `temp=undefined` returns the neutral class; HUD text contains "unknown" | S | Low |
| 4 | should | Photometry | `photometry.js:configure:13` default `u=.54`; `space-ephemeris.js:flux:163` hard-codes `.54` | MEASURED | Depth for a central transit varies with u: depth/k² = 1.11 (u=0.3), 1.22 (u=0.54), 1.30 (u=0.7). One u for a 2,600 K M dwarf and an 11,000 K A star; visible against TESS dots | Per-star quadratic coefficients interpolated from Claret (2017) TESS tables by Teff, log g ([Fe/H]=0), with the source in the caption; keep the Research slider | Residual test: for bundled TESS visits, the model with tabulated LD must not increase RMS residual vs u=0.54 | M | Medium: changes chart shapes; snapshot tests need updating |
| 5 | should | Rapid rotators | `tours.js:stellarMap:126` `rapid=body.name==='kap And'` | CODE | Hosts with gravity darkening measured in their own transits (KELT-9: Ahlers et al. 2020; WASP-189: Lendl et al. 2020; KOI-13: Barnes et al. 2011, Masuda 2015) show no pole brightening; kap And does | Data-driven `rapid` list with citation per star (Section 3.2) | Unit test: every `rapid` host has a DOI; KELT-9 and WASP-189 included | S | Low |
| 6 | should | Gravity darkening strength | `tours.js:disk:~455` `.32*(pole*pole-.33)` | MEASURED | Pole/equator brightness ×1.36, no colour change, random spin-axis tilt | Drive contrast from ω via Espinosa Lara & Rieutord (2011): kap And ω≈0.85 gives Teq/Tpole≈0.86, V-band pole/equator ≈1.5, equator visibly redder; orient the pole by measured i where known (kap And i≈30°, near pole-on) | Harness section H: app multiplier within 15 % of ELR prediction for each `rapid` star | M | Low (art only) |
| 7 | should | Pulsator classes | `tours.js:hotSurface` 7800 K cut | CODE | WASP-33 (7430 K, δ Scuti, Collier Cameron et al. 2010) and HR 8799/51 Eri get solar-type spots; 10,000+ K A0/B stars get "surface waves" | Split by instability strip (Murphy et al. 2019) and class; see Section 3.1 | Table-driven unit test on known pulsators | M | Low |
| 8 | should | Disclosure | `space-hud.js:facts:141-142` | CODE | Every non-TRAPPIST host links "Solar prominences · NASA", including hot A stars, white dwarfs, pulsars and kap And | Link the class's own primary source (Jones et al. 2016 for kap And, etc.) | DOM test: `ref` href matches the class table entry | S | Low |
| 9 | nit | Ring scenario | `sight.js:geometry/ringFor`, `photometry.js:configure:28-35` | MEASURED | WASP-107 b ring hypothesis: 0.45 % of light already blocked before the tick labelled "1" (contacts are for the planet body only) | Compute contacts with the ring's outer projected extent in ring mode, or label ticks "planet contacts" | Harness section D: loss before contact 1 == 0 | S | Low |
| 10 | nit | Colour thresholds | `tours.js:663` (7200/4600), `observatory.js:473,521` (7000/4600), `flight-story.js:44` (7200/4600), `tours.js:96` (7800), `stellarMap` ramp 5800–7850 | CODE | A 7,100 K star is "blue" in one view and "yellow" in another | One shared `StellarClass` helper | Grep test: no literal temperature thresholds outside the helper | S | Low |
| 11 | nit | Hot-star spots | `tours.js:stellarMap:127` `strength:0` | CODE | Hot surfaces never show spots | A/late-B stars can host weak spots from subsurface convection (Cantiello & Braithwaite 2019); optional faint low-contrast spots for 7,800–11,000 K | Visual review only | S | Low |
| 12 | nit | Evidence sources | `evidence.js` (55 Cnc e entry), `sight.js:ringStudies` | CODE | 55 Cnc e cites a NASA press page; WASP-69 b cites a 2023 preprint; ring scenario cites arXiv 2606.11330 (not verified by this review) | Replace press pages with the refereed paper DOI; re-check preprints | Script: every `source` is a DOI, arXiv or archive URL | S | Low |
| 13 | nit | Sun absolute magnitude | `app.js:1675` `4.83` (V), `4.67` (G) | CODE | Moved-observer Sun magnitude | Willmer (2018, ApJS 236, 47) gives M_V,☉ ≈ 4.81 (HYPOTHESIS: value from memory, DOI not resolved in this session); 0.02 mag is below display precision. Verify and cite in a comment | none needed | S | None |

## 3. Details for the top findings

### 3.1 Q1 · Is the hot-star treatment defensible?

As an *art switch*, yes; as physics, it needs a class table. Catalog facts (MEASURED, harness E and `scratchpad` scan of `hosts7.json` + `planets.json`):

- 27 hosts have Teff ≥ 7,800 K; 7 are excluded (NN Ser by name; NY Vir, 2MASS J1938+4603, ZTF J1828+2308, DP Leo, ZTF J1230-2655 by `rs<0.3`; WD 0806-661 by name). 20 remain on the wave model.
- The 20 include Herbig Ae/Be pre-main-sequence stars with disks (AB Aur, HD 100546, HD 97048, HD 135344 A; class: Vioque et al. 2018, doi:10.1051/0004-6361/201832870), late-B Upper Sco members (HIP 77900, HIP 79098 AB) and ultra-hot-Jupiter A hosts (KELT-9, WASP-189, KELT-20, MASCARA-4). Log g from catalog M and R is 3.9–4.5 for all with both values: dwarfs or pre-MS, no giants. The code comment "Temperature alone is not a giant class" is right and the current list happens to contain none.
- The `rs<0.3` rule silently depends on a radius. Five compact hosts lose it in callers that pass `{name,temp}` only (finding 2).

What catalog evidence should choose the regime (each sourced):

| Regime | Evidence | Look | Source |
|---|---|---|---|
| δ Scuti / γ Dor strip, ~6,300–8,600 K, log g > 3.5 | Teff + Gaia luminosity | p-mode ripples, low-order | Murphy et al. 2019, doi:10.1093/mnras/stz590; Aerts 2021, doi:10.1103/RevModPhys.93.015001 |
| Known δ Scuti hosts | literature flag | as above, labelled "observed pulsator" | WASP-33: Collier Cameron et al. 2010, doi:10.1111/j.1365-2966.2010.16922.x |
| Rapid rotator, measured | v sin i, interferometric ω/i, or gravity-darkened transit | gravity darkening (3.2) | Jones et al. 2016; Ahlers et al. 2020; Lendl et al. 2020; Barnes et al. 2011 |
| A0–late B, quiet | Teff 8,600–11,000 K | smooth, optional faint spots | Cantiello & Braithwaite 2019, doi:10.3847/1538-4357/ab3924 |
| Massive / evolved B | Teff > 11,000 K + low log g | stochastic low-frequency variability | Bowman et al. 2019, doi:10.1038/s41550-019-0768-1 (blue supergiants: the repo's current citation is for evolved massive stars, not A dwarfs) |
| Herbig Ae/Be | catalog / literature | disk + accretion hot spots, variability | Vioque et al. 2018 |
| Hot subdwarf, white dwarf | log g ≥ 5 or rs < 0.3 R☉ | tiny, uniform, no granulation or loops | Tremblay et al. 2013, doi:10.1051/0004-6361/201322318 |

Gaia DR3 supplies Teff, log g, [M/H], radius, luminosity and `vbroad` (Creevey et al. 2023, doi:10.1051/0004-6361/202243688; Fouesneau et al. 2023, doi:10.1051/0004-6361/202243919). A Teff/colour cut alone cannot separate a δ Scuti dwarf from an A giant; log g or absolute magnitude must join it, as `EXPLORER-PLANET-SCENES.txt:204` already says.

### 3.2 Q2 · Physically constrained rapid rotators

kap And: v sin i ≈ 162 km s⁻¹, rotation ≈ 85 % of critical, inclination ≈ 30° (Jones et al. 2016, doi:10.3847/2041-8205/822/1/L3, abstract). Harness H (MEASURED, Roche potential with Ω/Ω_crit = 0.85; my implementation of von Zeipel 1924, doi:10.1093/mnras/84.9.665, and of Espinosa Lara & Rieutord 2011, doi:10.1051/0004-6361/201117252):

| Quantity | Value |
|---|---|
| R_eq / R_pole | 1.17 |
| T_eq / T_pole, von Zeipel β = 0.25 | 0.83 |
| T_eq / T_pole, ELR 2011 | 0.86 |
| V-band (550 nm) pole/equator intensity at T_pole 11,000 K (ELR) | ≈ 1.52 |
| App multiplier `.32*(pole²−.33)` | 1.36, grey (no colour shift) |
| Projected axis ratio at i = 30° | 0.965 |

Conclusions: the app's contrast is the right order but low and colourless. At kap And's measured inclination the silhouette is only 3.5 % out of round, so **keeping the circular catalog-radius disk is a defensible approximation for kap And**, provided the visible pole sits ~30° from disk centre instead of a random tilt. For Regulus (equator-on, Ω/Ω_crit ≈ 0.86, McAlister et al. 2005, doi:10.1086/430730; i ≈ 90°) the same model gives b/a ≈ 0.85, which is not negligible. Vega is seen nearly pole-on (Peterson et al. 2006, doi:10.1038/nature04661); Altair's image shows gravity darkening that standard models fit only with changes to the law or differential rotation (Monnier et al. 2007, doi:10.1126/science.1143205, abstract). Treat specific ω, i values for Vega/Altair/Regulus as to be copied from the papers' tables before coding; this review confirmed only kap And's from its abstract.

How to keep science intact:
- The chart stays on the published spherical fit (`Sightlines` k, b, T14). Gravity-darkened transit fits exist for KELT-9 (Ahlers et al. 2020, doi:10.3847/1538-3881/ab8fa3), WASP-189 (Lendl et al. 2020, doi:10.1051/0004-6361/202038677) and KOI-13 (Barnes et al. 2011, doi:10.1088/0067-0049/197/1/10; Masuda 2015, doi:10.1088/0004-637X/805/1/28). Show "asymmetric transit measured: see paper" rather than modelling it (theory: Barnes 2009, doi:10.1088/0004-637X/705/1/683).
- If an oblate silhouette is ever drawn, make the catalog radius the *volume-equivalent* (or the paper's stated mean) radius and say so; never feed R_eq or R_pole to `Sight.geometry`.
- Spin-axis orientation is constrained only by i (and, for transits, the measured spin-orbit angle). Position angle on the sky is not known from these sources; keep it labelled illustrative.

### 3.3 Q3 · Do artistic effects leak into science? No (CODE, plus MEASURED spot-checks)

Data flow: `planets.json`/`hosts7.json` → `Orbits.system` (copies each planet `{name,...catalog[name]}`; derives `a`, `period`, `flux` only when missing and sets `derived`/`periodDerived`/`fluxDerived`) → `Sight.geometry` (reads `Sightlines` and catalog fields, returns a fresh object) → `Photometry.configure` (mutates only that fresh `g`) → chart/HUD. A grep for writes to `.r .radius .rs .temp .period .a .i .ecc .flux .k .b .duration` across `dist/explorer/*.js` and the shared modules finds only: `orbits.js` (derivations above), `photometry.js` (the private `g`), `space-orbits.js:143,151` (`item.r`, display radius of a draw list, floored at the true size), `observatory.js:142,179` (`g.ppm` from the user's slider, `g.obs` TESS rows). Texture code (`Tours.surface/disk/look`, `PlanetArt.bake/paint`, `PlanetPhysics.profile`) writes only to its own caches. `Sight.draw` paints the star texture first and computes flux from `Photometry` independently. The only deliberate model change is the labelled ring scenario, which conserves the opaque area: depth with rings 0.02138 vs plain 0.02137 for WASP-107 b at u=0 (MEASURED, harness D). Exported films reuse the same render paths, so the same holds there (CODE).

### 3.4 Q4 · Labelling gaps

Good: films carry "ILLUSTRATION / Enlarged bodies · compressed orbits" independent of the titles toggle (`tours.js:render`, alpha from shot timing, not `titles`); documentaries carry "NASA Exoplanet Archive / Modeled system" always, "Modeled projection/starlight", TESS sector credit; Space HUD date says "Model date · BJD (TDB)"; timing uncertainty shown with the propagation `hypot(n·σP, σT0)` (correct for uncorrelated errors).
Gaps (CODE): (a) documentary "Illustrative phases · Bodies enlarged" disappears when titles are off (`documentary.js:153` inside `if(titles)`); (b) no film or HUD text tells the viewer the *star* surface is illustrative except the HUD `scale` line and a portrait `aria-label`; (c) unknown-temperature and pulsar hosts are labelled "Simulated chromosphere and magnetic activity" (finding 3); (d) derived quantities are marked "est." in some captions (`tours.js:fact`) but the Systems star fact (`space-hud.js:198`) shows Teff and R★ with no source or uncertainty; (e) limb-darkening coefficient and its origin are not shown next to the "Model + TESS" chart outside Research.

### 3.5 Q5 · Number spot-checks

| Item | Result | Tag |
|---|---|---|
| `Photometry.blocked` (linear LD occultation) | ≤0.6 % vs 4000² grid for k=0.02–0.1, d=0–1.05, u=0/0.54; exact for u=0. Matches the Mandel & Agol (2002, doi:10.1086/345520) quantity it approximates | MEASURED |
| Sight duration formula | Identical to Winn (2010, arXiv:1001.2010) eq. 14; HD 80606 b eccentric T14 from `Photometry` reproduces Winn's eq. 16 scaling (13.0 h with b=0.75). The catalog b (0.75) and i (89.24°) are mutually inconsistent for this planet; the two modules pick different ones | MEASURED |
| Linear u = 0.54 everywhere | depth/k² 1.22 vs 1.11 at u=0.3: ~10 % depth difference. Coefficients depend on Teff, log g, [Fe/H] and band (Claret 2017, doi:10.1051/0004-6361/201629705). A two-parameter law with Kipping (2013, doi:10.1093/mnras/stt1435) sampling is the standard upgrade. VizieR was unreachable from this session, so no table values are quoted | MEASURED / CODE |
| Texture limb darkening (`tours.js:disk`) | quadratic a = 0.48→0.29 (3,000→10,000 K), b = 0.23 (spotted) or 0.16 (wave). I(μ=0.2) = 0.47–0.67 vs chart's 0.57. Illustration only, never sampled by the chart; fine, but say "illustrative limb darkening" | MEASURED |
| Blackbody RGB | Tanner Helland's fit (blog, not peer-reviewed) vs CIE 1931 Planck→sRGB via Wyman, Sloan & Shirley 2013 (JCGT 2(2), https://jcgt.org/published/0002/02/01/): within 7/255 per channel from 2,600 to 30,000 K. Keep, cite both | MEASURED |
| G−V | `app.js:1579` equals Riello et al. 2021 (doi:10.1051/0004-6361/202039587) Table C.2 exactly, with its −0.5 < BP−RP < 5 range; σ = 0.03 mag not displayed | MEASURED |
| Magnitude shift | `m + 2.5 log10(r²/d²)`: inverse-square, correct; no extinction (README says "no dust correction") | CODE |
| BJD-TDB clock | `space-ephemeris.js:today`: UTC days since J2000 + 69.184 s (TT−UTC since 2017) + Rømer delay r⊕·n̂/c, correct sign per Eastman et al. 2010 (doi:10.1086/655938). Ignores TDB−TT (≤1.7 ms) and Shapiro delay: negligible for amateurs | CODE |

### 3.6 Patch sketch for findings 2, 3, 5, 7, 8

```js
// shared stellar-class.js (Explorer only), one decision per host, cited
const StellarClass=(()=>{
 const rapid={'kap And':{omega:.85,i:30,doi:'10.3847/2041-8205/822/1/L3'},
  'KELT-9':{doi:'10.3847/1538-3881/ab8fa3'},'WASP-189':{doi:'10.1051/0004-6361/202038677'},
  'KOI-13':{doi:'10.1088/0067-0049/197/1/10'}};
 const pulsator={'WASP-33':'10.1111/j.1365-2966.2010.16922.x'};
 function of(h){ // h: {name,temp,rs,ms}
  const logg=h.rs>0&&h.ms>0?4.438+Math.log10(h.ms/h.rs**2):null;
  if(/^PSR /.test(h.name))return {kind:'pulsar'};
  if(!(h.temp>0))return {kind:'unknown'};
  if((logg!=null&&logg>=5)||(h.rs>0&&h.rs<.3)||/^(WD |NN Ser$)/.test(h.name))return {kind:'compact'};
  if(rapid[h.name])return {kind:'rapid',...rapid[h.name]};
  if(pulsator[h.name])return {kind:'pulsator',doi:pulsator[h.name]};
  return {kind:h.temp>=7800?'hot':'cool'};
 }
 return {of};
})();
```
Compute once in `Orbits.system`/host index (with rs, ms) and pass `class` to `Tours.sun`, portraits and flight-story.

## 4. Tests that pass today but would miss a visible regression

1. `scripts/orbit-test.mjs` does not compare `Photometry` and `SpaceEphemeris` durations. Add harness C as an assertion (agreement ≤1 %).
2. Nothing checks that every renderer classifies a host the same way. Add harness E (`differ w/o radius` empty).
3. No test pins `Photometry.blocked` to an independent integral; a refactor could break limb darkening silently. Add the 16-case grid from `docs/reviews/002/science-check.mjs` section A at n=2000 with 1 % tolerance.
4. No test checks the G−V coefficients against Riello et al.; add a string or value equality check at BP−RP = 0, 1, 2, 4.
5. No test for unknown-Teff hosts: assert PSR B1257+12's HUD star line contains "unknown", not "chromosphere".
6. No test that each film frame shows an illustration disclosure when titles are off: render a documentary frame with `titles=false` and assert the canvas text log contains "Illustrative" or "Modeled".

## 5. Keep

- `Sight.overlap` and `Photometry.blocked`: exact/accurate, compact, fast.
- Separation of art and science: textures never feed the chart; the ring scenario conserves opaque area and is labelled.
- The provenance language in `Signals.show` ("Observation / Interpretation / In the illustration") and `PlanetPhysics.describe`. It is the right pattern; extend it to stars.
- Timing uncertainty propagation and the "Linear timing can drift; TTVs omitted" note.
- Rejecting epoch/period mismatches (`|P_epoch/P−1|≤0.001`, K2-22 b alias) in `SpaceEphemeris.build`.
- Riello G−V with its validity range; Helland colour ramp (close to CIE within 3 %).
- Keeping kap And on a circular catalog-radius disk: defensible at i≈30°.

## 6. Biggest opportunities

1. **Star cards from Gaia DR3 astrophysical parameters.** Show Teff, log g, [M/H], R, L, `vbroad` with their 16th–84th percentiles and the source (GSP-Phot/GSP-Spec/FLAME; Creevey et al. 2023; Fouesneau et al. 2023), side by side with the archive values. Impact: amateurs see uncertainty and disagreement. Effort M (packing script + UI). Risk: DR3 parameters are poor for hot and binary stars; show flags. Acceptance: for 20 named hosts the card shows both sources and any >2σ Teff disagreement is flagged.
2. **HR-diagram placement** of the selected host on the existing Gaia CMD, with MIST or PARSEC isochrones and the δ Scuti strip (Murphy et al. 2019) drawn. Impact: "why does this star look like this" in one view. Effort M. Acceptance: kap And, WASP-33 and TRAPPIST-1 land in the right regions; caption says "absolute G, no extinction".
3. **Per-star limb darkening + one geometry source** (findings 1, 4). Impact: the "Model + TESS" overlay becomes trustworthy to a serious amateur. Effort M. Acceptance: residual RMS on bundled visits not worse than today for any planet, better on average.
4. **Measured stellar phenomena as their own classes**, each with a primary source and a short "what is measured" line: gravity-darkened transits (KELT-9, WASP-189, KOI-13), δ Scuti host (WASP-33), Herbig Ae/Be disks (AB Aur, HD 100546), sdB pulsator in an eclipsing binary (NY Vir), white-dwarf transit (WD 1856+534). Effort M–L. Acceptance: every class lists its DOI in HUD and film credits; class assignment covered by a table test.
5. **Uncertainty everywhere a number appears**: archive ± on R★, Rp, a/R★, b; a "parameter set" chip naming the reference. Effort M. Acceptance: no physical number on a star or planet card without either an error or "error not reported".

## Primary sources cited

Jones et al. 2016 10.3847/2041-8205/822/1/L3 · von Zeipel 1924 10.1093/mnras/84.9.665 · Espinosa Lara & Rieutord 2011 10.1051/0004-6361/201117252 · McAlister et al. 2005 10.1086/430730 · Peterson et al. 2006 10.1038/nature04661 · Monnier et al. 2007 10.1126/science.1143205 · Barnes 2009 10.1088/0004-637X/705/1/683 · Barnes et al. 2011 10.1088/0067-0049/197/1/10 · Masuda 2015 10.1088/0004-637X/805/1/28 · Ahlers et al. 2020 10.3847/1538-3881/ab8fa3 · Lendl et al. 2020 10.1051/0004-6361/202038677 · Collier Cameron et al. 2010 10.1111/j.1365-2966.2010.16922.x · Murphy et al. 2019 10.1093/mnras/stz590 · Aerts 2021 10.1103/RevModPhys.93.015001 · Cantiello & Braithwaite 2019 10.3847/1538-4357/ab3924 · Bowman et al. 2019 10.1038/s41550-019-0768-1 · Vioque et al. 2018 10.1051/0004-6361/201832870 · Tremblay et al. 2013 10.1051/0004-6361/201322318 · Creevey et al. 2023 10.1051/0004-6361/202243688 · Fouesneau et al. 2023 10.1051/0004-6361/202243919 · Riello et al. 2021 10.1051/0004-6361/202039587 · Claret 2017 10.1051/0004-6361/201629705 · Kipping 2013 10.1093/mnras/stt1435 · Mandel & Agol 2002 10.1086/345520 · Winn 2010 arXiv:1001.2010 · Eastman et al. 2010 10.1086/655938 · Wyman, Sloan & Shirley 2013 https://jcgt.org/published/0002/02/01/ · Willmer 2018 ApJS 236, 47 (unverified) · Kraft 1967 10.1086/149359 · Pecaut & Mamajek 2013 10.1088/0067-0049/208/1/9. All DOIs above were resolved through Crossref in this session.
