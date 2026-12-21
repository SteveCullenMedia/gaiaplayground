---
id: 013
title: Test guardrails: golden-image + CSS smoke suite, repair the DOM harnesses, wire into the gate
status: doing
gate: 2
model: sonnet
effort: high
depends: -
timeout_min: 150
budget_usd: 3
reads: CLAUDE.md docs/reviews/004-architecture.md docs/reviews/004/ tools/check.sh
touches: tests/golden/ scripts/explorer-dom.cjs scripts/research-dom.cjs tools/check.sh tools/golden.sh sessions/013.md
---
# Make visible regressions fail the gate

The architecture review (`docs/reviews/004-architecture.md` finding 1, sections 3.1 and 4) showed `tools/check.sh` printing CHECK_OK with the nav hidden, colours inverted and both shaders broken. Its harnesses in `docs/reviews/004/` (`golden-probe.cjs`, `smoke.cjs`) proved frozen-clock renders repeat at 0.000 % differing pixels in headless Chromium. Several tasks are about to change visuals (GPU star renderer, star classes, UX fixes), so this guard comes first.

1. `tests/golden/`: a Playwright (preinstalled, `require('playwright')`) suite, no new dependencies, following section 4 of the report: 640x480, DPR 1, `reducedMotion: 'reduce'`, `page.clock.install({time:'2026-12-21T04:00:00Z'})`, fixed `runFor`, threshold 8/255 per channel and a small differing-pixel budget. Routes: Sky, Space Orion, Systems WASP-12 b orbit, Systems transit view, Systems kap And star close-up, Earth horizon, Studio frame at t=0.5 of a fixed film, Research plan tab, Playground root `/`. Baselines as PNG under 300 KB each. Also assert: WebGL is active on the fixed routes (not the 2D fallback), the nav bar and key controls are visible, and no page errors or unhandled rejections.
2. `tools/golden.sh`: serves `dist/`, runs the suite; `UPDATE_GOLDEN=1 tools/golden.sh` rewrites baselines and prints which changed. On failure it writes diff PNGs to `/tmp/golden-diff/` and prints their paths.
3. Repair `scripts/explorer-dom.cjs` and `scripts/research-dom.cjs` (report: harness rot plus a clock-dependent assertion). They need linkedom and @napi-rs/canvas from a temp dir (README); make them skip cleanly with a message when those are absent, and pass when present.
4. Add both to `tools/check.sh` after the existing steps, skipped with a clear message when Chromium or the DOM modules are unavailable (CI `pages.yml` does not run check.sh). Keep `FAST=1` behaviour.
5. Prove it: rerun the report's mutations (hide nav, invert colours, break a shader) and show the gate now fails for each; record the commands in `sessions/013.md`.

Golden baselines will legitimately change when later tasks change visuals. Add a short "Updating goldens" section to `tests/golden/README.md`: update only with `UPDATE_GOLDEN=1` in a commit that names the intended visual change, and look at every changed PNG.

## Rules
Test code only: no edits under `dist/`. Keep the full suite under about 90 s in this container.

## Acceptance
- `tools/check.sh` prints `CHECK_OK` on the integration branch; each mutation makes it fail.
- `sessions/013.md` starts `Status: completed` with runtime and the mutation results.
