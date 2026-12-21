---
id: 030
title: Debris and protoplanetary disks where they are imaged
status: done
gate: 3
model: opus
effort: high
depends: 026
budget_usd: 7
reads: CLAUDE.md docs/reviews/007-visual-taxonomy.md dist/explorer/tours.js dist/explorer/planet-scene.js dist/explorer/space-orbits.js dist/explorer/host-params.js
touches: dist/explorer/disk.js dist/explorer/tours.js dist/explorer/space-orbits.js dist/explorer/index.html dist/explorer/sw.js dist/explorer/evidence.js scripts/disk-test.cjs scripts/orbit-test.mjs tests/golden/ docs/design/DISKS.md sessions/030.md
---
# Dust rings and planet nurseries

Draw circumstellar disks for catalog hosts where a disk is resolved in imaging: e.g. beta Pic (edge-on, warp, the beta Pic b and c orbits), AU Mic (edge-on, moving features), HR 8799 (two belts around the four planets), Fomalhaut (ring with offset), eps Eri (belts), PDS 70 (gap with the two accreting planets), TW Hya if present. Use published inner/outer radii, inclination, position angle, eccentricity/offset, scale height and scattering colour (blue/red) from the imaging papers. Only hosts present in the app's data; list others under "Found, not fixed".

- In Systems and flybys the disk is lit by the star, forward-scatters (brighter on the near side), and is in the right orientation relative to the orbits drawn. True-scale toggle keeps disks at true scale.
- Space view: faint, correctly oriented.
- An unresolved infrared excess only (no image) gets no ring: at most an Inspector note "Infrared excess: dust present, shape unknown" with its source.

## Rules
- Observed first: draw a feature only where it is measured or directly imaged, with a DOI or archive URL per target in the design note; anything illustrative is labelled so in the Inspector evidence panel (022) and in films (018 tag).
- Never change transit photometry, catalog radii, positions, orbital timing or measured flux; the transit-flux and orbit tests pass unchanged.
- Deterministic for a given time (films repeat: 026), reduced motion respected, CPU fallback and `?gl=1` agree, a low tier exists. Measure ms per frame in SwiftShader and label it "not device".
- Put new code in its own module; keep hooks into shared scene code (`tours.js`, `planet-scene.js`, `space-orbits.js`) to a few lines, since parallel tasks also hook there. Edit shells directly, then `node scripts/stamp-versions.mjs`; merge the integration branch and re-stamp before your final push; regenerate any golden that conflicts on the merged tree.
- 2–3 new goldens; list every changed golden with % and reason.
