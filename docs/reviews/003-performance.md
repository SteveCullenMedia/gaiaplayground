# Review 003: performance, memory and robustness (iPad Pro / Mac Safari)

Date: Dec 21, 2026 · Branch `task/003-performance` from `claude/inspiring-hamilton-riohv2` (278bad4) · read-only on the app.

**Environment for every MEASURED number:** Playwright Chromium headless (Linux x86-64, 4 vCPU, 16 GB), WebGL via SwiftShader (software), Node v22.23.5, local `python3 -m http.server` on loopback. **No Safari, iPad or Mac was run.** Frame times here are software rendering and say nothing about an M1 GPU; memory, bytes, allocation and leak numbers transfer much better than timings. Harnesses: `docs/reviews/003/probe.cjs` (scenarios `load`, `tiers`, `switch`, `systems`, `export`), `texbench.cjs`, `systems-tick.cjs`.

## 1. Summary for Steve
1. The app is in good shape: no listener, DOM or GPU-buffer leaks across 42 view switches, idle scenes stop drawing, the star-tier loader frees memory on step-down, and context loss is handled thoughtfully.
2. The biggest iPad risk is memory at the top tiers: 30M stars measured **842 MB of WebGL buffers plus ~450 MB extra renderer memory (≈1.3 GB on top of a ~0.9 GB baseline)** in Chromium. That is at or over the Safari tab limit on iPad; 10M (281 MB GPU) looks safe. This must be measured on your iPad first.
3. First visit downloads **20 MB**, including an **8000×4000 sky JPEG (9.5 MB, ≈128 MB once decoded)** and a 4000×2000 density map (≈32 MB decoded). This is the cheapest big win for iPad memory and cellular first use.
4. The CPU-drawn star and planet surfaces are cheap (≈5 ms per star frame, 1–3 ms per planet) but they are capped at 384/256 px, so close-ups on a Retina iPad are upscaled ~2.7×. Moving them to WebGL is justified for sharpness, not speed, and is not urgent.
5. Studio export is deterministic by construction and memory-flat with the mock encoder, but holds every encoded packet in RAM until the end (≈225 MB for 60 s at 30 Mbps, then copied into the MP4 Blob). Long or 4K exports on iPad should be tested.

## 2. Ranked findings

