# Project state · Gaia Explorer (coordinator)

Updated 2026-12-21. Integration branch `claude/inspiring-hamilton-riohv2`. Production = `main` a1ea358, byte-identical to the live site; last deploy run succeeded. Do not push `main` without Steve's explicit go-ahead.

## Now
Wave 1: six parallel read-only review sessions (tasks 001-006). Each pushes `task/NNN-slug` with `docs/reviews/NNN-*.md` and `sessions/NNN.md`.

## Next
1. As each review finishes: read `sessions/NNN.md` and the report summary, merge with `tools/merge-task.sh NNN-slug`.
2. When all six are in: write `docs/reviews/ROADMAP.md` (one ranked list, duplicates merged, measured vs hypothesis kept), send Steve the assessment and the three top improvements, propose wave 2 fix briefs (start with the highest-impact confirmed low-risk stellar fix + regression test).
3. Decisions for Steve go as options with a recommendation.

## Budget (estimates; cloud session costs are not reported back)
Wave 1 caps: 001 $8 · 002 $8 · 003 $8 · 004 $8 · 005 $5 · 006 $4 = $41 est.

## Next coordinator prompt
`You are the coordinator for Gaia Explorer. Read docs/COORDINATOR.md and PROJECT_STATE.md, then continue from "Next". Do not read docs/LOG.md or old handoffs unless the handbook tells you to.`
