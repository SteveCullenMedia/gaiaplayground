# Review 006 · Studio films, export determinism and cinematic quality

Reviewer: worker session, Dec 21, 2026. Scope: Explorer Studio (`dist/explorer/studio.js` and its generated adapter), `cinema.js`, `documentary.js`, `flight-director.js`, `flight-story.js`, `studio-mux.js`, `studio-sound.js`, Playground `dist/studio.js`, `library.js` (persistence), and the Studio tests. No app file was edited.

**Environment.** Node v22.23.5 for the unit tests (CI uses 24). Browser work: Playwright headless Chromium with SwiftShader software WebGL, 150,000-star starter sample, served locally from `dist/` on :8765. **Nothing here was run on an iPad, a Mac, Safari or a GPU.** Every number is tagged `MEASURED` (reproduced, command given), `CODE` (read from source) or `HYPOTHESIS`.

## 1. Summary for Steve
1. **Offline export is repeatable.** Every film type I could run, exported through the real Export dialog with the real H.264 encoder, gave identical pixels frame for frame across repeats, scrubbing, quality changes, 2× speed, cold start and a different display scale (all `MEASURED`). That claim holds on one machine; cross-GPU equality was not tested.
2. **The guarantee silently ends when a soundtrack is on and AAC encoding is unavailable.** Studio then falls back to wall-clock "Record live" capture: variable frame count, different every run, VP9/Opus inside a `.mp4` on Chromium. iPad Safari 18 has no `AudioEncoder`, so this is probably the iPad's path (`HYPOTHESIS`, not tested on a device).
3. **None of the six film/sound/mux tests run in `tools/check.sh` or in the production deploy workflow**, and no test looks at pixels. A visible regression in a film can ship green.
4. **Provenance is good in places and removable in others.** Route films keep an always-on "ILLUSTRATION" tag. Star flybys, director shots and documentaries lose their "illustrated" or "modeled" labels when the Titles switch is off.
5. **Persistence has real gaps.** Undo skips duration, format, sound and shot edits, and one Undo can throw away a whole cut. Route, documentary and flyby projects are not saved to the personal slot and survive only a tab reload. Project files have no version migration.

## 2. Ranked findings

