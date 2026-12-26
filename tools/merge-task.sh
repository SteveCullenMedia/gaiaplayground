#!/usr/bin/env bash
# Merge one finished task branch into the integration branch ($TARGET), from a throwaway clone, and push it.
#   tools/merge-task.sh NNN-slug          (run it in the foreground, never in the background)
# Steps: clone main, fetch task/NNN-slug, check the handoff, merge (docs/LOG.md and docs/costs.csv
# keep both sides via .gitattributes merge=union), mark the brief done, log the merge and a cost row,
# run tools/check.sh, push main with retries. Safe to re-run: an already merged task exits 0.
# Exit codes: 0 merged and pushed (or already merged) · 1 usage, setup or git error · 2 code conflict
#             · 3 gate failed, or the handoff is not `completed` · 4 push failed (nothing lost; run again).
# Nothing is pushed unless the exit code is 0.
# Cost: a cloud worker's cost is not reported back, so the costs row uses the brief's budget_usd,
# marked `est`. Set COST_USD=<real figure> when a better source exists (marked `reported`).
set -uo pipefail
# Gaia: main deploys to production on every push, so tasks merge into an integration branch.
# Only Steve's explicit go-ahead moves the integration branch to main (by hand, not this script).
TARGET="${TARGET:-claude/inspiring-hamilton-riohv2}"
[ "$TARGET" = main ] && { echo "refusing to merge into main: main deploys to production"; exit 1; }

SLUG="${1:-}"
[[ "$SLUG" =~ ^([0-9]{3})-[a-z0-9-]+$ ]] || { echo "usage: tools/merge-task.sh NNN-slug"; exit 1; }
ID="${BASH_REMATCH[1]}"
BRANCH="task/$SLUG"
BRIEF="tasks/$SLUG.md"
HANDOFF="sessions/$ID.md"

HERE="$(cd "$(dirname "$0")/.." && pwd)"
URL="$(git -C "$HERE" remote get-url origin 2>/dev/null)" || { echo "no origin remote"; exit 1; }
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT
g() { git -C "$WORK" "$@"; }

echo "== cloning $TARGET"
git clone -q --filter=blob:none --single-branch -b "$TARGET" "$URL" "$WORK" 2>/dev/null || { echo "clone failed"; exit 1; }
# Union merge for the logs even if this repo's .gitattributes is missing or older.
printf 'docs/LOG.md merge=union\ndocs/costs.csv merge=union\n' >> "$WORK/.git/info/attributes"
# A fresh container may have no git identity.
g config user.name >/dev/null || g config user.name "${GIT_AUTHOR_NAME:-Coordinator}"
g config user.email >/dev/null || g config user.email "${GIT_AUTHOR_EMAIL:-coordinator@localhost}"
g fetch -q origin "refs/heads/$BRANCH:refs/remotes/origin/$BRANCH" || { echo "branch $BRANCH not found on origin"; exit 1; }
[ -f "$WORK/$BRIEF" ] || { echo "$BRIEF is not on $TARGET"; exit 1; }

field() { sed -n "s/^$1:[[:space:]]*//p" "$WORK/$BRIEF" | head -1 | sed 's/ #.*//'; }
TITLE="$(field title)"; MODEL="$(field model)"; EFFORT="$(field effort)"; BUDGET="$(field budget_usd)"

if [ "$(field status)" = "done" ] && g merge-base --is-ancestor "origin/$BRANCH" HEAD; then
  echo "ALREADY_MERGED: task $ID is on $TARGET and marked done; nothing to do"; exit 0
fi

STATUS="$(g show "origin/$BRANCH:$HANDOFF" 2>/dev/null | sed -n 's/^[Ss]tatus:[[:space:]]*\([A-Za-z]*\).*/\1/p' | head -1 | tr 'A-Z' 'a-z')"
if [ "$STATUS" != "completed" ]; then
  echo "GATE_FAIL: $HANDOFF on $BRANCH says '${STATUS:-missing}', not 'completed'. Read the handoff before sending the worker anything."; exit 3
fi

