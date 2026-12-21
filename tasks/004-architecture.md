---
id: 004
title: Review: architecture, maintainability, test coverage and bugs
status: doing
gate: 1
model: opus
effort: medium
depends: -
timeout_min: 120
budget_usd: 8
reads: CLAUDE.md tasks/REVIEW-PROTOCOL.md
touches: docs/reviews/004-architecture.md docs/reviews/004/ sessions/004.md
---
# Architecture, maintainability and correctness sweep

Follow `tasks/REVIEW-PROTOCOL.md`. Look at the codebase as the lead engineer who must make it a commercial product.

Scope: all of `dist/explorer/` (about 520 KB of JS across ~40 files), its links into `dist/app.js`, `dist/studio.js`, `dist/orbits.js`; the generation process (`scripts/explorer.py`, `scripts/workspace-index.html.patch`, `scripts/workspace-studio.js.patch`); `dist/explorer/sw.js` versioning; `scripts/*test*` and `scripts/orbit-test.mjs`; `.github/workflows/pages.yml`.

1. **Bug sweep:** run a static pass (e.g. `npx eslint` with a throwaway config in a temp dir, or careful reading) for undefined globals, unhandled promise rejections, race conditions between views, stale state after navigation, event listeners never removed, error paths that swallow failures, URL/deep-link parsing errors, localStorage/IndexedDB schema migration gaps, and service-worker cache mismatches (asset `?v=` vs `sw.js` list). Confirm each in the running build where you can.
2. **Architecture:** module boundaries, globals, the patch-generated shells (is generating Explorer from Playground shells + patches still the right call?), shared code risk between Explorer and Playground, file size and minified-style density (readability), build/bundling, type checking (JSDoc + `tsc --checkJs`?), deterministic time sources.
3. **Tests:** which suites could pass with a visible regression? Propose minimal tests. Is there any pixel/screenshot regression testing? Propose a small Playwright golden-image suite with tolerances that works with software WebGL.
4. **CI and release:** main auto-deploys. Propose a safer release flow (preview deployments per branch on Cloudflare Pages, gated promotion), with exact steps but do not change workflows.

Give options with a recommendation for any larger decision. Prefer incremental, reversible paths over rewrites.

## Acceptance
- Each bug has a repro or a code citation; mark which are confirmed.
- `FAST=1 tools/check.sh` prints `CHECK_OK`; `sessions/004.md` starts `Status: completed`.