| # | Sev | Area | Where | Tag | What the user sees | Suggested change | Test that would catch it | Effort / risk |
|---|---|---|---|---|---|---|---|---|
| 1 | blocker (pending a real iPad check) | Export | `studio.js:prepare` L588–609, `render` L654 | MEASURED (Chromium), HYPOTHESIS (Safari) | With a score or voiceover on and no AAC encoder, "Render MP4" becomes "Record live · MP4". Output is wall-clock paced, not repeatable, 5.93–5.95 s instead of 6 s, 50 vs 53 frames in two runs of one film. | Always render video offline. If AAC is missing, either ship silent MP4 plus the WAV (and say so up front), or mux PCM into a `.mov` (`sowt`) with the existing muxer. Tell the user before they press Render that live capture is not repeatable. | Playwright: force `AudioEncoder` undefined, assert Render stays on the offline path and frame count is exactly `fps×sec`. | M / medium |
| 2 | should | Tests / CI | `tools/check.sh` L12–13, `.github/workflows/pages.yml` L31–36 | MEASURED | Gate runs only `orbit-test.mjs` and the mock `studio-test.mjs`. `flight-director`, `flight-story`, `cinematic`, `studio-mux`, `studio-sound`, `observed-film` tests are never run by the gate or deploy (all six pass when run by hand). Deploy runs `orbit-test` and `check.mjs` only. | Add the six `.cjs` tests to `check.sh`; add `check.sh` (FAST) to `pages.yml`. Add the pixel-hash test (see §4). | n/a (this is the test gap) | S / low |
| 3 | should | Provenance | `documentary.js:render` L175 (`if(titles)`), `flight-story.js:render` L88–93, `flight-director.js:draw` L164 | CODE | Titles off removes "From Earth / Modeled projection", "Illustrated surface · Radius enlarged", "Simulated stellar activity"; the picture is still an illustration. Only the credit line remains. Route films are the good pattern: `tours.js:821` draws "ILLUSTRATION / Enlarged bodies · compressed orbits" regardless of titles. | Split editorial titles from a small always-on provenance tag in every film type. | Unit test: render each film type with `titles=false`, assert the tag string is drawn. | S / low |
| 4 | should | Provenance | `documentary.js:render` L185–186 (early `return`), bottom credit L214 | CODE + stills | TESS-observed film returns before the final credit line, so the NASA Exoplanet Archive source of the transit model parameters is not shown (the chart credits TESS/MAST only). Every film also carries "Gaia DR4 · ESA/Gaia/DPAC · Local sample, linear motion" (`app.js:credit`), even documentary and route films that draw no Gaia data. Cinema films never say which sample size/radius, or what the colour means, appears on screen. | Per-film credit manifest: sources actually drawn, sample size, colour legend. See §6.1. | Frame test asserting source strings per film type. | S / low |
| 5 | should | Persistence | `studio.js` L36–39, L440, L525–528, L558 | MEASURED | Undo (24 deep) snapshots only camera/look edits. Duration, Wide/Tall/Square, sound, shot type, transition, featured world and FX toggles are not undoable. In my run, Duration→10 s + Tall, then one Undo, removed the whole new cut and reopened "Our Cosmic Neighborhood" while duration and portrait stayed changed. | Snapshot before every project mutation; keep duration and format inside the snapshot. | Extend `studio-test.mjs`: change duration, undo, assert the project equals the pre-edit project. | S / low |
| 6 | should | Persistence | `studio.js:storeCut` L30 | MEASURED | `film.id!==-1` returns early, so route, documentary, flyby and director projects (id −3) never reach `gaia.explorer.cut.1` (slot empty after edit). They survive a reload via `sessionStorage` (`desk.views`) but not a closed tab. Only manual Library save or the "Draft ·" auto-archive keeps them. | Autosave the current project, debounced, to the shelf or a rolling "Autosave" item. | Playwright: edit a route film, clear `sessionStorage`, reload, assert restore. | M / low |
| 7 | should | Persistence | `library.js:parse` L99–104 | MEASURED | `format:'gaia-explorer-1'` is a hard gate (`gaia-explorer-2` rejects the whole file). Projects carry no own version. `duration` must be one of 6/10/15/20/30/45/60. Unknown fields are accepted and re-saved. No migration hook. | Add `version` to projects now; write `migrate(view)` before the format changes. | Round-trip fixture files per version. | S / low |
| 8 | should | Export / iPad | `studio.js` L461–464 (`visibilitychange`), no `wakeLock` anywhere | CODE (iPad behaviour is HYPOTHESIS) | A hidden tab cancels export and restarts from frame 0. No wake lock, so a minutes-long export can be interrupted by auto-lock. | Request `navigator.wakeLock` during export. Because frames are pure functions of `i`, add pause/resume from the last encoded keyframe. | Playwright: hide, show, assert resume continues from the same frame count with equal hashes. | M / medium |
| 9 | should | Export | `studio.js:prepare` L583, `cinema.js:encode` | MEASURED + CODE | 720p ≈ 18 Mbps (22.4 MB per 10 s measured), 1080p 30 Mbps (37.4 MB per 10 s). 60 s at 1080p ≈ 170–225 MB (arithmetic; 0.75× factor over 30 s). JS heap grew 22 MB (720p) and 16 MB (1080p) over a 10 s export (`heap-result.json`, Chromium `usedJSHeapSize`); packets sit in memory until the Blob is built. `latencyMode:'realtime'` also costs quality per bit. | Try 10–14 Mbps with `latencyMode:'quality'`; stream packets into Blob parts as they arrive. Measure on iPad before changing. | Size/quality check on a fixed film; heap ceiling assertion. | M / medium |
| 10 | should | Cinematic | `studio.js:overlay`, `credit()` | CODE | Credit line is `max(10, w·.0105)` px at the very bottom; in 9:16 that is 10 px on a 720-wide frame, inside the bottom UI zone of vertical-video apps (`HYPOTHESIS`). No end card; film stops dead at t=1. | Safe-area option for vertical; closing 1.2 s source card. | Snapshot of rendered frame at t=1. | S / low |
| 11 | nit | Science / visuals | `documentary.js:166` star gradient `rgb(255,202,128)` | CODE | The star disk is the same orange for every star, while text says "From Earth / Modeled projection". It is an illustration but is not labelled as such, and could be read as the star's colour. | Use the catalog Teff (`Tours.sun` already does) or label "colour illustrative". | Frame test with a hot star. | S / low |
| 12 | nit | Export | `studio.js:ready` L638 | CODE | File name `Gaia-<name>-WxH.ext`: non-ASCII names collapse to dashes, empty name gives `Gaia--1280x720`, no fps, no date. Playground (`dist/studio.js:516`) uses `…-720h`. | Shared helper; keep Unicode letters; add `-24fps`. | Unit test on names. | S / low |
| 13 | nit | Export | `studio.js:666` | CODE | Every failure shows "Export interrupted. Try 720p or a smaller sample." The error object only goes to the console. | Name the stage (encode, audio, mux). | Fault-injection test (§3 #4). | S / low |
| 14 | nit | Export | `cinema.js:encode` `paint(i/(n-1))` | CODE | Preview reaches t=1 at `sec`; export reaches t=1 on its last frame at `sec−1/fps`. A narration cue drifts up to one frame (33–42 ms) early by the end. | Use `i/n` for the clock, or hold the last frame. | Hash frame n−1 equals t=(n−1)/n. | S / low |
| 15 | nit | Audio | `studio-sound.js` | CODE | Mono AAC at 96 kbps; peak-normalised (0.84, gain ≤3×), not loudness-normalised; preview voice changes pitch at ½×/2× (BufferSource `playbackRate`). | Stereo, −16 LUFS target, limiter. | Loudness assertion on a fixed mix. | M / low |
| 16 | nit | Export | `studio.js:prepare` L605 | MEASURED | `MediaRecorder` type `video/mp4` (no codecs) produced VP9+Opus in an `.mp4` on Chromium (`ffprobe` in §3 #2). Such files will not play in QuickTime or iOS. | Prefer explicit `avc1`/`mp4a` strings; otherwise name `.webm`. | ffprobe the live output. | S / low |

## 3. Details for the top findings

### 3.1 Determinism (Task acceptance item)
**Method.** `docs/reviews/006/determinism.cjs` drives the real Explorer Studio. It wraps `VideoFrame` so each frame built from the Studio canvas is FNV-1a-hashed over its RGBA pixels immediately before the real H.264 `VideoEncoder` receives it (so the hash is exactly what gets encoded). Command:
`python3 -m http.server 8765 --bind 127.0.0.1 --directory dist &` then `NODE_PATH=$(npm root -g) node docs/reviews/006/determinism.cjs` and `node docs/reviews/006/films.cjs all`. Results are in `determinism-result.json`, `films-result.json`, `films-director.json`. 720p, 24 fps, 6 s, 144 frames per export.

**Result (MEASURED).**
- Film 0 "Our Cosmic Neighborhood": export twice in one page, then export after setting `quality=.72`, `detailFraction=.1`, Speed 2×, playhead at 90 %, then in a fresh page at `deviceScaleFactor` 2, then in a fresh cold page. **All five runs: 144/144 frames identical.**
- Same two-repeat plus perturbed test for Worlds Beyond (hosts), Moving Universe (trails), Pale Blue Perspective, modeled documentary (TRAPPIST-1 b), TESS-observed documentary (GJ 436 b, cycle 1650), star flyby (Canopus), route film (GJ 436, TRAPPIST-1, 55 Cnc), director showcase with the mix unchecked: **144/144 identical in every case**, 143–144 distinct frames per film so equality is not a frozen picture.
- Preview scrub at t = 0, .1, .25, .31, .5, .7, .9, 1: forward, reverse, and "go elsewhere and return" hashes all equal.
- Why: `stillShot=true` during export makes `qualityStep()` return 1 and `fastDraw` false (`app.js:1360–1374`). The frame path in scope has no `Date.now`, `Math.random` or wall-time texture cache (grep on all scoped files; the only wall clocks are the live path, `Cinema`-unrelated gesture timers, and `studio-mux` stall timeout). Documentary star-field dots use `(i*313.29)%w`, a pure function.
- The encoded file bytes are not repeatable (13,451,992 vs 13,451,662 B for identical pixels), which is encoder behaviour, not scene state.

**Limits.** One machine, software GL, 150k stars. A Mac M1 and an iPad will agree with themselves but not necessarily with each other pixel for pixel (GPU float rounding). Fonts were already loaded at boot (`document.fonts` showed Inter 400 and 700 loaded); a page where the bold face first loads during export was not constructed.

### 3.2 The live fallback (finding 1)
`prepare()` takes the offline path only if `(!audio || aac) && VideoEncoder`. With a soundtrack and no AAC it goes to `live()`, which paints from `performance.now()` and `requestAnimationFrame`. Command: `node docs/reviews/006/live-path.cjs` (`aacSupported:false` in this Chromium build), then `ffprobe -count_frames`:
- offline: `h264, 24/1, 144 frames, 6.000000 s`
- live run A: `vp9, 50 frames, 5.940667 s` plus `opus`; live run B: `vp9, 53 frames, 5.931033 s`. Same film, same settings.
Safari: WebKit's Safari 26.0 release notes list "Added support for WebCodec's AudioEncoder and AudioDecoder", which implies Safari 18 lacks them, so the soundtrack path there would be the live one; whether Safari 26 accepts `mp4a.40.2` through `isConfigSupported` was not verified (`HYPOTHESIS`). Source: https://developer.apple.com/documentation/safari-release-notes/safari-26-release-notes.md. WebCodecs `VideoEncoder` for H.264 has shipped on Safari since 16.4 (my recollection, not re-checked here).

Pseudocode for the minimal fix:
```js
// prepare(): decide the video path first, audio second
if (window.VideoEncoder && window.VideoFrame && h264Supported) {
  recipe.encoder = encoder;
  recipe.audio = audio && aac ? 'aac' : 'wav-only';   // never fall back to live because of audio
  note(recipe.audio === 'wav-only' ? 'Video is silent here. Your mix downloads as WAV.' : '');
}
```

### 3.3 Cancellation, failure, memory (MEASURED, `export-path.cjs`, `heap.cjs`)
- Abort at frame 49: frame count stays 49 two seconds later, dialog hidden, canvas back to preview size 704×396, `stillShot` false. A new export then completed with 144 frames. **Good.**
- Injected `VideoEncoder.encode` throw at frame 30: error text shown, setup view restored, Render re-enabled, canvas restored. **Good, but the message is generic (finding 13).**
- Hidden tab at frame 20: export cancelled, dialog closed, no resume (finding 8).
- JS heap growth per 10 s export (no hashing hook): 720p +22 MB (blob 22.4 MB), 1080p +16 MB (blob 37.4 MB). `export-path-result.json` heap numbers include my hash hook's `getImageData` garbage and should be ignored; use `heap-result.json`.
- Soundtrack synthesis on the main thread: 20 s "dawn" 58 ms, 60 s "orbit" 218 ms (`export-path-result.json`, Chromium on this container's CPU, not an M1).

### 3.4 Audio sync (CODE)
Video is `n=fps·sec` frames on a `1/fps` grid; PCM is exactly `round(sec·48000)` samples; the muxer rejects anything else (`studio-mux.js` `expect`). Sync design is sound. The one drift is finding 14. The AAC priming delay is handled with an edit list (kept; ffmpeg interop test `GAIA_TEST_FFMPEG=1 node scripts/studio-mux-test.cjs` passed here: onset offset 6 samples).

### 3.5 Persistence probes (MEASURED, `persistence.cjs`)
- Share link for a 60-key cut with 12-digit floats: 14,356 characters against the 16,000 limit; JSON 10,737 characters against the 250,000 limit. A cut with many look keys or a long annotation will exceed the link limit before the file limit.
- Route film edit survived reload in the same tab (`sessionStorage`), the personal slot stayed empty.

## 4. Tests that pass but would miss a visible regression
| Test | Why it misses | Minimal proposal |
|---|---|---|
| `studio-test.mjs --explorer` | `VideoFrame` mock records only `{t, w, h}`; canvas is a Proxy that swallows every draw call. A blank, wrong-colour or mislabelled film passes. | Add `docs/reviews/006/determinism.cjs` (promote to `scripts/studio-pixels-test.cjs`): export a 3-second 480p film per film type in headless Chromium and compare against checked-in hashes with a per-platform tolerance, or against a second run (repeatability only, no golden). |
| `studio-mux-test.cjs` | Mocks `AudioEncoder`; ffmpeg interop is opt-in via env var, not set in CI. | Run with `GAIA_TEST_FFMPEG=1` in CI. |
| `observed-film-test.cjs`, `cinematic-test.cjs`, `flight-director-test.cjs` | Pass, but are not in the gate (finding 2). | Add to `check.sh`. |
| Nothing | No test asserts "provenance string present with Titles off". | Per-film-type render with `titles=false`, assert the tag is drawn. |
| Nothing | No test for AAC-missing path. | Force `AudioEncoder=undefined`, assert still offline. |

## 5. Keep
- Offline export sampling the eased path at fixed times, independent of display, speed and quality controller (measured above). Do not replace with a live recorder.
- `Cinema.sample`: log-space distance, monotone-limited tangents, no overshoot; C1 through keys (`cinema.js:sample`).
- Hand-built MP4 and AAC muxer with exact-length PCM, priming edit list, moov-first layout; the interop test.
- Soundtrack design: original synthesized scores, speech ducking with look-ahead, voice stays in RAM and out of projects.
- `Tours.render`'s always-on ILLUSTRATION tag (`tours.js:821`) and the observed-film chart (real TESS points drawn as points, model as a line, sector/cycle/sample count credited on picture).
- Project validation in `library.js`: strict, key-poisoning guard, bad items preserved on the shelf rather than dropped.
- Cancel, fault and hidden-tab paths restore canvas and state cleanly (measured).

## 6. Biggest opportunities
Stills for this section: `docs/reviews/006/*.jpg` (preview canvas composites at 960 px; star-field films include the WebGL layer).

### 6.1 Provenance manifest burned into every film and its file
- **Impact:** creators and viewers see exactly what is observed, derived, hypothesised or illustrated; a closing source card; films stay credible when shared out of context.
- **Evidence:** findings 3, 4, 10. Tours already do part of this.
- **Build:** each scene module returns `{observed:[...], derived:[...], illustration:[...], sources:[{label,url}]}`; `overlay()` draws a 12 px tag and, in the last 1.2 s, a source card; the same JSON goes in a sidecar and MP4 `udta` box.
- **Effort / risk:** M; low (changes pixels only in overlay; never touches photometry or positions).
- **Acceptance:** per film type, a frame at t=1 contains every source string; the sidecar lists each; hashes of frames before t=.97 unchanged.

### 6.2 Offline motion blur (temporal supersampling)
- **Impact:** removes judder on rotations and fast planet motion; this is the single biggest "looks like a documentary" upgrade the fixed-time pipeline allows.
- **Evidence:** film 3 turns about 14.6°/s, which at 24 fps is about 0.6° per frame, roughly 9 px at 720p (arithmetic from `cinema.js` keys, `HYPOTHESIS` on visibility).
- **Build:** in `Cinema.encode`, paint N sub-times `(i+s/N)/n` for a 180° shutter, average into an accumulation canvas; sub-times are pure so determinism holds.
- **Effort / risk:** M; cost ×N (try N=4 on M1 first; measure on device).
- **Acceptance:** two runs hash-equal; a static frame equals the N=1 frame; a moving frame differs.

### 6.3 Resumable, wake-locked export
- **Impact:** iPad users can finish a 60 s film after an interruption.
- **Evidence:** findings 8, 9; determinism makes resume exact.
- **Build:** hold packets, on hide pause, on show reconfigure encoder with a keyframe at frame k and continue; `navigator.wakeLock` during export.
- **Effort / risk:** M; medium (Safari encoder state after resume must be tested on a device).
- **Acceptance:** Playwright hide/show mid-export produces a file whose frame hashes equal an uninterrupted export.

### 6.4 Premium title and grade pass
- **Ideas:** fade up from black over 0.6 s; ease the lower-third in (it currently pops at full opacity at t=0, `studio.js:347`); closing card; optional 2.39:1 letterbox; deterministic seeded film grain and dither (`mulberry32(frameIndex)`) to hide banding in the dark lower-third gradient under H.264 (`HYPOTHESIS`; verify on an encoded frame); per-key easing and hold ("dwell") fields beside the existing tangents; stereo score with a riser at transitions; SRT caption import rendered by `overlay()`.
- **Acceptance:** hashes stable between runs; title opacity at t=0 is 0 in the first frame.

### 6.5 Autosave and project history
- **Impact:** a creator never loses a film. **Build:** versioned project, rolling autosave, undo across every mutation (findings 5–7). **Acceptance:** edit, close tab, reopen, project and undo list restored.

## 7. Artifacts
`docs/reviews/006/`: `determinism.cjs` (also exports helpers), `films.cjs`, `live-path.cjs`, `export-path.cjs`, `heap.cjs`, `persistence.cjs`, `stills.cjs`, their `*-result.json`, and seven `.jpg` stills (largest 144 KB; JPEG instead of PNG to stay under 300 KB). `films-result.json`'s `director-showcase` row is the live path (0 hashes) because the showcase has a score; `films-director.json` is the silent offline run.
