# 076 handedness-test clock-dependent failure
status: done
model: opus
effort: high
budget_usd: 3
touches: scripts/handedness-test.cjs scripts/sol-gl-test.cjs sessions/076.md
depends: 074

## Problem
Since about 09:30 UTC Dec 26 the untouched integration branch (39752f1) fails `tools/check.sh` in scripts/handedness-test.cjs, the check "systems ... after a drag ... share one camera" (3 of 3 runs at 09:47, reported by the 063 worker). It passed at about 09:00. The projected values drift run to run (217 -> 4300 px), so it is probably clock-dependent: a test point near the camera plane where the 0.5 px tolerance cannot hold. It blocks every merge.

## Do
1. Reproduce on the integration branch. Find the cause (the clock, a planet position, the sky-from or 074 path?), and say it in your handoff.
2. Fix the test so it is deterministic: pin the time the view uses (like 074 did for sol-gl-test), and/or compare only points that project on or near the screen. Keep what it checks: the views share one camera and handedness after a drag. If the cause is a real bug in shipped code, stop and report instead of changing shipped code.
3. Also scan the other browser tests for date/clock dependence and pin any you find (list them).
4. tools/check.sh CHECK_OK twice. Write sessions/076.md. Push task/076-handedness-clock-flake.
