# Review 001: stellar rendering, rotation under camera motion, Systems DOMException

Reviewer: worker session, Dec 21 2026. Base: integration branch at 278bad4 (app code = a1ea358).
Node v22.23.5 (not CI's Node 24). Browser: Playwright headless Chromium + SwiftShader (software WebGL).
**No iPad or Mac Safari device was used. Every timing below is Node/V8 or headless Chromium in this container, not a device number.**
Evidence tags: `MEASURED` (reproduced or computed by a script in `docs/reviews/001/`, command given), `CODE` (read, not run), `HYPOTHESIS`.

## 1. Summary for Steve

1. In Systems, guided tours and Studio flybys built on tours, every star's spin axis lies **inside its planets' orbital plane** (a 90° tilt), while in Space the same star's axis is near the orbit normal but **spins backwards** relative to its planets. The star does move rigidly with the camera, so drags look smooth, but its orientation relative to its own system is wrong and differs between views.
2. A 9-line fix in `starFrame` (patch below, with a regression test) makes the axis follow the orbit normal and the spin prograde in Systems, tours, Space and the Earth transit view. All existing stellar, Space, flight and cinematic tests still pass with it applied. It is not applied here.
3. The "returned to Sky" bug is reproduced and its root cause confirmed: a zero-size layout box made a 0×0 backdrop canvas, and `drawImage` of it throws `InvalidStateError`. With the ee08eba observatory this happened 26 times in 5 minutes; with today's code, 0 in an 11-minute soak. a1ea358's size guard is the real fix, not just the retry.
4. Smaller visual issues: TRAPPIST-1-class limb jets ignore the camera; at small sizes the 96-pixel mesh is grainier than the 384 mesh; tests pass today that encode the axis bug.
5. Per-frame cost is dominated by per-pixel `atan2`/`asin` + shading at n=384 (about 9–11 ms per star per drag frame in Node). Measure this on the iPad before any rewrite.

## 2. Ranked findings

| # | Sev | Area | file:function:line | Tag | What the user sees | Suggested change | Test that catches it | Effort | Risk |
|---|---|---|---|---|---|---|---|---|---|
| 1 | blocker | Orientation | `dist/explorer/tours.js:starFrame:345-350` (orbital branch); callers `observatory.js:bodyAt:518`, `tours.js:render:796` | MEASURED | Systems/tours/Studio flyby: the star's poles (kap And's bright poles, rotation direction) sit in the orbital plane. A face-on orbit shows the star equator-on; dragging horizontally makes the pole swing around the limb instead of spinning the star about its axis. | Map body +Y (spin) to the orbit normal: patch §3.1 | `stellar-test` additions in `docs/reviews/001/stellar-test.patch` (geometric + pixel) | S | Low: shared only with Explorer star rendering; Playground does not load `tours.js` (CODE: grep) |
| 2 | should | Orientation | `tours.js:starFrame:344` (eye branch) | MEASURED | Space: kap And, KELT-9, TRAPPIST-1, HD 189733, WASP-121 all spin retrograde w.r.t. the plotted planet (143–175° between spin and orbital angular momentum). HD 189733 b and TRAPPIST-1 are measured near-aligned systems. | Same patch (body +Y = world +Y) | Same patch | S | Low |
| 3 | should | Orientation | `space-orbits.js:transit:33` calls `Tours.sun` with no view → `starFrame(null)` | MEASURED | "Transit from Earth": the planet crosses left→right while the star's near-side surface moves right→left in all four systems checked. | Same patch makes the null frame the Earth view with prograde spin | `transit-sense.cjs` turned into an assertion | S | Low |
| 4 | should | Science disclosure | `tours.js:stellarMap:131` (`tilt=(noise()-.5)*1.12`) | CODE | After fixing #1, every star shows a seeded, unmeasured obliquity of up to ±32°. KELT-9 b is actually on a near-polar orbit (Gaudi et al. 2017, Nature 546, 514, doi:10.1038/nature22392) and would still look roughly aligned. | Decision for Steve, options in §6.1 | Test that the obliquity used equals the documented assumption per star | S–M | Science/provenance |
| 5 | should | DOMException | `observatory.js:backdrop:541-550` via `layout:8-14`, `tick:29-48` | MEASURED | ee08eba: Systems closes to Sky after a zero-size layout box (iPad rotation/split view). a1ea358 prevents it. Residual: the retry path swallows any *one* DOMException with only a `console.warn`, which can mask a new persistent bug for a frame. | Keep a1ea358. Add a real-canvas test (below) and count retries in a diagnostic | `soak.cjs` zero-box step, or a linkedom/@napi-rs canvas test with `clientWidth=0` | S | None |
| 6 | should | Camera consistency | `tours.js:atmosphere:647-659` (limb jets) | MEASURED | TRAPPIST-1/Proxima: chromospheric limb jets are identical under a 1.2 rad camera change (screen-fixed) and swirl at `spin` rad/s, 2π slower than the surface (`spin·τ`). While dragging, the surface turns but the limb fringe does not. | Derive the jet angle from the projected spin axis (`atan2(frame[4],frame[1])`) and use `spin*tau` | `surface-probe.cjs` [limb] as an assertion: jet paths must change with view | S | Low |
| 7 | nit | Drag handedness | `observatory.js:orbitScene.drag:287` | MEASURED (formula) | Dragging right moves the near side of the orbit (and star) **left**; dragging down moves it down (grab-like). Horizontal and vertical metaphors disagree. Long-standing Systems convention, not new. | Consider `rotation-=dx*.007` after a quick touch test on iPad with Steve | Probe line `[Systems] drag right` | S | UX change for existing users |
| 8 | nit | Mesh switch | `tours.js:disk:376` (`r<58?96:384`) | MEASURED | No luminance jump at r=58 (mean Δ 1.5 kap And / 8.0 TRAPPIST-1, equal to one 1-px drag step), but n=96 is grainier: pixel-to-pixel energy 16.9 vs 10.2 (TRAPPIST-1) because each pixel point-samples a 768×384 map at ~4:1 minification. Shimmer while rotating small stars. | Intermediate n=192 for 58≤r<150, or sample a pre-blurred map level for n=96 | [mesh] metric as an assertion with a threshold | S | Low |
| 9 | nit | Perf | `tours.js:disk:377-380`, `sphere` cache | MEASURED | Two stars sharing `sphere(n)` render correctly (identical pixels) but every alternating call recomputes `starUV` and shading (4 calls → 3 re-shades). Only hits when a portrait (`api.portrait`, r=76) or a second star renders in the same frame. | Cache per (n, star) or keep the last two frames | [shared] counter | S | Low |
| 10 | nit | Continuity | `observatory.js:paint:570`, `snapshot:655` | CODE | Star clock `starSeconds` advances only while playing (by design: pause freezes spin, drags still reveal new longitudes). It is not in `snapshot`, it ignores `speed` (10 yr/s or 0.001 d/s spin the star equally), and Space keeps its own `s.seconds`. The star's spin phase is not preserved across Systems↔Space or a restore. | Store `starSeconds` in snapshot; decide whether star spin should follow `days` | Snapshot/restore round-trip test | S | Low |
| 11 | nit | Pole | `tours.js:surface:286-295` | MEASURED | Pole-on kap And: luminance std-dev 8.2 within 0.1 R of the pole vs 10.2 at 0.35–0.45 R. A mild smooth cap, not a pinwheel. Acceptable. | None now | — | — | — |

