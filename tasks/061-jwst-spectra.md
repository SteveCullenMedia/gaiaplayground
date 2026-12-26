---
id: 061
title: Feature: JWST transmission spectra
status: queued
gate: 3
model: sonnet
effort: high
depends: 
budget_usd: 6
reads: CLAUDE.md PROJECT_STATE.md docs/design/SOL.md docs/reviews/051-usability.md
touches: dist/explorer/spectra.js dist/explorer/spectra/ dist/explorer/inspector.js(entry point only) dist/explorer/research/ dist/explorer/index.html dist/explorer/sw.js scripts/pack-spectra.py scripts/ tests/golden/ sessions/061.md
---
# Feature: JWST transmission spectra (Steve approved Dec 26)
Show published JWST (and HST where JWST is absent) transmission/emission spectra for planets that have them (e.g. WASP-39 b, WASP-96 b, HD 209458 b, K2-18 b, TRAPPIST-1 b/c, LHS 475 b): data points with error bars from the published tables, the molecule features the paper identifies labelled as the paper's interpretation, and a link to the paper. Prefer machine-readable sources (MAST HLSP, NASA Exoplanet Archive spectroscopy table). Never draw a model curve as data. Entry from the planet card and Research.

## Rules for every feature (Steve, Dec 26: "All")
- Science first (CLAUDE.md): label every value observed / derived / hypothesis / illustration with the shared vocabulary; cite primary sources (DOI or archive URL) for each new dataset and claim, with licence; keep unknowns unknown; artistic effects never change photometry, radii, positions, timing or flux.
- No new runtime dependencies. New data packed by a script in scripts/ with its source and access date; keep it small and load it on demand (state the bytes added).
- Branded, not generic: use the app's design tokens, fonts and voice; works at 390x844, 1024x1366, 1366x1024 and 1512x982, touch and keyboard, reduced motion. Screenshots before/after in sessions/NNN/.
- Continuity: state survives links (URL), reload, Studio and Back where it applies.
- Do not break Playground. Edit shells directly, then `node scripts/stamp-versions.mjs`; merge claude/inspiring-hamilton-riohv2 and re-stamp right before your final push. Other tasks run in parallel: keep edits to shared files (observatory.js, workspace.js, index.html, studio.js) small and additive.
- Headless Chromium only here: say so; never claim a device check.
