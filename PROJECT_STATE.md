# Project state · Gaia Explorer (coordinator)

Updated 2026-12-21. Integration branch `claude/inspiring-hamilton-riohv2`. Production = `main` a1ea358, byte-identical to the live site; last deploy run succeeded. Do not push `main` without Steve's explicit go-ahead.

## Now
Wave 1: six parallel read-only review sessions (tasks 001-006). Each pushes `task/NNN-slug` with `docs/reviews/NNN-*.md` and `sessions/NNN.md`. Started 06:58 UTC Dec 21.
001 session_01QN8A2bgoS9DbkP19o4BCGp · 002 session_01QN8A2eokDp8geFVbiyThKh · 003 session_01QN8A2drC36p2Z32AYr2Mmm · 004 session_01QN8A2bUE8d8EaemvesnLCm · 005 session_01QN8A2eJyrEGzY4woYdpNv7 · 006 session_01QN8A2cm89uV9WZCH99hDZf

## Next
1. As each review finishes: read `sessions/NNN.md` and the report summary, merge with `tools/merge-task.sh NNN-slug`.
2. When all six are in: write `docs/reviews/ROADMAP.md` (one ranked list, duplicates merged, measured vs hypothesis kept), send Steve the assessment and the three top improvements, propose wave 2 fix briefs (start with the highest-impact confirmed low-risk stellar fix + regression test).
3. Decisions for Steve go as options with a recommendation.

## Budget (estimates; cloud session costs are not reported back)
Wave 1 caps: 001 $8 · 002 $8 · 003 $8 · 004 $8 · 005 $5 · 006 $4 = $41 est.

## Next coordinator prompt
`You are the coordinator for Gaia Explorer. Read docs/COORDINATOR.md and PROJECT_STATE.md, then continue from "Next". Do not read docs/LOG.md or old handoffs unless the handbook tells you to.`
