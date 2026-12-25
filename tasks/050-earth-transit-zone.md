---
id: 050
title: Who can see Earth transit? (Earth Transit Zone, past and future, with Gaia motions)
status: queued
gate: 3
model: sonnet
effort: high
depends: 042 045
budget_usd: 7
reads: CLAUDE.md PROJECT_STATE.md sessions/035.md sessions/042.md sessions/045.md docs/design/SOL.md dist/explorer/sol.js dist/explorer/research/research.js dist/explorer/navigation.js
touches: dist/explorer/earth-transit-zone.js dist/explorer/research/index.html dist/explorer/research/research.js dist/explorer/research/research.css dist/explorer/observatory.js(one Sol card link) dist/explorer/index.html dist/explorer/sw.js scripts/etz-test.cjs scripts/orbit-test.mjs tests/golden/ docs/design/ETZ.md sessions/050.md
---
# Steve, Dec 25, 2026: "I like that who can see Earth transit, so let's put that in."

Based on Kaltenegger & Faherty 2021, Nature 594, 505 (doi:10.1038/s41586-021-03596-y): stars from which Earth is seen transiting the Sun lie within the Earth Transit Zone, a band about the ecliptic of half-width = the Sun's angular radius from Earth (read the exact definition from the paper today).
1. A Research view and a link from the Sol card: the ETZ band on the sky, the catalog stars inside it now (Gaia positions in the repo), and a time slider (−5000 to +5000 years, as in the paper) using Gaia proper motions and radial velocities, showing who enters and leaves. Known exoplanet hosts in the zone highlighted (e.g. the paper's examples; check each against the data, do not copy lists from memory).
2. Each star links to Systems/Space for that star, and to "look back at the Sun from here" (Space camera from that star toward Sol) with Earth's transit depth (real radii: (R_Earth/R_Sun)^2) and duration from that direction, labelled derived.
3. Label: measured positions, derived zone membership, motion extrapolation uncertainty (state it). Compare your counts with the paper's (they used Gaia DR2 within 100 pc) and explain differences.
4. Tests: band geometry, a star on the ecliptic is in, one 1 deg off is out, motion extrapolation vs a hand-computed case, transit depth = 84 ppm order (compute, don't assume). Golden: the ETZ view. No data catalog edits.
Edit shells directly, then `node scripts/stamp-versions.mjs`; merge the integration branch and re-stamp before your final push.
