# GPU stellar surface renderer (task 008)

Status: foundation behind a flag. Default Explorer behaviour is unchanged. `?gl=1` (or `localStorage['gaia.gl']='1'`) renders stellar photospheres (task 008) and planet surfaces (task 015, see **Planets** below) with WebGL2.

## Why
`tours.js` `disk()` paints each stellar surface per pixel in JavaScript on a fixed 96 or 384 px mesh (`r<58?96:384`). That caps detail at 384 px whatever the zoom, causes a visible detail step at r = 58, shares one mesh cache per size between stars, and costs main-thread CPU on iPad. The GPU path evaluates the same maths per fragment at the on-screen size.

## Architecture
- `dist/explorer/star-gl.js` defines the global `StarGL`, a plain script with no dependencies, loaded before `tours.js`.
- **One WebGL2 context** on an offscreen `<canvas>` that is never attached to the DOM (Safari limits how many contexts can be live). The options are `alpha`, `premultipliedAlpha`, no depth, stencil or antialias, and `preserveDrawingBuffer:false`.
- **The hook** is in `tours.js` `disk()`, stellar bodies only, 7 lines. When `StarGL.active()`, it calls `StarGL.disk({key, map, frame, t, temp, radius, context})`. A canvas means "draw this". `null` means "use the CPU path". `sun()` passes its 2D context so the size can follow the real device-pixel transform.
- **Draw in the same task as the drawImage.** `StarGL.disk` renders, then the caller calls `drawImage` straight away. The drawing buffer is not preserved, so StarGL renders on every call and keeps no per-frame image cache. Rendering costs a single full-screen triangle.
- **Size.** The target is 2·r·(context scale), using the 2D context's `getTransform()` with `devicePixelRatio` as a fallback. It is rounded up to eighth-octave steps (about 9%) and kept between 16 and 1024 px. The steps only limit how often the buffer is reallocated during a zoom. Detail is set by the 768×384 map, so there is no visible step like the CPU's 96 to 384 switch. Taking the scale from the target context, not the window, makes a Studio export the same size on every display.

## Inputs and formats
The inputs match the CPU path exactly: the 3×3 frame from `starFrame()`, spin `photosphere.spin·t` wrapped to [0,1) and added to longitude, and the baked `surface()` maps.

| Texture | Format | Channels | Range |
|---|---|---|---|
| field | RGBA16F | `field`, `A`, `B`, 0 | about ±2, ±0.14 |
| wave (hot stars only) | RG16F | `C`, `D` | integers ±112 (exact in half) |

- Half floats are texture-filterable in core WebGL2. 32-bit float filtering needs `OES_texture_float_linear`, which iOS often lacks.
- Filtering is LINEAR with no mipmaps, the same as the CPU bilinear lookup. Wrapping is REPEAT in longitude and CLAMP in latitude.
- Texel centres sit at integer map coordinates, so `st = (u·W+½)/W, (v·(H−1)+½)/H`. This is the CPU's `ix, iy, fx, fy` lookup.
- Data is uploaded once per star as Float32 and converted to half floats by the driver.

Texture cache: keyed by `name/temp` and checked against the `map` object (re-uploaded if `surface()` rebuilt it). It is an LRU of 4 stars, about 3.5 MB of GPU memory each. Everything is released on context loss or failure.

## Maths
The fragment shader is a line-by-line port of the stellar branch of `disk()`:
- pixel-centre normal, silhouette coverage `min(1, ½ + (1−x²−y²)·n/4)`
- `starUV()` longitude and latitude
- granulation activity, quadratic limb darkening, faculae and cool-spot colouring
- the hot-star wave ripple
- gravity darkening (kap And only), using the rotated latitude `q.y`
- the Kelvin-to-RGB fit

`StarGL.uniforms()` derives the per-frame constants exactly as `disk()` does.

