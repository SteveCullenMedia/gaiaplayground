---
id: 020
title: GPU star classes: Roche-flattened rapid rotators, giant convection, flaring M dwarfs, compact objects, pulsators
status: doing
gate: 4
model: opus
effort: high
depends: 008 010 015
timeout_min: 210
budget_usd: 8
reads: CLAUDE.md docs/design/VISUAL-TAXONOMY.md docs/design/taxonomy-rules.json docs/design/GPU-RENDERER.md docs/reviews/002-science.md dist/explorer/star-gl.js dist/explorer/stellar-class.js dist/explorer/tours.js scripts/star-gl-test.cjs
touches: dist/explorer/star-gl.js dist/explorer/tours.js dist/explorer/stellar-class.js dist/explorer/evidence.js dist/explorer/space-hud.js dist/explorer/sw.js dist/explorer/index.html scripts/workspace-index.html.patch scripts/star-gl-test.cjs scripts/star-class-visual-test.cjs scripts/orbit-test.mjs docs/design/GPU-RENDERER.md docs/design/020/ tests/golden/ sessions/020.md
---
# Every kind of star looks and moves like itself (GPU path, `?gl=1`)

Steve: "I want all the types of stars represented with anything unique that they may have and that we know about." Build VISUAL-TAXONOMY §4 items 3, 4, 6 and 7 plus the granulation scale of item 2, on `star-gl.js` (read `docs/design/GPU-RENDERER.md`), choosing the class from `StellarClass.of()` (task 010; task 019 is wiring sourced log g/spectral type into it in parallel: use whatever `of()` returns, never Teff alone).

1. **Roche shape + gravity darkening** for the curated interferometric/transit-measured rapid rotators (§1.3; kap And Jones+2016, Altair, Vega, Regulus, KELT-9, WASP-189, KOI-13 where the taxonomy gives ω, i and sources). Oblate silhouette from the Roche model at the measured ω and inclination (catalog radius = volume-equivalent radius, stated), Espinosa Lara & Rieutord (2011) flux with colour change (equator redder; review 002 computed kap And Teq/Tpole ≈ 0.86, V pole/eq ≈ 1.5: match within 15 %). Remove the old fixed `.32*(pole*pole-.33)` term on the GPU path. Validate your Roche/ELR implementation against a published table or code, not only against the 002 harness.
2. **Granulation scale from surface gravity**: many small cells for dwarfs, tens–hundreds for giants, a handful of huge cells for supergiants/AGB (§1.12, §1.13; pi1 Gru eso1741 is the resolved-giant reference, not Betelgeuse). Sample noise in 3D on the sphere (or equivalent) to remove the equirectangular **polar pinch** that task 016 exposed on TRAPPIST-1.
3. **Active M dwarfs** (§1.8): big spots, deterministic flare schedule on the film clock with rates from cited sources (TRAPPIST-1: verify the flare citation; task 007 found `doi:10.3847/1538-3881/ae28cb` resolves to Allen 2026 JWST programme; cite Vida+2017 if that paper does not report the flares), AU Mic/YZ Cet if present.
4. **Compact objects** (§1.16, 1.17, 1.20): white dwarfs as tiny, hot, featureless limb-darkened disks; hot subdwarfs; pulsars as a marker with "neutron star, not to scale".
5. **Pulsators** (§1.5): only for curated/009-flagged stars (WASP-33 δ Scuti, HR 8799 γ Dor ...), low-amplitude nonradial pattern, period-scaled and labelled "pattern illustrative, period from <source>".

Each effect: evidence level and DOI in `evidence.js`/HUD caption, reduced-motion frame, deterministic (pure function of inputs). The CPU path stays the default and keeps today's look except the citation fixes; GPU-only features say so in docs. Check at three scales (system, close-up, hero) for kap And, KELT-9, TRAPPIST-1, a red giant host (e.g. from 009 class III list) and a white dwarf host; up to 8 PNGs in `docs/design/020/`. Add `?gl=1` goldens for those if `tests/golden/` exists.

Merges are serialized by the coordinator: push when done and message the coordinator; if asked, merge the integration branch and repush.

## Rules
Never change transit photometry, catalog radii, positions or timing; the oblate silhouette is drawn art, the light curve keeps its sphere (say so in the caption).

## Acceptance
- `scripts/star-class-visual-test.cjs`: ELR ratio within 15 % for each curated rotator; projected axis ratio matches the Roche model at the measured i; no polar pinch (texel-density metric); flare schedule repeatable; compact objects classed right.
- `tools/check.sh` prints `CHECK_OK`; `sessions/020.md` starts `Status: completed` or `partial` with what remains.