| # | Sev | Area | file:function:line | Tag | What the user sees | Suggested change | Test that would catch it | Effort | Risk |
|---|---|---|---|---|---|---|---|---|---|
| 1 | blocker (iPad) | Star tiers | `dist/app.js:uploadPage:93`, `compactPage:105`, tiers `:1264` | MEASURED | Picking 20M/30M on iPad likely reloads the tab (jetsam) with no message; you lose your place | Measure ceiling on device (checklist §3); then cap the tier list per device (e.g. hide >10M on iPad unless a probe allocation succeeds), and show measured, not estimated, MB in `sampleBudget` | Probe `tiers` asserting GPU bytes = 28·n and renderer RSS delta < budget per tier | M | Low |
| 2 | should | First use / Sky | `dist/app.js:loadSky:387-391` | MEASURED | 9.5 MB + 2.35 MB images on first open; ≈160 MB decoded bitmaps held for the session; slow on cellular | Ship a 4096×2048 `light` for `devicePixelRatio`·screen ≤ 4K and load 8K only on demand at high zoom (or tile it); drop `count.jpg` until Density is chosen | `load` probe: transfer ≤ 8 MB before first interaction | S | Low (visual check of Sky at max zoom) |
| 3 | should | 30M CPU side | `dist/app.js:compactPage:113` (`p.ids.slice()`) | MEASURED+CODE | Part of #1: keeps 8 B/star BigUint64 IDs for every star (≈224 MB at 30M) plus 36 B/star for the first 2M | Keep IDs on demand: re-fetch the page's ID column from the cached response when a star is picked, or store 32-bit page-relative offsets plus a per-page source_id base where the catalog allows | Unit test: compacted page memory ≤ 2 B/star excluding GPU | M | Medium: picking and StarLink must still return exact Gaia IDs |
| 4 | should | Settle frame | `dist/app.js:qualityStep:1361`, `space-flight.js:270` | MEASURED (sw GL) / HYPOTHESIS (iPad) | After a drag stops, one full-detail redraw of all stars: 0.8 s at 30M, 0.6 s at 10M in software GL. On an M1 GPU this is probably 30–100 ms, i.e. a visible hitch at release | Spread the settle frame (progressive fill by detail chunks across frames) or cap settle detail on iPad | Device trace: longest frame after release at 10M/30M | M | Low |
| 5 | should | Studio export memory | `dist/cinema.js:encode:79-104`, `studio-mux.js:146` | CODE | Long/4K exports may crash Safari late in the render | Stream packets into growing `Blob` parts every N seconds (`new Blob([...])` lets Safari page to disk) instead of one array of `Uint8Array`s; estimate size up front and warn above ~300 MB | Export probe with a mock encoder emitting realistic 150 kB chunks; assert heap+external < 2× output | M | Medium (mux offsets) |
| 6 | should | Export pacing | `dist/cinema.js:encode:94,100` | MEASURED | Export UI stutters: 241 long tasks in 21 s, up to 116 ms (2 frames per task) at 1080p; Cancel feels laggy; at 4K on iPad tasks will be longer | Yield every frame (`breathe` each frame) and replace `flush()` on queue > 4 with waiting on the `dequeue` event; `flush()` drains the hardware pipeline each time | Export probe: max long task < 80 ms at 1080p | S | Low |
| 7 | should | CPU surface resolution | `explorer/tours.js:disk:376`, `observatory.js:disk:472` | MEASURED | Close approach on a Retina screen draws a ~680-device-px planet from a 256² texture (stars cap at 384²) — soft at full screen and in 4K exports | See §6 recommendation: GPU shader path, or raise caps to 512 with dpr only when idle | Screenshot test at dpr 2 comparing edge sharpness | M–L | Medium |
| 8 | nit | Offline pack | `explorer/sw.js:3-10,37-45` | MEASURED+CODE | Pack is 94 files / 38.8 MB, includes the 9.5 MB sky. Fetch is network-first: on a slow captive Wi-Fi the app waits for the network to time out before using the pack | Shrink with #2; add a 3–4 s network timeout before falling back to cache | Playwright with route delay 10 s, offline pack installed: Explorer interactive < 5 s | S | Low |
| 9 | nit | Tier load jank | `dist/app.js:getLocal:1316` | MEASURED (sw GL) | 2M→10M took 4.0 s, 10M→30M 10–14 s on loopback; upload of each 250k page is a synchronous `bufferData`; long tasks to 1.2 s during motion at 30M (software GL) | On device, check whether `bufferData` of 7 MB pages blocks; if so, split uploads with `bufferSubData` across frames | Device trace | S | Low |
| 10 | nit | Hidden work | `dist/app.js:frame:1443`, `explorer/observatory.js:tick:29` | CODE | None found: rAF stops when hidden, idle scenes skip draws (Systems idle: 0 draws in 2 s after pause), recording stops on hide | Keep | — | — | — |
| 11 | nit | Studio deep link | `explorer/studio.js:328` | MEASURED | `/explorer/?film=kap+And+b` opened "Our Cosmic Neighborhood", not kap And (may be by design for films vs `system=`) | Confirm intended behaviour (route to review 00x for UX) | Route test on `?film=<planet>` | S | Low |

Severity "blocker (iPad)" is conditional: it blocks the 20M/30M tiers on iPad, not the app.

## 3. Details and measurements

### 3.1 Star tiers (probe `tiers`, `TIERS=0,4,6,10`)
| Tier | Load (incremental) | WebGL buffers (exact, wrapped `bufferData`) | Renderer RSS | GPU-process RSS | JS heap | Frame p50 / p95 moving (sw GL) | Longest task moving |
|---|---|---|---|---|---|---|---|
| 150k | 0.1 s | 4.8 MB (2 buffers) | 365 MB | 193 MB | 6.4 MB | 16.7 / 16.8 ms | 0 |
| 2M | 0.9 s | 57.4 MB (11) | — | — | 6.5 MB | 16.7 / 50 ms | 185 ms |
| 10M | 4.0 s | 281 MB (43) | — | — | 6.8 MB | 16.7 / 67 ms | 510 ms |
| 30M | 10–14 s | 842 MB (124) | 811 MB | 996 MB | 6.9 MB | 16.7 / 83 ms | 1.18 s |

