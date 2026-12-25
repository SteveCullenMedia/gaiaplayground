---
id: 049
title: Real Saturn: Cassini ring radial profile and a Cassini global map
status: queued
gate: 3
model: opus
effort: high
depends: 042
budget_usd: 6
reads: CLAUDE.md sessions/035.md sessions/036.md sessions/038.md sessions/042.md docs/design/SOL.md docs/design/SOL-MAPS.md dist/explorer/sol.js dist/explorer/rings.js
touches: dist/explorer/sol.js(Saturn and ring paths only) dist/explorer/sol/ dist/explorer/rings.js dist/explorer/index.html dist/explorer/sw.js scripts/sol-test.cjs scripts/orbit-test.mjs tests/golden/ docs/design/SOL.md docs/design/SOL-MAPS.md sessions/049.md
---
# Steve, Dec 25, 2026: "Definitely get to real Saturn data as well."

036 found no primary-source Saturn globe map or ring profile; research properly before building.
1. **Rings:** a measured radial profile from Cassini (e.g. NASA PDS Ring-Moon Systems Node: UVIS or VIMS stellar-occultation optical depth profiles, or ISS radial reflectivity scans), read today, with product ID and DOI/URL. Convert to transparency (tau) and lit/unlit brightness per radius; keep the NSSDCA ring edges as a check. Gaps (Cassini Division, Encke, Keeler) come from the data.
2. **Globe:** a Cassini global map (e.g. PIA/Photojournal cylindrical mosaics from ISS, NASA, public domain), or label clearly if only a partial/seasonal mosaic exists. If nothing primary exists, keep procedural and say so.
3. Wire into Systems, Space and films for Saturn only; each layer credited in the card with source and licence; illustration vs measured labelled.
4. Tests: profile reproduces published division locations within stated tolerance; transparency monotonic sanity; credits present. Goldens: Saturn close-up regenerated, one line why.
Coordinate: task 048 edits Earth/Moon parts of sol.js; keep your sol.js edits to Saturn/ring paths, merge the integration branch and re-stamp before your final push.
