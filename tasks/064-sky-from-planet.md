---
id: 064
title: Feature: the sky from another world
status: queued
gate: 3
model: sonnet
effort: high
depends: 
budget_usd: 7
reads: CLAUDE.md PROJECT_STATE.md docs/design/SOL.md docs/reviews/051-usability.md
touches: dist/explorer/sky-from.js dist/explorer/navigation.js(entry only) dist/explorer/observatory.js(entry only) dist/explorer/index.html dist/explorer/sw.js scripts/ tests/golden/ sessions/064.md
---
# Feature: the sky from another world (Steve approved Dec 26)
Stand on a planet or moon (Solar System bodies and exoplanets with known host distance) and see its sky: the real star field reprojected from that position (Gaia), the host star's apparent size and brightness from catalog radius and luminosity, other planets in the system at their positions, and the Sun marked from exoplanets. Surface and horizon are illustration (labelled). Works with the existing Space camera and Studio.

## Rules for every feature (Steve, Dec 26: "All")
- Science first (CLAUDE.md): label every value observed / derived / hypothesis / illustration with the shared vocabulary; cite primary sources (DOI or archive URL) for each new dataset and claim, with licence; keep unknowns unknown; artistic effects never change photometry, radii, positions, timing or flux.
- No new runtime dependencies. New data packed by a script in scripts/ with its source and access date; keep it small and load it on demand (state the bytes added).
- Branded, not generic: use the app's design tokens, fonts and voice; works at 390x844, 1024x1366, 1366x1024 and 1512x982, touch and keyboard, reduced motion. Screenshots before/after in sessions/NNN/.
- Continuity: state survives links (URL), reload, Studio and Back where it applies.
- Do not break Playground. Edit shells directly, then `node scripts/stamp-versions.mjs`; merge claude/inspiring-hamilton-riohv2 and re-stamp right before your final push. Other tasks run in parallel: keep edits to shared files (observatory.js, workspace.js, index.html, studio.js) small and additive.
- Headless Chromium only here: say so; never claim a device check.
