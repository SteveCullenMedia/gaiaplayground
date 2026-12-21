---
id: 015
title: GPU planets on the StarGL foundation, then hot-Jupiter day-night, hotspot offset and tidal shape
status: doing
gate: 3
model: opus
effort: high
depends: 008
timeout_min: 180
budget_usd: 8
reads: CLAUDE.md docs/design/GPU-RENDERER.md docs/design/VISUAL-TAXONOMY.md docs/design/taxonomy-rules.json dist/explorer/star-gl.js dist/explorer/tours.js dist/explorer/planet-art.js dist/explorer/planet-physics.js dist/explorer/evidence.js scripts/star-gl-test.cjs
touches: dist/explorer/planet-gl.js dist/explorer/star-gl.js dist/explorer/tours.js dist/explorer/planet-art.js dist/explorer/evidence.js dist/explorer/sw.js dist/explorer/index.html scripts/workspace-index.html.patch scripts/planet-gl-test.cjs scripts/orbit-test.mjs docs/design/GPU-RENDERER.md tests/golden/ docs/design/015/ sessions/015.md
---
# Planets on the GPU, and the first "what we know" planet visuals

Steve (Dec 21): planets "rendered like anything. If we know anything about them, add that to the rendering." Task 008 put stellar surfaces on WebGL2 (`star-gl.js`, read `docs/design/GPU-RENDERER.md`): one shared offscreen context, synchronous render then `drawImage`, half-float maps, LRU textures, CPU fallback on any failure, deterministic output, enabled by `?gl=1` / `localStorage['gaia.gl']`. Planets still paint per pixel on the CPU (`tours.js` `disk()` non-stellar branch and `PlanetArt.paint`), capped at 256 px and upscaled ~2.7x in close-ups (performance review 003 finding 7).

**Part A, parity (do first, commit separately):** `dist/explorer/planet-gl.js` (global `PlanetGL`) renders planet surfaces on the same shared context (add a minimal accessor in `star-gl.js`; do not fork the context). Port the CPU planet maths faithfully: lighting/phase/terminator, gas rim scattering, terrain relief, thermal emission, `PlanetArt` palettes and the seeded rotating textures. Same flag, same fallback, same determinism rules as StarGL. Parity test like `star-gl-test.cjs` (same-grid diff and native-size area-averaged diff, drag/seek repeat, no console errors; browser part skips cleanly without Chromium).

**Part B, new visuals, GPU path only, each with its evidence level from `taxonomy-rules.json` and VISUAL-TAXONOMY §2.1 and §2.3:**
1. Hot and ultra-hot Jupiters: day-night contrast and an eastward hotspot offset as thermal glow; observed cases use their measured offset and cite it (HD 189733 b, Knutson et al. 2007; others only with a DOI from the taxonomy references), others get an *illustrative* default labelled as such. Ultra-hot (per the taxonomy threshold) shows a dissociated, cloud-free dayside and cloudier nightside limb, labelled *inferred*.
2. Tidal ellipsoid for giants near Roche filling (taxonomy §2.3 threshold, WASP-12 b first), volume-preserving, long axis toward the star, labelled per its evidence. **Transit photometry, catalog radius and timing must not change**: the chart and light curve keep using the catalog sphere; say so in the caption.
3. Add the evidence stories the taxonomy lists for these (`evidence.js`: HD 189733 b phase map, WASP-12 b deformation, 55 Cnc e offset) with DOIs resolved.

Golden screenshots (task 013 may have landed `tests/golden/`): if your change alters a default-path golden, that is a bug, because default stays CPU. Add GPU-path goldens with `?gl=1` for WASP-12 b, HD 189733 b and KELT-9 b close-ups if the suite exists.

Shell and cache: add the script via the patch + `python3 scripts/explorer.py` (byte-stable), `sw.js` entry + cache bump. Other tasks also edit `tours.js`, the shell patch and `sw.js`; keep hooks small, and on a coordinator-reported conflict merge the integration branch into yours.

## Rules
Never change photometry, radii, positions, orbital timing or measured flux. Default (no flag) output must stay byte-identical. Not tested on a device means say so.

## Acceptance
- Part A parity numbers and Part B before/after descriptions in `sessions/015.md`; at most 6 PNGs in `docs/design/015/` if useful (add that path only for images).
- `tools/check.sh` prints `CHECK_OK`; `sessions/015.md` starts `Status: completed` or `partial` with Part B remaining.
