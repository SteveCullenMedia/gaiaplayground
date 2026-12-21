# Magnetic activity and measured pole tilt (task 029)

Observed first. A feature is drawn from a measurement only where a primary source below gives it; everything else is the task 020 class default and is labelled illustrative in the evidence notes (`StarGL.features(body).notes`, Inspector). Nothing here changes transit photometry, catalog radii, positions, orbital timing or measured flux.

## Measured stellar inclination i★ (item 0, Steve approved Dec 21, 2026)

One table, `StellarClass.INCLINATION` (`dist/explorer/stellar-class.js`), read by the Roche shape (`RAPID[..].shape.incl`) and by `Tours.spinOf`, the single frame both the CPU disk and the `?gl=1` GPU star draw on. i★ is the angle between the spin axis and the line of sight (0 = pole-on).

| Host | i★ (from line of sight) | Source | Method |
|---|---|---|---|
| KELT-9 | 38 +7 −8° (paper: 52 +8 −7° from equator-on) | Ahlers et al. 2020, AJ 160, 4, https://doi.org/10.3847/1538-3881/ab8fa3 (§3.2, Table 2) | gravity-darkened TESS transit |
| WASP-189 | 75.5 +3.1 −2.2° | Lendl et al. 2020, A&A 643, A94, https://doi.org/10.1051/0004-6361/202038677 (Table 2) | gravity-darkened CHEOPS transit |
| kap And | 30.1 +3.1 −4.8° | Jones et al. 2016, ApJL 822, L3, https://doi.org/10.3847/2041-8205/822/1/L3 (Table 3, ω = 0.854 model) | CHARA interferometry, oblate-star model |

Geometry (`spinOf`): the direction of the pole on the sky is the orbit normal turned by the archive λ (task 026) or, without λ, the orbit normal alone (assumed); its line-of-sight component is set to cos i★. The papers' i★ goes with an i < 90° orbit; where the ephemeris draws the 180° − i partner, the star takes 180° − i★. Check: the drawn true obliquity ψ is 84.9° for KELT-9 b (published 87 +10 −11°) and 85.0° for WASP-189 b (published 85.4 ± 4.3°), `scripts/spin-test.cjs`. Caption: `Tours.spinNote` ("λ = … measured (ref). i★ = … measured (ref).").

Not wired: kap And's measured polar position angle on the sky (same Jones et al. table): the Space frame is not tied to celestial north. No i★ is computed here from v sin i, P_rot and R; only published values.

## Spot coverage (item 1)

`dist/explorer/activity.js`. Measured coverage is matched as the fraction of the whole surface drawn as spot (umbra + penumbra) on the baked map; positions, shapes and contrast stay illustrative.

| Host | Measured | Source |
|---|---|---|
| AU Mic | spots 3000 ± 70 K covering 39 ± 4 % (photosphere 4000 K), ±5 % through a rotation | Waalkes et al. 2024, ApJ, https://doi.org/10.3847/1538-4357/ad0bed |

How: `tours.js stellarMap` draws all task 020 regions first (same random order, so every unmeasured star is pixel-identical), `Activity.solve` finds the radius scale on a spherical-cap grid, then a bisection on a scratch copy of the field matches the baked mask itself. Drawn: 39.0 % (`scripts/activity-test.cjs`). The GPU star samples the same map, so `?gl=1` agrees (goldens `systems-au-mic-star`, `-gl`).

Class default (illustrative, labelled): task 020 sizes, about 1–2 % coverage (TRAPPIST-1 1.9 %, Proxima Cen 2.3 %, eps Eri 1.4 %, HD 189733 1.0 %). Hot stars (radiative envelopes) and white dwarfs: no spots.

## Task 033: contrast, field model, more stars

Every number below was read from the paper's abstract on 2026-12-21 (arXiv listing of the published paper).

| Host | Measured | Used for | Source |
|---|---|---|---|
| AU Mic | spots 3000 ± 70 K on a 4000 ± 15 K photosphere | umbra brightness | Waalkes et al. 2024, https://doi.org/10.3847/1538-4357/ad0bed |
| AU Mic | ZDI: field 475 G, mainly poloidal and axisymmetric; dipole 450 G tilted 19° to the rotation axis | field overlay | Klein et al. 2021, MNRAS 502, 188, https://doi.org/10.1093/mnras/staa3702 |
| Proxima Cen | ZDI: large-scale field ≈ 200 G; dipole 135 G tilted 51°; P_rot 89.8 ± 4.0 d | field overlay | Klein et al. 2021, MNRAS 500, 1844, https://doi.org/10.1093/mnras/staa3396 |
| eps Eri | Zeeman broadening B = 1.90 ± 0.13 kG, magnetic filling factor 12.5 ± 1.7 %; weak, mostly axisymmetric, toroidal-dominated large-scale field | note only (no dipole tilt or strength given) | Petit et al. 2021, A&A 648, A55, https://doi.org/10.1051/0004-6361/202040027 |
| TRAPPIST-1 | 2400 K photosphere, ~35 % at 3000 K, < 3 % at ~5800 K (hotter than the photosphere) | note only, not drawn | Wakeford et al. 2019, AJ 157, 11, https://doi.org/10.3847/1538-3881/aaf04d |
| TRAPPIST-1 | alternative: a few cold high-latitude spots, or a few small 3500–4000 K faculae | why not drawn | Ducrot et al. 2018, AJ 156, 218, https://doi.org/10.3847/1538-3881/aade94 |

