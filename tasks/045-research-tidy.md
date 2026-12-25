---
id: 045
title: Research tidy-up (local time, Safari Intl, next-window link, search toast, free camera URL)
status: queued
gate: 3
model: sonnet
effort: medium
depends: 041
budget_usd: 3
reads: CLAUDE.md PROJECT_STATE.md sessions/024.md sessions/028.md
touches: dist/explorer/research/index.html dist/explorer/research/research.js dist/explorer/research/site.js dist/explorer/research/workbench.js dist/explorer/research/research.css dist/explorer/sw.js scripts/research-dom.cjs scripts/url-test.cjs scripts/orbit-test.mjs tests/golden/ sessions/045.md
---
# Steve, Dec 25, 2026: "get everything going and merged" (known follow-ups, no new features)

From 028 and 024 handoffs:
1. Observing-window tabs show UTC only: add the observer's local time (and say which zone), keeping UTC.
2. Safari Intl: date/time formatting that breaks or differs on Safari (Intl options unsupported on older Safari): use a safe formatter with a fallback; test both paths.
3. "Next window" link in the plan goes to the next observable window.
4. The observatory search toast (024) and any Research URL reader that bypasses ExplorerURL: route through the one parser.
5. Free camera state in the URL where Research opens a view (024 follow-up), if inside these files; else note it.
Do not edit Explore files outside touches, Playground or data catalogs. Run `node scripts/stamp-versions.mjs`; merge the integration branch and re-stamp before your final push.
