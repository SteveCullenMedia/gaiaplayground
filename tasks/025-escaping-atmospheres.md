---
id: 025
title: Escaping atmospheres and dust tails, drawn from what was measured
status: todo
gate: 3
model: opus
effort: high
depends: 015 019 022
budget_usd: 8
reads: CLAUDE.md sessions/015.md sessions/022.md docs/reviews/007-visual-taxonomy.md dist/explorer/planet-physics.js dist/explorer/planet-gl.js dist/explorer/planet-scene.js dist/explorer/planet-art.js dist/explorer/tours.js dist/explorer/evidence.js
touches: dist/explorer/planet-physics.js dist/explorer/planet-gl.js dist/explorer/planet-scene.js dist/explorer/planet-art.js dist/explorer/escape-gl.js dist/explorer/index.html dist/explorer/sw.js dist/explorer/evidence.js scripts/escape-test.cjs scripts/orbit-test.mjs tests/golden/ docs/design/ESCAPE.md sessions/025.md
---
# Hot planets losing their atmospheres

Steve's ask: "a hot Jupiter will be burning off its atmosphere, so let's visualize that." `planet-physics.js` already lists planets with detected escape (GJ 436 b, WASP-69 b, HD 209458 b, GJ 3470 b, HD 189733 b, AU Mic b, HAT-P-32 b...). Today that is a label. Make it something you can see, in Systems close-ups and flybys, with GPU and CPU fallback.

1. **Observed first.** Draw an outflow only where escape is detected; cite the detection paper (DOI or arXiv) for each planet. Shape comes from what was measured: Lyα or He 10830 Å excess depth and its time span before and after the optical transit (leading or trailing), and tail length where a paper gives one (GJ 436 b's comet-like cloud; WASP-69 b's He tail ~7× planet radius; HAT-P-32 b's leading and trailing tails). Where only a detection exists, draw a modest, clearly labelled illustrative envelope, not a long tail. List each planet's inputs and sources in `docs/design/ESCAPE.md`.
2. **Physics for direction and motion,** not artistic fiat: the gas leaves the dayside and is pushed anti-stellar by radiation pressure and the stellar wind, then lags the orbit (the Coriolis curve), so the tail bends behind the planet's motion. Variable escape (HD 189733 b "pulse") varies between visits at an illustrative rate, labelled as such. Deterministic for a given time (Studio films repeat).
3. **Disintegrating rocky planets** (KIC 12557548 b, K2-22 b, KOI-2700 b if in the catalog): dust tail with forward-scattering brightening, with variable transit depth noted as observed. Only if they are in the app's planet data; otherwise list them as "Found, not fixed".
4. **Rules:** the outflow never changes the optical transit light curve, radii, timing or measured flux (it is drawn after photometry and is not part of it); the Inspector evidence panel (022) shows each outflow's tag (observed/illustration) and source. Reduced motion: static tail. Cost: measure ms per frame at the close-up in SwiftShader and keep it under +25% of the planet's cost; give a low tier.
5. **Tests:** deterministic frame hashes; no outflow on planets without a detection; the transit-flux test still passes unchanged; 2–3 new goldens (WASP-69 b, GJ 436 b, one disintegrating planet if present).

Edit `dist/explorer/index.html` directly for the new script, then `node scripts/stamp-versions.mjs` (never hand-bump `?v=` or sw.js). If the integration branch moves while you work, merge it and re-stamp.
