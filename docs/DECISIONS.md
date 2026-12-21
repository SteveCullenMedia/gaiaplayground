# Decisions (newest first)

- 2026-12-21 · Tasks merge into the integration branch `claude/inspiring-hamilton-riohv2`, never `main`, because `main` auto-deploys to production and Steve has not authorized publishing. `tools/merge-task.sh` refuses `main`.
- 2026-12-21 · Wave 1 is six parallel read-only reviews (stellar rendering, science, performance, architecture, UX, Studio) at Steve's request for a complete review; fixes follow in wave 2 from one ranked roadmap. Steve lifted the usability-review hold for review only.
- 2026-12-21 · Gate `tools/check.sh` = syntax + byte-stable `explorer.py` regeneration + orbit-test + studio-test --explorer + full 30M check.mjs (baseline all green at a1ea358 on Node 22).
