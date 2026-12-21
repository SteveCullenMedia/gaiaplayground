#!/usr/bin/env bash
# Merge gate for Gaia Explorer / Playground. Prints CHECK_OK last on success.
# FAST=1 skips the 30M-star catalog check (about a minute) for quick local loops; the merge never sets it.
# The golden-image suite and the DOM harnesses run after the other steps and skip with a printed message when
# Chromium or linkedom/@napi-rs/canvas are missing (FAST=1 does not skip them).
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
node scripts/url-test.cjs >/tmp/gaia-url.log 2>&1 || { tail -20 /tmp/gaia-url.log; fail "url-test.cjs"; }
if [ "${FAST:-0}" != 1 ]; then
  node scripts/check.mjs >/tmp/gaia-check.log 2>&1 || { tail -30 /tmp/gaia-check.log; fail "check.mjs"; }
fi
# Golden images and CSS/WebGL smoke (tests/golden), about 40 s. Needs Playwright and Chromium.
tools/golden.sh >/tmp/gaia-golden.log 2>&1; rc=$?
if [ "$rc" = 77 ]; then cat /tmp/gaia-golden.log; echo "CHECK_WARN: golden suite skipped, visible regressions are NOT guarded in this run"
elif [ "$rc" != 0 ]; then tail -40 /tmp/gaia-golden.log; fail "tools/golden.sh (diff PNGs are in /tmp/golden-diff)"; fi
# DOM harnesses need linkedom and @napi-rs/canvas on NODE_PATH (see README); each prints SKIP and exits 0 without them.
if node -e "require('linkedom');require('@napi-rs/canvas')" 2>/dev/null; then
  node scripts/explorer-dom.cjs >/tmp/gaia-explorer-dom.log 2>&1 || { tail -30 /tmp/gaia-explorer-dom.log; fail "explorer-dom.cjs"; }
  node scripts/research-dom.cjs >/tmp/gaia-research-dom.log 2>&1 || { tail -30 /tmp/gaia-research-dom.log; fail "research-dom.cjs"; }
else
  echo "CHECK_WARN: explorer-dom and research-dom skipped (linkedom and @napi-rs/canvas not on NODE_PATH)"
fi
echo "CHECK_OK"
