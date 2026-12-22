---
id: 037
title: Sol in the target chip and the Research/Studio Inspector
status: queued
gate: 3
model: sonnet
effort: high
depends: 035 036
budget_usd: 4
reads: CLAUDE.md sessions/035.md sessions/036.md sessions/027.md docs/design/SOL.md docs/design/SOL-MAPS.md dist/explorer/sol.js dist/explorer/sol-maps.js dist/explorer/workspace.js dist/explorer/inspector.js dist/explorer/selection.js dist/explorer/navigation.js
touches: dist/explorer/sol.js dist/explorer/workspace.js dist/explorer/inspector.js dist/explorer/inspector.css dist/explorer/workspace.css dist/explorer/selection.js dist/explorer/index.html dist/explorer/research/index.html dist/explorer/sw.js scripts/sol-spine-test.cjs scripts/orbit-test.mjs sessions/037.md
---
# Steve, Dec 22, 2026: "Yes, go ahead with the next round" (Sol everywhere)

035 made Sol a Systems target, but the shared target chip (027's target spine) and the Inspector in Research and Studio do not know it (035 "Found, not fixed").

1. Selecting Sol, the Sun or a Sol planet in Systems sets the target chip ("Solar System", "Earth · Solar System" etc.), and the chip survives switching Explore ↔ Research ↔ Studio and reload (URL), like any other target. Clearing works.
2. Research and Studio Inspector show Sol bodies with the same measured values 035 shows (read them from `Sol`, never retype numbers), each value tagged measured / derived / illustration in the existing vocabulary, and the map credits from `SolMaps.credit()` per layer, including the honest captions (Venus radar not visible light, Earth clouds art-directed, Mercury colour enhanced, Saturn/Uranus/Neptune/Pluto procedural).
3. Research views that have no meaning for Sol (transit fits, RV, Gaia astrometry of the host) say so plainly instead of showing empty or wrong data. No invented values.
4. Do not edit sol.js (task 038 owns it). If you need a small accessor that is missing, read existing fields instead, or note it under "Found, not fixed".
5. Test `scripts/sol-spine-test.cjs` (DOM harness, wired into orbit-test.mjs): chip text and persistence across tabs and URL, Inspector values equal Sol's, captions present. Golden changes only if unavoidable; explain each.

Edit shells directly, then `node scripts/stamp-versions.mjs`; merge the integration branch and re-stamp before your final push.

Coordinator, Dec 22: sol.js added to touches for one line: facts() 'else{' -> 'else if(!MOON[p.id]){' (038 regression: Sol.facts threw for the Moon and Galilean moons), with a test over every body.
