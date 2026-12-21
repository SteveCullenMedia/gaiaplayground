---
id: 031
title: Binary and multiple host stars
status: done
gate: 3
model: opus
effort: high
depends: 026
budget_usd: 7
reads: CLAUDE.md dist/explorer/tours.js dist/explorer/space-orbits.js dist/explorer/space-ephemeris.js dist/explorer/host-params.js dist/explorer/stellar-class.js dist/orbits.js
touches: dist/explorer/binary.js dist/explorer/tours.js dist/explorer/space-orbits.js dist/explorer/host-params.js dist/explorer/index.html dist/explorer/sw.js dist/explorer/evidence.js scripts/binary-test.cjs scripts/orbit-test.mjs tests/golden/ docs/design/BINARIES.md sessions/031.md
---
# Planets with two suns

Many hosts have stellar companions; today each system shows one star.

1. **Circumbinary planets** (Kepler-16, -34, -35, -38, -47, TOI-1338, if in the data): both stars on their measured binary orbit (period, eccentricity, mass ratio, inclination), the planet orbiting the barycentre, both stars rendered by their own class (StarGL per star). Eclipses between the stars happen at the right times. Do not change the planet's catalog transit photometry; if the app's transit model is single-star, say so in the panel rather than fake a two-star light curve.
2. **S-type (planet orbits one star of a wide pair)**: the companion shown at its measured projected separation/direction where known (e.g. from Gaia DR3 common-proper-motion pairs or the archive's sy_snum), as a distant second sun in Systems and flybys; unknown orbit = shown at projected separation with "orbit unknown".
3. The Inspector shows sy_snum and the companion's source. Hosts with sy_snum > 1 but no companion data: a note only.
4. `dist/orbits.js` is shared with Playground: do not change its behaviour; add any binary maths in binary.js.

## Rules
- Observed first: draw a feature only where it is measured or directly imaged, with a DOI or archive URL per target in the design note; anything illustrative is labelled so in the Inspector evidence panel (022) and in films (018 tag).
- Never change transit photometry, catalog radii, positions, orbital timing or measured flux; the transit-flux and orbit tests pass unchanged.
- Deterministic for a given time (films repeat: 026), reduced motion respected, CPU fallback and `?gl=1` agree, a low tier exists. Measure ms per frame in SwiftShader and label it "not device".
- Put new code in its own module; keep hooks into shared scene code (`tours.js`, `planet-scene.js`, `space-orbits.js`) to a few lines, since parallel tasks also hook there. Edit shells directly, then `node scripts/stamp-versions.mjs`; merge the integration branch and re-stamp before your final push; regenerate any golden that conflicts on the merged tree.
- 2–3 new goldens; list every changed golden with % and reason.
