# Explorer shell, versions and offline pack

Since task 017 the Explorer shell is an ordinary source file. There is no generator and no patch to reverse.

| File | What it is |
|---|---|
| `dist/explorer/index.html` | Explorer page. Hand-edited. Began as Playground's `dist/index.html` plus Explorer's changes. |
| `dist/explorer/studio.js` | Explorer Studio. Hand-edited. Began as Playground's `dist/studio.js` plus Explorer's changes. |
| `dist/explorer/research/index.html` | Research page (embedded). Hand-edited. |
| `dist/explorer/sw.js` | Offline worker. Hand-edited except the `// <stamp>` block, which is generated. |
| `scripts/stamp-versions.mjs` | Writes `?v=` content hashes into both shells and regenerates the `<stamp>` block in `sw.js`. |
| `scripts/shell-drift.mjs` | Fails when Playground's `dist/index.html` or `dist/studio.js` changes after Explorer was last reconciled with it. |

The old `scripts/explorer.py`, `scripts/workspace-index.html.patch`, `scripts/workspace-studio.js.patch` and `scripts/studio-controls.js` were removed. Their output at commit 12b82af was byte-identical to the committed Explorer files, which became the sources. `git show 12b82af:scripts/explorer.py` recovers them.

## Add or change a script or stylesheet
1. Edit `dist/explorer/index.html` (or the Research shell). Write the tag without a version: `<script src="explorer/my-thing.js"></script>`. Script order is meaningful (classic scripts, one global scope).
2. Run `node scripts/stamp-versions.mjs`.
3. Commit. That is all: no `?v=` bump and no cache-name bump by hand.

`stamp-versions.mjs` gives every local `<script src>` and `<link rel="stylesheet" href>` `?v=<first 8 hex of sha256(file)>`. It then regenerates the precache list in `sw.js`: the two shell pages, every asset the shells load, then the `OFFLINE` list in the script. The cache name is `gx-travel-` plus a hash of that list and each file's content hash. Changing the content of any listed file changes its `?v=` (if a shell loads it) and the cache name. Running it twice changes nothing. `tools/check.sh` runs `--check` and fails with "run node scripts/stamp-versions.mjs" when anything is stale.

A file that code fetches at runtime (JSON, images, a script loaded by code such as `decode.js`) is not in any shell tag. If it must work offline, add it to `OFFLINE` in `scripts/stamp-versions.mjs`. The `?v=` in such fetches is the caller's business.

The manifest link and `<img>` tags are not stamped.

## When Playground changes
`tools/check.sh` runs `node scripts/shell-drift.mjs`. When someone changes Playground's `dist/index.html` or `dist/studio.js`, it fails and prints each changed hunk with a hint:
- "Explorer has the old text verbatim": port the change.
- "Explorer has part of the old text" or "has diverged": decide by hand.
- "Pure addition": decide whether Explorer wants it.

Port what applies into the Explorer source, then run `node scripts/shell-drift.mjs --accept` to record the new Playground files as reconciled. Playground's `?v=` values are ignored, because Explorer stamps its own. Changes to shared scripts (`app.js`, `orbits.js`...) are not drift. Explorer loads the same files, and the stamp check gives them a new `?v=`.

## Service worker network timeout
The worker serves listed files network first. If no response arrives within 3.5 s and the offline pack (downloaded from the Library) has the file, it serves the pack copy and cancels the request. Without a pack copy it keeps waiting for the network. A failed or non-OK response falls back to the pack straight away, as before. Navigations are never cancelled, because `fetch(request, init)` would change a navigation request's mode.

## Playground (reported, not changed)
Playground's `dist/index.html` keeps hand-numbered `?v=` values. `geometry.js` and `photometry.js` have none, and production serves JS with a 4-hour `max-age`, so a returning Playground visitor can run a new `app.js` against old copies of those two for up to 4 hours after a release. It has no service worker.
