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
touches: tools/check.sh(add tests only) scripts/timeline-test.cjs scripts/galaxy-test.cjs scripts/sol-space-test.cjs dist/explorer/sol.js(Sol.overlay only) dist/explorer/studio.js dist/explorer/sky-from.js dist/explorer/index.html dist/explorer/sw.js scripts/ tests/golden/ sessions/075.md
---
1. **074 found:** `Sol.overlay` (Compare with the Solar System, around an exoplanet host) strokes whole dashed orbits each frame, the same Safari slowdown 074 fixed in Sol.path. Apply the same cut at the canvas edge; add a test that counts dashes drawn when zoomed in.
2. **064:** let a Studio film contain the "Sky from here" view (a shot type with the body, time and look direction), deterministic like other films (026/042), with its credits and the illustration label on the ground/horizon.
3. (Flaky handedness-test timing: done in 074.)
4. **065:** wire scripts/timeline-test.cjs (and any other new feature test not yet in the gate: check scripts/*-test.cjs against tools/check.sh) into tools/check.sh (065 timeline-test, 067 galaxy-test at least).
5. **Flaky sol-space-test (found by 076):** failed 2 of 7 runs with other browser tests running alongside: line 188 reads `observatory.active` before it exists (wait for it), and once a 40 s timeout at line 198 (cause not found). Make it wait on state, not time.
Run `node scripts/stamp-versions.mjs`; merge the integration branch and re-stamp before your final push.
