---
id: 073
title: Independent science review of the JWST spectra readings (061), plus its follow-ups
status: queued
gate: 3
model: sonnet
effort: high
depends: 061 062
budget_usd: 4
reads: CLAUDE.md sessions/061.md sessions/062.md scripts/spectra-curation.json docs/design/
touches: dist/explorer/direct-images.js dist/explorer/direct-images/ scripts/spectra-curation.json dist/explorer/spectra/ dist/explorer/spectra.js dist/explorer/workspace.js(Back and reload handling for the viewer only) tools/check.sh(add spectra-test only) scripts/spectra-test.cjs docs/reviews/073-spectra-science.md dist/explorer/index.html dist/explorer/sw.js tests/golden/ sessions/073.md
---
# Science review (you did not build 061)
For each of the 28 planets / 50 spectra in scripts/spectra-curation.json: check the chosen paper against the archive entry and the paper itself (arXiv or journal), and that the one-paragraph reading says only what the paper concludes, with its own hedges (detections vs tentative vs non-detections, significance where stated). Fix wording that overstates; mark each entry checked in docs/reviews/073-spectra-science.md with the source you read. Do not change data points.
Then: browser Back closes the spectrum viewer without leaving the page underneath; reload with the viewer open keeps the camera pose on system links; add scripts/spectra-test.cjs to tools/check.sh.
Run `node scripts/stamp-versions.mjs`; merge the integration branch and re-stamp before your final push.

# Also review 062 (direct images), same rules
Check each of the 10 systems' scale bar against published separations (sessions/062.md says some are derived from planet positions, eps Ind from field of view), that beta Pic b and eps Ind b say 'no measured separation shown' rather than implying one, AF Lep's panel/team attribution, and HD 95086's ESO 'Neptune orbit' circle (remove or label it as the publisher's overlay if it disagrees with the fitted scale). Record in docs/reviews/073-spectra-science.md.