Deliberate differences, all below one 8-bit level except the first:
1. **Resolution follows the radius**, so the image is sharper above the old 384 px cap and has no r = 58 step.
2. Maps are stored as half floats (about 5×10⁻⁴ relative), and the GPU computes in float32 where the CPU uses float64.
3. At an exact pole, where `atan(0,0)` has no longitude, the GPU uses 0. JavaScript can return π there. This affects a single pixel at most.
4. The silhouette antialiasing scales with the render size, so the edge is always about one device pixel wide.

The output is a pure function of (map, frame, t, temp, size). It reads no clock, so a seek or export repeats frames exactly on the same device. Different GPUs can differ by about one level, and the CPU path is the cross-device reference.

## Fallback and resilience
- No WebGL2, a shader compile or link error, a texture upload error, an error on the first draw, any exception, or `webglcontextlost`: StarGL logs one `console.warn`, frees its textures, and returns `null` from then on. The CPU path then runs for the rest of the session.
- `webglcontextrestored` does not re-enable StarGL (no retry loops on a device under memory pressure).
- StarGL never throws into the Systems frame loop. This is the failure mode behind ee08eba and a1ea358.
- The returned canvas is never zero-sized.

## Evidence (headless Chromium 1.63 Playwright build, SwiftShader software WebGL; Node 22)
`node scripts/star-gl-test.cjs`, also run from `scripts/orbit-test.mjs`. When Playwright or Chromium is missing (as in `pages.yml` CI), the browser part prints a skip line and passes.
- **UV maths in Node.** A JS port of the shader lands on the same texel as `starUV()` plus spin in 106 frames: random Systems and free-camera frames, spins at t from −71.5 to 10⁴, two 24-step drags with exact reverses, and pure zoom (same frame, same surface point). The largest offset is 1.3×10⁻³ texel, bounded at 5×10⁻³. Most of that is float32 rounding in the CPU mesh, amplified by `asin` near the frame's pole.
- **Parity on the same grid** (GPU forced to the CPU mesh size). Four stars (kap And, KELT-9, TRAPPIST-1, a 5772 K Sun-like control) × 5 poses × 3 times, at 384 and 96 px. Mean |diff| is 0.001–0.003 levels, p99 is 0 and max is 1 (opaque pixels). The bounds are mean < 0.1, p99 ≤ 1, max ≤ 8 and alpha ≤ 1. The headroom allows for real GPUs with 8-bit bilinear weights.
- **Parity at native size** (610 px GPU against 384 px CPU, both area-averaged to 96 px). Mean |diff| is 0.2 levels for wave stars and 0.8–1.1 for granulated stars. That equals the GPU's own 384-against-610 difference to within 2×10⁻⁴ levels, so all of it comes from sampling density, not the port.
- **Motion.** A paused 30-step drag, its reverse, 60 playback frames, and a seek back through `Tours.sun` at dpr 2 all give bit-identical repeats, with no console errors.
- **Context loss** (`WEBGL_lose_context`) leads to the CPU fallback with no errors.
- **Real shell.** `/explorer/?gl=1&system=kap%20And` renders through StarGL (status `ready`) with no errors. Without the flag, StarGL stays `off`.
- **Default unchanged.** The CPU pixels of the hooked `tours.js` are byte-identical to the pre-task `tours.js` in 60 renders. `scripts/stellar-test.cjs` passes unchanged.

Timing, ms per frame for disk + `drawImage`, headless Chromium with SwiftShader. **These are not device numbers.** SwiftShader runs the "GPU" on the CPU, and at r = 300 the GPU path shades 610² pixels against the CPU's 384².

| r (px) | CPU | GPU |
|---|---|---|
| 40 | 0.8 | 1.3 |
| 120 | 9.6 | 3.5 |
| 300 | 8.9 | 15.7 |

## What Steve should test on iPad Pro and Mac Safari
How to turn it on: open `/explorer/?gl=1&system=kap%20And`. The flag is read once at load and holds for the session. To keep it across reloads, run `localStorage['gaia.gl']='1'` in Safari Web Inspector; remove the key to turn it off. To check it is active, run `StarGL.status()` in the console. It reports `state: 'ready'` and the buffer size.

