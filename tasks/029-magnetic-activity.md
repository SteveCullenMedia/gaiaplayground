---
id: 029
title: Starspots, faculae, coronal loops and prominences on active stars
status: done
gate: 3
model: opus
effort: high
depends: 020 021 026
budget_usd: 9
reads: CLAUDE.md sessions/020.md sessions/021.md sessions/026.md docs/reviews/007-visual-taxonomy.md dist/explorer/star-gl.js dist/explorer/stellar-class.js dist/explorer/host-params.js dist/explorer/tours.js
touches: dist/explorer/star-gl.js dist/explorer/stellar-class.js dist/explorer/activity.js dist/explorer/tours.js dist/explorer/index.html dist/explorer/sw.js dist/explorer/evidence.js scripts/activity-test.cjs scripts/orbit-test.mjs tests/golden/ docs/design/ACTIVITY.md sessions/029.md
---
# Make the active stars look magnetic

0. **Measured stellar inclination (Steve approved, Dec 21, 2026: "Yes, use the measured pole tilt").** Where a paper measures the star's inclination i★ (gravity-darkening fits: KELT-9 b host, WASP-189, kap And; asteroseismology or v sin i + P_rot + R where published), build the spin axis from i★ (tilt toward/away from us) together with HostParams λ (026's single source), giving the full 3D orientation; caption "i★ = X ± Y° measured (ref)". Where only λ is known, keep 026's behaviour; never invent i★. One source for both GPU and CPU (026's spinOf frame); extend spin-test with an i★ case. Do this first, as its own commit.

Steve's ask: sunspots, magnetic field lines, the plasma, granulation. 020 gave granulation by log g, flares at published rates and generic spots. Now make magnetic activity specific and measured.

1. **Spot coverage from measurements:** where a paper gives spot filling factor, photometric modulation amplitude or Doppler-imaging maps (AU Mic, TRAPPIST-1, Proxima Cen, eps Eri, young K/M hosts in the catalog), size and number spots to match; spots co-rotate on 026's spin (they are the reason P_rot is visible). Faculae brighten near the limb on Sun-like stars. Unmeasured stars: class default from activity–age/Rossby relations, labelled illustration.
2. **Off-limb plasma:** coronal loops and prominences above active regions, rooted in spot pairs, visible at the limb, emissive and optically thin; sized as illustration unless a measurement exists. Optional for the Sun-like default; clearly visible on M-dwarf flares stars.
3. **Field lines** as an explicit "Magnetic field (model)" overlay toggle, off by default: a dipole plus spot-anchored loops, labelled model, never drawn as observed. Where ZDI maps exist (e.g. AU Mic, eps Eri), cite and use their dipole tilt and strength.
4. Hot stars (A/B/O): no convective spots; keep 020's behaviour. White dwarfs: none unless magnetic WD data exist.

## Rules
- Observed first: draw a feature only where it is measured or directly imaged, with a DOI or archive URL per target in the design note; anything illustrative is labelled so in the Inspector evidence panel (022) and in films (018 tag).
- Never change transit photometry, catalog radii, positions, orbital timing or measured flux; the transit-flux and orbit tests pass unchanged.
- Deterministic for a given time (films repeat: 026), reduced motion respected, CPU fallback and `?gl=1` agree, a low tier exists. Measure ms per frame in SwiftShader and label it "not device".
- Put new code in its own module; keep hooks into shared scene code (`tours.js`, `planet-scene.js`, `space-orbits.js`) to a few lines, since parallel tasks also hook there. Edit shells directly, then `node scripts/stamp-versions.mjs`; merge the integration branch and re-stamp before your final push; regenerate any golden that conflicts on the merged tree.
- 2–3 new goldens; list every changed golden with % and reason.