Checked and found consistent (MEASURED, `rotation-probe.cjs`): the star frame is orthonormal (error ≤8e-16) and rigid with the orbital plane through drag sequences; a right/left/down/up/diagonal sequence returns exactly to the start pose; zoom never changes the hemisphere (Systems ignores zoom; Space depends only on the eye direction); 200 Space orbits/rolls/zooms keep the world spin axis fixed (0.00° drift); banked Studio cameras (roll) are handled because the frame is built from the banked `r,u`. Steering a stationary free camera off-axis keeps the drawn axis within 0.03°/0.4°/1.7°/4.1° of a true perspective projection at 3°/11°/23°/34° off-axis. The arcade near/far split uses the same frame as the disk (no chord across the disk; existing test).

## 3. Details

### 3.1 Finding 1–3: the spin axis (root cause and patch)

`starFrame` returns `m`, body→screen (right, down, near). `starUV` inverts it; `arcades`/`atmosphere` use `projectStar(m, …)`. Body +Y is the spin axis (`lat=asin(b)`, `lon=g.lon-spin*t*τ`).

- Orbital branch (Systems, tours): `m=[ca,-sa,0, sa·cb,ca·cb,-sb, sa·sb,ca·sb,cb]` is exactly the orbital-plane projection, with the plane = body XY and the normal = body Z. So body Y (spin) is an in-plane vector. MEASURED: `node docs/reviews/001/rotation-probe.cjs` → `max |spin axis · orbit normal| over 325 poses = 1.11e-16 ⇒ obliquity 90.0°` (Systems) and the same for tours.
- Eye branch (Space, FlightStory): `m=[x;−y;n]·diag(1,−1,−1)` puts the spin along world −Y (≈ orbit normal for transiting ephemeris orbits) but with the surface moving opposite to the planets: `angle(star spin, orbit angular momentum) = 143.2° kap And, 159.2° KELT-9, 174.5° TRAPPIST-1, 158.4° HD 189733, 157.4° WASP-121`.
- `transit()` passes no view: `node docs/reviews/001/transit-sense.cjs` → planet moves right, star near side moves left, all four systems.

