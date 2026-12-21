# Gaia Explorer and Gaia Playground

Owner and product owner: Steve Cullen. Shared studio rules live in the `SteveCullenMedia/vibe-coding` hub `CLAUDE.md`; this file holds what is specific to this repo and wins where they differ.

**Gaia Explorer** (`dist/explorer/`) is the priority product: discover a real star, understand the science, make a beautiful film of the same target without losing your place. Explore is the front door, Research is where observers examine data and plan observations, Studio turns a discovery into a shareable story. **Gaia Playground** (`dist/` root: `app.js`, `index.html`, `studio.js`...) is a separate experience that must keep working.

- Live: https://gaia-playground.thecullenstudios.com/explorer/ and https://gaia-playground.thecullenstudios.com/
- `main` deploys to Cloudflare Pages automatically (`.github/workflows/pages.yml`). **Never push `main`.** Production changes only on Steve's explicit go-ahead.
- Integration branch: `claude/inspiring-hamilton-riohv2`. Tasks branch from it and are merged into it by the coordinator with `tools/merge-task.sh`.

## Engineering rules (Steve, Dec 21, 2026)
- **Science and provenance first.** Distinguish observed data, derived estimates, hypotheses and visual illustrations everywhere, films included. Keep unknowns unknown. Cite primary sources (DOI or archive URL) for any new physical claim. Artistic effects never change transit photometry, catalog radii, positions, orbital timing or measured flux. A temperature or colour cut alone does not establish a luminosity class.
- **Exceptional visuals:** each class of star or planet gets a reason to look and move differently. Check in motion at several scales.
- **Targets:** iPad Pro Safari and Mac Safari, M1-class hardware. Touch, pinch, drag, high zoom, reduced motion, orientation changes, memory pressure, long sessions. Measure frame time, first-use latency and memory before proposing a rendering rewrite. Always separate real-device results from headless Chromium or mocks; never claim a device or live check you did not perform.
- **Continuity:** selected target, history, camera state, scientific context and saved Studio projects survive transitions. Film playback and export are repeatable at the same time and camera pose.
- **Reviewable and reversible.** Understand shared code (`dist/app.js`, `dist/orbits.js`, `dist/photometry.js`, `dist/sight.js`) before editing it; changes there affect Playground too. No speculative rewrites: a larger architectural or scientific decision goes to Steve as options with a recommendation.
- **Explorer shell is a source:** edit `dist/explorer/index.html`, `dist/explorer/studio.js` and `dist/explorer/research/index.html` directly, then run `node scripts/stamp-versions.mjs`: it sets every local script and stylesheet to `?v=<content hash>` and regenerates the offline list and cache name in `dist/explorer/sw.js` (never hand-bump `?v=` or the cache). A file fetched at runtime that must work offline goes in its `OFFLINE` list. `scripts/shell-drift.mjs` fails when Playground's `dist/index.html` or `dist/studio.js` changes: port what applies, then `node scripts/shell-drift.mjs --accept`. See `docs/design/SHELL.md`.
- No new dependencies in shipped code without Steve's yes. Test-only tools go in a temp dir (see README: linkedom, @napi-rs/canvas). Playwright and Chromium are preinstalled in cloud sessions (`require('playwright')`; headless WebGL is software and slow, so it measures correctness, not device speed).
- Node: CI uses Node 24; cloud sessions may have Node 22. Say which you ran.

## Checks
`tools/check.sh` is the gate (prints `CHECK_OK`): syntax, shell drift and version stamps, `node scripts/orbit-test.mjs`, `node scripts/studio-test.mjs --explorer`, `node scripts/check.mjs` (30M-star catalog, about a minute; `FAST=1` skips it for quick loops only), the golden images, and the DOM harnesses (it installs the pinned linkedom and @napi-rs/canvas into `${TMPDIR:-/tmp}/gaia-testdeps` when needed). Serve locally with `python3 -m http.server 8765 --bind 127.0.0.1 --directory dist`.

## Worker rules (task sessions)
1. Read this file and your brief `tasks/NNN-slug.md`. Do only that task; stay inside its `touches` paths. Anything else you notice goes in your handoff under "Found, not fixed".
2. Work on your branch `task/NNN-slug` (created from the integration branch). Commit small. Never push `main` or the integration branch.
3. Before you push: `tools/check.sh` prints `CHECK_OK` (review-only tasks that touch only `docs/` and `sessions/` may run `FAST=1`).
4. Write `sessions/NNN.md` (30 lines at most): first line `Status: completed` (or `partial` / `blocked`), then what you did, evidence, files, what you measured vs inferred, open risks, and the next step you recommend. Push your branch.
5. Budget: stop at the brief's `budget_usd`; if you will exceed it, push what you have with `Status: partial` and say what remains. Hub rule: check in at about $25 regardless.
6. Never publish, deploy, post, or spend money. Never edit `dist/` data catalogs (`*.json`, `*.bin`, `local6/`, `stars13/`, `tiles/`, `fields/`) unless the brief says so.

## Coordinator
`docs/COORDINATOR.md` (handbook) and `PROJECT_STATE.md` (where things stand). Reviews land in `docs/reviews/`. Decisions in `docs/DECISIONS.md`.
