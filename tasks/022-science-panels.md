---
id: 022
title: One limb-darkening law everywhere; show the planet evidence notes
status: todo
gate: 3
model: sonnet
effort: high
depends: 012 015
budget_usd: 4
reads: CLAUDE.md sessions/012.md sessions/015.md docs/DECISIONS.md dist/explorer/observatory.js dist/explorer/inspector.js dist/explorer/evidence.js dist/explorer/planet-physics.js
touches: dist/explorer/observatory.js dist/explorer/inspector.js dist/explorer/inspector.css dist/explorer/evidence.js tests/golden/ sessions/022.md
---
# Make every panel tell the same science

1. **Observatory chart:** `observatory.js` still draws transits with linear limb darkening, u = 0.54. Use 012's shared transit geometry and Claret (2017) TESS coefficients, so the chart and the Systems light curve agree to within 1e-6 in flux for the same target and time. Add a test.
2. **Planet evidence notes:** 015 attached evidence to the GPU planets: the HD 189733 b hotspot offset, 55 Cnc e, the WASP-12 b tidal shape and ultra-hot daysides. Each note is tagged observed, derived or illustration and carries a citation. Show them in the planet's Inspector panel in the existing evidence style, collapsed by default like 019's Measured values panel. A planet with no notes shows nothing, never a placeholder.
3. Check every citation you display: each DOI or URL resolves to a paper that says what the note claims. List any that don't under "Found, not fixed", and don't display those notes.

## Rules for this wave (runs alongside 017)
- Do **not** edit `dist/explorer/index.html`, `dist/explorer/sw.js`, `scripts/workspace-*.patch` or any `?v=`. Task 017 replaces hand-bumped versions with `scripts/stamp-versions.mjs`. When the coordinator tells you 017 has merged, merge the integration branch into yours, run `node scripts/stamp-versions.mjs`, run the full gate and push again.
- Science rules in CLAUDE.md apply: observed vs derived vs illustration labelled; unknowns stay unknown; cite a DOI or archive URL for every new physical number.
- Rebaseline a golden only when your change is meant to move it; list each with the % changed and why in `sessions/NNN.md`.
- Headless Chromium is software GL: report correctness there, never device speed.