1. Systems with kap And, KELT-9, TRAPPIST-1 and Proxima Cen. Pinch from a small disk to full screen. There should be no detail "pop" as the disk grows past 116 px across (r = 58). Compare the look with and without `?gl=1`.
2. Paused drag and reverse drag, then playback. Close approach, and flights in Space that pass stars.
3. Studio: export the same cut twice and compare frames at the same time.
4. Rotate the device, background the tab for several minutes, and return. A lost context should quietly give CPU stars.
5. Measure frame time with the Web Inspector Timelines (rendering frames) with and without the flag at three zooms. Measure memory over a 20-minute session.
6. **Open risk.** Each frame copies the WebGL canvas into the 2D canvas. Headless Chromium does this with a GPU readback (it logs "GPU stall due to ReadPixels"). Safari may do a GPU-to-GPU copy. Only a device measurement can tell. If it is slow, the next step is rendering into a canvas the scene composites directly, not more JavaScript.

## How planets and new star classes plug in next
- **New star classes** (task 007 taxonomy): add uniforms, or a class index with a `switch` in the fragment shader, fed by `StarGL.uniforms()`. Add any extra baked maps as more half-float channels in the same LRU entry. Keep the CPU path as the reference and fallback until Steve retires it.
- **Roche-oblate or rapidly rotating shapes**: replace the unit-disk normal with a ray–ellipsoid (or Roche-surface) intersection in the fragment shader, which gives the normal, coverage and gravity-darkening latitude. Catalog radii stay authoritative; the shape scales around them.
- **Planets**: port `PlanetArt.paint` and the gas and rock branches of `disk()` as a second program sharing the context and the cache. The extra inputs are phase, light angle and band shear.
- **Detail past the map**: at full screen the 768×384 map is now the limit, at about 3 screen pixels per texel. Options are a larger bake, procedural granulation in the shader, or mipmaps to improve tiny disks. Each would change the look, so each is a decision for Steve, with a recommendation.

## Files
`dist/explorer/star-gl.js` (new), the `tours.js` hook, `sw.js` (cache v25, adds `star-gl.js`), `scripts/workspace-index.html.patch` → `dist/explorer/index.html` (`star-gl.js?v=1`, `tours.js?v=42`), `scripts/star-gl-test.cjs`, `scripts/orbit-test.mjs`.

## Planets (task 015)
`dist/explorer/planet-gl.js` (global `PlanetGL`, loaded after `star-gl.js`) draws planet surfaces on the **same context**, through `StarGL.shared()`. The same flag, fallback (any failure or context loss: one warning, CPU for the session) and determinism rules apply. The hook is in `tours.js` `disk()`, non-stellar bodies (5 lines). `world()` now passes its 2D context and draws the tile at `tile.planetExtent` catalog radii (CPU tiles have none, so `-r*1` is unchanged).

**Part A, parity.** The fragment shader is a line-by-line port of `PlanetArt.paint()` (gas and rocky) and the plain rock branch of `disk()` (bodies without baked art, e.g. no radius). It covers lighting, phase, terminator, the finite stellar disk (`direct()`), gas rim scattering, cloud-shadow and terrain relief, thermal emission, palettes, blackbody sunlight, frost, the seeded maps and their spin, shear and vein wind. The maps are read with `texelFetch`, with the height field as R32F and tone/vein as RG8. That is the CPU's manual bilinear lookup exactly, with no sampler weights and no float-filtering extension. Spin and shear clocks are wrapped in double precision in JS. The CPU's plain gas branch is unreachable while `planet-art.js` is loaded, so PlanetGL declines it. LRU of 8 planets (about 0.6 MB each).

