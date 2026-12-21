---
id: 036
title: Real spacecraft surface maps for the Solar System, sized for iPad
status: done
gate: 3
model: sonnet
effort: high
depends: none
budget_usd: 6
reads: CLAUDE.md docs/reviews/003-performance.md dist/explorer/sw.js scripts/stamp-versions.mjs docs/design/SHELL.md
touches: dist/explorer/sol/ dist/explorer/sol-maps.js dist/explorer/index.html dist/explorer/sw.js scripts/sol-maps-test.cjs scripts/orbit-test.mjs docs/design/SOL-MAPS.md sessions/036.md
---
# Steve: "use as much real data as we can to render things"

Provide real global surface maps for task 035 (Sol in Systems), from **public-domain or openly licensed primary sources only**, preferring NASA / USGS / JPL / ESA mission products: e.g. NASA Blue Marble (Earth day, clouds) and Black Marble (night lights), LRO WAC (Moon), MGS MOLA / Viking colour (Mars), MESSENGER MDIS (Mercury), Magellan radar (Venus surface) with a cloud-deck map, Cassini/Juno global maps (Jupiter, Saturn), Cassini ring radial brightness profile (Saturn rings), Galileo/Voyager (Io, Europa, Ganymede, Callisto), Voyager 2 (Uranus, Neptune: near featureless; keep honest). Do not use maps whose licence is unclear or non-commercial; record each file's source URL, mission, licence and date retrieved in `docs/design/SOL-MAPS.md`. Steve's yes covers adding these image files to the repo.

1. Download, check the licence, and convert each to equirectangular WebP (or JPEG where WebP is worse) in `dist/explorer/sol/` at tiers: 1024 and 2048 wide always; 4096 only for Earth, Moon, Mars, Jupiter, Saturn. Keep total for the 2048 tier under ~12 MB and say the total. Not in the offline precache list by default (too big): load on demand when Sol is opened; the 1024 tier may go in OFFLINE if small.
2. `sol-maps.js`: `SolMaps.get(body, sizePx)` returns a promise of an image (or null), choosing the tier from on-screen size and device memory (`navigator.deviceMemory`, iPad fallback 2048 max), decodes off the main thread where possible, caches, and releases on leave; `SolMaps.credit(body)` returns the credit line.
3. Test: every manifest entry exists, has a licence and source, dimensions are 2:1, tier selection is right, no tier over budget.
4. Never edit catalog data. Run `node scripts/stamp-versions.mjs` after adding the script; merge the integration branch and re-stamp before your final push.
