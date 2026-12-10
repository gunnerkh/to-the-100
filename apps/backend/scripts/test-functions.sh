#!/usr/bin/env bash
# Type-checks, lints and tests the edge functions (supabase/functions) with Deno, using the fake
# AI vendor: no keys, no network calls to any vendor, no database.
#
# When Deno is not installed (a laptop, or the "Typecheck and test" CI job) it prints SKIPPED and
# exits 0, like scripts/test.sh. With REQUIRE_DENO=1 a missing Deno is a failure instead: the
# "Edge function tests" CI job sets it and installs a pinned Deno (RF-97).
# Install Deno: https://docs.deno.com/runtime/getting_started/installation/ (brew install deno).
set -euo pipefail

cd "$(dirname "$0")/../supabase/functions"

if ! command -v deno >/dev/null 2>&1; then
  if [ "${REQUIRE_DENO:-0}" = "1" ]; then
    echo "@tothe100/backend: FAILED: edge function tests required (REQUIRE_DENO=1) but Deno is not installed"
    exit 1
  fi
  echo "@tothe100/backend: SKIPPED edge function tests: Deno not installed (brew install deno)"
  exit 0
fi

echo "@tothe100/backend: checking edge functions with Deno $(deno --version | head -1 | cut -d' ' -f2)"
# Every function folder's entry point, so a new function is checked without editing this list.
deno check --config deno.json --frozen ./*/index.ts
deno lint --config deno.json .
deno test --config deno.json --frozen --no-prompt .
