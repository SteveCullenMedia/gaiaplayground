---
id: 012
title: One transit geometry for Photometry and Space, and per-star limb darkening
status: doing
gate: 2
model: opus
effort: high
depends: -
timeout_min: 180
budget_usd: 8
reads: CLAUDE.md docs/reviews/002-science.md docs/reviews/002/science-check.mjs dist/sight.js dist/photometry.js dist/explorer/space-ephemeris.js dist/explorer/signals.js scripts/pack-sightlines.py
touches: dist/sight.js dist/photometry.js dist/explorer/space-ephemeris.js dist/explorer/signals.js dist/explorer/limb-darkening.json scripts/pack-limb-darkening.py scripts/transit-geometry-test.cjs scripts/orbit-test.mjs dist/explorer/sw.js sessions/012.md
---
# Consistent transit geometry and stellar limb darkening

Science-review findings 1 and 4 (`docs/reviews/002-science.md`):
1. `Photometry` (via `sight.js` geometry) and `SpaceEphemeris` compute transit duration T14 from different archive columns and disagree by up to 9 % (HD 80606 b 13.04 h vs 12.02 h, catalog 11.98 h; KELT-9 b 3.92 vs 4.14 h). Make one geometry builder the single source for a/R★, Rp/R★, b, i, e, ω (a self-consistent parameter set from one reference where the data allow, recording which), used by both. If that requires new columns, extend `scripts/pack-sightlines.py` to fetch them and say whether the bundled data must be regenerated; do not silently change planet IDs or drop records.
4. One linear limb-darkening coefficient u = 0.54 is used for every star (also hard-coded in `space-ephemeris.js` `flux`). Replace it with per-star quadratic coefficients interpolated by Teff and log g ([Fe/H]=0) from Claret (2017) TESS tables (A&A 600, A30, doi:10.1051/0004-6361/201629705), with the source shown wherever the chart caption names the limb-darkening law. Write `scripts/pack-limb-darkening.py` to build a compact `dist/explorer/limb-darkening.json` grid. VizieR may be unreachable from the session (task 002 found it so): try `vizier.cds.unistra.fr`, `cdsarc.cds.unistra.fr` FTP/HTTP mirrors, and `https://cdsarc.u-strasbg.fr`; if all fail, stop with `Status: blocked` and the exact errors rather than inventing coefficients. Keep the Research limb-darkening slider as a user override.

`dist/sight.js` and `dist/photometry.js` are shared with Playground: confirm Playground's transit views still behave (its tests in `orbit-test.mjs` and a visual check of `/`).

Tests `scripts/transit-geometry-test.cjs`, registered in `scripts/orbit-test.mjs`: harness section C (both modules' T14 agree within 1 %, each within 3 % of catalog `hours` for every transiting planet, listing documented exceptions), limb-darkening coefficients in physical range and monotone sanity, and the residual test: for every bundled TESS visit (`signals.js`), RMS residual with tabulated limb darkening is not worse than with u = 0.54 (report per-target numbers). Add `limb-darkening.json` to `sw.js` with a cache bump if the app loads it. Task 010 and 011 also bump `sw.js`; on a merge conflict, merge the integration branch into yours and resolve.

## Rules
Model-only changes: no change to measured TESS data, catalog radii, positions or orbital timing values. Every changed number in a caption cites its source.

## Acceptance
- Harness section C passes; residual table in the handoff.
- `tools/check.sh` prints `CHECK_OK`; `sessions/012.md` starts `Status: completed` (or `blocked` with evidence).
