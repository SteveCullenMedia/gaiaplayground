---
id: 016
title: Fix stellar spin orientation (axis along orbit normal, prograde) with regression test
status: doing
gate: 3
model: opus
effort: medium
depends: 001 010
timeout_min: 120
budget_usd: 6
reads: CLAUDE.md docs/reviews/001-stellar-rendering.md docs/reviews/001/ dist/explorer/tours.js dist/explorer/star-gl.js scripts/stellar-test.cjs
touches: dist/explorer/tours.js dist/explorer/observatory.js dist/explorer/space-flight.js dist/explorer/flight-story.js dist/explorer/sw.js dist/explorer/index.html scripts/workspace-index.html.patch scripts/stellar-test.cjs scripts/star-gl-test.cjs tests/golden/ docs/reviews/016/ sessions/016.md
---
# Stars turn the right way round

This is Steve's first assignment, now with a confirmed root cause. Review 001 (`docs/reviews/001-stellar-rendering.md`, probes in `docs/reviews/001/`) measured:
1. In Systems, guided tours and Studio flybys every star's spin axis lies in its orbital plane (|axis·normal| = 1e-16 over 325 poses: a 90° error). The existing `stellar-test.cjs` "orbital roll" assertion encodes the error.
2. In Space and the Earth transit view stars spin backwards relative to their planets (143–175° off); in the transit view the surface moves opposite to the transiting planet.
3. TRAPPIST-1 limb jets are fixed to the screen instead of the star.

Apply `docs/reviews/001/starframe.patch` and `docs/reviews/001/stellar-test.patch` (the new test fails on current code, passes with the patch), adapting to the current `tours.js` (tasks 008 and 010 have since edited it: `StarGL` takes the frame from `starFrame()`, so the GPU path must inherit the fix; check `?gl=1` too). Fix the screen-fixed limb jets so they ride the star's frame. Re-derive, don't trust: verify with the 001 probes (`rotation-probe.cjs`, `transit-sense.cjs`, `surface-probe.cjs`) that the spin axis is along the orbit normal and prograde in Systems, Space, Earth transit view, tours and a Studio flyby, and that a paused drag and pure zoom still keep the same hemisphere (Steve's κ And checks: `/explorer/?system=kap%20And&star=1&close=1` and `/explorer/?space=kap%20And&view=star`, controls KELT-9, TRAPPIST-1).

**Obliquity policy (coordinator default, Steve may override):** remove the seeded random ±32° illustrative tilt. Spin axis aligned with the orbit normal by default, and the star caption says "spin axis assumed aligned with the orbits". A later task applies measured projected obliquities (λ) from `host-params.json` (e.g. KELT-9 b is near-polar, doi:10.1038/nature22392). Keep the axis a property of the star, independent of the camera and of the activity clock.

Visual check in Playwright at 1366x1024: before/after screenshots of κ And close-up paused after a horizontal drag, KELT-9 Systems, the HD 189733 b transit view mid-transit (surface and planet move the same way), at most 6 PNGs under 300 KB in `docs/reviews/016/`. If `tests/golden/` exists, update affected baselines with `UPDATE_GOLDEN=1 tools/golden.sh` and name each changed image and why in the commit message. Bump `?v=` and the `sw.js` cache.

## Rules
Appearance only: no change to photometry, radii, positions or orbital timing.

## Acceptance
- New stellar-test assertions (axis ∥ orbit normal, prograde sense in each view, same hemisphere under zoom) pass; the old "orbital roll" assertion is replaced, with the reason in the commit.
- `tools/check.sh` prints `CHECK_OK`; `sessions/016.md` starts `Status: completed`.
