---
id: 047
title: More real spacecraft maps (Pluto, Charon, Titan, Saturn's moons, Triton and others)
status: queued
gate: 3
model: sonnet
effort: high
depends: 036
budget_usd: 5
reads: CLAUDE.md sessions/036.md sessions/038.md docs/design/SOL-MAPS.md dist/explorer/sol-maps.js dist/explorer/sol/manifest.json scripts/sol-maps-test.cjs
touches: dist/explorer/sol/ scripts/fetch-sol-maps.py scripts/sol-maps-test.cjs docs/design/SOL-MAPS.md sessions/047.md
---
# Steve, Dec 25, 2026: "Yes, make more real maps. I'd like that a lot."

Add global maps, same rules as 036 (public domain or open licence, primary mission products via USGS Astrogeology / NASA PDS / NASA SVS, read and retrieved today, exact source URL, licence and processing in the manifest; 1024 and 2048 tiers, 4096 only where the source resolves it; honest captions: enhanced colour, monochrome, mosaic gaps filled):
- Pluto and Charon (New Horizons LORRI/MVIC), Titan (Cassini ISS 938 nm and/or VIMS, label which; it is seen through haze), Enceladus, Mimas, Tethys, Dione, Rhea, Iapetus (Cassini ISS mosaics), Triton (Voyager 2), Phobos and Deimos if cheap, Vesta and Ceres (Dawn) only if Sol already has those bodies (else list them).
- **Data only:** add files under dist/explorer/sol/ and entries in manifest.json. Do NOT edit sol-maps.js (task 044) or sol.js (tasks 042/048). If the existing `SolMaps.get(body)` already picks up a new manifest entry (check), say so; if a body needs a one-line hook, list it under "Found, not fixed" for the coordinator.
- Keep the 1024 tier small enough for the offline pack (state the total); larger tiers load on demand.
- Commit `scripts/fetch-sol-maps.py` so every map can be re-fetched and re-processed reproducibly.
- Extend sol-maps-test.cjs: every new entry has source URL, licence, retrieval date, caption, existing files with the stated byte sizes.
