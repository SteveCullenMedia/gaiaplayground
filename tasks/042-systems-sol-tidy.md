---
id: 042
title: Systems and Sol tidy-up (labels, deep links, credits, captions, limb law)
status: queued
gate: 3
model: sonnet
effort: high
depends: 041
budget_usd: 5
reads: CLAUDE.md PROJECT_STATE.md sessions/035.md sessions/037.md sessions/038.md sessions/039.md sessions/031.md sessions/022.md docs/design/SOL.md
touches: dist/explorer/binary.js(Kepler-16 ORBITS entry only) docs/BINARIES.md scripts/binary-test.cjs dist/explorer/observatory.js dist/explorer/navigation.js dist/explorer/sol.js dist/explorer/sol-space.js dist/explorer/space-hud.js dist/explorer/documentary.js dist/explorer/index.html dist/explorer/sw.js scripts/sol-test.cjs scripts/sol-space-test.cjs scripts/nav-test.cjs scripts/orbit-test.mjs tests/golden/ sessions/042.md
---
# Steve, Dec 25, 2026: "get everything going and merged" (known bugs, no new features)

Fix each, with a test that fails on the old code where practical:
1. The Sun is labelled "Star" in the Sol overview and body buttons (observatory.js ~454, ~710): name it "Sun". `?system=Sun` must select the Sun, not Earth (and the chip then reads "Sun · Solar System").
2. Space: "The science" for a Sol body opens TargetInspector (037), not the old dock panel (space-hud.js).
3. `?space=Titan` (or any moon) opens Space on that moon, not on Earth; the chip names the moon.
4. space-hud caveat says "ephemeris" for every position: Saturn's moons say "mean-element approximation"; planets and the Moon/Galileans stay "ephemeris (astro.js)".
5. Film closing card credits JPL SSD mean elements / Horizons when Saturn's moons are on screen.
6. Selected planet's orbit line has a gap when zoomed out (038 found).
7. Systems draws only one star for circumbinary systems: Kepler-16 shows both stars and their orbits from Binary (031); planet orbit around the barycentre. Disk centred on Binary.offset (030 found).
8. Explorer charts still using the assumed linear u=0.54 limb darkening where a Claret 2017 law exists (observatory.js chart, 022/012 follow-up): use the same law as the transit model; show which law in the label.
Do not change Playground or data catalogs. Edit shells directly, then `node scripts/stamp-versions.mjs`; merge the integration branch and re-stamp before your final push. Rebaseline goldens only where these fixes change pixels; list each with one line why.

Coordinator, Dec 25: added item 9 (from 043): "Illustrative gas" / "Possible escape" labels on unconfirmed planets in observatory.js. binary.js allowed for the Kepler-16 ORBITS entry only (Doyle et al. 2011, doi:10.1126/science.1210923); 043 told to stay off that table.
