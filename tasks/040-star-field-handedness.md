---
id: 040
title: Check whether the 3D star field is mirror-reversed; fix it in Explorer and Playground if it is
status: done
gate: 3
model: opus
effort: high
depends: 037 038 039
budget_usd: 6
reads: CLAUDE.md sessions/039.md dist/app.js dist/sight.js dist/explorer/space-*.js dist/explorer/asterisms.js dist/explorer/earth.js dist/explorer/documentary.js scripts/pack-*.py tests/golden/
touches: dist/studio.js dist/explorer/studio.js dist/explorer/flight-director.js dist/explorer/flight-story.js dist/explorer/selection.js docs/reviews/ dist/app.js dist/sight.js dist/explorer/space-ephemeris.js dist/explorer/space-orbits.js dist/explorer/space-flight.js dist/explorer/space-hud.js dist/explorer/asterisms.js dist/explorer/documentary.js dist/explorer/sol-space.js dist/index.html dist/explorer/index.html dist/explorer/sw.js scripts/handedness-test.cjs scripts/orbit-test.mjs tests/golden/ docs/DECISIONS.md sessions/040.md
---
# Steve, Dec 22, 2026: "check the star field too"

039 reported (unverified) that the shared 3D star field (dist/app.js `proj3`, used by Playground and Explorer's Space view, "From Sun" constellations and Gaia films) is drawn mirror-reversed: Orion from RA/Dec turns the wrong way. The coordinator's read: proj3 uses r=(cos yaw,0,-sin yaw), f=(sin yaw cos pitch, sin pitch, cos yaw cos pitch), which is left-handed (r = u × f, not f × u); that is a mirror **only if** the catalog's x,y,z are a right-handed frame. Not yet checked how pack-*.py builds x,y,z.

1. **Verify first, independently.** Establish the catalog axis convention from the packers (pack-*.py) and from data (e.g. Polaris and a star at RA 6h/Dec 0 in the packed files). Then test the rendered result against the real sky: from the Sun looking toward Orion with celestial north up, Betelgeuse (RA 5h55m, Dec +7.4°) is upper LEFT of Rigel (RA 5h14m, Dec −8.2°), because RA increases to the east = left on the sky. Use project() directly (no pixels needed) plus one screenshot. Also check every other view that draws stars or constellations (Sky, Earth, asterisms "From Sun", films) and whether they agree with each other.
2. **If not mirrored:** write the evidence in sessions/040.md and docs/DECISIONS.md, add the test so it stays right, change nothing else.
3. **If mirrored:** fix at the one place that defines handedness so every view (Playground root and Explorer) agrees with the real sky, and with the Earth/Sky views. Do not flip positions in the data. Check that picking (clicking a star), labels, flight controls (yaw left turns left), the Sol Space view (039) and planet orbit directions (prograde = counter-clockwise seen from ecliptic north) all stay right. Rebaseline the affected goldens and list each with one line why; include a before/after screenshot pair of Orion in the handoff.
4. Test `scripts/handedness-test.cjs` in the gate: Betelgeuse left of Rigel (north up, from Sun), Big Dipper orientation, Earth's orbit counter-clockwise from ecliptic north, for both proj3 and the Sol Space view.
5. Playground must keep working; shell-drift will flag dist/index.html changes, port what applies to Explorer and `--accept`. No data catalog edits. Measured vs inferred clearly separated.

Edit shells directly, then `node scripts/stamp-versions.mjs`; merge the integration branch and re-stamp before your final push.

Coordinator, Dec 22: mirror CONFIRMED by the worker (catalog axes right-handed ICRS/Galactic; proj3 right = -(f x u)). Added to touches, named lines only: studio.js x2 (drag sign), flight-director.js:91, flight-story.js, selection.js:109.
