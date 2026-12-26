---
id: 068
title: Feature: variable stars
status: queued
gate: 3
model: sonnet
effort: high
depends: 
budget_usd: 6
reads: CLAUDE.md PROJECT_STATE.md docs/design/SOL.md docs/reviews/051-usability.md
touches: dist/explorer/variables.js dist/explorer/inspector.js(entry only) dist/explorer/index.html dist/explorer/sw.js scripts/pack-variables.py scripts/ tests/golden/ sessions/068.md
---
# Feature: variable stars (Steve approved Dec 26)
Use Gaia DR3 variability classifications and published light curves (Gaia DR3 vari_* tables, cite doi:10.1051/0004-6361/202245591) for stars in the sample: mark classes (Cepheids, RR Lyrae, eclipsing binaries, long-period) on the sky, show a star's real phased light curve on its card, and let the rendered star pulse with the measured period and amplitude (amplitude from data, look labelled illustration).

## Rules for every feature (Steve, Dec 26: "All")
- Science first (CLAUDE.md): label every value observed / derived / hypothesis / illustration with the shared vocabulary; cite primary sources (DOI or archive URL) for each new dataset and claim, with licence; keep unknowns unknown; artistic effects never change photometry, radii, positions, timing or flux.
- No new runtime dependencies. New data packed by a script in scripts/ with its source and access date; keep it small and load it on demand (state the bytes added).
- Branded, not generic: use the app's design tokens, fonts and voice; works at 390x844, 1024x1366, 1366x1024 and 1512x982, touch and keyboard, reduced motion. Screenshots before/after in sessions/NNN/.
- Continuity: state survives links (URL), reload, Studio and Back where it applies.
- Do not break Playground. Edit shells directly, then `node scripts/stamp-versions.mjs`; merge claude/inspiring-hamilton-riohv2 and re-stamp right before your final push. Other tasks run in parallel: keep edits to shared files (observatory.js, workspace.js, index.html, studio.js) small and additive.
- Headless Chromium only here: say so; never claim a device check.
