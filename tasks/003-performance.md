---
id: 003
title: Review: performance, memory and robustness for iPad and Mac Safari
status: doing
gate: 1
model: opus
effort: medium
depends: -
timeout_min: 120
budget_usd: 8
reads: CLAUDE.md tasks/REVIEW-PROTOCOL.md
touches: docs/reviews/003-performance.md docs/reviews/003/ sessions/003.md
---
# Performance, memory and robustness

Follow `tasks/REVIEW-PROTOCOL.md`. Target: iPad Pro Safari and Mac Safari on M1-class hardware. You cannot run Safari; say so, measure what Chromium can, and design the measurements Steve should run on his devices.

Scope: star-field rendering and tiers in `dist/app.js` and `dist/decode.js` (30M-star tiers `local6/`, `stars13/`, GPU buffers, tier eviction), `dist/explorer/space-flight.js`, `space-orbits.js`, `tours.js` (per-pixel CPU textures, `putImageData`, `sphere()` caches, typed-array allocation per frame), `observatory.js`, `resilience.js` (context loss, graphics reset), `studio.js` + `studio-mux.js` (export frame pacing, determinism, memory during encode), `sw.js` (cache versioning, offline pack size), `scripts/device-check.html`, `scripts/preview.py`.

Measure in Chromium (with `performance.now`, `performance.memory`, CDP `Performance.getMetrics`, heap snapshots): first-use latency to interactive for `/explorer/`, Space at 150k / 2M / 30M tiers (if the headless GPU can), Systems close-up of kap And during drag and playback, a 20 s Studio export with the mock path. Look for: per-frame allocations and GC churn, unbounded caches/maps, listeners or timers that leak across view switches, long tasks over 50 ms, work done while hidden, iOS memory ceilings (Safari tab ~1.5-3 GB on iPad, WebGL buffer limits), 30M tier feasibility on iPad.

Deliver: ranked bottlenecks; which one to measure first on a real iPad and exactly how (a ready-to-run device checklist Steve can follow in `scripts/preview.py` style, written in the report, not as new app files); a recommendation on whether CPU-side stellar textures should move to WebGL shaders, with measured evidence for and against (do not rewrite).

## Acceptance
- Numbers labelled with environment (Chromium headless, CPU, Node version).
- `FAST=1 tools/check.sh` prints `CHECK_OK`; `sessions/003.md` starts `Status: completed`.
