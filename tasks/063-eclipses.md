---
id: 063
title: Feature: solar and lunar eclipses
status: queued
gate: 3
model: sonnet
effort: high
depends: 060
budget_usd: 5
reads: CLAUDE.md PROJECT_STATE.md docs/design/SOL.md docs/reviews/051-usability.md
touches: dist/explorer/eclipses.js dist/explorer/sol.js(hook only) dist/explorer/observatory.js(entry only) dist/explorer/index.html dist/explorer/sw.js scripts/ tests/golden/ sessions/063.md
---
# Feature: solar and lunar eclipses (Steve approved Dec 26)
In the Solar System: list upcoming and past solar and lunar eclipses (NASA GSFC Five Millennium Canon, Espenak & Meeus, cite), jump to one, see the Moon's shadow on Earth (path computed from the ephemeris, checked against the canon times within stated tolerance) and the view from a site on the path. Studio can film it.

## Rules for every feature (Steve, Dec 26: "All")
- Science first (CLAUDE.md): label every value observed / derived / hypothesis / illustration with the shared vocabulary; cite primary sources (DOI or archive URL) for each new dataset and claim, with licence; keep unknowns unknown; artistic effects never change photometry, radii, positions, timing or flux.
- No new runtime dependencies. New data packed by a script in scripts/ with its source and access date; keep it small and load it on demand (state the bytes added).
- Branded, not generic: use the app's design tokens, fonts and voice; works at 390x844, 1024x1366, 1366x1024 and 1512x982, touch and keyboard, reduced motion. Screenshots before/after in sessions/NNN/.
- Continuity: state survives links (URL), reload, Studio and Back where it applies.
- Do not break Playground. Edit shells directly, then `node scripts/stamp-versions.mjs`; merge claude/inspiring-hamilton-riohv2 and re-stamp right before your final push. Other tasks run in parallel: keep edits to shared files (observatory.js, workspace.js, index.html, studio.js) small and additive.
- Headless Chromium only here: say so; never claim a device check.