**Part B, what is known (GPU path only).** `PlanetGL.features(p)` is a pure function of the catalog row, using the `taxonomy-rules.json` thresholds:
- *Hot Jupiter* (`r ≥ 8`, `temp ≥ 1000`): emission is centred on a hot spot east of the substellar point. It runs between day and night temperatures in false colour, with the night side lifted. HD 189733 b uses its measured 16° offset and 1212/973 K [Knut07, doi:10.1038/nature05782]. Others use 30° (*illustrative*, taxonomy 20–40°) and energy-balance temperatures, T_day = √2 T_eq (2/3 − 5ε/12)^¼ and T_night = √2 T_eq (ε/4)^¼ (Cowan & Agol 2011, doi:10.1088/0004-637X/729/1/54), where ε = 0.3, or 0.1 for ultra-hot, is an illustrative choice.
- *Ultra-hot* (`temp ≥ 2000`): a cloud-free, dissociated dayside (texture contrast and haze suppressed around the hot spot) and condensate clouds at the night-side limb. *Inferred* [Parm18]; not mapped for any planet.
- *Tidal ellipsoid* (giants with a measured mass and Roche filling ≥ 0.6, Eggleton 1983): the first-order equilibrium tide plus synchronous rotation displaces the surface radially by h₂Q·R·(7/6 toward the star, −1/3 along the orbit, −5/6 at the pole), with Q = (M★/M_p)(R/a)³. The result is scaled to the catalog volume. WASP-12 b uses h₂ = 1.55, *observed* at 3.2σ (Akinsanmi et al. 2024, doi:10.1051/0004-6361/202348502), which gives +11%/−3%/−8%; Li et al. 2010 give about 10%. Other planets use an assumed h₂ = 1.5, *inferred*. The elongation is not exaggerated. The shader intersects an orthographic ray with the ellipsoid to get the silhouette, normal and map direction. **Photometry, catalog radius and timing do not change.** `photometry.js` and the charts keep the catalog sphere, and the caption says so.
- *55 Cnc e*: the glowing-terrain day term follows the measured 41° offset [Dem16, doi:10.1038/nature17169].
- Orientation: the CPU maps spin about screen-up with the near side moving left. A prograde synchronous planet shares that sense, so east = pole × (star direction). This matches the Tours projection (counter-clockwise orbits seen from above). Systems and Space use their own cameras and **have not been checked** for the same sense.
- Captions: `PlanetGL.notes(p)` gives {effect, evidence, credit, source}. `PlanetGL.caption(p)` is shown under the ILLUSTRATION line in Tours close-ups (GPU only). `evidence.js` carries the three reading notes under `visual`.

Evidence and timing: `scripts/planet-gl-test.cjs` (from `orbit-test.mjs`), headless Chromium + SwiftShader, Node 22. See `sessions/015.md`. **No device test was done.**