- GPU bytes are exactly 28 B/star. The JS heap stays ~7 MB because typed arrays are external; **`performance.memory` will not show this problem**, so device tests must use Xcode Instruments / Safari Web Inspector "Memory" timeline (which includes "Page" and "Layers" and JS external).
- The p50 stays at 16.7 ms because `qualityStep` (`app.js:1361`) drops `detailFraction` while moving — this adaptive controller works and should be kept. The cost moves into the release/settle frame (#4).
- `sampleBudget` text reads "30M · ~607 MB download · ~1136 MB star buffers · Experimental" — honest, but the estimate omits the ~450 MB CPU side measured above.
- Step-down: `requestTier` trims to `max(2M, n)` and deletes GPU buffers (`trimPages`, `releasePage`). Good.

### 3.2 First use (probe `load`, two cold runs, no cache)
DOMContentLoaded 436–444 ms, Explorer navigation ready 486–535 ms, one long task 180 ms at ~260 ms (script evaluation), 59 requests, **20.2 MB** transferred. Largest: `light.jpg` 9.51 MB (8000×4000), `fields/0.bin` 3.62 MB, `count.jpg` 2.35 MB (4000×2000), `atlas.json` 1.01 MB. Heap after GC 5.5 MB, 4,204 nodes, 422 listeners. Loopback hides network time: on a 20 Mbps link the sky images alone add ~5 s.

### 3.3 Systems, kap And (probes `systems`, `systems-tick` at dpr 2)
Per draw of `observatory.tick`: overview playing 1.9 ms p50; Close approach playing 3.8 ms p50, 4.4 p95, 6.5 max, also while dragging; allocation ≈3 MB/s (small arrays and gradients, collected by minor GC; no growth after GC: heap 7.2 → 7.2 MB). Paused scenes do not redraw. CPU disk microbench (`texbench.cjs`, `Tours.disk`, t advancing each call): star 384² 5.1–5.3 ms, star 96² 0.7 ms, planet 256² 2.7 ms, 72² 0.2–1.0 ms; first build of a stellar surface map 102 ms (once per body; maps bounded at 24, stellar at 8, ≈1.2 MB each field + photosphere layers).

### 3.4 Studio export, 20 s, mock encoder (probe `export`)
1920×1080, 24 fps, 480 frames, 150k sample: 21.4 s total, 44.7 ms/frame (paint + `VideoFrame` capture, software GL), all 480 frames emitted, 0.5 MB MP4 (mock 1 kB chunks), JS heap peak 21 MB and back to 8.4 MB after; 241 long tasks, max 116 ms. Determinism (CODE): `paint(i/(n-1))` is a pure function of frame index; `qualityStep` returns full quality while `stillShot`/`record`; timestamps are integer-rounded from the index. Keep. Not measured: real H.264 memory, which the mock cannot show (#5).

### 3.5 Leaks across views (probe `switch`)
7 rounds × space→systems→earth→sky→studio→discover: listeners 439 → 439, nodes 6,664 → 6,664, GPU buffers 2 → 2, canvases 6 → 6, heap 8.8 → 9.4 MB (≈17 kB per switch, plausibly history/state entries; recheck over 500 switches), 2 `setTimeout`s per round, no new intervals.

### 3.6 Patch sketch for #6 (export pacing)
```js
// cinema.js encode(): wait for queue space instead of draining the encoder.
const room=()=>codec.encodeQueueSize<=2?null:new Promise(r=>codec.addEventListener('dequeue',r,{once:true}));
for(let i=0;i<n;i++){ verify(); await room(); paint(i/(n-1)); /* encode as now */ update(i+1,n); await breathe() }
```
(`dequeue` is supported in Safari 17+ and Chromium 106+; keep the flush fallback when `ondequeue` is undefined.)

## 3a. Device checklist for Steve (run this first: tier memory, finding #1)
Run from the Mac, `scripts/preview.py`-style: `python3 scripts/preview.py`, open the printed Wi-Fi URL on the iPad. Use Safari on the Mac: Develop → [iPad] → the Explorer tab → Timelines.
1. Reboot the iPad, close other apps. Settings → Safari: note iPadOS version. Plug in power (thermal and Low Power change results).
2. Open `/explorer/`, choose **Space**. In Web Inspector, Timelines → enable **Memory** and **JavaScript & Events** and **Rendering Frames** → Record.
3. Advanced → Local star sample: tap **2M**. When "Within ~993 ly" shows, wait 10 s, drag a slow circle for 5 s, release, wait 5 s. Note the Memory timeline peak and the longest frame after release.
4. Repeat for **10M**, then **20M**, then **30M**, without reloading. Record after each: Memory peak (total and "Page"), the `fps` readout while dragging, the longest frame after release, and load time from tap to "Within ~… ly".
5. If the tab reloads ("A problem repeatedly occurred" or a blank reload), write down the last tier that completed. That is the ceiling. Repeat once to confirm.
6. Step back down to **150K**: memory should drop by roughly the GPU share within ~10 s.
7. Rotate the iPad twice and pinch-zoom at 10M; confirm no reload and that the selected star stays selected.
8. Mac Safari: repeat steps 2–4 at 30M in a window, then switch to another app for 2 minutes and return (context-loss path in `resilience.js`); note whether "Graphics reset" appears.
Expected (inferred, not measured): 10M fine; 20M–30M near or over the per-tab limit on 8 GB iPads. Report the numbers back into `docs/reviews/003/device-results.md`.

Second on device: Sky first open on cellular or a throttled Wi-Fi (Mac: Network Link Conditioner "3G"): time until the full sky appears, and Memory after opening Sky (decoded 8K JPEG).

## 4. Tests that pass but would miss a visible regression
- `scripts/check.mjs` verifies the 30M catalog bytes, not that any tier fits a memory budget. Proposal: a Playwright test that loads 2M and asserts wrapped `bufferData` total = 28·n ±1 % and zero buffers after stepping down to 150k (above 2M).
- `studio-test.mjs` checks frame count and camera keys with an encoder double, not pacing or memory. Proposal: in-browser export of 4 s at 720p asserting max long task < 100 ms and heap returns within 2 MB of baseline.
- No test watches first-load bytes. Proposal: the `load` probe asserting transfer before first interaction ≤ a budget (e.g. 12 MB now, 8 MB after #2).
- `resilience-test.cjs` runs in a DOM double; nothing triggers a real `WEBGL_lose_context`. Proposal: Playwright at 2M, call `gl.getExtension('WEBGL_lose_context').loseContext()`, assert the "Graphics reset" note, camera pose kept, then `restoreContext()` and the reload button appears.
- No test notices texture resolution. Proposal: dpr-2 screenshot of Close approach measuring edge gradient width across the limb.

## 5. Keep
- Adaptive detail controller (`qualityStep`) and the first-drag cap in `resilience.js`: frame time stays flat while moving at every tier.
- Paged, compacted star storage with exact-ID retention, the single overlapping download, abort on step-down and `trimPages`.
- Context-loss recovery (`resilience.js:recover`) that preserves camera pose and the selected star's portable record.
- Draw-on-demand in Systems (`observatory.tick` skips idle frames) and the main `dirty` flag.
- Bounded caches: `spheres` (6 sizes), `maps` (24, stellar 8), observatory `disks` (27), `starInfo` record cache (16 per page).
- Frame-index-driven, quality-pinned export: repeatable films.
- No leaks across view switches.

## 6. Recommendation: CPU stellar textures → WebGL shaders?
**Not now for performance; yes later for resolution, as a scoped prototype.**
- For (MEASURED): textures are capped at 384² (stars) and 256² (planets); a Close approach at dpr 2 shows a 680-px planet, ≈2.7× upscaled, and 4K exports upscale further. A fragment shader evaluates per output pixel, so resolution is free; it would also remove `putImageData` uploads.
- Against (MEASURED): CPU cost is small — 5 ms per star frame, 2.7 ms per large planet, 3.8 ms per full Close-approach draw at dpr 2 in this environment; M1 single-thread JS is likely similar or faster. Systems uses a 2D canvas; a shader path needs a second WebGL context (iPad limits contexts and memory) or sharing the star-field context, plus a port of the noise/photosphere code with exact visual parity, plus a 2D fallback for context loss. Risk to determinism is low (time-driven) but parity review is large.
- Middle path (cheap, try first): raise the cap to `min(768, 2·r·dpr)` only when paused or exporting (cost scales ~4× → ~20 ms per still frame, acceptable when not animating). Acceptance: dpr-2 screenshot edge width ≤ 2 device px; playing frame cost unchanged.

## 7. Biggest opportunities
1. **Device-aware tier ceiling** (impact: no crashes, honest UI). Probe allocation with a throw-away `bufferData` and `navigator.deviceMemory` where present; show "Measured on this device" budgets. Acceptance: on iPad the largest offered tier loads and survives 5 min of dragging and two rotations. Effort M, risk low.
2. **Halve 30M memory** (impact: 30M possible on iPad): 16-bit quantised positions relative to page bounding boxes (pages already store `box`) → 28 → ~16 B/star GPU, IDs on demand (#3). Acceptance: 30M GPU ≤ 500 MB, pick-a-star returns the same Gaia ID as today for 1,000 random stars. Effort L, risk medium (shader + catalog format; needs Steve's decision).
3. **Tiled sky** (impact: faster first use, 100+ MB less memory, sharper at deep zoom): 512² tiles of the 8K/16K map by zoom. Acceptance: first-open transfer ≤ 3 MB for Sky; pixel-diff ≤ 1 % against today at default zoom. Effort M.
4. **Streaming export** (impact: 60 s 4K films on iPad): chunked Blob mux, `dequeue`-paced encoder, size estimate before render. Acceptance: 60 s 4K export on iPad Pro completes twice with identical file hashes. Effort M.
5. **Perf HUD in `scripts/device-check.html`** (impact: Steve can report numbers, not impressions): a link with `?perf=1` that shows frame p95, longest task and GPU MB (from the same `bufferData` wrapper). Acceptance: the device checklist above is completed from the HUD alone. Effort S.

## 8. Task 044 (Dec 25, 2026): the Sol map memory rule
This section supersedes the "Memory cap" bullet in `docs/design/SOL-MAPS.md`. Nothing here is a device measurement: the figures are image sizes (computed) and limits we chose.

**What is counted.** Per layer at width w: the bitmap SolMaps holds (w × w/2 × 4 B) plus the renderer's copy (`sol.js` Float32, 16 B/px, at most 2048 wide): 10 MB at 1024, 40 MB at 2048. StarGL and PlanetGL report their texture bytes into the same total. Not counted: procedural surfaces, canvases, star buffers, sky images, `sol-space.js`'s sky.

| `navigator.deviceMemory` | budget (MB = 1,048,576 B) | largest tier |
|---|---|---|
| not reported (Safari, iPad) | 192 | 2048 |
| ≤ 1 GB | 64 | 1024 |
| 2 GB | 128 | 2048 |
| 4 GB | 256 | 2048 |
| 8 GB | 384 | 4096 |
| "high detail" picked (`?detail=high`, or localStorage `gaia.maps.detail=high`) | 512 | 4096 |

**When a map does not fit:** (1) drop bitmaps of maps not on screen, oldest first (no visible change); (2) release every renderer copy, so only what is on screen reloads (brief fallback surfaces; never during a film or recording); (3) use a smaller tier; (4) keep the illustration and say "Map not loaded (memory limit)". In a film only the subject may exceed 1024.

**Failures:** two retries (0.5 s, 1.5 s; none when offline or on 404), then a smaller tier, then the illustration with "Map unavailable" and a Retry button. Going back online retries by itself.

**Device numbers:** `python3 scripts/preview.py --lan`, open the printed iPad URL, section 07, Measure, Copy results. Record them in `docs/reviews/003/device-results.md`. The 192 MB figure should be revisited once they exist.
