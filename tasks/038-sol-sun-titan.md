---
id: 038
title: The Sun's real pole and rotation, Titan and Saturn's major moons, a maps golden
status: queued
gate: 3
model: opus
effort: high
depends: 035 036
budget_usd: 7
reads: CLAUDE.md sessions/035.md sessions/036.md docs/design/SOL.md docs/design/SOL-MAPS.md dist/explorer/sol.js dist/explorer/sol-maps.js dist/explorer/star-gl.js dist/explorer/activity.js dist/explorer/astro.js scripts/sol-test.cjs
touches: dist/explorer/sol.js dist/explorer/star-gl.js dist/explorer/activity.js dist/explorer/observatory.js dist/explorer/index.html dist/explorer/sw.js scripts/sol-test.cjs scripts/orbit-test.mjs tests/golden/ docs/design/SOL.md sessions/038.md
---
# Steve, Dec 22, 2026: "Yes, go ahead with the next round" (finish Sol's science)

1. **The Sun's real pole and rotation.** In Sol, draw the Sun with the IAU WGCCRE 2015 solar pole (α0, δ0) and W (Carrington rate) from NAIF pck00011.tpc, read today, instead of the star renderer's default spin frame; its 7.25° tilt to the ecliptic shows. Differential rotation if StarGL already supports it. Other stars must not change (goldens prove it). Sunspots/faculae: either stay labelled illustrative, or use a cited current value (e.g. SILSO monthly sunspot number, https://www.sidc.be/SILSO/, with the month) to set the spot coverage; say which in the card.
2. **Titan and Saturn's major moons** (Mimas, Enceladus, Tethys, Dione, Rhea, Titan, Iapetus) if `astro.js` or a cited ephemeris provides positions; if astro.js lacks them, use mean orbital elements from a cited primary table (JPL SSD planetary satellite mean elements, https://ssd.jpl.nasa.gov/sats/elem/, read today) and label positions "mean-element approximation". Radii from the NSSDCA Saturnian satellite fact sheet. Titan with its orange haze layer (limb haze, no surface map; labelled illustration of a measured haze). Enceladus bright (measured geometric albedo, cited).
3. **A maps golden**: one Sol close-up (Earth, with maps) that waits for `SolMaps.ready()` and decode so it is deterministic; keep the maps=0 goldens.
4. Tests in sol-test.cjs: solar pole equals the pck file, the 7.25° to the ecliptic, moon radii and periods equal the cited tables, moon positions vs source on 2 dates.
5. Do not touch workspace.js, inspector.js (task 037) or space-*.js, documentary.js, studio.js (task 039). Every number from a source is read from that source today, never from memory. Measure ms in SwiftShader, labelled not device.

Edit shells directly, then `node scripts/stamp-versions.mjs`; merge the integration branch and re-stamp before your final push. Add golden routes at the end of tests/golden/routes.cjs; if a parallel task did too, keep both on merge.
