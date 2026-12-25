---
id: 053
title: Research honesty and target pinning (review 051 M2, M1, M3, S13, N3)
status: queued
gate: 3
model: sonnet
effort: high
depends: 051
budget_usd: 5
reads: CLAUDE.md docs/reviews/051-usability.md sessions/027.md sessions/028.md sessions/045.md
touches: dist/explorer/research/research.js dist/explorer/research/research.css dist/explorer/research/index.html dist/explorer/workspace.js dist/explorer/workspace.css dist/explorer/index.html dist/explorer/sw.js scripts/research-dom.cjs scripts/explorer-dom.cjs scripts/nav-test.cjs scripts/orbit-test.mjs tests/golden/ sessions/053.md
---
# Usability review 051 must-fixes (Steve, Dec 25: "get everything going")
Read docs/reviews/051-usability.md for steps and screenshots.
1. **M2 (science honesty, first):** for planets not in the 366 planner targets, Research must never say "Hypothetical transit" or "No transit is implied" for a planet discovered by transit (2,826 of 3,180). Use the real discovery method and archive values where they exist (period, duration, depth, Vmag from the catalog already shipped); where the planner lacks a prediction say plainly "Not in the planner's target list: no observing prediction", and label any placeholder values as placeholders. Test across all transit-discovered planets.
2. **M1:** only a user's choice pins the target; Research's own auto-picks ("Best fit") never change the chip, the URL or Studio. Opening Research with no target sets none.
3. **M3:** "Film a planet" (first-run card) opens a real planet film: the current target planet if one is chosen, else a short picker (e.g. HD 189733 b, TRAPPIST-1 e, 55 Cnc e), never the 3-system tour.
4. **S13:** on phone, Research shows the chosen planet and its answer first, site and calendar after.
5. **N3:** phone target chip: no truncation of short names; it must not hide the wordmark awkwardly (keep both or a compact chip).
6. The chip and the card disagree for Kepler-16 (chip 245 ly, card 247.5 ly): one distance source, labelled.
Task 050 (Earth Transit Zone) is adding a new view to research.js at the same time: keep your research.js edits to the planner/practice paths, merge the integration branch and re-stamp before your final push.
