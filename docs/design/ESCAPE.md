# Escaping atmospheres and dust tails (task 025)

Code: `dist/explorer/planet-physics.js` (`FLOWS`, `outflow`, `layout`, `prepare`, `field`, `raster`, `trace`) and `dist/explorer/escape-gl.js` (GPU port of `field`, `?gl=1`). Test: `scripts/escape-test.cjs` (in `orbit-test.mjs`). Goldens: `systems-wasp69b-escape`, `systems-gj436b-escape`, `systems-k2-22b-escape`.

## Rules
- Drawn **only** for the 14 planets below, each with a detection paper. The 481 planets the irradiation screen marks "Possible escape" keep the label, with the note "None has been detected, so none is drawn" (the old hypothetical plume is gone, per the brief).
- `trace()` paints after the transit model and only reads the catalog. Photometry, radii, positions, orbital timing and flux are untouched (`photometry.js` and `orbits.js` never reference it; the test runs trace on frozen planet records). Transit films ("From Earth") draw no outflow.
- Deterministic: a pure function of (planet, position, directions, t, flux ratio, phase). No clock reads. Reduced motion freezes the flow and holds the detected amplitude.
- Inspector: every outflow note (Observed / Derived / Illustration, with credit and DOI or arXiv link) comes through `PlanetGL.notes()`, which the 022 evidence panel already shows.

## How the shape is set (planet radii, orbital frame: X away from the star, Y behind the motion)
| Quantity | Source | Tag |
|---|---|---|
| Head size | `sqrt(1 + line depth / catalog optical depth)`: radius of an opaque disk giving the measured absorption. A diffuse cloud is larger; this is a lower bound on extent. | Derived |
| Lead / trail length | Hours of absorption before ingress / after egress × catalog orbital speed `2πa/P`, or a length the paper quotes. | Derived / Observed |
| Bend | A parcel launched at speed v and turned by the Coriolis force trails on `Y = Ω X² / v`; tip at `X = sqrt(L v a / v_orb)`, held to 0.15–1.5 L. v is the measured line-of-sight speed where published, else 10 km/s for gas (sound speed of ~10⁴ K gas, Owen 2019, arXiv:1807.07609) or 5 km/s for dust (assumed). | Derived (assumed v marked) |
| Display scale | True scale up to 8 planet radii; beyond, uniform scale `(8 + 6 ln(R/8)) / R` so proportions and bend are kept. The note states the percentage. | Illustration |
| Colour, filaments, flow speed, visit-to-visit sequence | Colour codes the line (H Lyα blue, He 10830 violet, Hα its true red, near-UV metals teal, dust amber). | Illustration |
| Dust forward scattering | Henyey-Greenstein, g = 0.5 (assumed), relative to 90°, clamped 0.35–4×. Needs the phase angle, which only `planet-scene.js` passes today. | Illustration |

