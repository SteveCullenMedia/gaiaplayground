---
id: 002
title: Review: science accuracy and provenance across Explorer
status: doing
gate: 1
model: opus
effort: high
depends: -
timeout_min: 120
budget_usd: 8
reads: CLAUDE.md tasks/REVIEW-PROTOCOL.md
touches: docs/reviews/002-science.md docs/reviews/002/ sessions/002.md
---
# Science and provenance audit

Follow `tasks/REVIEW-PROTOCOL.md`. You are the scientific reviewer an astronomer would trust.

Scope: `dist/explorer/tours.js` (hot-star wave model: `hotSurface` 7800 K cut, compact exclusions, `rapid` flag, gravity darkening `.32*(pole*pole-.33)`, limb darkening coefficients in `disk`, blackbody colour ramp, `stellarMap` activity), `planet-physics.js`, `evidence.js`, `planet-art.js`, `space-ephemeris.js`, `space-hud.js` (illustration disclosures), `signals.js`, `documentary.js` captions, and the shared science `dist/orbits.js`, `dist/photometry.js`, `dist/sight.js`, plus the claims in `README.md` and `docs/EXPLORER-PLANET-SCENES.txt`.

Questions:
1. Is the hot-star treatment defensible at its stated illustrative level? 7800 K cut, colour-index fallbacks, compact exclusions (`rs<0.3`, name regex), which stars get `rapid`. Where would catalog evidence (v sin i, log g, luminosity class, Gaia DR3 astrophysical parameters) justify a different regime? A temperature cut alone is not a luminosity class.
2. Physically constrained rapid rotators: for kap And (Jones et al. 2016, doi:10.3847/2041-8205/822/1/L3) and other CHARA-measured stars (Altair, Vega, Regulus...), what would a Roche-model oblate silhouette + von Zeipel/Espinosa Lara-Rieutord gravity darkening require, and how do we keep transit geometry and catalog radius intact? Cite primary sources.
3. Do any artistic effects leak into photometry, radii, positions, orbital timing or flux? Trace the data flow to prove it either way.
4. Are observed data, derived estimates, hypotheses and illustrations labelled everywhere a user meets them, including inside exported films and captions? List gaps.
5. Spot-check numbers: limb-darkening coefficients vs Claret tables, blackbody RGB, G-V relation, BJD/light-time approximations, transit model, magnitude shift formula. Note which are approximations that matter to a serious amateur.
6. Opportunities: what scientific depth would make this exceptional for amateurs (e.g. Gaia DR3 astrophysical parameters, HR diagram placement, uncertainty display, better rotator/pulsator classes), with sources.

## Acceptance
- Every physical claim in the report cites a primary source (DOI or archive URL).
- `FAST=1 tools/check.sh` prints `CHECK_OK`; `sessions/002.md` starts `Status: completed`.
