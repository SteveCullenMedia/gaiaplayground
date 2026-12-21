#!/usr/bin/env bash
# Merge gate for Gaia Explorer / Playground. Prints CHECK_OK last on success.
# FAST=1 skips the 30M-star catalog check (about a minute) for quick local loops; the merge never sets it.
cd "$(dirname "$0")/.." || exit 1
fail() { echo "CHECK_FAIL: $1"; exit 1; }
for f in tools/*.sh; do bash -n "$f" || fail "bash -n $f"; done
node --check dist/app.js || fail "node --check dist/app.js"
for f in dist/explorer/*.js; do node --check "$f" >/dev/null 2>&1 || fail "node --check $f"; done
# Generated Explorer shells must be reproducible from their sources and patches.
python3 scripts/explorer.py >/dev/null || fail "scripts/explorer.py"
git diff --quiet -- dist || { git diff --stat -- dist; fail "explorer.py regenerated different output: commit the regenerated files or fix the patches"; }
node scripts/orbit-test.mjs >/tmp/gaia-orbit.log 2>&1 || { tail -30 /tmp/gaia-orbit.log; fail "orbit-test.mjs"; }
node scripts/studio-test.mjs --explorer >/tmp/gaia-studio.log 2>&1 || { tail -30 /tmp/gaia-studio.log; fail "studio-test.mjs --explorer"; }
node scripts/host-params-test.cjs >/tmp/gaia-hp.log 2>&1 || { tail -20 /tmp/gaia-hp.log; fail "host-params-test.cjs"; }
node scripts/perf-load-test.cjs >/tmp/gaia-perf.log 2>&1 || { tail -20 /tmp/gaia-perf.log; fail "perf-load-test.cjs"; }
node scripts/studio-params-test.cjs >/tmp/gaia-sp.log 2>&1 || { tail -20 /tmp/gaia-sp.log; fail "studio-params-test.cjs"; }
if [ "${FAST:-0}" != 1 ]; then
  node scripts/check.mjs >/tmp/gaia-check.log 2>&1 || { tail -30 /tmp/gaia-check.log; fail "check.mjs"; }
fi
echo "CHECK_OK"