**Spot contrast.** `Activity.contrast` is the monochromatic Planck ratio at 550 nm (hc/λk = 26160 K, the same constant as `star-gl.js planckV`): AU Mic 3000/4000 K gives 0.113 (bolometric would be 0.32; the visual band is what the disk draws). `Activity.floor` turns it into the darkest umbra field value for the shared shading law (disk-centre intensity 1 + activity in the umbra, 0.8504 for the photosphere after the soft shoulder), applied once after the bake, so CPU and `?gl=1` agree. Only stars with a measured T_spot get a floor; all other maps are unchanged (`activity-test.cjs`). AU Mic's spots were near black (≈ 0.07, the 0.06 intensity floor); now 0.113.

**Spot coverage for TRAPPIST-1, Proxima Cen, eps Eri: not drawn as measured.** No primary spot filling factor was found for Proxima Cen or eps Eri in this pass (eps Eri's 12.5 % is a *magnetic* filling factor, not dark-spot coverage). TRAPPIST-1's published heterogeneity is bright (hotter) regions and is model dependent. **Decision for Steve:** (a) keep TRAPPIST-1 as class default with the reported, not-drawn note (current, recommended until two analyses agree); (b) draw Wakeford et al.'s 35 % hot component as faculae at its Planck contrast (≈ 8.8× the photosphere at 550 nm, a large visual change to a flagship target).

**Faculae.** Task 020's plage already brightens toward the limb (`facula ∝ 60 + 185·(1 − μ)` in both renderers); 033 labels it illustrative on non-flaring stars (no fitted contrast law).

**Off-limb plasma.** Task 020's arcades and limb threads are already rooted in the same footpoint pairs as the spots, emissive and additive, and scale with activity strength (1 on flaring M dwarfs, 0.5–0.75 on Sun-like stars). No loop height is measured for any catalog host, so they are labelled illustrative (`Coronal loops and prominences` note); no pixel change.

**"Magnetic field (model)" overlay** (Systems switch `#sysField`, off by default; `Activity.drawField`, two calls in `tours.js sun()` around the photosphere, so CPU and GPU stars share it). Dipole field lines r = L sin²θ on shells L = 1.45–3.6 (low tier below 44 px: 2 shells × 6 lines), tilted by the ZDI dipole tilt where published (AU Mic 19°, Proxima Cen 51°), else aligned and labelled illustrative; opacity grows with log dipole strength. Loops join each drawn spot pair. The magnetic pole's longitude is illustrative (0, turning with the star). The canvas carries "Magnetic field · model" (and the ZDI values) so stills and films are labelled. Deterministic in t; repeat-tested. Headless Chromium + SwiftShader (not device), AU Mic at 120 px: CPU star 17.8 ms/frame off vs 16.3 on, `?gl=1` 19.6 vs 20.1 (within noise; one stroke per colour).

Goldens: new `systems-au-mic-field` (CPU) and `systems-proxima-field-gl` (GPU); changed `systems-au-mic-star` 0.55 % and `systems-au-mic-star-gl` 1.46 % (spots at the measured contrast instead of black).

## Not done in task 029 (superseded by the task 033 section above where done)

- More measured coverages: TRAPPIST-1, Proxima Cen, eps Eri, young K/M hosts need a primary measurement chosen (filling factor vs photometric amplitude vs Doppler map are different quantities; Rackham et al. 2018 is a model range, not a measurement).
- Spot contrast from the measured spot temperature (AU Mic: 3000 vs 4000 K is ≈ 0.32 bolometric; drawn darker by the 020 look).
- Faculae brightening toward the limb on Sun-like stars beyond 020's plage rings.
- Item 2 sizing of off-limb loops and prominences (020's arcades and prominences remain, rooted in the same regions, illustrative).
- Item 3 "Magnetic field (model)" overlay with ZDI dipoles (AU Mic, eps Eri, Proxima: sources to read and cite).
- Device timing: SwiftShader only; AU Mic's map bake adds the search once per star (≈ 0.4 s in Node, not device).
