---
id: 041
title: Star-field keyboard flight: W moves forward, S backward
status: queued
gate: 3
model: sonnet
effort: medium
depends: 040
budget_usd: 1.5
reads: CLAUDE.md sessions/040.md scripts/handedness-test.cjs
touches: dist/app.js dist/index.html dist/explorer/index.html dist/explorer/sw.js scripts/handedness-test.cjs sessions/041.md
---
# Steve, Dec 23, 2026: "swap the W and S keys"

In the 3D star field (dist/app.js:1575, shared by Playground and Explorer), the keydown handler moves `base` along `look()` with sign `('wa'.includes(k)?-1:1)`, so W moves the camera backward and S forward (found by 040). A and D are correct after 040 (A left, D right).

1. Change only the sign so W = forward (+look), S = backward (−look), A = left (−right), D = right (+right), e.g. `('sa'.includes(k)?-1:1)`. Nothing else.
2. Add to scripts/handedness-test.cjs: W moves the eye toward what is centred on screen (distance to a star ahead decreases), S away, A/D unchanged. The test must fail on the old line.
3. Playground's `?v=` for app.js: bump it as 040 did (dist/index.html), run `node scripts/shell-drift.mjs --accept` if it flags, `node scripts/stamp-versions.mjs`. tools/check.sh must print CHECK_OK; confirm W/S once in a real (headless) browser.
