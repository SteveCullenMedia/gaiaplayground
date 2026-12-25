---
id: 054
title: Film fixes (review 051 M4, S1, S2, S4, S5, N1 plus 052: credits, labels, binary suns, dust phase)
status: queued
gate: 3
model: sonnet
effort: high
depends: 051
budget_usd: 6
reads: CLAUDE.md docs/reviews/051-usability.md tasks/052-film-credits-labels.md sessions/026.md sessions/042.md sessions/043.md
touches: dist/explorer/studio.js dist/explorer/documentary.js dist/explorer/tours.js dist/explorer/binary.js(film only) dist/explorer/flight-director.js dist/explorer/index.html dist/explorer/sw.js scripts/studio-test.mjs scripts/studio-params-test.cjs scripts/binary-test.cjs scripts/orbit-test.mjs tests/golden/ sessions/054.md
---
# Films (Steve, Dec 25: "get everything going")
Everything in tasks/052-film-credits-labels.md (credits never truncated in any format; "false color" wording; binary suns' sense in films; dust phase), plus from review 051 (steps and screenshots in docs/reviews/051-usability.md):
- **M4:** the planet film keeps its star framed through the opening flight (HD 189733 b and TRAPPIST-1 e lose it from ~3.5 to 5 s); test that the target projects inside the safe frame at every 0.25 s of every built-in film.
- **S1:** Escape in Studio returns to the view you came from, not Sky.
- **S2:** Preview opens full preview on the first tap (wait for data, then play).
- **S4:** the transit view's star surface is labelled illustration (spots are not observed unless measured).
- **S5:** one evidence vocabulary across films and their credits (the measured / derived / hypothesis / illustration set used in the app); remove "Illustrative"/"Model"/"false color" variants in film text.
- **N1:** two title cards cross-fade over each other around 5.75 s: no overlap.
Keep film determinism (026/042): same frames for the same time and pose. Do not change Playground. Edit shells directly, then `node scripts/stamp-versions.mjs`; merge the integration branch and re-stamp before your final push. Rebaseline goldens only where these change pixels; one line why each.
