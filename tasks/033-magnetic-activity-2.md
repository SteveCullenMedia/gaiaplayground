---
id: 033
title: Magnetic activity, part 2: loops, prominences, field overlay, more measured stars
status: done
gate: 3
model: opus
effort: high
depends: 029
budget_usd: 8
reads: CLAUDE.md sessions/029.md docs/design/ACTIVITY.md dist/explorer/activity.js dist/explorer/star-gl.js dist/explorer/tours.js dist/explorer/evidence.js
touches: dist/explorer/activity.js dist/explorer/star-gl.js dist/explorer/stellar-class.js dist/explorer/tours.js dist/explorer/evidence.js dist/explorer/index.html dist/explorer/sw.js scripts/activity-test.cjs scripts/orbit-test.mjs tests/golden/ docs/design/ACTIVITY.md sessions/033.md
---
# Finish the magnetic stars (remaining items from 029)

029 delivered measured i★ and AU Mic's measured spot coverage (activity.js). Do the rest of tasks/029-magnetic-activity.md items 1–3:

1. **Measured spot coverage** for TRAPPIST-1, Proxima Cen and eps Eri (and other catalog hosts with a published filling factor or modulation amplitude); faculae brightening near the limb on Sun-like stars; spot contrast from the measured spot temperature (AU Mic's spots are currently darker than 3000 K vs a 4000 K photosphere implies: fix via a blackbody/Planck ratio in the band you draw).
2. **Off-limb plasma:** coronal loops and prominences rooted in spot pairs, sized from measurements where they exist, else labelled illustration; clearly visible on M-dwarf flare stars, modest on Sun-like stars.
3. **"Magnetic field (model)" overlay** toggle (off by default): dipole plus spot-anchored loops, labelled model; use ZDI dipole tilt/strength where published (AU Mic, eps Eri), cited.
4. evidence.js story for AU Mic and each newly measured star.

## Rules
- Observed first: draw a feature only where it is measured or directly imaged, with a DOI or archive URL per target in the design note; anything illustrative is labelled so in the Inspector evidence panel (022) and in films (018 tag).
- Never change transit photometry, catalog radii, positions, orbital timing or measured flux; the transit-flux and orbit tests pass unchanged.
- Deterministic for a given time (films repeat: 026), reduced motion respected, CPU fallback and `?gl=1` agree, a low tier exists. Measure ms per frame in SwiftShader and label it "not device".
- Put new code in its own module; keep hooks into shared scene code (`tours.js`, `planet-scene.js`, `space-orbits.js`) to a few lines, since parallel tasks also hook there. Edit shells directly, then `node scripts/stamp-versions.mjs`; merge the integration branch and re-stamp before your final push; regenerate any golden that conflicts on the merged tree.
- 2–3 new goldens; list every changed golden with % and reason.
