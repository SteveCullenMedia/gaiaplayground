---
id: 060
title: Solar System captions, Titan infrared, Charon and Triton
status: queued
gate: 3
model: sonnet
effort: medium
depends: 047
budget_usd: 3
reads: CLAUDE.md PROJECT_STATE.md docs/design/SOL.md docs/reviews/051-usability.md
touches: dist/explorer/sol.js dist/explorer/inspector.js dist/explorer/sol-space.js dist/explorer/workspace.js(line ~263 label only) dist/explorer/space-flight.js dist/explorer/index.html dist/explorer/sw.js scripts/ tests/golden/ sessions/060.md
---
# Solar System captions, Titan infrared, Charon and Triton (Steve approved Dec 26)
Follow-ups from 047 and 056 (sessions/047.md, sessions/056.md): (1) captions for Pluto, Uranus and Neptune give the map date and the unimaged fraction (Uranus ~49 %); Uranus's card must not read "illustrative surfaces" when its map is shown; Neptune/Uranus say "Hubble telescope maps", not "spacecraft maps". (2) Titan: an "Infrared (938 nm)" view toggle using 047's shipped map, haze view the default. (3) Add Charon and Triton as bodies (JPL SSD mean elements or ephemeris, NSSDCA radii, IAU WGCCRE poles) using their shipped maps. (4) 056 follow-ups: workspace.js:263 label; Sol paused at source in space-flight.js:192.