The existing test `stellar-test.cjs:84-89` ("Surface follows orbital roll in the correct direction") asserts that Systems `{rotation:π/2,tilt:0}` (orbit face-on) equals Space `front` (orbit edge-on), so it **encodes** the 90° error.

Patch (`docs/reviews/001/starframe.patch`, not applied):

```diff
    const x=tangent(r),y=tangent(u);
-   m=[x[0],-x[1],-x[2], -y[0],y[1],y[2], n[0],-n[1],-n[2]]
-  }else{
-   // Same projection as the orbital plane in Systems and guided tours.
-   const a=view?.rotation||0,b=view?.tilt||0;
+   // Body +Y, the spin axis, is world +Y: the orbit normal of an edge-on
+   // ephemeris orbit. Surface longitude decreases with time, so this turns
+   // the star in the same sense as its planets.
+   m=[-x[0],x[1],-x[2], y[0],-y[1],y[2], -n[0],n[1],-n[2]]
+  }else if(view){
+   // Same projection as the orbital plane in Systems and guided tours,
+   // with the spin axis along the orbit normal (body +Y to orbital -Z).
+   const a=view.rotation||0,b=view.tilt||0;
    const ca=cos(a),sa=sin(a),cb=cos(b),sb=sin(b);
-   m=[ca,-sa,0, sa*cb,ca*cb,-sb, sa*sb,ca*sb,cb]
-  }
+   m=[ca,0,-sa, sa*cb,sb,ca*cb, sa*sb,-cb,ca*sb]
+  }else m=[-1,0,0, 0,-1,0, 0,0,1]
...
- return {hotSurface,ready,...
+ return {starFrame,hotSurface,ready,...
```

Both new matrices are proper rotations (det +1, checked). The null-view frame equals the eye frame for the Earth view (`eye=[0,0,-4], f=+Z, u=+Y`), so portraits and the transit view keep an equator-on star, rotated 180° in the screen plane.

Regression test (`docs/reviews/001/stellar-test.patch`) replaces the face-on==edge-on assertion with: (a) planets orbit about +Z in `Orbits.position`; (b) for 30 Systems poses, −(spin axis) equals the orbit normal on screen (prograde); (c) in Space, body +Y is world +Y for three cameras; (d) a pixel check: in a face-on Systems view, kap And's brightest 3% of pixels have mean radius < 0.5 R (current renderer: 0.735, i.e. at the limb; patched: 0.346).

Verified (MEASURED, patch applied temporarily then reverted, `git status` clean): new test **fails** on the current renderer (`Prograde spin about the orbit normal`; with that disabled, `Bright pole faces a face-on Systems view, not the limb`) and **passes** with the patch. With the patch, `stellar-test`, `space-orbits-test`, `flight-story-test`, `flight-director-test`, `disk-test`, `cinematic-test` and `resilience-test` all pass. Not run with the patch: full `tools/check.sh` and a visual check in the browser. The coordinator's wave-2 task should do both, bump `tours.js?v=` and the worker cache.

