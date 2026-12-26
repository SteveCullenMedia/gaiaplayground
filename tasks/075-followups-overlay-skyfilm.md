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
touches: dist/explorer/sol.js(Sol.overlay only) dist/explorer/studio.js dist/explorer/sky-from.js dist/explorer/index.html dist/explorer/sw.js scripts/ tests/golden/ sessions/075.md
---
1. **074 found:** `Sol.overlay` (Compare with the Solar System, around an exoplanet host) strokes whole dashed orbits each frame, the same Safari slowdown 074 fixed in Sol.path. Apply the same cut at the canvas edge; add a test that counts dashes drawn when zoomed in.
2. **064:** let a Studio film contain the "Sky from here" view (a shot type with the body, time and look direction), deterministic like other films (026/042), with its credits and the illustration label on the ground/horizon.
3. (Flaky handedness-test timing: moved to 074.)
Run `node scripts/stamp-versions.mjs`; merge the integration branch and re-stamp before your final push.
