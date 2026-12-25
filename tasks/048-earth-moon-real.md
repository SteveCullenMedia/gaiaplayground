---
id: 048
title: Earth and Moon up close: real, fast, zoomable (lights off by default, separate clouds, terrain)
status: queued
gate: 3
model: opus
effort: high
depends: 042 044
budget_usd: 12
reads: CLAUDE.md PROJECT_STATE.md sessions/035.md sessions/036.md sessions/038.md sessions/042.md sessions/044.md docs/design/SOL.md docs/design/SOL-MAPS.md dist/explorer/sol.js dist/explorer/sol-maps.js dist/explorer/sol-space.js dist/explorer/planet-gl.js
touches: dist/explorer/device-check.html scripts/device-check.html docs/design/SOL-MAPS.md dist/explorer/resilience.js dist/explorer/sol.js(Earth and Moon render paths, hooks, SolMaps eviction hook) dist/explorer/sol-gl.js dist/explorer/sol-maps.js dist/explorer/sol-space.js dist/explorer/sol/ dist/explorer/observatory.js(Sol layer toggles only) dist/explorer/index.html dist/explorer/sw.js scripts/sol-test.cjs scripts/sol-gl-test.cjs scripts/orbit-test.mjs tests/golden/ docs/design/SOL.md sessions/048.md
---
# Steve, Dec 25, 2026
"I was looking at the Earth, and it kind of has light pollution showing on the night side. I think that by default that should be off, and it gets super slow to zoom in on the Earth. I don't know if it's because of that or the clouds map... people are going to want to look at the Earth and the moon, so we should make those as real as possible, including maybe like a separate clouds layer... people will eventually want to zoom in on the Earth and the moon in particular."

1. **Measure first** (SwiftShader, labelled not device): frame time and first-use latency zooming Earth and the Moon from overview to full screen, broken down (map decode, CPU per-pixel ray cast at large radius, night layer, clouds). Say what the slowness is before changing it.
2. **City lights off by default**, a labelled "City lights" toggle (saved with the view/URL and Studio). Night side without lights shows real darkness plus earthshine/airglow only if cited, else plain dark.
3. **Fast at any zoom:** draw Sol bodies on the GPU (new `sol-gl.js`, reuse PlanetGL patterns; CPU path stays as fallback and for goldens), so cost does not grow with radius. Respect 044's texture budget (SolMaps).
4. **Earth as real as possible:** separate cloud sphere slightly above the surface (its own rotation drift, casting shadows on the surface, labelled art-directed composite per 036, or a dated real cloud product if you find an open one, e.g. NASA GIBS daily, cite the date), ocean specular only on water (mask from a real land/water product), atmosphere limb and terminator scattering (physically based, cite), night side dark. Higher zoom: tiled or higher-tier maps loaded on demand (NASA Blue Marble 21600 px / GIBS tiles, public domain) within the memory budget.
5. **Moon as real as possible:** LRO WAC colour plus LOLA topography (elevation/normal map, public domain) for real relief at the terminator, correct phase lighting and libration as seen from Earth (astro.js), higher tiers on zoom.
6. Every map and layer carries its source, date and licence in the card; illustration vs measured stays labelled.
7. Tests: lights default off and persist; GPU and CPU paths agree within tolerance on a still; no frame-time growth with radius (mocked timing); budget respected. Goldens: Earth and Moon close-ups (maps, deterministic). Do not change Playground or other systems.
Coordinate: task 049 (Saturn) edits only the Saturn/rings parts of sol.js; keep your sol.js edits to Earth/Moon paths and hooks, merge the integration branch and re-stamp before your final push.

## Added by the coordinator, Dec 25 (from 044's handoff)
8. sol.js: per-body eviction hook so its texture copies release one at a time under 044's SolMaps budget (not all at once); sol.js must say "map unavailable (failed to load)" rather than "no spacecraft map" when a map only failed to load; sol-space.js should request 2048 only for the bodies on screen in a body film (044 caps it from resilience.js; make it right at the source); refresh the stale "Memory cap" bullet in docs/design/SOL-MAPS.md.
9. Steve must be able to measure on his iPad with no setup: serve 044's device check (scripts/device-check.html section 07 "Measure / Copy results") from the deployed site as `dist/explorer/device-check.html` (not in the offline list, `<meta name="robots" content="noindex">`), and add your Earth/Moon zoom measurements to it. Give the preview URL in sessions/048.md.
