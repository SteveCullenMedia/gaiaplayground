---
id: 057
title: Layer labels, catalog magnitudes, one distance source, remaining touch targets (follow-ups 048, 053, 055)
status: queued
gate: 3
model: sonnet
effort: medium
depends: 048 053 054 055
budget_usd: 4
reads: CLAUDE.md sessions/054.md sessions/048.md sessions/053.md sessions/055.md docs/reviews/051-usability.md
touches: dist/explorer/flight-story.js dist/explorer/activity.js dist/explorer/sol-space.js(tag text only) dist/explorer/inspector.js dist/explorer/observatory.js dist/explorer/search.js dist/explorer/research/research.js dist/explorer/research/research.css dist/explorer/design.css dist/explorer/inspector.css scripts/pack-*.py dist/planets.json(sy_vmag field only) dist/explorer/index.html dist/explorer/sw.js scripts/ tests/golden/ sessions/057.md
---
# Follow-ups (Steve, Dec 25: "get everything going")
1. **048:** inspector.js labels every new Earth/Moon layer (no raw names like "cloudday"); evidence class per layer: cloud day = observed imagery of one stated date; relief = derived (DEM); city lights = observed composite (state source year); atmosphere = model.
2. **053:** pack the archive's host V magnitude (sy_vmag, NASA Exoplanet Archive pscomppars) so Research uses the catalog value instead of the placeholder 10 for transit planets; keep the "placeholder" label where the archive has none. Cite the archive table and access date.
3. **053:** one distance source per star, labelled (Gaia parallax distance where available, archive otherwise), on the host card, search hits and the Systems header, matching the chip.
4. **053:** the phone "planet first" Research order applies up to 790 px.
5. **055:** remaining Explorer controls under 44x44 pt (list in sessions/055.md).
6. **054:** old evidence words left in flight-story.js, activity.js and a sol-space.js tag: use the shared measured / derived / hypothesis / illustration vocabulary (see sessions/054.md).
Task 056 runs at the same time and edits observatory.js, navigation.js, asterisms.js, resilience.js and space-hud.js: keep your observatory.js edits small.
Run `node scripts/stamp-versions.mjs`; merge the integration branch and re-stamp before your final push.
