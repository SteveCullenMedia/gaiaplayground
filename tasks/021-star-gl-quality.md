---
id: 021
title: StarGL quality knob and measured inputs from HostParams
status: done
gate: 3
model: opus
effort: medium
depends: 020
budget_usd: 5
reads: CLAUDE.md sessions/020.md sessions/019.md dist/explorer/star-gl.js dist/explorer/stellar-class.js dist/explorer/host-params.js docs/reviews/003-performance.md
touches: dist/explorer/star-gl.js dist/explorer/stellar-class.js scripts/star-gl-test.cjs tests/golden/ sessions/021.md
---
# Make the GPU star affordable and fed by measured data

020 made `?gl=1` stars much richer, but a 300 px star went from 15.7 to 61 ms per frame in SwiftShader, and rotation and radius come from StellarClass tables rather than the measured values 019 now loads.

1. **Quality tiers** in star-gl.js: `high` (today's output, byte-identical), `medium`, `low`. Pick automatically from the star's on-screen size and a rolling frame-time budget, with hysteresis so it never flickers between tiers; `?glq=high|medium|low` forces one. Studio export always uses `high`, so films stay repeatable. Lower tiers drop octaves and resolution only; they never change limb darkening, oblateness, gravity darkening, colour or flare timing.
2. **Measured inputs:** where HostParams has a measured value (v sin i, rotation period, radius, Teff, log g), StarGL uses it ahead of the class tables. The Inspector source for each value must already say which one is in use; check that it does.
3. **Test** (`scripts/star-gl-test.cjs`, added to the gate only if it runs in under 60 s): `high` matches today's golden; `medium` and `low` stay within a stated tolerance of `high`; hysteresis holds for 200 frames at the threshold; a HostParams value reaches the shader uniforms.
4. Measure per-tier frame time at r = 150/300/600 px in SwiftShader and put the table in the handoff, labelled "SwiftShader, not device".

## Rules for this wave (runs alongside 017)
- Do **not** edit `dist/explorer/index.html`, `dist/explorer/sw.js`, `scripts/workspace-*.patch` or any `?v=`. Task 017 replaces hand-bumped versions with `scripts/stamp-versions.mjs`. When the coordinator tells you 017 has merged, merge the integration branch into yours, run `node scripts/stamp-versions.mjs`, run the full gate and push again.
- Science rules in CLAUDE.md apply: observed vs derived vs illustration labelled; unknowns stay unknown; cite a DOI or archive URL for every new physical number.
- Rebaseline a golden only when your change is meant to move it; list each with the % changed and why in `sessions/NNN.md`.
- Headless Chromium is software GL: report correctness there, never device speed.
