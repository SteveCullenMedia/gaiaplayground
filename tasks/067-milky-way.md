---
id: 067
title: Feature: Milky Way context
status: queued
gate: 3
model: sonnet
effort: high
depends: 
budget_usd: 6
reads: CLAUDE.md PROJECT_STATE.md docs/design/SOL.md docs/reviews/051-usability.md
touches: dist/explorer/galaxy.js dist/explorer/navigation.js(entry only) dist/explorer/index.html dist/explorer/sw.js scripts/ tests/golden/ sessions/067.md
---
# Feature: Milky Way context (Steve approved Dec 26)
Zoom out past the Gaia sample to see where it sits in the Milky Way: the Sun's position and the local arm from published models (cite, e.g. Reid et al. 2019 doi:10.3847/1538-4357/ab4a11 for arms, Bland-Hawthorn & Gerhard 2016 for structure), clearly labelled as a model/illustration, with the measured Gaia volume drawn to scale inside it. Smooth transition from Space.

## Rules for every feature (Steve, Dec 26: "All")
- Science first (CLAUDE.md): label every value observed / derived / hypothesis / illustration with the shared vocabulary; cite primary sources (DOI or archive URL) for each new dataset and claim, with licence; keep unknowns unknown; artistic effects never change photometry, radii, positions, timing or flux.
- No new runtime dependencies. New data packed by a script in scripts/ with its source and access date; keep it small and load it on demand (state the bytes added).
- Branded, not generic: use the app's design tokens, fonts and voice; works at 390x844, 1024x1366, 1366x1024 and 1512x982, touch and keyboard, reduced motion. Screenshots before/after in sessions/NNN/.
- Continuity: state survives links (URL), reload, Studio and Back where it applies.
- Do not break Playground. Edit shells directly, then `node scripts/stamp-versions.mjs`; merge claude/inspiring-hamilton-riohv2 and re-stamp right before your final push. Other tasks run in parallel: keep edits to shared files (observatory.js, workspace.js, index.html, studio.js) small and additive.
- Headless Chromium only here: say so; never claim a device check.
