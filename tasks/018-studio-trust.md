---
id: 018
title: Studio you can trust: repeatable export with sound, always-on provenance, credits, autosave and undo
status: doing
gate: 3
model: sonnet
effort: high
depends: 011 014
timeout_min: 180
budget_usd: 5
reads: CLAUDE.md docs/reviews/006-studio.md docs/reviews/006/ dist/explorer/studio.js dist/explorer/documentary.js dist/cinema.js dist/explorer/studio-mux.js dist/explorer/studio-sound.js
touches: dist/explorer/studio.js dist/explorer/documentary.js dist/explorer/flight-director.js dist/explorer/flight-story.js dist/explorer/studio-mux.js dist/explorer/studio-sound.js dist/cinema.js dist/studio.js scripts/workspace-studio.js.patch scripts/studio-controls.js dist/explorer/sw.js dist/explorer/index.html scripts/workspace-index.html.patch scripts/studio-trust-test.cjs scripts/orbit-test.mjs docs/reviews/018/ sessions/018.md
---
# Studio films people can rely on

Review 006 (`docs/reviews/006-studio.md`, harnesses in `docs/reviews/006/`, all headless Chromium) found offline export pixel-repeatable (144/144 frames), but:
1. **Soundtrack on + no AudioEncoder (likely iPad Safari 18) falls back to wall-clock "Record live"**: two runs of one film gave 50 vs 53 frames. Make export offline-first with sound: render audio deterministically (OfflineAudioContext from the same score/narration timeline), encode it with AudioEncoder where available; where not, keep video frames offline and repeatable and choose the most robust audio path (e.g. AAC/Opus availability checks, or a silent-video + separate audio fallback with a clear branded notice) rather than live capture. Live capture remains only as an explicit user choice. Say precisely what each browser path does, and which paths you could not test (Safari).
2. **Provenance vanishes when Titles is off** (except route films). Add an always-on, small, unobtrusive provenance tag on every exported frame (e.g. "Illustration · Gaia DR3 / NASA Exoplanet Archive" in the corner; observed segments such as TESS data say "Observed: TESS"), plus a closing source card with the film's credits and DOIs. Users can restyle it but not remove it from science scenes.
3. **The TESS film omits the NASA Exoplanet Archive credit.** Add it (and MAST/TESS credit if missing).
4. **Undo skips duration/format/sound/shot edits; one Undo dropped a whole cut. Route, documentary and flyby projects are not autosaved** (sessionStorage only). Fix undo granularity, autosave every project type to the personal slot, and add a `version` field with migration for saved projects (`studio.js:10` cut schema has none). Keep `Journeys.protect` and existing saved projects loading (write a migration test from a v-less saved project).

Generated Studio adapter: change it through `scripts/workspace-studio.js.patch` + `python3 scripts/explorer.py` (byte-stable). Bump `?v=` and `sw.js` cache. Merges are serialized by the coordinator: when done, push and message the coordinator; if asked, merge the integration branch in and repush.

`scripts/studio-trust-test.cjs` (registered in `orbit-test.mjs`; browser parts skip cleanly without Chromium): with a sound film and AudioEncoder stubbed absent, two exports give identical frame counts and frame hashes; provenance tag pixels present with Titles off; closing card lists credits; undo restores each edit type; autosave survives reload for every project type; v-less project migrates. Up to 6 PNGs in `docs/reviews/018/`.

## Rules
No change to science modules. Brand: match `design.css`; no browser alerts.

## Acceptance
- `tools/check.sh` prints `CHECK_OK`; `sessions/018.md` starts `Status: completed`, listing untested Safari paths.
