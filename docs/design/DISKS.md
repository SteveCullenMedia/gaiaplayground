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
| Host | Drawn | Values | Sources |
|---|---|---|---|
| bet Pic | edge-on (i 90°); belt 50–150 AU, h 0.05; halo to 400 AU; warp: secondary disk tilted 4.6°, 20–130 AU | belt range, tilt, halo extent from the papers; h is a single-Gaussian simplification of Matrà's two populations; warp brightness illustrative | Smith & Terrile 1984 https://doi.org/10.1126/science.226.4681.1421 · Matrà et al. 2019 https://doi.org/10.3847/1538-3881/ab06c0 · Golimowski et al. 2006 https://doi.org/10.1086/503801 · Heap et al. 2000 https://doi.org/10.1086/309188 |
| AU Mic | edge-on (i 89.5°); belt 8.8–40.3 AU, h 0.025; halo to 200 AU; blue; 5 outward-moving features | colour blue (measured); feature speeds 4–10 km/s at ~10–60 AU; heights and replay loop illustrative | Kalas et al. 2004 https://doi.org/10.1126/science.1093420 · MacGregor et al. 2013 https://doi.org/10.1088/2041-8205/762/2/L21 · Daley et al. 2019 https://doi.org/10.3847/1538-4357/ab1074 · Fitzgerald et al. 2007 https://doi.org/10.1086/521344 · Boccaletti et al. 2015 https://doi.org/10.1038/nature15705 |
| HR 8799 | cold belt 145–429 AU, i 40°; warm belt not drawn (SED only) | belt edges and i from the Booth abstract | Booth et al. 2016 https://doi.org/10.1093/mnrasl/slw040 · Faramaz et al. 2021 https://doi.org/10.3847/1538-3881/abf4e0 · Su et al. 2009 https://doi.org/10.1088/0004-637X/705/1/314 |
| eps Eri | ring 63–75 AU (69 AU, ~12 AU wide), i 34° | width 11–13 AU from the Booth abstract | Booth et al. 2017 https://doi.org/10.1093/mnras/stx1072 · MacGregor et al. 2015 https://doi.org/10.1088/0004-637X/809/1/47 · Greaves et al. 1998 https://doi.org/10.1086/311652 · Backman et al. 2009 https://doi.org/10.1088/0004-637X/690/2/1522 |
| PDS 70 | inner disk ≲18 AU; gap; outer ring 54–100 AU (mm peak ~74 AU); i 51.7° drawn as 128.3° to match the planets' sense of orbit | colour and thickness illustrative; Hα accretion of b and c cited, not drawn | Keppler et al. 2018 https://doi.org/10.1051/0004-6361/201832957 · Keppler et al. 2019 https://doi.org/10.1051/0004-6361/201935034 · Haffert et al. 2019 https://doi.org/10.1038/s41550-019-0780-5 · Benisty et al. 2021 https://doi.org/10.3847/2041-8213/ac0f83 |

Every DOI above resolved in Crossref on 2026-12-21. The HR 8799 belt numbers and the eps Eri ring width were checked against the abstracts that day; the other radii, the 4.6° warp, AU Mic's 0.025 aspect ratio and the PDS 70 radii and inclination are transcribed from the papers from memory and need a source check before they are quoted in copy. Forward-scattering strength (`g` 0.3–0.4) and the grey tint of millimetre-only disks are illustrative.

## Not drawn
Fomalhaut (not a planet host in this data), TW Hya (absent). Other hosts with resolved disks in the catalog are listed in `sessions/030.md`.
