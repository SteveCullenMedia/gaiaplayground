---
id: 017
title: Make the Explorer shell a source file, content-hash script versions, generated offline list
status: todo
gate: 3
model: opus
effort: medium
depends: 010 011 014 016
timeout_min: 150
budget_usd: 6
reads: CLAUDE.md docs/reviews/004-architecture.md scripts/explorer.py scripts/workspace-index.html.patch scripts/workspace-studio.js.patch dist/explorer/sw.js dist/_headers
touches: scripts/explorer.py scripts/workspace-index.html.patch scripts/workspace-studio.js.patch scripts/shell-drift.mjs scripts/stamp-versions.mjs dist/explorer/index.html dist/explorer/sw.js dist/explorer/studio.js tools/check.sh CLAUDE.md docs/design/SHELL.md sessions/017.md scripts/explorer-dom.cjs scripts/research-dom.cjs README.md
---
# Stop every task colliding on the same three files

Every task so far that adds or changes an Explorer script edits `scripts/workspace-index.html.patch`, the regenerated `dist/explorer/index.html`, a hand-bumped `?v=` and the single cache version in `dist/explorer/sw.js`, so parallel tasks conflict on every merge (010, 011, 014 all did). Review 004 (`docs/reviews/004-architecture.md` §5 option B, findings 6 and 16) recommends collapsing the generator; it also found 7 scripts with no `?v=` while production caches JS for 4 hours.

1. **Option B:** make `dist/explorer/index.html` a hand-edited source. Keep protection with `scripts/shell-drift.mjs`: it diffs the Playground-derived regions against `dist/index.html` and fails when Playground changes them, so Explorer notices. Fold the 83 Python string patches for the Explorer Studio adapter into the single unified diff (or make it a source too if that is simpler and the drift check covers it). Prove equivalence first: the new source must be byte-identical to the current generator output at the start of your task.
2. **Versions:** `scripts/stamp-versions.mjs` rewrites every local `<script src>`/`<link href>` in the Explorer shell (and Research shell if it has one) to `?v=<8-char content hash>` and regenerates the precache list and cache name in `sw.js` from the hashes (cache name = hash of the list). Idempotent; `tools/check.sh` fails if running it changes anything ("run node scripts/stamp-versions.mjs"). Do not change Playground's shell or caching behaviour except to report what it lacks.
3. Add the drift check and stamp check to `tools/check.sh` in place of the generator's byte-stable step, update `CLAUDE.md` ("Generated shells" paragraph) and write `docs/design/SHELL.md` (how to add a script now: edit index.html, run stamp-versions, done). Add a 3–4 s network timeout to the service worker's network-first fetch before falling back to the offline pack (review 003 #8, 004).
4. Keep `pages.yml` untouched.
5. **DOM tests actually run in the gate.** Every worker and every merge so far printed `CHECK_WARN: explorer-dom and research-dom skipped`, so those harnesses have guarded nothing. In `tools/check.sh`, when linkedom/@napi-rs/canvas are not resolvable, install the pinned versions (linkedom 0.18.12, @napi-rs/canvas 0.1.100, per README) with `npm install --no-save --prefix` into a cache dir outside the repo (e.g. `${TMPDIR:-/tmp}/gaia-testdeps`), put its node_modules on NODE_PATH, and run them. Only if the install fails (offline) keep the CHECK_WARN. Never add them to the repo or shipped code. Fix any DOM-harness failures this exposes only if they are test-harness drift; real app bugs go under "Found, not fixed" with evidence.

## Rules
No behaviour change for users other than correct cache-busting and the network timeout. Playground output byte-identical.

## Acceptance
- Byte-identical shell at start; `tools/check.sh` prints `CHECK_OK`; changing any script's content changes its `?v=` and the cache name after stamping.
- `sessions/017.md` starts `Status: completed`.
