---
id: 028
title: Research planner: your site, your night, honest ranking
status: todo
gate: 3
model: sonnet
effort: high
depends: 024
budget_usd: 4
reads: CLAUDE.md docs/reviews/005-ux.md dist/explorer/research/research.js dist/explorer/research/index.html
touches: dist/explorer/research/ scripts/research-dom.cjs scripts/planner-test.cjs scripts/orbit-test.mjs sessions/028.md
---
# Tonight, from my yard

Review 005 top improvement C (finding 6). Amateurs trust the planner only if the site and night are theirs.

1. **First visit asks for a site:** browser geolocation (only on a button tap, never on load) or a typed place or lat/lon; stored on the device only; "Sample site" stays available and is labelled as such everywhere it is used. No network geocoding service (that would be a new dependency and a privacy question for Steve): typed input is coordinates or a small built-in city list.
2. **Ranking presentation, not the model:** observable events first; the pinned target stays visible but at its honest place with a "Not observable from your site tonight" badge and the reason (below altitude limit, daylight, Moon). Do not change any transit-timing, altitude or odds computation. "Modeled ≥3σ chance: Unavailable" says why it is unavailable.
3. **Dates in the site's local time:** the start-date field equals the site's local date; events show local time with the UTC offset.
4. **Test** `scripts/planner-test.cjs` with a fixed site and date: no event below the altitude limit ranks above one that clears it unless it is the pinned target with the badge; the start date equals the local date for two sites (Columbus OH, Sydney); geolocation is never requested without a tap.

Stay inside `dist/explorer/research/`. Run `node scripts/stamp-versions.mjs` (it stamps the Research shell too). Merge the integration branch before your final push.