After the patch, `rotation-probe.cjs` reports Systems/tours obliquity = 22.4° for kap And (the seeded `tilt`, see #4) and Space spin–orbit angles 5.5°–36.8° (seeded tilt plus each ephemeris inclination), all prograde.

### 3.2 Finding 5: DOMException root cause

Repro: `python3 -m http.server 8765 --bind 127.0.0.1 --directory dist & node docs/reviews/001/soak.cjs 5 ee08eba` (serves ee08eba's `observatory.js`, everything else current). The harness wraps every throwing 2D-canvas method to log the exception and its stack. The zero-size step hides the canvas for 1–3 frames, as a `ResizeObserver` can report during iPad rotation or Split View.

Exact error (ee08eba: 26 closes in 5 min, all 26 canvas throws identical, MEASURED, `soak-ee08eba.out.txt`):

```
CANVAS THROW drawImage source 0x0 args 0,0,0,0 -> InvalidStateError: Failed to execute 'drawImage' on
'CanvasRenderingContext2D': The image argument is a canvas element with a width or height of 0.
    at backdrop (explorer/observatory.js?v=42:536:5)
    at Object.paint [as draw] (explorer/observatory.js?v=42:553:28)
    at Object.tick (explorer/observatory.js?v=42:32:41)
    at frame (app.js?v=40:1444:67)
SYSTEMS CLOSED (returned to Sky)
```

Mechanism (CODE + MEASURED): `layout()` sets `w=canvas.clientWidth=0` → `backdrop()` sees `background.width!==Math.round(w)` → creates a 0×0 canvas → `c.drawImage(background,0,0,w,h)` throws → ee08eba's `catch` calls `close()`. a1ea358 returns early from `tick` while `!w||!h`, which removes the 0-size source at the single choke point. The Earth scene's `skyField` (`earth.js:306-311`, `createImageData(ceil(w/step),…)`) would hit `IndexSizeError` the same way and is covered by the same guard (CODE).

Current code: `node docs/reviews/001/soak.cjs 11 current` (12 min wall time: 5 Systems cycles across kap And, KELT-9, TRAPPIST-1 and the kap And orbit view with playback, forward-and-reverse drags in random directions, wheel zoom, view switches, 6 viewport sizes including portrait/landscape flips plus `orientationchange`, and repeated 1–3-frame zero-size boxes, then 40 drags in Space star view). Result (MEASURED, `soak-current.out.txt`): **0 canvas throws, 0 console errors, 0 page errors, 0 Systems closes, 0 `Retrying scene frame` warnings.** The only console messages were 4 SwiftShader `GPU stall due to ReadPixels` performance warnings in Space (the WebGL star picker), not exceptions. JS heap at the end: 37.3 MB used.

Not observed and not ruled out: Safari-specific canvas memory exhaustion (`getContext` returning null gives a TypeError, not a DOMException) and 2D context loss. HYPOTHESIS: if the iPad still returns to Sky after a1ea358, the `console.warn('Retrying scene frame', …)` text will say which; log it to a small persistent ring buffer that the in-app diagnostics can show.

### 3.3 Item 3: the isolated demo vs the live app

`docs/handoff-2026-12-21/demo/previous.js` is `git show 2bbc3b2:dist/explorer/tours.js` wrapped as `Previous` (diff: wrapper lines only, MEASURED). The "current" panel loads the repo's `dist/explorer/tours.js` directly, so it always shows whatever is checked out. The demo cannot show findings 1–3: it draws no orbits or planets, and the same pose `{rotation:-.36,tilt:.88}` is fed to both panels. It always renders at r=183 (n=384), so the n=96 regime (#8) never appears. Its clock wraps at 120 s (`t%120`), which makes a visible jump that the app does not have. The 2bbc3b2 renderer ignored the view argument (`sun(c,p,x,y,r,t)`), so dragging the left panel never moves the surface, as expected. Recommendation: draw the orbit ellipse and one planet in the demo, or retire it in favour of the app with `?system=…&star=1&close=1`.

### 3.4 Item 4: per-frame cost (Node, not device)

`node --expose-gc docs/reviews/001/surface-probe.cjs` (V8 in this container; excludes `putImageData`, `drawImage`, compositing):

| Work | n=96 (r<58) | n=384 (r≥58) |
|---|---|---|
| `starUV` (camera moved) | 0.30 ms | 4.7 ms |
| `disk()` kap And, camera still, time advancing | 0.58 ms | 6.4 ms |
| `disk()` kap And, drag (camera + time) | 0.90 ms | 9.3 ms |
| `disk()` TRAPPIST-1, drag | 0.88 ms | 10.9 ms |
| full `sun()` at r=230 while dragging | — | 10.8 ms kap And, 13.4 ms TRAPPIST-1 |
| `putImageData` payload per changed frame | 36 KiB | 576 KiB (115,812 visible pixels) |
| JS heap growth per `sun()` frame (no forced GC) | — | ≈11.5 KiB kap And, ≈33.9 KiB TRAPPIST-1 |

Allocation sources (CODE): `starFrame` (≈8 small arrays via `map`), three `projectStar` arrays per region in `arcades` and `atmosphere`, a new `Float32Array` per `arcades` call, gradients and `rgba(...)` strings per `halo`. All are small compared with the 576 KiB texture upload. HYPOTHESIS: on an M1 iPad, Safari's JSC handles per-pixel `atan2`+`asin` within the same order of magnitude, which leaves only a few ms for the rest of a 16.7 ms frame (8.3 ms at 120 Hz ProMotion) while dragging a large star. Measure first: frame time of `Tours.sun` at r=60/230/400 in Systems on the device (e.g. extend `scripts/device-check.html`) before choosing between n=192, caching UVs incrementally, or a GPU shader.

## 4. Tests that pass today but would miss a visible regression

1. `stellar-test.cjs:84-89` asserts Systems face-on == Space edge-on: it passes **because of** bug #1. Fix: `stellar-test.patch` (prograde + orbit-normal + pixel pole test).
2. `stellar-test.cjs:76-78` only checks that drags change pixels (`difference>9`). Reversed handedness, a wrong axis or a mirrored surface would all pass. Minimal test: geometric assertions on `starFrame` (in the patch), plus tracking one known surface point through a drag sequence (`rotation-probe.cjs` §4).
3. No test ties stellar spin sense to planet motion in any view (#2, #3). Minimal test: `transit-sense.cjs` as an assertion (planet sky dx and near-side surface dx have the same sign).
4. `resilience-test.cjs` throws a synthetic `DOMException` from a stub `draw`; it does not prove a zero box never reaches `drawImage`. Minimal test: with linkedom + @napi-rs/canvas (test-only, per README), set `canvas.clientWidth=0`, call `layout(); tick()`, and assert `drawImage` is never called with a 0-size source. Or keep `soak.cjs` with a 1-minute budget as an opt-in browser check.
5. Nothing checks limb features against the camera (#6). Minimal test: chromospheric jet paths must differ for two views at the same t.
6. Nothing checks continuity across the n=96/384 switch (#8). Minimal test: the [mesh] metric must stay below one drag step and the HF ratio below 1.3.

## 5. Keep

- One orthonormal frame shared by the disk, arcades, corona threads and the rapid-rotator polar bloom. The fix is a change of basis in one place, not a rewrite.
- Deterministic, time-parameterised shading: reverse seeks and restored views reproduce identical pixels (existing tests, re-run here).
- `starUV` caching while the camera is still, and the hemisphere logic in the eye branch (zoom- and steer-stable, ≤4° from true perspective at 34° off-axis).
- a1ea358's size guard at the `tick` choke point. It is the root-cause fix for the reproduced path.
- Explicit illustration disclosures in the HUD and Systems card, and a gravity-darkening term limited to the one target with interferometric evidence.

## 6. Biggest opportunities

1. **One stellar pose model with real obliquities** (decision for Steve). Options: (a) aligned with the orbit normal for every star, disclosed as "assumed aligned" (simplest, honest); (b) aligned by default, plus published projected obliquities λ where they exist (e.g. KELT-9 near-polar, Gaudi et al. 2017 doi:10.1038/nature22392; HD 189733 aligned, Triaud et al. 2009 doi:10.1051/0004-6361/200911897), with the source in the card; (c) today's seeded ±32° tilt (not recommended: it shows an unmeasured quantity as if it were structure). **Recommendation: (b), starting with (a).** Impact: the Earth transit view and Studio films show the planet crossing the rotating disk the way RM measurements describe it. Effort M. Risk: λ constrains only the sky-projected angle; disclose that. Acceptance: for every star with a catalog λ, the angle between the drawn spin axis and the orbit normal, projected on the sky in the Earth view, equals λ within 1°.
2. **GPU star shader.** Sample the procedural field on the body vector (3D noise) rather than an equirectangular map. This removes per-pixel `atan2`/`asin`, the 576 KiB upload, the polar pinch and n=96 aliasing, and allows supersampled limbs at any radius. Effort L. Risk: a second rendering path and WebGL context limits on iPad. Acceptance: pixel parity with the CPU path within a ΔE threshold at 6 poses, and on-device `sun()` at r=400 ≤ 4 ms on an M1 iPad, measured on the device.
3. **Physically constrained oblate rapid rotator for kap And.** Draw a Roche-model silhouette and von Zeipel gravity darkening only if the interferometric parameters are taken from Jones et al. 2016 (doi:10.3847/2041-8205/822/1/L3) and cited, keeping the catalog radius as the equatorial (or mean, stated) radius and leaving transit photometry untouched. Effort M. Risk: science. Acceptance: silhouette axis ratio and the brightness ratio between pole and equator match the cited values, and photometry tests are unchanged byte for byte.

## Files

`docs/reviews/001/`: `rotation-probe.cjs` (+`.out.txt`), `transit-sense.cjs` (+`.out.txt`), `surface-probe.cjs` (+`.out.txt`), `soak.cjs`, `soak-current.out.txt`, `soak-ee08eba.out.txt`, `starframe.patch`, `stellar-test.patch`.
