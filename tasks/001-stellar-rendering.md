---
id: 001
title: Review: stellar rendering, rotation under camera motion, Systems DOMException
status: doing
gate: 1
model: opus
effort: high
depends: -
timeout_min: 120
budget_usd: 8
reads: CLAUDE.md tasks/REVIEW-PROTOCOL.md docs/handoff-2026-12-21/
touches: docs/reviews/001-stellar-rendering.md docs/reviews/001/ sessions/001.md
---
# Stellar rendering and the Systems fallback

Follow `tasks/REVIEW-PROTOCOL.md`. This is Steve's first assignment; be rigorous.

Code: `dist/explorer/tours.js` (`hotSurface`, `waveMap`, `stellarMap`, `surface`, `starFrame`, `starUV`, `disk`, `arcades`, `atmosphere`, `sun`), `dist/explorer/observatory.js` (`orbitScene.drag`, `paint`, `bodyAt`, `closeOrbit`, `starSeconds`), `space-flight.js`, `space-orbits.js`, `flight-story.js`, `flight-director.js`, `resilience.js`, `dist/app.js` `proj3`. Tests: `scripts/stellar-test.cjs`, `space-orbits-test.cjs`, `resilience-test.cjs`. Last two commits: `git show ee08eba a1ea358`.

1. **Rotation and camera.** Open `/explorer/?system=kap%20And&star=1&close=1` and `/explorer/?space=kap%20And&view=star`. Pause time; drag horizontally, vertically, diagonally, reverse; then play with the camera still. The star must keep rotating with its system even when paused (check what "paused" means in code), surface detail, loops and limb effects must move consistently with the camera, and zoom alone must keep the same hemisphere. Controls: KELT-9, TRAPPIST-1, a single-star Studio flyby. Do it numerically: track a fixed surface point (u,v) through `starFrame`/`starUV` across drag sequences and through the projection of the orbital plane; look for reversed handedness, off-axis error, pole artifacts, limb seams, wrong near/far occlusion, and jumps when the mesh size switches (`disk`: `n=stellar?(r<58?96:384)`). Also check two stars drawn in one frame sharing the `sphere(n)` cache (`mesh.axes`, `mesh.last`).
2. **DOMException.** In ee08eba a browser intermittently returned to Sky during drag or playback; a1ea358 guards empty canvases and retries once. In Playwright, run sustained playback and drags for 10+ minutes across kap And, KELT-9, TRAPPIST-1, with resizes and orientation-like viewport flips. Capture every console error/warning and the exact exception + stack. Identify the root cause in code if you can (zero-size `drawImage`/`getImageData`/`putImageData`, detached canvases, context loss). A successful retry is not a root cause.
3. Compare the live app with the isolated demo in `docs/handoff-2026-12-21/` (`Compare.html`, `demo/`: left panel is the parent 2bbc3b2 renderer, right is current). Also `git show 2bbc3b2:dist/explorer/tours.js`.
4. Per-frame cost of `disk()` and `starUV()` at n=96 and n=384 (Node or browser micro-benchmark; allocations per frame; `putImageData` size). State plainly that these are not device numbers.

Recommend the single highest-impact, confirmed, low-risk fix with its regression test (as a patch in the report, not applied).

## Acceptance
- Report covers items 1-4 with evidence tags; repro scripts in `docs/reviews/001/`.
- `FAST=1 tools/check.sh` prints `CHECK_OK`; `sessions/001.md` starts `Status: completed`.
