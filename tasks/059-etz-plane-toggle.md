---
id: 059
title: Earth Transit Zone: toggle for the moving ecliptic
status: queued
gate: 3
model: sonnet
effort: medium
depends: 050
budget_usd: 2
reads: CLAUDE.md PROJECT_STATE.md docs/design/SOL.md docs/reviews/051-usability.md
touches: dist/explorer/research/earth-transit-zone.js dist/explorer/research/research.js(wiring only) dist/explorer/research/research.css scripts/ tests/golden/ sessions/059.md
---
# Earth Transit Zone: toggle for the moving ecliptic (Steve approved Dec 26)
Task 050 built the Earth Transit Zone with the paper's fixed orbit plane (Kaltenegger & Faherty 2021). Earth's orbit plane moves 0.64 deg over 5,000 yr, more than the zone half-width. Add a clearly labelled toggle: "Fixed plane (as in the paper)" (default) vs "Moving ecliptic" using a published precession model (e.g. Vondrak et al. 2011, doi:10.1051/0004-6361/201117274), and show how many stars enter/leave under each. Keep the URL state.
