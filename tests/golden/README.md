# Golden-image and smoke suite

Makes visible regressions fail the gate (review 004, finding 1). Run with `tools/golden.sh`; `tools/check.sh` runs it after the other steps. Needs only Playwright and its Chromium (preinstalled in cloud sessions). About 40 s. Without Chromium it prints `SKIP` and exits 77, and `check.sh` warns.

## What runs
Eighteen baselines from seventeen routes (`routes.cjs`): Sky, Space Orion, Systems WASP-12 b orbit, Systems WASP-12 b transit, Systems escaping gas or dust in orbit view (WASP-69 b, GJ 436 b, K2-22 b; task 025), Systems kap And star close-up, five `?gl=1` GPU star close-ups (kap And, KELT-9, TRAPPIST-1, 8 UMi, WD 1856+534; task 020), Earth horizon, Studio (page and the 1280x720 film frame at t = 0.5), a solar and a lunar eclipse (task 063), Research plan tab, Playground root.

Each route renders at 640x480, DPR 1, `reducedMotion: 'reduce'`, UTC, `en-US`, service worker blocked, with Playwright's clock frozen at `2026-12-21T04:00:00Z` and run for 8 s. Repeat renders measured 0.000 % differing pixels in software WebGL.

Per route the suite also asserts:
- no page errors and no unhandled rejections;
- the nav bar and the route's key controls are visible and inside the viewport (the Research route checks its iframe too);
- on Space and Studio, where `app.js` creates its WebGL2 context, `gl` and `picker` are live. Sky, Systems, Earth and Research draw in 2D until Space is entered, so `gl` is not expected there.

## How images are compared
Screenshots are box-averaged 2x down to 320x240 (the film frame to 640x360) before they are stored and compared, which keeps every baseline under 300 KB (dense starfields do not compress at full size). A route fails when more than 0.2 % of pixels differ by over 8/255 in any channel, or when any 8x8 tile's mean channel difference exceeds 4/255 (catches a colour shift that stays under the per-pixel tolerance). On failure `/tmp/golden-diff/` gets `<name>.expected.png`, `.actual.png` and `.diff.png` (red = differing pixels) and the paths are printed.

These are correctness goldens for headless Chromium with SwiftShader and this container's fonts. They say nothing about iPad or Mac GPU output; that needs its own device pass.

## Updating goldens
Baselines change only when a task changes visuals on purpose.
1. Run `tools/golden.sh` and look at the `.diff.png` and `.actual.png` files to confirm the change is the intended one.
2. Run `UPDATE_GOLDEN=1 tools/golden.sh`. It rewrites changed baselines and prints which changed.
3. Open every changed PNG in `tests/golden/baselines/`. A baseline you did not mean to change is a regression, not an update.
4. Commit the PNGs in a commit whose message names the intended visual change. Never update goldens to make a failing gate pass.

If a route has a new control or a renamed id, edit `routes.cjs`; that is a test change, not a golden update.
