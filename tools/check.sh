#!/usr/bin/env bash
# Merge gate for Gaia Explorer / Playground. Prints CHECK_OK last on success.
# FAST=1 skips the 30M-star catalog check (about a minute) for quick local loops; the merge never sets it.
# The golden-image suite and the DOM harnesses run after the other steps and skip with a printed message when
# Chromium is missing or linkedom/@napi-rs/canvas cannot be installed (FAST=1 does not skip them).
cd "$(dirname "$0")/.." || exit 1
fail() { echo "CHECK_FAIL: $1"; exit 1; }
for f in tools/*.sh; do bash -n "$f" || fail "bash -n $f"; done
node --check dist/app.js || fail "node --check dist/app.js"
for f in dist/explorer/*.js; do node --check "$f" >/dev/null 2>&1 || fail "node --check $f"; done
# Explorer's shell and Studio are sources (docs/design/SHELL.md). Fail when Playground's shells change under them,
# and when a ?v= stamp or the offline pack list in sw.js does not match the files' current content.
node scripts/shell-drift.mjs || fail "shell-drift.mjs: port the Playground change into Explorer, then node scripts/shell-drift.mjs --accept"
node scripts/stamp-versions.mjs --check || fail "stamp-versions: run node scripts/stamp-versions.mjs and commit the result"
node scripts/orbit-test.mjs >/tmp/gaia-orbit.log 2>&1 || { tail -30 /tmp/gaia-orbit.log; fail "orbit-test.mjs"; }
node scripts/studio-test.mjs --explorer >/tmp/gaia-studio.log 2>&1 || { tail -30 /tmp/gaia-studio.log; fail "studio-test.mjs --explorer"; }
node scripts/sample-coverage-test.cjs >/tmp/gaia-sample.log 2>&1 || { tail -20 /tmp/gaia-sample.log; fail "sample-coverage-test.cjs (dist/local6: rebuild with scripts/pack-local6.py)"; }
node scripts/host-params-test.cjs >/tmp/gaia-hp.log 2>&1 || { tail -20 /tmp/gaia-hp.log; fail "host-params-test.cjs"; }
node scripts/perf-load-test.cjs >/tmp/gaia-perf.log 2>&1 || { tail -20 /tmp/gaia-perf.log; fail "perf-load-test.cjs"; }
node scripts/studio-params-test.cjs >/tmp/gaia-sp.log 2>&1 || { tail -20 /tmp/gaia-sp.log; fail "studio-params-test.cjs"; }
node scripts/url-test.cjs >/tmp/gaia-url.log 2>&1 || { tail -20 /tmp/gaia-url.log; fail "url-test.cjs"; }
node scripts/spectra-test.cjs >/tmp/gaia-spectra.log 2>&1 || { tail -20 /tmp/gaia-spectra.log; fail "spectra-test.cjs (rerun scripts/pack-spectra.py after editing spectra-curation.json)"; }
if [ "${FAST:-0}" != 1 ]; then
  node scripts/check.mjs >/tmp/gaia-check.log 2>&1 || { tail -30 /tmp/gaia-check.log; fail "check.mjs"; }
fi
# Golden images and CSS/WebGL smoke (tests/golden), about 40 s. Needs Playwright and Chromium.
tools/golden.sh >/tmp/gaia-golden.log 2>&1; rc=$?
if [ "$rc" = 77 ] && [ "${ALLOW_NO_GOLDEN:-0}" = 1 ]; then cat /tmp/gaia-golden.log; echo "CHECK_WARN: golden suite skipped (ALLOW_NO_GOLDEN=1), visible regressions are NOT guarded in this run"
elif [ "$rc" = 77 ]; then cat /tmp/gaia-golden.log; fail "golden suite could not run (Playwright/Chromium not found). Cloud sessions have them preinstalled; set ALLOW_NO_GOLDEN=1 only where they truly are not"
elif [ "$rc" != 0 ]; then tail -40 /tmp/gaia-golden.log; fail "tools/golden.sh (diff PNGs are in /tmp/golden-diff)"; fi
# Feature tests that neither this file nor orbit-test.mjs names (a task that landed without wiring its own, such as
# timeline-test or galaxy-test) still run here. BASE_URL serves dist/ for the ones with browser checks.
extra=""
for t in scripts/*-test.cjs; do grep -qE "[/'\"]$(basename "$t")" tools/check.sh scripts/orbit-test.mjs || extra="$extra $t"; done
if [ -n "$extra" ]; then
  port=$(python3 -c 'import socket;s=socket.socket();s.bind(("127.0.0.1",0));print(s.getsockname()[1])')
  python3 -m http.server "$port" --bind 127.0.0.1 --directory dist >/dev/null 2>&1 & server=$!
  trap 'kill $server 2>/dev/null' EXIT
  sleep 1
  for t in $extra; do
    echo "check: $t"
    BASE_URL="http://127.0.0.1:$port" node "$t" >/tmp/gaia-extra.log 2>&1 || { tail -30 /tmp/gaia-extra.log; fail "$(basename "$t")"; }
  done
fi
# DOM harnesses need linkedom and @napi-rs/canvas (pinned, test-only, never in the repo). When they are not resolvable,
# install them once into a cache outside the repository and put it on NODE_PATH. Only an install failure (offline) skips.
DEPS="${TMPDIR:-/tmp}/gaia-testdeps"
domdeps() { node -e "require('linkedom');require('@napi-rs/canvas')" 2>/dev/null; }
if ! domdeps; then
  export NODE_PATH="$DEPS/node_modules${NODE_PATH:+:$NODE_PATH}"
  domdeps || npm install --no-save --no-audit --no-fund --no-package-lock --prefix "$DEPS" linkedom@0.18.12 @napi-rs/canvas@0.1.100 >/tmp/gaia-testdeps.log 2>&1
fi
if domdeps; then
  node scripts/explorer-dom.cjs >/tmp/gaia-explorer-dom.log 2>&1 || { tail -30 /tmp/gaia-explorer-dom.log; fail "explorer-dom.cjs"; }
  grep -q '^SKIP' /tmp/gaia-explorer-dom.log && fail "explorer-dom.cjs skipped although its modules resolve"
  node scripts/research-dom.cjs >/tmp/gaia-research-dom.log 2>&1 || { tail -30 /tmp/gaia-research-dom.log; fail "research-dom.cjs"; }
  grep -q '^SKIP' /tmp/gaia-research-dom.log && fail "research-dom.cjs skipped although its modules resolve"
else
  tail -5 /tmp/gaia-testdeps.log 2>/dev/null
  echo "CHECK_WARN: explorer-dom and research-dom skipped (could not install linkedom 0.18.12 and @napi-rs/canvas 0.1.100 into $DEPS)"
fi
# Accessibility audit (task 070): axe-core over Explorer and Research plus keyboard checks, about a minute.
# axe-core is pinned and test-only, installed next to the DOM harness modules; only an install failure skips.
AXE="$DEPS/axe/node_modules/axe-core/axe.min.js"
[ -f "$AXE" ] || npm install --no-save --no-audit --no-fund --no-package-lock --prefix "$DEPS/axe" axe-core@4.14.1 >/tmp/gaia-axe-install.log 2>&1
if [ -f "$AXE" ]; then
  PORT=$(python3 -c 'import socket;s=socket.socket();s.bind(("127.0.0.1",0));print(s.getsockname()[1]);s.close()')
  python3 -m http.server "$PORT" --bind 127.0.0.1 --directory dist >/dev/null 2>&1 &
  SERVER=$!
  trap 'kill $SERVER 2>/dev/null' EXIT
  for _ in $(seq 1 50); do curl -sf "http://127.0.0.1:$PORT/explorer/" >/dev/null && break; sleep 0.1; done
  AXE="$AXE" BASE_URL="http://127.0.0.1:$PORT" node scripts/a11y-audit.cjs >/tmp/gaia-a11y.log 2>&1 || { grep -v '^ok' /tmp/gaia-a11y.log | tail -20; fail "a11y-audit.cjs"; }
  kill $SERVER 2>/dev/null
else
  tail -5 /tmp/gaia-axe-install.log 2>/dev/null
  echo "CHECK_WARN: accessibility audit skipped (could not install axe-core 4.14.1 into $DEPS/axe)"
fi
echo "CHECK_OK"
