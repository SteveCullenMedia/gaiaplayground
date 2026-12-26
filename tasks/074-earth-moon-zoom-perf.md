---
id: 074
title: Earth and Moon zoom is 0.5-6 s a frame on a real Mac (measured): find and fix
status: queued
gate: 3
model: opus
effort: high
depends: 048
budget_usd: 8
reads: CLAUDE.md docs/device/2026-12-26-mac-safari.md sessions/048.md sessions/044.md docs/design/SOL-MAPS.md
touches: dist/explorer/sol-gl.js dist/explorer/sol.js(Earth/Moon draw path) dist/explorer/sol-maps.js dist/explorer/device-check.html dist/explorer/index.html dist/explorer/sw.js scripts/ tests/golden/ sessions/074.md
---
# Measured on Steve's Mac (Safari 27.4), not a guess
Read docs/device/2026-12-26-mac-safari.md. Earth zoom: median 480 ms a frame at small disc and 3.5 s (p95 6.1 s) from a quarter screen to full; Moon 1.5 s at small disc; both 16.5 ms once larger than the screen; the SolGL draw call is ~0 ms. Lights on reaches 184 of 192 MB. The old-path run did not finish.
1. Find where the frame time goes (main thread, not the draw call): instrument with performance marks in the device check (tile choice, image decode, texImage2D/texSubImage uploads, CPU fallback, readPixels/getImageData, resolution-scale changes, map re-requests). Report the breakdown from headless and say which part only a device can show.
2. Fix it so mid-size zoom stays near 16.7 ms: e.g. decode off the main thread (createImageBitmap), upload at most a budgeted number of tiles per frame, no CPU path or readback while SolGL is active, hold resolution scale steady, keep peak memory with lights on well under budget.
3. Extend device-check section 07 to print the new breakdown per phase, so Steve's next run shows it. Make the old-path run safe to finish or skip it.
Correctness unchanged: same maps, positions, terminator, glint and evidence labels; goldens only change if pixels must (say why). Run `node scripts/stamp-versions.mjs`; merge the integration branch and re-stamp before your final push.
