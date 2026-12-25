---
id: 055
title: Phone and iPad layout, Help, 404 page, touch targets, Playground search (review 051)
status: queued
gate: 3
model: sonnet
effort: medium
depends: 051
budget_usd: 4
reads: CLAUDE.md docs/reviews/051-usability.md
touches: dist/explorer/design.css dist/explorer/inspector.css dist/explorer/space-hud.css dist/studio.css dist/observatory.css dist/style.css dist/explorer/research/research.css dist/404.html dist/_headers dist/app.js(search only) dist/index.html dist/explorer/index.html(help text and markup only) dist/explorer/sw.js scripts/explorer-dom.cjs scripts/orbit-test.mjs tests/golden/ sessions/055.md
---
# Layout and polish (Steve, Dec 25: "get everything going")
From docs/reviews/051-usability.md (steps and screenshots there):
- **M5, N6:** first-run close button never overlaps the zoom controls on phone and stays attached to its card on iPad/Mac.
- **M6:** phone Studio header: "Save project" and "Export" fit (wrap, icon buttons or overflow menu), nothing spills.
- **S11:** iPad portrait "Film this planet" not cut off.
- **S12:** touch targets at least 44x44 pt (planet letters, keyframe diamonds, Playground buttons and exposure slider, Help close).
- **S10:** Help covers Research, Studio, saving projects, links and offline, in the app's voice.
- **S8:** a mistyped address shows a branded 404 with links to Explorer and Playground (Cloudflare Pages `404.html`), not the stuck "Loading Gaia DR4…".
- **S14:** Playground search finds bright named stars such as Vega (search names in the HYG set, not only the sample).
- **N5:** phone Earth view star names do not print over the date line.
Check at 390x844, 1024x1366, 1366x1024 and 1512x982 with screenshots before/after in sessions/055.md. Avoid editing workspace.css/workspace.js (task 053) and studio.js (task 054); do CSS in the files above. Playground must keep working (shell-drift accept if needed). Run `node scripts/stamp-versions.mjs`; merge the integration branch and re-stamp before your final push.
