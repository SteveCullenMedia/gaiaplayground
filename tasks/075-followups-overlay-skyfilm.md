---
id: 075
title: Follow-ups: dashed overlay orbits (074), sky-from in films (064)
status: queued
gate: 3
model: sonnet
effort: medium
depends: 064 074
budget_usd: 3
reads: CLAUDE.md sessions/064.md sessions/074.md
touches: scripts/handedness-test.cjs dist/explorer/sol.js(Sol.overlay only) dist/explorer/studio.js dist/explorer/sky-from.js dist/explorer/index.html dist/explorer/sw.js scripts/ tests/golden/ sessions/075.md
---
1. **074 found:** `Sol.overlay` (Compare with the Solar System, around an exoplanet host) strokes whole dashed orbits each frame, the same Safari slowdown 074 fixed in Sol.path. Apply the same cut at the canvas edge; add a test that counts dashes drawn when zoomed in.
2. **064:** let a Studio film contain the "Sky from here" view (a shot type with the body, time and look direction), deterministic like other films (026/042), with its credits and the illustration label on the ground/horizon.
3. **Flaky gate:** scripts/handedness-test.cjs `systems` records a non-Sol system for a fixed 700 ms and asserts `take.c.frames.length>2`; under load it gets too few frames and fails the merge gate (failed the 074 merge on Dec 26; seen by 048). Record until at least N frames or a generous timeout instead of a fixed wall time, keeping what the test checks.
Run `node scripts/stamp-versions.mjs`; merge the integration branch and re-stamp before your final push.
