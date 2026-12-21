# Imaged dust disks (task 030)

`dist/explorer/disk.js` draws a circumstellar disk only for catalog hosts whose disk is resolved in published images. Reading notes and sources are `Evidence.disks` (`evidence.js`) and appear in the host's Inspector ("Dust disk · resolved in images"), each row tagged Observed, Derived or Illustration.

## Rules it keeps
- Optically thin dust is additive light. It never occludes, and it never changes a catalog radius, position, orbit, transit curve or measured flux (no code path writes to the model; `scripts/disk-test.cjs` checks the model is untouched).
- Unresolved infrared excess gets no ring, only an Inspector row "Infrared excess: dust present, shape unknown" (HR 8799 warm belt, eps Eri warm dust, HD 69830).
- Deterministic: no random numbers; the AU Mic features move on the simulated clock (`days`) and freeze under reduced motion. The layer is canvas 2D in every view, so the CPU path and `?gl=1` draw the same disk.
- Tiers: `?disks=0` off, `?disks=low` (also when `hardwareConcurrency <= 4`) 7×40 cells instead of 13×84. Space always uses the low tier.

## How it is drawn
Each component is a polar grid (log-spaced radii). Each cell is one Gaussian splat whose screen covariance is the cell's projected radial, azimuthal and vertical (scale height `h·r`) extent, so one path draws face-on rings and edge-on needles. Brightness: radial profile × `(r_in/r)^0.5` × Henyey–Greenstein phase (normalised at 90°), so the side between star and viewer is brighter (forward scattering). Tint = approximate blackbody colour of the host × the measured scattering colour where one exists. Splats go into a ⅓-resolution scratch canvas, added to the view in one upscaled draw. The far half is drawn before the star, the near half after it.

- **Systems** (`observatory.js`, 3 lines): the common illustrative orbital plane, true AU scale in both Orbits and True scale (the AU scale is the same; only bodies differ). The zoom-out floor drops below 0.3 for disk hosts so the whole imaged disk can be framed (AU Mic's belt is 100× beyond its planets).
- **Flybys** (`tours.js`, 4 lines): the film's compressed lanes. Radii map through the planets' lanes in log radius; beyond the outermost planet `lane + 0.25 ln(r/a)` keeps disks outside the orbits they surround (PDS 70's gap still holds b and c). Aspect ratios kept. The film's ILLUSTRATION line gains "imaged dust disk".
- **Space** (`space-orbits.js`, 3 lines): SpaceEphemeris axes at the disk's measured sky inclination; faint; dust nearer the camera than a third of the star's distance is skipped.

The disk node is assumed shared with the drawn orbits (Space draws every node horizontal; no position angle is used). Mutual inclinations between disk and planets are not drawn in Systems or flybys (one plane), except bet Pic's warp.

## Targets in the app's data
Each value is either **V** (verified on 2026-12-21 against the quoted line of the abstract) or **I** (not verified: drawn, but tagged Illustration in the Inspector, never as measured). All DOIs resolve in Crossref.

| Host | Value drawn | Tag | Source line |
|---|---|---|---|
| bet Pic | edge-on | V | Smith & Terrile 1984 https://doi.org/10.1126/science.226.4681.1421 (title: disk around β Pic); Matrà 2019 "near edge-on planetesimal belt" |
| bet Pic | two vertical populations, h 0.019 (w 0.7) and 0.155 (w 0.3) | V (weights I) | Matrà et al. 2019 https://doi.org/10.3847/1538-3881/ab06c0: "RMS inclinations of 8.9 and 1.1 degrees" (h = tan of the RMS inclination) |
| bet Pic | secondary disk tilted 5°, 80–150 AU | V | Golimowski et al. 2006 https://doi.org/10.1086/503801 (arXiv astro-ph/0602292): "secondary disk inclined by ~5 deg", "linear ... from 80 to 150 AU" |
| bet Pic | halo to 250 AU | V | Golimowski 2006: profiles "between 40 and 250 AU" |
| bet Pic | colour ~10% (V) and ~20% (I) redder than the star | V | Golimowski 2006: "~10% and ~20% redder, respectively, than those of Beta Pic" |
| bet Pic | belt radii 50–150 AU, warp brightness, g 0.3 | I | — |
| AU Mic | belt outer edge 40 AU | V | MacGregor et al. 2013 https://doi.org/10.1088/2041-8205/762/2/L21 (arXiv 1211.5148): "dust belt that extends to a radius of 40 AU" |
| AU Mic | aspect ratio 0.031 | V | Daley et al. 2019 https://doi.org/10.3847/1538-4357/ab1074 (arXiv 1904.00027): "h = 0.031 between radii of ~23 au and ~41 au" |
| AU Mic | blue colour; scattered light to 60 AU | V | Fitzgerald et al. 2007 https://doi.org/10.1086/521344 (arXiv 0705.4196): "resolve the disk from 8-60 AU", "a blue color across the near-IR bands" |
| AU Mic | five SE features moving outward, 4–10 km/s drawn | V | Boccaletti et al. 2018 https://arxiv.org/abs/1803.05354: "five southeastern ... structures ... projected speed in the range 4-12 km/s" |
| AU Mic | edge-on (i 89.5°) | V (edge-on) / I (89.5) | MacGregor 2013 "edge-on debris disk" |
| AU Mic | belt inner edge 8.8 AU, feature heights, replay loop, g 0.35 | I | — |
| HR 8799 | belt 145–429 AU, i 40° | V | Booth et al. 2016 https://doi.org/10.1093/mnrasl/slw040: "broad ring between 145 au and 429 au at an inclination of 40°" |
| HR 8799 | warm belt: note only, no ring | V (Derived) | Su et al. 2009 https://doi.org/10.1088/0004-637X/705/1/314 |
| HR 8799 | grey tint, h 0.06, g 0.3 | I | — |
| eps Eri | ring width 12 AU | V | Booth et al. 2017 https://doi.org/10.1093/mnras/stx1072 (arXiv 1705.01560): "width of just 11-13AU" |
| eps Eri | ring radius 69 AU, i 34° | I | not in the abstract; MacGregor et al. 2015 https://doi.org/10.1088/0004-637X/809/1/47 abstract not retrieved |
| eps Eri | warm dust: note only | Derived | Backman et al. 2009 https://doi.org/10.1088/0004-637X/690/2/1522 |
| PDS 70 | outer ring peak 74 AU | V | Keppler et al. 2019 https://doi.org/10.1051/0004-6361/201935034 (arXiv 1902.07639): "outer dust ring peaks at ~0.65\" (74 au)" |
| PDS 70 | b inside the gap | V | Keppler et al. 2018 https://doi.org/10.1051/0004-6361/201832957: "point source within the gap ... ~22 au" |
| PDS 70 | Hα accretion of b and c (cited, not drawn) | V | Haffert et al. 2019 https://doi.org/10.1038/s41550-019-0780-5 (title) |
| PDS 70 | inner disk ≲18 AU, ring edges 54–100 AU, i 51.7° (drawn 128.3° to match the planets' sense), colour, thickness, g 0.4 | I | — |
| all | disk node shared with the drawn orbits | I | assumption; no position angles used |

"I" values that a later session verifies can move to Observed in `Evidence.disks`; values that turn out wrong change in `disk.js`.

## Not drawn
Fomalhaut (not a planet host in this data), TW Hya (absent). Other hosts with resolved disks in the catalog are listed in `sessions/030.md`.
