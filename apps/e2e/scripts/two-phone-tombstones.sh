#!/usr/bin/env bash
# Two-phone tombstone run, server half, on the local Supabase stack (docs/qa/tombstone-two-phone-test-plan.md TS1-TS8;
# architecture 5.3.5 "Malik"). Runs apps/e2e/local-stack/two-phone-tombstones.sql inside the local database container.
# The SQL is one transaction that always rolls back: a random throwaway user, nothing left behind.
#
#   pnpm --filter @tothe100/e2e tombstones:local
#
# Needs a running local stack with Gunduz's step 1 migration applied (`supabase db reset` or `supabase start` from
# apps/backend picks up the migrations). This script never starts or stops the stack and never resets the database.
# Before step 1 lands the run is expected to FAIL (tombstones keep their content; the null pushes are refused): that is
# the finding the plan records, not a broken script.
#
# Skips with exit 0 when Docker or the stack is missing; with REQUIRE_DATABASE=1 a skip is a failure (as the backend
# scripts). Exit 1 when any assertion fails or psql stops.
set -euo pipefail

here="$(cd "$(dirname "$0")/.." && pwd)"
backend="${here}/../backend"
sql_file="${here}/local-stack/two-phone-tombstones.sql"
prefix="@tothe100/e2e two-phone tombstones"

skip() {
  if [ "${REQUIRE_DATABASE:-0}" = "1" ]; then
    echo "${prefix}: FAILED: required (REQUIRE_DATABASE=1) but $1"
    exit 1
  fi
  echo "${prefix}: SKIPPED: $1"
  exit 0
}

command -v docker >/dev/null 2>&1 || skip "Docker not installed"
docker info >/dev/null 2>&1 || skip "Docker is not running (start it, then 'supabase start' in apps/backend)"

project_id="$(sed -n 's/^project_id = "\(.*\)"/\1/p' "${backend}/supabase/config.toml")"
[ -n "$project_id" ] || { echo "${prefix}: FAILED: no project_id in apps/backend/supabase/config.toml"; exit 1; }
db_container="supabase_db_${project_id}"
[ "$(docker inspect -f '{{.State.Running}}' "$db_container" 2>/dev/null || true)" = "true" ] \
  || skip "the local database (${db_container}) is not running: 'supabase start' (or 'supabase db start') in apps/backend"

output="$(mktemp)"
trap 'rm -f "$output"' EXIT
status=0
docker exec -i "$db_container" psql -U postgres -d postgres -v ON_ERROR_STOP=1 -X -q -t -A <"$sql_file" >"$output" 2>&1 || status=$?
cat "$output"

failed="$(grep -c '^not ok' "$output" || true)"
passed="$(grep -c '^ok' "$output" || true)"
if [ "$status" != "0" ]; then
  echo "${prefix}: FAILED: psql stopped (exit ${status}) after ${passed} passing checks; see the error above"
  exit 1
fi
if [ "$failed" != "0" ] || grep -q '^# Looks like' "$output"; then
  echo "${prefix}: FAILED: ${failed} of $((passed + failed)) checks failed (expected until step 1 of 5.3.5 is applied)"
  exit 1
fi
echo "${prefix}: PASSED: ${passed} checks (server and phone B's pulls hold empty tombstones; export leaves them out)"
