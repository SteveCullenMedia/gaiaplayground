---
id: 052
title: Film credits and labels (map credits cut off, "false color" on possible escape, binary suns direction, dust phase)
status: superseded (folded into 054)
gate: 3
model: sonnet
effort: medium
depends: 042 043
budget_usd: 3
reads: CLAUDE.md sessions/042.md sessions/043.md sessions/036.md
touches: dist/explorer/studio.js dist/explorer/documentary.js dist/explorer/tours.js dist/explorer/binary.js(film only) dist/explorer/index.html dist/explorer/sw.js scripts/studio-test.mjs scripts/binary-test.cjs scripts/orbit-test.mjs tests/golden/ sessions/052.md
---
# Known follow-ups from 042 and 043 (Steve, Dec 25: "get everything going and merged")
1. **Attribution:** the 1:1 (square) film closing card cuts off the spacecraft map credits (042). Every credit that applies must be fully readable in every film format (16:9, 9:16, 1:1, 4:5 if present); wrap or add a second card, never truncate. Test that each credit string appears whole.
2. Films say "Possible escape · false color" (documentary.js ~164, tours.js ~1120): use the same wording 042 adopted in observatory.js for a possible escape on a confirmed planet with no gas drawn.
3. Binary.film() turns the two suns opposite to their planets' orbits in films (TOI-1338, Kepler-453; 043): fix the sense so it matches Systems and Space; add a golden.
4. Dust-tail phase not passed in tours.js/documentary.js (043): pass it as Space does.
Do not change Playground. Edit shells directly, then `node scripts/stamp-versions.mjs`; merge the integration branch and re-stamp before your final push. Rebaseline goldens only where these change pixels; list each with one line why.
