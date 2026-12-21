---
id: 023
title: Space view spin axis on the orbit normal; measured obliquity
status: todo
gate: 3
model: sonnet
effort: high
depends: 016 019
budget_usd: 4
reads: CLAUDE.md sessions/016.md sessions/019.md dist/explorer/space-orbits.js dist/explorer/tours.js dist/explorer/host-params.js docs/DECISIONS.md
touches: dist/explorer/space-orbits.js dist/explorer/tours.js scripts/orbit-test.mjs tests/golden/ sessions/023.md
---
# Finish the spin-axis work from 016

1. **Space view:** the star's spin axis sits at world +Y, 30° from κ And's ephemeris orbit normal. Put it on the same orbit normal 016 uses in Systems, prograde, and add an orbit-test case for it.
2. **Measured obliquity:** where HostParams (019) has a measured projected spin-orbit angle λ, with its reference (Rossiter–McLaughlin or Doppler tomography), tilt the axis by λ in the sky plane. Change the caption from "assumed aligned" to "λ = X ± Y° measured (ref)". Where only λ is known, the true 3D obliquity ψ stays unknown: never show ψ. Where nothing is measured, keep 016's aligned default and caption. Check at least WASP-33 b, KELT-9 b, HAT-P-7 b and one aligned system against the archive values.
3. Tests cover a measured-λ target and an unmeasured one; the caption text appears in both views.

## Rules for this wave (runs alongside 017)
- Do **not** edit `dist/explorer/index.html`, `dist/explorer/sw.js`, `scripts/workspace-*.patch` or any `?v=`. Task 017 replaces hand-bumped versions with `scripts/stamp-versions.mjs`. When the coordinator tells you 017 has merged, merge the integration branch into yours, run `node scripts/stamp-versions.mjs`, run the full gate and push again.
- Science rules in CLAUDE.md apply: observed vs derived vs illustration labelled; unknowns stay unknown; cite a DOI or archive URL for every new physical number.
- Rebaseline a golden only when your change is meant to move it; list each with the % changed and why in `sessions/NNN.md`.
- Headless Chromium is software GL: report correctness there, never device speed.
