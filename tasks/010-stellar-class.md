---
id: 010
title: StellarClass: one evidence-based star classifier used by every renderer and caption
status: doing
gate: 2
model: opus
effort: medium
depends: -
timeout_min: 150
budget_usd: 8
reads: CLAUDE.md docs/reviews/002-science.md docs/reviews/002/science-check.mjs dist/explorer/tours.js dist/explorer/observatory.js dist/explorer/flight-story.js dist/explorer/space-hud.js
touches: dist/explorer/stellar-class.js dist/explorer/tours.js dist/explorer/observatory.js dist/explorer/flight-story.js dist/explorer/space-hud.js dist/explorer/sw.js dist/explorer/index.html scripts/workspace-index.html.patch scripts/stellar-class-test.cjs scripts/orbit-test.mjs sessions/010.md
---
# One stellar classifier, honest unknowns, cited rapid rotators

Fix science-review findings 2, 3, 5, 8 and 10 (read `docs/reviews/002-science.md`, sections 2 and 3, and the harness `docs/reviews/002/science-check.mjs`), and the class split of finding 7 where catalog evidence allows. Today colour and surface regime come from scattered literal temperature thresholds (7800 in `hotSurface`, 7200/4600 in `tours.js` and `flight-story.js`, 7000/4600 in `observatory.js`, the 5800-7850 ramp in `stellarMap`), `hotSurface` misclassifies white dwarfs and hot subdwarfs when callers omit `rs`, hosts without Teff (including three pulsars) render as a 5,600 K Sun captioned "chromosphere", only kap And is `rapid`, and every host links "Solar prominences · NASA".

Build `dist/explorer/stellar-class.js` (global `StellarClass`, plain script, no deps):
- `StellarClass.of(body)` -> frozen `{kind, regime, temp, tempKnown, rapid, pulsator, compact, colourBand, basis, source}` cached per body. `kind` covers at least: `unknown`, `pulsar`, `white-dwarf`, `hot-subdwarf`, `hot` (radiative envelope), `a-f` (thin convection), `solar`, `k`, `m-active`, `m`, `giant` (only with evidence: radius/log g/name list, never Teff alone). `basis` says which fields decided it.
- A small table of cited rapid rotators with gravity darkening measured or interferometric shapes (kap And, Jones+2016; KELT-9, Ahlers+2020; WASP-189, Lendl+2020; KOI-13, Barnes+2011/Masuda 2015; others from the report only with a DOI). A table of known pulsators where the report gives a source (WASP-33 delta Scuti, Collier Cameron+2010; HR 8799 gamma Dor). Each entry carries its DOI.
- Design `of()` so task 009's `host-params.json` (spectral type, log g, vsini, Gaia DR3 class probabilities) can plug in later without changing callers: accept an optional params lookup, absent today.

Route every caller through it: `hotSurface`, `stellarMap` regime, the sun/colour helpers, `observatory.js` and `flight-story.js` colour thresholds, `space-hud.js` facts (the class's own source link; "temperature unknown" wording; pulsars shown as a marker with "neutron star, not to scale"). Unknown temperature renders a neutral, clearly labelled disk, never a Sun. Keep the default look of ordinary stars unchanged (same pixels for a solar-type host, kap And, KELT-9, TRAPPIST-1 except where a finding requires a change; list every intended visual change in the handoff).

Shell: add the script via `scripts/workspace-index.html.patch` + `python3 scripts/explorer.py` (byte-stable), add to `sw.js` with a cache bump. Task 008 runs in parallel and also edits `tours.js` `disk()`, the shell patch and `sw.js`: keep your `disk()` edits minimal, and if the coordinator reports a merge conflict, merge the integration branch into yours and resolve.

Tests `scripts/stellar-class-test.cjs`, registered in `scripts/orbit-test.mjs`: harness section E (`differ w/o radius` is `[]`), unknown-temp class and caption, every `rapid`/pulsator entry has a DOI, KELT-9 and WASP-189 are rapid, grep test that no literal stellar temperature thresholds remain outside `stellar-class.js` in the touched files.

## Rules
No change to photometry, orbits, radii, positions or timing. Never infer luminosity class from Teff alone.

## Acceptance
- `node docs/reviews/002/science-check.mjs` shows findings 2, 3, 5, 10 resolved; say which remain.
- `tools/check.sh` prints `CHECK_OK`; `sessions/010.md` starts `Status: completed`.
