# Review protocol (wave 1, Dec 21, 2026)

Steve asked for a complete review of Gaia Explorer: bugs, errors, omissions, user experience and features, and what would make it a great, world-class astronomy app for casual explorers, serious amateur astronomers and people making cinematic content. Wave 1 is six parallel, read-only reviews. The coordinator merges them into one roadmap; fixes come in wave 2 as separate tasks.

## Rules
- **Read-only on the app.** Do not edit anything under `dist/`, `scripts/` or `.github/`. Write only your `touches` paths. Throwaway harnesses go in `docs/reviews/NNN/` (small scripts, at most 8 PNG screenshots under 300 KB each, no videos or catalogs).
- Work from the code and the **running build**: serve `dist/` with `python3 -m http.server 8765 --bind 127.0.0.1 --directory dist` and drive it with Playwright Chromium (preinstalled; `require('playwright')`). Headless WebGL is software rendering: use it for correctness, behaviour and relative cost, never as an iPad or Mac frame rate. Label every number with where it came from.
- **Separate measured from inferred.** Every finding is tagged `MEASURED` (you reproduced or measured it, with the command), `CODE` (read from source, not run) or `HYPOTHESIS`.
- Be candid. Challenge earlier decisions where the evidence supports a better approach. Say what to keep, too.
- Live production (gaia-playground.thecullenstudios.com) is byte-identical to `main` a1ea358 as of Dec 21. You may load it read-only; prefer local.

## Report: `docs/reviews/NNN-slug.md`
1. Summary for Steve: 5 lines of plain English.
2. Ranked findings table, most severe first: `#`, severity (`blocker` / `should` / `nit`), area, `file:function:line`, evidence tag, what the user sees, suggested change, the test that would catch it, effort (S/M/L), risk.
3. Details for the top findings: repro steps or command, exact error and stack where relevant, small patch or pseudocode.
4. Tests that currently pass but would miss a visible regression, each with a minimal test proposal.
5. Keep: what is good and should not be rewritten.
6. Biggest opportunities (ambitious, creative) in your area, each with user impact, evidence, effort, risks, and a concrete acceptance test.

Then `sessions/NNN.md` (30 lines, `Status: completed` first line) and push `task/NNN-slug`. Gate: `FAST=1 tools/check.sh` must print `CHECK_OK` (it proves you changed no app files).
