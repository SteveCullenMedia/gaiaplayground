---
id: 046
title: Fill the gaps in the 3D star field's 150K sample (even sky coverage)
status: queued
gate: 3
model: opus
effort: high
depends: 041
budget_usd: 8
reads: CLAUDE.md PROJECT_STATE.md sessions/040.md sessions/014.md dist/app.js scripts/check.mjs scripts/pack-*.py
touches: dist/local6/ scripts/pack-local6.py scripts/sample-coverage-test.cjs scripts/orbit-test.mjs tools/check.sh dist/index.html dist/app.js dist/explorer/sw.js dist/explorer/index.html tests/golden/ docs/DECISIONS.md sessions/046.md
---
# Steve, Dec 25, 2026: "Yes, fill the gaps in the star field"

040 measured the packed sample behind the 3D star field (Playground and Explorer Space, films) as patchy: 21 of 192 equal-area sky cells hold under 25% of the mean count; the packer of `dist/local6/` is not in the repo. **This brief allows editing the `dist/local6/` data catalog** (Steve's yes); other catalogs stay untouched.

1. Find out exactly how local6 was built (format, selection, ordering, what reads it in app.js, page/LOD rules) from the data and code, and what the full catalog in the repo (stars13/, tiles/, fields/ or the 30M check data) can supply. Write the finding in sessions/046.md.
2. Write `scripts/pack-local6.py` (reproducible, committed) that rebuilds the sample from the full catalog so the sky is even at the levels the viewer draws (brightness order kept within each cell, all named/bright stars and every host star kept, same file format and byte budget ±10%, so load time and memory do not grow). No invented stars: every record is a real catalog row with its source ID.
3. `scripts/sample-coverage-test.cjs` in the gate: no HEALPix-192 cell under 60% of the mean at the default sample size, every star in the old file brighter than the cut still present, host stars present, format round-trips.
4. Check in a real (headless) browser: Playground default view, Explorer Space, the Vega film opening (no dark wedge), Orion. Measure load time and memory before/after (SwiftShader, labelled not device). Rebaseline affected goldens, one line why each.
5. Playground must keep working (shell-drift; port/accept as 040 did). Note in docs/DECISIONS.md.
Edit shells directly, then `node scripts/stamp-versions.mjs`; merge the integration branch and re-stamp before your final push.
