---
id: 044
title: iPad memory guard for Sol maps and GPU textures; SolMaps retry; device check page
status: queued
gate: 3
model: sonnet
effort: high
depends: 041
budget_usd: 4
reads: CLAUDE.md PROJECT_STATE.md sessions/036.md sessions/039.md sessions/014.md docs/reviews/003-performance.md docs/design/SOL-MAPS.md scripts/device-check.html
touches: dist/explorer/sol-maps.js dist/explorer/resilience.js dist/explorer/star-gl.js dist/explorer/planet-gl.js scripts/device-check.html scripts/sol-maps-test.cjs scripts/perf-load-test.cjs scripts/orbit-test.mjs dist/explorer/index.html dist/explorer/sw.js docs/reviews/003-performance.md sessions/044.md
---
# Steve, Dec 25, 2026: "get everything going and merged"

039 estimates up to ~190 MB of decoded map data in Sol Space; nothing is measured on an iPad. Make memory safe without guessing device numbers:
1. A single texture budget in SolMaps (decoded bytes in use, LRU release of maps not on screen, a cap that defaults conservative for iPad-class devices: never 4096 unless the device reports enough memory or the user picks "high detail"; document the rule). StarGL/PlanetGL texture caches report into the same budget if cheap.
2. SolMaps retries a failed fetch (backoff, then procedural fallback with a visible "map unavailable" credit line), and recovers after offline.
3. Extend scripts/device-check.html (or add a page in it) so Steve can open one URL on his iPad and get frame time, first-use latency and memory-pressure numbers for Sol Systems, Sol Space and a Saturn close-up, with a copy button for the results. Label every number "measured on this device".
4. Tests (mocks, labelled not device): budget never exceeded across a scripted Sol tour, LRU order, retry/backoff, offline recovery.
Never claim a device result. Edit shells directly, then `node scripts/stamp-versions.mjs`; merge the integration branch and re-stamp before your final push.
