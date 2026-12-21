---
id: 024
title: One URL parser, canonical links, case-insensitive system names
status: done
gate: 3
model: sonnet
effort: high
depends: 011
budget_usd: 4
reads: CLAUDE.md docs/reviews/004-architecture.md docs/reviews/005-ux.md dist/explorer/navigation.js dist/explorer/workspace.js dist/explorer/survey.js dist/explorer/host-population.js
touches: dist/explorer/navigation.js dist/explorer/workspace.js dist/explorer/survey.js dist/explorer/host-population.js dist/explorer/earth.js dist/explorer/space-flight.js scripts/url-test.cjs tools/check.sh sessions/024.md
---
# Links that always land where they say

Review 004 found four URL parsers: deep links are rewritten to `?scene=systems`, and `?system=` is case-sensitive.

1. Make one module function (in navigation.js) the only reader and writer of Explorer state in the URL: scene, system, target, camera and mode. Every other file calls it.
2. **Canonical form:** a link someone shares reopens the same target, view and camera. Old link forms keep working and are rewritten in place with `history.replaceState`, never with a reload.
3. `?system=kap And`, `kappa-and`, `KAP AND` and `HD 15082` all resolve, through the catalog aliases already in the data. An unknown name shows the branded "not found" state, never a silent jump.
4. Don't touch Playground (`dist/app.js`, `dist/*.js` at root). If it shares a bug, put it under "Found, not fixed".
5. `scripts/url-test.cjs` covers about 20 links (old, new, mixed case, unknown) and checks a round trip. Add it to `tools/check.sh` in its own line, after 017's lines (it will conflict there; resolve it by keeping both).

## Rules for this wave (runs alongside 017)
- Do **not** edit `dist/explorer/index.html`, `dist/explorer/sw.js`, `scripts/workspace-*.patch` or any `?v=`. Task 017 replaces hand-bumped versions with `scripts/stamp-versions.mjs`. When the coordinator tells you 017 has merged, merge the integration branch into yours, run `node scripts/stamp-versions.mjs`, run the full gate and push again.
- Science rules in CLAUDE.md apply: observed vs derived vs illustration labelled; unknowns stay unknown; cite a DOI or archive URL for every new physical number.
- Rebaseline a golden only when your change is meant to move it; list each with the % changed and why in `sessions/NNN.md`.
- Headless Chromium is software GL: report correctness there, never device speed.
