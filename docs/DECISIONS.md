# Decisions (newest first)

- 2026-12-21 · host-params.json (009) is 1.91 MB raw / 439 KB gzip, over the 400 KB target. Merged as is (not loaded by the app yet). The wiring task splits it into a hosts file and a planets file, both lazy-loaded on first host/planet select (option B), and keeps per-value references and errors. host-params-test runs in tools/check.sh (not orbit-test.mjs, to avoid conflicts with tasks editing it).
- 2026-12-21 · Review 006 finding 2 ("Studio .cjs tests not run") is incorrect: orbit-test.mjs imports all six. Its pixel-repeat point stands and is covered by task 013 goldens.

- 2026-12-21 · Tasks merge into the integration branch `claude/inspiring-hamilton-riohv2`, never `main`, because `main` auto-deploys to production and Steve has not authorized publishing. `tools/merge-task.sh` refuses `main`.
- 2026-12-21 · Wave 1 is six parallel read-only reviews (stellar rendering, science, performance, architecture, UX, Studio) at Steve's request for a complete review; fixes follow in wave 2 from one ranked roadmap. Steve lifted the usability-review hold for review only.
- 2026-12-21 · Gate `tools/check.sh` = syntax + byte-stable `explorer.py` regeneration + orbit-test + studio-test --explorer + full 30M check.mjs (baseline all green at a1ea358 on Node 22).
