---
id: 039
title: Sol in the Space view and in Studio films
status: queued
gate: 3
model: opus
effort: high
depends: 035 036
budget_usd: 9
reads: CLAUDE.md sessions/034.md sessions/035.md sessions/026.md docs/design/SOL.md dist/explorer/sol.js dist/explorer/sol-maps.js dist/explorer/space-ephemeris.js dist/explorer/space-orbits.js dist/explorer/space-flight.js dist/explorer/space-hud.js dist/explorer/planet-scene.js dist/explorer/documentary.js dist/explorer/studio.js dist/explorer/tours.js dist/explorer/observatory.js
touches: dist/explorer/space-ephemeris.js dist/explorer/space-orbits.js dist/explorer/space-flight.js dist/explorer/space-hud.js dist/explorer/planet-scene.js dist/explorer/documentary.js dist/explorer/studio.js dist/explorer/sol-space.js dist/explorer/index.html dist/explorer/sw.js scripts/sol-space-test.cjs scripts/orbit-test.mjs tests/golden/ sessions/039.md
---
# Steve, Dec 22, 2026: "Yes, go ahead with the next round" (Sol in Space and films)

035 hid the Space, film and transit buttons for Sol. Make them work for our Solar System.

1. **Space view:** fly through Sol with the real ephemeris positions (same as Systems, from astro.js through `Sol`), each planet with its IAU pole (Uranus on its side, Venus retrograde), Saturn's rings in its equatorial plane (034's ring path), and the 036 maps where they exist (CPU sampling cost: use the 1024/2048 tier as the Space view needs, never 4096 on iPad-class budgets without measuring). Real scale option and an "enlarged bodies" option, labelled.
2. **Films:** Studio can make a film of Sol (a tour of the planets, or one planet close-up), repeatable at the same time and camera pose (026's determinism rules: film playback and export identical for the same time/pose). Captions use the measured / derived / illustration vocabulary and include map credits when a map is on screen.
3. Optional if cheap: Earth transiting the Sun seen from afar (real radii, labelled).
4. Do not edit sol.js (task 038), workspace.js or inspector.js (task 037), observatory.js. Put new Sol-in-Space code in `dist/explorer/sol-space.js` reading the public `Sol` and `SolMaps` APIs; unhide the buttons from your own code path if possible, else list the one-line observatory.js change under "Found, not fixed" for the coordinator.
5. Tests `scripts/sol-space-test.cjs`: Space positions equal Sol's for 2 dates, poles, film determinism (same frame hash twice). 1–2 goldens (Space Sol overview, a film frame), frozen clock, maps=0. Measure ms in SwiftShader, labelled not device.

Edit shells directly, then `node scripts/stamp-versions.mjs`; merge the integration branch and re-stamp before your final push. Add golden routes at the end of tests/golden/routes.cjs; if a parallel task did too, keep both on merge.
