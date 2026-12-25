---
id: 043
title: Space view and Inspector tidy-up (orbit planes, binary eye, labels, Vega opening)
status: queued
gate: 3
model: sonnet
effort: high
depends: 041
budget_usd: 5
reads: CLAUDE.md PROJECT_STATE.md sessions/025.md sessions/031.md sessions/032.md sessions/034.md sessions/040.md
touches: dist/explorer/space-orbits.js dist/explorer/space-flight.js dist/explorer/space-ephemeris.js dist/explorer/binary.js dist/explorer/disk.js dist/explorer/inspector.js dist/explorer/inspector.css dist/explorer/workspace.css dist/explorer/flight-story.js dist/explorer/planet-scene.js dist/explorer/index.html dist/explorer/sw.js scripts/planet-orientation-test.cjs scripts/binary-test.cjs scripts/handedness-test.cjs scripts/orbit-test.mjs tests/golden/ sessions/043.md
---
# Steve, Dec 25, 2026: "get everything going and merged" (known bugs, no new features)

Fix each, with a test that fails on the old code where practical:
1. Space view: planets and stars sit on world +Y instead of their own orbit normal (e.g. kappa And b at 30 deg): use the same orbit frame as Systems (inclination, Omega where known, else labelled assumed).
2. Space view: binary companion drawn for the wrong eye/side (found earlier; check against Binary.offset and 040's handedness).
3. Inspector: footer says "GPU-only" (wrong on CPU fallback); "Illustrative gas" label shown on possible (unconfirmed) planets; orbital phase not passed to the Inspector planet preview (025 follow-up).
4. `#fxField` (magnetic field overlay) is half width in workspace.css on narrow/iPad widths.
5. Vega "From the Sun" film opening now faces a sparse patch of the 150K sample (040): choose an opening angle that faces a well-sampled direction without changing the film's story; keep the Sun-left layout.
6. A ring golden (034 had none): one Space close-up of a ringed planet.
Do not edit observatory.js (task 042), Playground or data catalogs. Edit shells directly, then `node scripts/stamp-versions.mjs`; merge the integration branch and re-stamp before your final push. Rebaseline goldens only where these fixes change pixels; list each with one line why.
