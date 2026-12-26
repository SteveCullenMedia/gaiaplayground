---
id: 070
title: Feature: accessibility pass
status: queued
gate: 3
model: sonnet
effort: medium
depends: 
budget_usd: 4
reads: CLAUDE.md PROJECT_STATE.md docs/design/SOL.md docs/reviews/051-usability.md
touches: dist/explorer/*.css dist/explorer/index.html dist/explorer/research/index.html dist/explorer/a11y.js scripts/ tests/golden/ sessions/070.md
---
# Feature: accessibility pass (Steve approved Dec 26)
Make Explorer usable with VoiceOver and keyboard: labels and roles on all controls, focus order and visible focus, live-region announcements for target and view changes, text descriptions of the selected star/planet for screen readers, contrast to WCAG 2.2 AA, Dynamic Type friendly sizing, captions on films. Run axe-core in a temp dir (test-only) and report before/after counts.

## Rules for every feature (Steve, Dec 26: "All")
- Science first (CLAUDE.md): label every value observed / derived / hypothesis / illustration with the shared vocabulary; cite primary sources (DOI or archive URL) for each new dataset and claim, with licence; keep unknowns unknown; artistic effects never change photometry, radii, positions, timing or flux.
- No new runtime dependencies. New data packed by a script in scripts/ with its source and access date; keep it small and load it on demand (state the bytes added).
- Branded, not generic: use the app's design tokens, fonts and voice; works at 390x844, 1024x1366, 1366x1024 and 1512x982, touch and keyboard, reduced motion. Screenshots before/after in sessions/NNN/.
- Continuity: state survives links (URL), reload, Studio and Back where it applies.
- Do not break Playground. Edit shells directly, then `node scripts/stamp-versions.mjs`; merge claude/inspiring-hamilton-riohv2 and re-stamp right before your final push. Other tasks run in parallel: keep edits to shared files (observatory.js, workspace.js, index.html, studio.js) small and additive.
- Headless Chromium only here: say so; never claim a device check.
