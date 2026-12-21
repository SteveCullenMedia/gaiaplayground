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

## Not done in this task (status partial)

- More measured coverages: TRAPPIST-1, Proxima Cen, eps Eri, young K/M hosts need a primary measurement chosen (filling factor vs photometric amplitude vs Doppler map are different quantities; Rackham et al. 2018 is a model range, not a measurement).
- Spot contrast from the measured spot temperature (AU Mic: 3000 vs 4000 K is ≈ 0.32 bolometric; drawn darker by the 020 look).
- Faculae brightening toward the limb on Sun-like stars beyond 020's plage rings.
- Item 2 sizing of off-limb loops and prominences (020's arcades and prominences remain, rooted in the same regions, illustrative).
- Item 3 "Magnetic field (model)" overlay with ZDI dipoles (AU Mic, eps Eri, Proxima: sources to read and cite).
- Device timing: SwiftShader only; AU Mic's map bake adds the search once per star (≈ 0.4 s in Node, not device).
