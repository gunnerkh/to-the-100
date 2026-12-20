#!/usr/bin/env bash
# Hirao's #447 review: two files in one folder whose names differ only by .ts/.tsx (or .js/.jsx), such as
# `weeklyReview.test.ts` and `weeklyReview.test.tsx`. TypeScript's `include` keeps only one file of each base name
# (.ts before .tsx), so the other one is never type-checked and nothing says so. Jest still runs both, so the
# tests pass while type errors hide in the dropped file.
# Files: tracked or new (not git-ignored) under apps/ and packages/, so node_modules and build output never show.
#   bash scripts/same-basename.sh    fail, listing each pair, when any folder has such a pair
# Runs in `pnpm typecheck` (the root task //#same-basename:check in turbo.json, which every package's typecheck
# depends on). No network, no install, only git and awk.
set -euo pipefail
export LC_ALL=C

repo_root="$(cd "$(dirname "$0")/.." && pwd)"

pairs="$(
  git -C "$repo_root" ls-files --cached --others --exclude-standard -- apps packages \
    | grep -E '\.(ts|tsx|js|jsx)$' \
    | while IFS= read -r file; do
        # A tracked file deleted in the working tree is not a clash.
        [ -e "$repo_root/$file" ] && printf '%s\n' "$file"
      done \
    | awk '
      {
        key = $0
        family = (key ~ /\.tsx?$/) ? "ts" : "js"
        sub(/\.(ts|tsx|js|jsx)$/, "", key)
        key = key " " family
        files[key] = (key in files) ? files[key] "  " $0 : $0
        count[key]++
      }
      END {
        for (key in count) if (count[key] > 1) print files[key]
      }
    ' \
    | sort
)"

if [ -n "$pairs" ]; then
  echo "These files share a base name, so TypeScript type-checks only one of each pair:" >&2
  printf '%s\n' "$pairs" | sed 's/^/  /' >&2
  echo "Rename one file in each pair (for example weeklyReviewFlow.test.tsx)." >&2
  exit 1
fi
echo "same-basename: no .ts/.tsx or .js/.jsx pairs under apps/ or packages/"