## Per-planet inputs
| Planet | Line | Measured inputs used | Drawn | Sources |
|---|---|---|---|---|
| GJ 436 b | H Lyα | depth 56.3% (optical 0.69%); starts ~2 h before transit; tail crosses the star 10–25 h after (10 h used) | head 9.0 Rp, trail 162 Rp, lead 32.5 Rp, at 15% scale | Ehrenreich+2015 doi:10.1038/nature14501; Lavie+2017 doi:10.1051/0004-6361/201731340 |
| WASP-69 b | He | absorption 1.28 h after egress = tail ≥ 7.5 Rp; blueshift 23 km/s | trailing tail 7.5 Rp, bend from 23 km/s | Tyler+2023 (preprint) arXiv:2312.02381; Nortmann+2018 doi:10.1126/science.aat5348 |
| HD 209458 b | H Lyα | 15 ± 4% absorption | envelope 3.4 Rp; outline illustrative | Vidal-Madjar+2003 doi:10.1038/nature01448 |
| WASP-107 b | He | excess 5.54 ± 0.27%; absorption > 1 h after transit, tail ~7 Rp | head 1.9 Rp, trailing tail 7 Rp | Allart+2019 doi:10.1051/0004-6361/201834917; Spake+2021 doi:10.3847/1538-3881/ac178a |
| GJ 3470 b | H Lyα | 35 ± 7% blue wing, 23 ± 5% red wing, three transits | envelope 7.8 Rp; outline illustrative | Bourrier+2018 doi:10.1051/0004-6361/201833675 |
| HD 189733 b | H Lyα | 14.4 ± 3.6% at −230 to −140 km/s (2011), none in 2010 | envelope 2.6 Rp, amplitude varies per orbit (sequence illustrative) | Lecavelier des Etangs+2012 doi:10.1051/0004-6361/201219363 |
| AU Mic b | H Lyα | none in visit 1; visit 2: ~30% of blue wing 2.5 h before transit, 61 km/s away from the star | leading cloud 26.5 Rp ahead, 10.8 Rp wide, moving outward; varies per orbit | Rockcliffe+2023 doi:10.3847/1538-3881/ace536 |
| KELT-9 b | Hα | 1.15% excess at line centre | envelope 1.64 Rp | Yan & Henning 2018 doi:10.1038/s41550-018-0503-3 |
| HAT-P-32 b | He | leading + trailing tails spanning > 53 Rp | 26.5 Rp each way (split illustrative), 54% scale | Zhang+2023 arXiv:2306.03913 |
| WASP-121 b | He | absorption for ~60% of the orbit; leading and trailing tails | 58 Rp each way (0.6 × 2πa, split illustrative), 33% scale | Allart+2025 arXiv:2510.09809 |
| WASP-12 b | NUV metals | effective radius 2.69 ± 0.24 RJ (NUVA) | envelope 1.37 Rp; no stream drawn | Fossati+2010 doi:10.1088/2041-8205/714/2/L222 |
| K2-22 b | dust | depth ~0–1.3%; post-egress bump and weaker pre-ingress bump → prominent leading trail plus trailing | lead 8, trail 5 Rp (illustrative), leading brighter; depth varies per orbit | Sanchis-Ojeda+2015 doi:10.1088/0004-637X/812/2/112 |
| Kepler-1520 b (KIC 12557548 b) | dust | depth 1.3% to < 0.2% per 15.685 h orbit; pre-ingress forward-scattering brightening; exponentially fading trailing cloud | trailing 10 Rp (illustrative), depth varies per orbit | Rappaport+2012 doi:10.1088/0004-637X/752/1/1; Brogi+2012 doi:10.1051/0004-6361/201219762 |
| BD+05 4868 A b | dust | variable, asymmetric transits; leading and trailing dust tails; grains ~1–10 µm | lead 6, trail 9 Rp (illustrative) | Hon+2025 arXiv:2501.05431 |

All abstracts were read on arXiv (and Crossref for Vidal-Madjar 2003) on 2026-12-21. KOI-2700 b is not in `planets.json`. Catalog radii for the dust planets (Kepler-1520 b 5.77 R⊕ from an M–R relation, K2-22 b 2.3 R⊕, BD+05 4868 A b none) are not the size of the solid bodies, so dust lengths are in drawn radii and tagged illustrative.

## Cost (headless Chromium + SwiftShader, 1280×720, r = 150 px; not device numbers)
Planet alone 4.7–9 ms. Outflow, high tier: CPU raster 3.7–5.5 ms (47–99% of the planet), GPU 4.4–7.6 ms (56–160%, includes the WebGL→2D readback). Low tier (`?escape=low` or `localStorage['gaia.escape']='low'`: half-size tile, outflow scaled to fit 8 Rp): 1.5–5.6 ms (28–90%). Repeated runs vary by ±30%. About 2.6 ms of every figure is compositing a tile over most of the frame, which SwiftShader does in software; the target of +25% is **not met** here. Options for Steve are in `sessions/025.md`.
