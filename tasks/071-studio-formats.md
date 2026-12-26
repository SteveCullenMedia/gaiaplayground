---
id: 071
title: Feature: Studio formats, 4K and share card
status: queued
gate: 3
model: sonnet
effort: medium
depends: 
budget_usd: 5
reads: CLAUDE.md PROJECT_STATE.md docs/design/SOL.md docs/reviews/051-usability.md
touches: dist/explorer/studio.js dist/explorer/studio-mux.js dist/explorer/share-card.js dist/studio.css dist/explorer/index.html dist/explorer/sw.js scripts/studio-test.mjs scripts/ tests/golden/ sessions/071.md
---
# Feature: Studio formats, 4K and share card (Steve approved Dec 26)
Studio export presets: 4K (3840x2160) where memory allows (fall back with a message within 044's budget), 4:5 and 9:16 social, GIF/short loop, and a still share card (target name, key facts with evidence labels, credits, Gaia Explorer brand mark). Exports stay deterministic (026/042).

## Rules for every feature (Steve, Dec 26: "All")
- Science first (CLAUDE.md): label every value observed / derived / hypothesis / illustration with the shared vocabulary; cite primary sources (DOI or archive URL) for each new dataset and claim, with licence; keep unknowns unknown; artistic effects never change photometry, radii, positions, timing or flux.
- No new runtime dependencies. New data packed by a script in scripts/ with its source and access date; keep it small and load it on demand (state the bytes added).
- Branded, not generic: use the app's design tokens, fonts and voice; works at 390x844, 1024x1366, 1366x1024 and 1512x982, touch and keyboard, reduced motion. Screenshots before/after in sessions/NNN/.
- Continuity: state survives links (URL), reload, Studio and Back where it applies.
- Do not break Playground. Edit shells directly, then `node scripts/stamp-versions.mjs`; merge claude/inspiring-hamilton-riohv2 and re-stamp right before your final push. Other tasks run in parallel: keep edits to shared files (observatory.js, workspace.js, index.html, studio.js) small and additive.
- Headless Chromium only here: say so; never claim a device check.
