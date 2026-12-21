---
id: 011
title: UX quick fixes: one-tap Studio save, target-first Studio, clipped units, first-run card, search hint, touch targets
status: doing
gate: 2
model: sonnet
effort: medium
depends: -
timeout_min: 120
budget_usd: 3
reads: CLAUDE.md docs/reviews/005-ux.md docs/reviews/005/lib.js
touches: dist/explorer/studio.js dist/explorer/workspace.js dist/explorer/library.js dist/explorer/navigation.js dist/explorer/*.css dist/observatory.css dist/explorer/index.html scripts/workspace-index.html.patch scripts/workspace-studio.js.patch scripts/studio-controls.js dist/explorer/sw.js scripts/ux-quick-test.cjs scripts/orbit-test.mjs docs/reviews/011/ sessions/011.md
---
# Small, low-risk UX fixes from the usability review

Read `docs/reviews/005-ux.md` (findings table and details). Fix findings **1, 2, 5, 7, 8 and 9**, each as its own commit:
1. Studio "Save project" saves in one tap under the current film name, shows a branded toast, and the Studio header shows the saved name with a dirty dot; the Library drawer stays for rename/export. Keep `Journeys.protect` and saved-project continuity working (`node scripts/studio-test.mjs --explorer`).
2. When a target is carried into Studio, the first and primary button is "Film <target>"; generic tours collapse below.
5. The compare icon no longer covers the unit in the "Inspect a body" readout (R⊕, M⊕, S⊕ fully visible) in both iPad orientations. Find the actual CSS rule responsible. `dist/observatory.css` is shared with Playground: prefer an Explorer-scoped fix; if you must edit shared CSS, check Playground at `/` is unchanged.
7. The first-run card gets one plain sentence about what Explorer is, and its dismiss button sits inside the card.
8. Search: hide the "Select a result" hint whenever an action row is visible; say "from NASA Exoplanet Archive" once instead of "(archive)".
9. `seek` and `sysSeek` sliders get a 44 px hit area; no UI text below 12 px in the header/deck chrome.

Generated files (`dist/explorer/index.html`, the Explorer Studio adapter) change only through their patches and `python3 scripts/explorer.py` (see CLAUDE.md, byte-stable). Bump `?v=` and the `sw.js` cache. Other sessions (008, 010) also edit the shell patch and `sw.js`; if the coordinator reports a conflict, merge the integration branch into yours and resolve.

`scripts/ux-quick-test.cjs` (Playwright Chromium, skip cleanly if no browser): the acceptance checks listed in the report for each finding (e.g. Studio save puts the film name in `#xShelf` within 1 s with no second tap; first Films button contains the target name; value box does not intersect the icon box; `#skip` inside `#begin`; hint hidden when actions visible; slider hit rects >= 44 px). Register it in `scripts/orbit-test.mjs` in the existing pattern. Take before/after screenshots at 1366x1024 for findings 1, 2, 5 and 7 into `docs/reviews/011/` (at most 8, under 300 KB each).

## Rules
Brand: match the existing Explorer design system (`design.css`); no stock dialogs or browser alerts. No change to Research ranking or any science module.

## Acceptance
- Each finding's acceptance test passes; `tools/check.sh` prints `CHECK_OK`.
- `sessions/011.md` starts `Status: completed`, lists screenshots.
