#!/usr/bin/env bash
# Golden-image and smoke suite (tests/golden). Serves dist/ on a free local port and runs it in Chromium.
#   tools/golden.sh                  compare against tests/golden/baselines, exit 1 on any difference
#   UPDATE_GOLDEN=1 tools/golden.sh  rewrite baselines and print which changed (look at every changed PNG first)
# Failure PNGs (expected, actual, diff) go to /tmp/golden-diff/ (override with GOLDEN_DIFF_DIR).
# Exit 0 pass, 1 failure, 77 skipped because Playwright or Chromium is unavailable.
cd "$(dirname "$0")/.." || exit 1
if ! node -e "const {chromium}=require('playwright');process.exit(require('fs').existsSync(chromium.executablePath())?0:1)" 2>/dev/null; then
  echo "SKIP golden: Playwright with Chromium is not available (cloud sessions have it preinstalled)."
  exit 77
fi
if [ -n "${BASE_URL:-}" ]; then
  exec node tests/golden/golden.cjs "$@"
fi
PORT=$(python3 -c 'import socket;s=socket.socket();s.bind(("127.0.0.1",0));print(s.getsockname()[1]);s.close()')
python3 -m http.server "$PORT" --bind 127.0.0.1 --directory dist >/dev/null 2>&1 &
SERVER=$!
trap 'kill $SERVER 2>/dev/null' EXIT
for _ in $(seq 1 50); do curl -sf "http://127.0.0.1:$PORT/explorer/" >/dev/null && break; sleep 0.1; done
BASE_URL="http://127.0.0.1:$PORT" node tests/golden/golden.cjs "$@"
