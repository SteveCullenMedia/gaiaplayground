---
id: 056
title: First impressions and load errors (review 051 S3, S6, S7, S9, N4)
status: queued
gate: 3
model: sonnet
effort: medium
depends: 048 050
budget_usd: 4
reads: CLAUDE.md docs/reviews/051-usability.md sessions/044.md sessions/048.md
touches: dist/explorer/navigation.js dist/explorer/asterisms.js dist/explorer/observatory.js dist/explorer/resilience.js dist/explorer/space-hud.js dist/explorer/index.html dist/explorer/sw.js scripts/nav-test.cjs scripts/orbit-test.mjs tests/golden/ sessions/056.md
---
# First impressions (Steve, Dec 25: "get everything going")
From docs/reviews/051-usability.md: S3 Star groups opens on a visible group (not "Close passes"); S6 "Orion in 3D" frames Orion and the Sun's neighbourhood cleanly at iPad and Mac sizes; S7 the Solar System opens paused at the current time (play is one tap); S9 failed downloads say so with Retry (planets.json, local6 pages) instead of silently falling back; N4 plain wording for "Observe from Sirius" and raw Gaia IDs in Star groups (name, or "Gaia DR4 <id>" with a tooltip).
Run `node scripts/stamp-versions.mjs`; merge the integration branch and re-stamp before your final push.
