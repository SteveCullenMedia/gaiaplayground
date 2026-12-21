#!/usr/bin/env bash
# Review 004: list recent commits that changed a shipped script or stylesheet without bumping its ?v= in the same commit.
cd "$(dirname "$0")/../../.." || exit 1
for c in $(git log --format=%h -25 -- dist); do
 for f in $(git show --name-only --format= "$c" -- 'dist/*.js' 'dist/*.css' 'dist/explorer/*.js' 'dist/explorer/*.css' 'dist/explorer/research/*.js' 'dist/explorer/research/*.css'); do
  b=$(basename "$f"); [ "$b" = sw.js ] && continue
  git show "$c" -- dist/explorer/index.html dist/explorer/research/index.html dist/index.html scripts/workspace-index.html.patch scripts/explorer.py | grep -q "^+.*$b?v=" || echo "$c $f"
 done
done | sort -u
