---
id: 034
title: Rings tilt with the planet; planet frame in Space and films; Studio saves the field switch
status: todo
gate: 3
model: sonnet
effort: high
depends: 032 033
budget_usd: 4
reads: CLAUDE.md sessions/032.md sessions/033.md dist/explorer/observatory.js dist/explorer/tours.js dist/explorer/space-orbits.js dist/explorer/documentary.js dist/explorer/studio.js dist/sight.js
touches: dist/explorer/observatory.js dist/explorer/tours.js dist/explorer/space-orbits.js dist/explorer/documentary.js dist/explorer/studio.js dist/explorer/rings.js dist/explorer/index.html dist/explorer/sw.js scripts/planet-orientation-test.cjs scripts/orbit-test.mjs tests/golden/ sessions/034.md
---
# Finish the planet-orientation work

1. **Rings (Steve, Dec 21, 2026: "Yes, rings should tilt with the planet").** In Explorer, ring systems lie in the planet's equatorial plane and follow 032's `Tours.planetFrame(view)` in Systems, tours, flybys, Space and films, so tilting the camera tilts the rings with the planet. Keep the ring's science label (hypothesis / transit-fit) wherever it shows. `dist/sight.js` is shared with Playground: do not change Playground's output. Put the Explorer ring drawing in Explorer code (e.g. `rings.js`, or an Explorer-only path), and leave `Sight.rings` byte-identical for Playground.
2. **Space view and films** (032 found #1, #2): pass a view to `Tours.world` in `space-orbits.js` (~l.267, `{eye,f,r,u}`) and `documentary.js` (~l.153), so planets there use the same frame. If 032 already did either, skip it.
3. **Studio saves the "Magnetic field (model)" switch** (033 found): a film records the switch state and plays and exports with it, whatever the global toggle says; old projects default to off.
4. Tests: extend planet-orientation-test with a ringed planet (rings' projected normal equals the planet pole across a 0→60° sweep) and a Space/film case; a Studio project with the field on exports the same frames twice and differs from one with it off. Rebaseline only goldens that legitimately move; list each.

Edit shells only if needed, then `node scripts/stamp-versions.mjs`; merge the integration branch and re-stamp before your final push.
