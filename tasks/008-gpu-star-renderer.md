---
id: 008
title: GPU stellar surface renderer (WebGL2), behind a flag, at parity with the CPU path
status: doing
gate: 1
model: opus
effort: high
depends: -
timeout_min: 180
budget_usd: 8
reads: CLAUDE.md dist/explorer/tours.js dist/explorer/observatory.js dist/explorer/resilience.js scripts/stellar-test.cjs scripts/explorer.py
touches: dist/explorer/star-gl.js dist/explorer/tours.js dist/explorer/sw.js dist/explorer/index.html scripts/workspace-index.html.patch scripts/star-gl-test.cjs scripts/orbit-test.mjs docs/design/GPU-RENDERER.md sessions/008.md
---
# Move stellar surfaces from per-pixel JavaScript to a fragment shader

Why: `tours.js` `disk()` paints every stellar surface per pixel on the CPU (bilinear sampling of `field` and the photosphere maps `A,B,C,D`, limb darkening, waves, gravity darkening) into a 2D canvas via `putImageData`, at a mesh of 96 px or 384 px (`n=stellar?(r<58?96:384)`); `starUV()` recomputes `atan2`/`asin` for every pixel whenever the camera frame changes. This caps resolution, causes a visible detail step at r=58, shares one cache per mesh size between stars, and spends CPU on iPad. Steve wants near-photorealistic stars of every class; that needs the GPU. This task is the **foundation**: same look, GPU path, reversible. New star classes, Roche-oblate shapes and planets come in later tasks built on this one.

Build `dist/explorer/star-gl.js` (global `StarGL`, plain script like the other modules, no dependencies):
- One shared WebGL2 context on an offscreen canvas (Safari limits live contexts). `StarGL.disk(params)` renders a star into it at the requested pixel size (follow the on-screen radius times devicePixelRatio, capped e.g. 1024; no 96/384 step) and returns a canvas the existing callers draw with `drawImage`, exactly where `disk()` returns `tile` today. Draw synchronously in the same task as the caller's `drawImage` (Safari and `preserveDrawingBuffer`).
- Inputs identical to the CPU path: the 3x3 frame from `starFrame()`, spin `map.photosphere.spin*t` added to longitude, the same baked `field`/`A`/`B`/`C`/`D` maps uploaded once per star as textures (use filterable formats: R16F/RGBA16F or normalised RGBA8 with a stated range; WebGL2 does not guarantee linear filtering of 32-bit float textures, and iOS often lacks `OES_texture_float_linear`), the same limb-darkening, wave, gravity-darkening and colour formulas. Port the maths faithfully; document any deliberate difference.
- Texture cache keyed by star identity, bounded (LRU), released on context loss. Handle `webglcontextlost`/`restored` and any failure by falling back to the CPU path for the session, without throwing (see `resilience.js` and the Systems-returns-to-Sky history in commits ee08eba, a1ea358).
- Deterministic: output is a pure function of inputs (Studio export must repeat frames exactly). No wall-clock reads.
- Flag: enabled only with `?gl=1` or `localStorage['gaia.gl']==='1'`; default remains the CPU path. Hook in `tours.js` `disk()` for `stellar` only, a few lines. Planets stay on the CPU path.
- Wire the script into the generated Explorer shell through `scripts/workspace-index.html.patch` + `python3 scripts/explorer.py` (byte-stable), add it to `sw.js` with a cache-version bump, bump `?v=` where needed.

Tests `scripts/star-gl-test.cjs`, registered in `scripts/orbit-test.mjs`:
- Node: a JS port of the shader's UV/rotation maths equals `starUV()`+spin for random frames, drag sequences and reverse drags (same surface point, same hemisphere under pure zoom).
- Playwright (Chromium, software WebGL): for kap And, KELT-9, TRAPPIST-1 and the Sun-like control, render CPU and GPU at the same t and frame, compare after resampling to the same size (state the tolerance and why), and run a paused drag + playback sequence with no console errors. If Playwright is unavailable in CI (`pages.yml` runs orbit-test), make the browser part skip cleanly with a message, never fail CI for a missing browser.
- Timing in headless Chromium for CPU vs GPU at r = 40, 120, 300 px, labelled as non-device numbers.

`docs/design/GPU-RENDERER.md`: architecture, formats, fallback, how planets and new star classes plug in next, what Steve should test on iPad (`?gl=1`) and how.

## Rules
Do not change the default look or any science module. Do not touch photometry, orbits, radii or timing. Coordinate nothing with other sessions; stay in `touches`.

## Acceptance
- `?gl=1` shows the same stars as CPU within tolerance, with no mesh-size step; default path unchanged byte-for-byte in output.
- `tools/check.sh` prints `CHECK_OK`; `sessions/008.md` starts `Status: completed` (or `partial` with what remains).
