---
id: 066
title: Feature: asteroids, comets and minor moons
status: queued
gate: 3
model: sonnet
effort: high
depends: 060
budget_usd: 8
reads: CLAUDE.md PROJECT_STATE.md docs/design/SOL.md docs/reviews/051-usability.md
touches: dist/explorer/small-bodies.js dist/explorer/sol/ dist/explorer/sol.js(hook only) dist/explorer/sol-space.js(hook only) dist/explorer/index.html dist/explorer/sw.js scripts/pack-small-bodies.py scripts/ tests/golden/ sessions/066.md
---
# Feature: asteroids, comets and minor moons (Steve approved Dec 26)
Add the brightest/largest asteroids (e.g. top few thousand by H from the JPL SBDB, osculating elements with epoch), named comets with current elements, the main belt, Jupiter trojans and a few spacecraft-mapped asteroids (Vesta, Ceres, Bennu, Eros with credits). State element epoch and that positions far from it are approximate. Keep it fast (instanced points) and memory within 044's budget.

## Rules for every feature (Steve, Dec 26: "All")
- Science first (CLAUDE.md): label every value observed / derived / hypothesis / illustration with the shared vocabulary; cite primary sources (DOI or archive URL) for each new dataset and claim, with licence; keep unknowns unknown; artistic effects never change photometry, radii, positions, timing or flux.
- No new runtime dependencies. New data packed by a script in scripts/ with its source and access date; keep it small and load it on demand (state the bytes added).
- Branded, not generic: use the app's design tokens, fonts and voice; works at 390x844, 1024x1366, 1366x1024 and 1512x982, touch and keyboard, reduced motion. Screenshots before/after in sessions/NNN/.
- Continuity: state survives links (URL), reload, Studio and Back where it applies.
- Do not break Playground. Edit shells directly, then `node scripts/stamp-versions.mjs`; merge claude/inspiring-hamilton-riohv2 and re-stamp right before your final push. Other tasks run in parallel: keep edits to shared files (observatory.js, workspace.js, index.html, studio.js) small and additive.
- Headless Chromium only here: say so; never claim a device check.