## Star classes (task 020, GPU path only)
`StarGL.disk` now has two modes. **Mode 0** is the line-by-line CPU port, kept for the parity tests (`plain:true`, or no `body`). It no longer has the CPU's fixed kap And term `.32*(pole²−.33)`. **Mode 1** is the default under `?gl=1` when `tours.js` passes `body`. The CPU path is unchanged apart from the TRAPPIST-1 citation fix. Everything below is drawn on the GPU only. `StarGL.features(body)` is a pure function of the catalog row and `StellarClass.of()`. `StarGL.notes(body)` and `StarGL.caption(body)` give the disclosures. The HUD star line appends the caption. `Evidence.stars` (non-enumerable) holds four reading notes.
- **Roche shape and gravity darkening** for kap And (Ω/Ω_crit 0.85, i 30°; Jones+2016), KELT-9 (R_eq/R_pol 1.089, i★ 52° from equator-on, so 38° from the line of sight; Ahlers+2020, doi:10.3847/1538-3881/ab8fa3) and WASP-189 (v sin i 93.1 km/s, I★ 75.5°, M 2.03, R 2.36, so ω is *inferred*; Lendl+2020). The ω-model T_eff(θ) follows Espinosa Lara & Rieutord 2011 (doi:10.1051/0004-6361/201117252), solved from their Eqs. 21–25. It is validated against their closed-form T_eq/T_pole (Eq. 26) to <1e-4 for ω 0.05–0.99, against the von Zeipel limit, and against review 002 (kap And: R_eq/R_pol 1.17, T_eq/T_pole 0.860, V pole/eq 1.52 at T_pole 11,000 K). The drawn surface is the spheroid through the Roche equator and poles, ray-cast per pixel. The catalog radius is the volume-equivalent radius of the Roche surface. The silhouette at the measured i is within 0.8% of the exact Roche projection (kap And 0.965 vs 0.958). Colour comes from the local Teff (T_mean⁴ is the area mean, so it equals the catalog Teff). Brightness is Planck at 550 nm, clipped in luminance so the poles stay bluer ("colours tone-mapped"). Position angle comes from λ where published, otherwise it is illustrative. **Photometry, `Sight` and the light curve keep the sphere.** KOI-13 has no wired ω or i, so it is drawn round with no darkening, and its note says so. Altair, Vega and Regulus are not wired: their ω and i must first be copied from the papers' tables.
- **Granule size from log g.** N = 1400 (R/R☉)(g/g☉)(T☉/T) cells across the disk (scale ∝ T/g, Schwarzschild 1975; calibrated to solar granules about 1/1400 of the diameter). Up to 24 cells are drawn at the true count; above that the count is compressed as 24(N/24)^0.4, and the enlargement is stated. Examples: TRAPPIST-1 2372 → 151, 8 UMi 235 → 60, alf Tau 50 → 32. Granules are 3D Worley cells on the unit sphere, evolving on the film clock and faded below about 2 px per cell. The baked map is read through a pole-safe two-map lookup (texel density ≤1.52× the equator's, against 244× for the bare map), which removes the polar pinch (`docs/design/020/trappist-1-pole.png`). Open point: for π1 Gru-like parameters the scaling gives about 11 cells across, while Paladini+2018 observe about 4.
- **Active M dwarfs.** Large cool spots (3D value noise, illustrative) and flares. Flares are a pure function of (name, t) at the published rate. TRAPPIST-1 has 42 flares in 68.3 d of K2, 1.26e30–1.24e33 erg, α 1.59 (Vida+2017, doi:10.3847/1538-4357/aa6f05). The old DOI 10.3847/1538-3881/ae28cb is the Allen+2026 JWST programme paper, whose abstract reports no flares. Proxima has 24 flares above 10^30.6 erg in two years of Evryscope monitoring (Howard+2018), with α 1.68 (Davenport+2016 via Vida). One star-clock unit stands for 4 h for every star, so relative rates are the measured ones. Times, places and brightness are illustrative. AU Mic and YZ Cet are not wired because no rate was verified.
- **Compact objects.** White dwarfs and hot subdwarfs are smooth, limb-darkened disks with no granulation, captioned "not to scale". Pulsars keep the CPU marker ("Neutron star · not to scale").
- **Pulsators.** WASP-33 shows an illustrative sectoral (m = 4) pattern at 21 c/d (68.6 min, about 1 mmag; Herrero+2011, doi:10.1051/0004-6361/201015875), brightened about 54× and slowed to 4 clock units per cycle. HR 8799 has no verified period, so it keeps the generic waves and its note says so.
- **Reduced motion.** `prefers-reduced-motion` is read once by `tours.js`. Flares freeze on one representative flare just after its peak, and pulsation and granule evolution freeze at a fixed phase.
- **Evidence.** Node 22, headless Chromium with SwiftShader, correctness only: `node scripts/star-class-visual-test.cjs [--png docs/design/020]`, also run from `orbit-test.mjs`. It checks silhouettes at 512 px, colour at pole and equator, exact repeats after a seek, that a scheduled flare brightens the disk, and that there are no console errors. **Timing risk:** in SwiftShader the GPU path at r = 300 rose from 15.7 to about 61 ms (27-cell Worley per fragment). Measure on iPad/Mac before enabling the flag widely. No device test was done.