STAMPED='^dist/explorer/(index\.html|sw\.js|research/index\.html)$'
norm() {   # mask what stamp-versions generates: ?v= hashes, cache names, and sw.js's whole <stamp> block
  awk '/^\/\/ <stamp>/{print "// <stamp> STAMP";skip=1;next} skip&&/^\/\/ <\/stamp>/{print;skip=0;next} !skip' |
  sed -E "s/\?v=[0-9a-f]{8}/?v=STAMP/g; s/gx-travel-[0-9a-z]+/gx-travel-STAMP/g"
}
stamp_resolve() {   # conflicts only in stamp-owned files: merge with hashes masked, then re-stamp
  local files="$1" f d; d="$(mktemp -d)"
  grep -qvE "$STAMPED" <<<"$files" && return 1
  [ -f "$WORK/scripts/stamp-versions.mjs" ] || return 1
  for f in $files; do
    g show ":1:$f" | norm > "$d/base"; g show ":2:$f" | norm > "$d/ours"; g show ":3:$f" | norm > "$d/theirs"
    if ! git merge-file -p "$d/ours" "$d/base" "$d/theirs" > "$d/out"; then
      # Both sides only added <script>/<link> tags (each task adds its own): keep both, ours first.
      awk '/^<<<<<<< /{h=1;next} /^>>>>>>> /{h=0;next} /^=======$/&&h{next} h&&!/^[[:space:]]*<(script|link)[[:space:]][^<]*>(<\/script>)?[[:space:]]*$/{bad=1} END{exit bad}' "$d/out" \
        && git merge-file -p --union "$d/ours" "$d/base" "$d/theirs" > "$d/out"
      grep -q '^<<<<<<< ' "$d/out" && { rm -rf "$d"; return 1; }
      echo "== $f: both sides added script/link tags; kept both"
    fi
    cp "$d/out" "$WORK/$f"
    g add "$f"
  done
  rm -rf "$d"
  (cd "$WORK" && node scripts/stamp-versions.mjs >/dev/null) || return 1
  g add -A dist/explorer && g commit -q --no-edit && echo "== stamp-only conflicts resolved by re-stamping: $(tr '\n' ' ' <<<"$files")"
}

conflict_or_error() {   # after a failed merge: exit 2 for a real conflict, 1 for any other git error
  local files; files="$(g diff --name-only --diff-filter=U)"
  if [ -n "$files" ] && stamp_resolve "$files"; then return 0; fi
  g merge --abort 2>/dev/null
  if [ -n "$files" ]; then echo "CONFLICT in:"; sed 's/^/  /' <<<"$files"; exit 2; fi
  echo "git merge failed (not a conflict); see the error above"; exit 1
}

echo "== merging $BRANCH"
g merge -q --no-ff -m "Merge task $ID: $TITLE" "origin/$BRANCH" || conflict_or_error

STAMP="$(date -u '+%Y-%m-%d %H:%M')"
if grep -q '^status:' "$WORK/$BRIEF"; then
  sed -i "0,/^status:.*/s//status: done/" "$WORK/$BRIEF"
else
  sed -i "0,/^---$/s//---\nstatus: done/" "$WORK/$BRIEF"
fi
COST="${COST_USD:-$BUDGET}"; NOTE="est"
[ -n "${COST_USD:-}" ] && NOTE="reported"
mkdir -p "$WORK/docs"
[ -f "$WORK/docs/costs.csv" ] || echo "date_utc,task,attempt,model,effort,minutes,cost_usd,gate,note" > "$WORK/docs/costs.csv"
echo "$STAMP,$ID,,$MODEL,$EFFORT,,$COST,pass,$NOTE" >> "$WORK/docs/costs.csv"
echo "- $STAMP UTC · task $ID $TITLE · $MODEL / $EFFORT · cost \$$COST $NOTE · **merged** · gate pass · handoff \`$HANDOFF\`" >> "$WORK/docs/LOG.md"

gate() {   # full tools/check.sh in the throwaway clone, reusing this clone's node_modules if it has one
  [ -x "$WORK/tools/check.sh" ] || { echo "GATE_FAIL: tools/check.sh is missing or not executable"; exit 3; }
  local link=0 out rc
  if [ -d "$HERE/node_modules" ] && [ -f "$WORK/package.json" ] && [ ! -e "$WORK/node_modules" ]; then
    ln -s "$HERE/node_modules" "$WORK/node_modules"; link=1
  fi
  out="$(cd "$WORK" && tools/check.sh 2>&1)"; rc=$?
  [ "$link" = 1 ] && rm -f "$WORK/node_modules"
  if [ $rc -ne 0 ] || ! grep -q CHECK_OK <<<"$out"; then
    tail -25 <<<"$out"; echo "GATE_FAIL: tools/check.sh did not print CHECK_OK"; exit 3
  fi
}

echo "== gate: tools/check.sh"
gate
# Stage only what this script owns, never files the gate may have generated.
g add -- "$BRIEF" docs/LOG.md docs/costs.csv && g commit -q -m "[coordinator] task $ID merged" || { echo "commit failed"; exit 1; }

echo "== pushing $TARGET"
for TRY in 1 2 3 4; do
  g push -q origin "$TARGET" 2>/dev/null && { echo "MERGED task $ID into $TARGET at $(g rev-parse --short HEAD)"; exit 0; }
  [ "$TRY" = 4 ] && break
  echo "push rejected (try $TRY); merging the newer $TARGET and retrying"
  sleep $((TRY * 4))
  BEFORE="$(g rev-parse HEAD)"
  g fetch -q origin "$TARGET" || continue
  g merge -q --no-edit "origin/$TARGET" || conflict_or_error
  # Re-run the full gate when the newer main brought more than log rows.
  if g diff --name-only "$BEFORE" HEAD | grep -qvE '^(docs/|tasks/|sessions/|PROJECT_STATE\.md$)'; then
    echo "== newer $TARGET changed code; re-running the gate"; gate
  fi
done
echo "PUSH_FAIL: $TARGET was not pushed after 4 tries; nothing was lost, run the script again"; exit 4
