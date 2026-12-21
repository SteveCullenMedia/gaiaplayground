---
id: 026
title: Films repeat exactly; one source for spin and tilt
status: done
gate: 3
model: opus
effort: medium
depends: 021 022 023
budget_usd: 6
reads: CLAUDE.md sessions/019.md sessions/021.md sessions/022.md sessions/023.md dist/explorer/studio.js dist/explorer/star-gl.js dist/explorer/tours.js dist/explorer/host-params.js scripts/studio-params-test.cjs
touches: dist/explorer/studio.js dist/explorer/star-gl.js dist/explorer/tours.js dist/explorer/stellar-class.js dist/explorer/host-params.js dist/explorer/observatory.js dist/explorer/index.html dist/explorer/sw.js scripts/studio-params-test.cjs scripts/spin-test.cjs scripts/star-gl-test.cjs tests/golden/ sessions/026.md
---
# A film made twice is the same film

1. **Flaky determinism test (priority).** On the merge of 021 after 022, `scripts/studio-params-test.cjs` failed once (STUDIO_PARAMS_FAIL: delayed vs preloaded frames differed) and passed on the next run. Find the cause; do not just retry. Suspects: 022's Claret limb-darkening grid is loaded asynchronously and a film built before it loads uses u = 0.54 (022 handoff, found #6); 021's tier governor reading the real clock before Studio forces `high`. Make Studio `play()`/`render()` await every asset that changes pixels (HostParams, the Claret grid, anything else you find), extend the test to delay each one separately, and run it 10 times in a row green.
2. **Explicit Studio quality hook.** StarGL detects Studio by `#studio` being visible (021 found #2). Replace with an explicit call from studio.js that forces `high` for the film's lifetime and restores the governor after.
3. **One λ source.** 020's star-gl.js `orient()` applies its own λ table (KELT-9 −84.8°, WASP-189) while 023 made tours.js apply HostParams λ. Use HostParams (with its paper reference) as the one source; remove the duplicate table; StarGL inherits the frame. Check `?gl=1` and CPU agree on axis for KELT-9 b, WASP-189 b, WASP-33 b, TRAPPIST-1.
4. **Measured rotation drives visible spin** (021 found #1): where HostParams has a measured P_rot, the surface features turn at that period (with the app's existing time-scale). Overlays that share `photosphere.spin` must stay locked to the surface. Unmeasured: keep the class default and its label.

Edit `dist/explorer/index.html` only if needed, then `node scripts/stamp-versions.mjs`. Merge the latest integration branch and re-stamp before your final push.
