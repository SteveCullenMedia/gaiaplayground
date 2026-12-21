---
id: 006
title: Review: Studio films, export determinism and cinematic quality
status: doing
gate: 1
model: sonnet
effort: high
depends: -
timeout_min: 120
budget_usd: 4
reads: CLAUDE.md tasks/REVIEW-PROTOCOL.md
touches: docs/reviews/006-studio.md docs/reviews/006/ sessions/006.md
---
# Studio and films

Follow `tasks/REVIEW-PROTOCOL.md`. Studio turns a discovery into a shareable story; creators must trust that playback and export match.

Scope: `dist/explorer/studio.js`, `documentary.js`, `flight-director.js`, `flight-story.js`, `studio-mux.js`, `studio-sound.js`, `planet-scene.js`, the generated Studio adapter (`scripts/workspace-studio.js.patch`, `scripts/studio-controls.js`), `dist/studio.js` (Playground Studio), and tests `scripts/studio-test.mjs`, `flight-director-test.cjs`, `flight-story-test.cjs`, `cinematic-test.cjs`, `studio-mux-test.cjs`, `studio-sound-test.cjs`, `observed-film-test.cjs`.

1. **Determinism:** is every frame a pure function of (project, time, aspect)? Hunt for `Date.now`, `performance.now`, `Math.random`, frame-count accumulators, cached textures keyed on wall time, async loads that land mid-export. Seek forward/back and compare pixels of the same frame twice (Playwright screenshot or canvas readback hash).
2. **Export path:** WebCodecs/MediaRecorder use on Safari (which APIs exist on iPad Safari 18/26?), audio sync, frame pacing, memory per minute of 1080p, cancellation, failure recovery, file naming. Exercise the real export in Chromium where possible, not only the mock.
3. **Provenance in films:** do exported films carry the observed / estimated / hypothesis / illustration labels and source credits a viewer needs, without cluttering the picture?
4. **Cinematic quality:** camera moves (easing, banking, framing), transitions, titles and typography, pacing, music/narration balance. What would make a film from this look like a premium science documentary? Concrete, buildable ideas.
5. Project persistence: save/load/import/export JSON, versioning and migration, multiple projects, undo.

## Acceptance
- Determinism finding backed by a pixel-hash test you ran (script in `docs/reviews/006/`).
- `FAST=1 tools/check.sh` prints `CHECK_OK`; `sessions/006.md` starts `Status: completed`.
