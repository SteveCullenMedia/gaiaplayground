---
id: 014
title: Lighter first load (sky image on demand) and smoother Studio export pacing
status: doing
gate: 2
model: sonnet
effort: medium
depends: -
timeout_min: 120
budget_usd: 3
reads: CLAUDE.md docs/reviews/003-performance.md docs/reviews/003/
touches: dist/app.js dist/cinema.js dist/light-4k.jpg dist/index.html dist/explorer/index.html scripts/workspace-index.html.patch scripts/perf-load-test.cjs sessions/014.md
---
# First load under 8 MB, export UI that stays responsive

Performance review (`docs/reviews/003-performance.md`) findings 2 and 6. Probes in `docs/reviews/003/` (`probe.cjs`).
- **#2:** first open transfers 20.2 MB including `light.jpg` 8000x4000 (9.5 MB, ~128 MB decoded) and `count.jpg` (2.35 MB). Ship a 4096x2048 `light-4k.jpg` (generate it from `light.jpg` with Python/Pillow or ImageMagick if present; keep the same projection, colour and quality; say which tool) and load it first; load the 8K image only when zoom needs it (state the threshold and why); load `count.jpg` only when Density is chosen. `dist/app.js` is shared with Playground: both apps benefit, so verify both visually at default and maximum Sky zoom (screenshots in the handoff text described, not committed).
- **#6:** `dist/cinema.js` `encode`: yield every frame and replace `flush()` on queue > 4 with waiting for the encoder `dequeue` event, so the UI and Cancel stay responsive. Output frames must stay identical (determinism): compare frame hashes of a fixed mock export before and after.

`scripts/perf-load-test.cjs` (Playwright, skip cleanly without a browser): transfer before first interaction <= 8 MB on `/explorer/` and `/`; mock 1080p export max long task < 80 ms (software GL, label the number); identical frame hashes. Do not register it in `orbit-test.mjs` (CI); the coordinator adds it to `tools/check.sh` at merge. Do not edit `dist/explorer/sw.js` (other tasks are bumping it); list in the handoff what the offline pack should add or drop.

## Rules
No change to the star catalogs or the tier list. The iPad tier memory guard waits for Steve's device measurements.

## Acceptance
- Measured before/after transfer and long-task numbers in `sessions/014.md` (environment stated).
- `tools/check.sh` prints `CHECK_OK`; `sessions/014.md` starts `Status: completed`.
