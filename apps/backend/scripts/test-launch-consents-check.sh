#!/usr/bin/env bash
# Tests scripts/check-launch-consents.sql against the local database: it passes with only real and dated versions,
# and fails once a major-0 row ("0.1-en") exists. Each run is inside a rolled-back transaction, and the local
# database's own major-0 rows (development builds record them) are removed only inside it. Called by scripts/test.sh
# with the database container's name.
set -euo pipefail

cd "$(dirname "$0")/.."
db_container="$1"
user_id="ffffffff-0000-4000-8000-00000000c0c0"

run_check_with() {
  {
    echo "begin;"
    echo "delete from public.consents where consent_version ~ '^0+\.';"
    echo "insert into auth.users (id, email) values ('${user_id}', 'launch-check@example.test');"
    echo "insert into public.consents (user_id, purpose, consent_version, granted, decided_at) values $1;"
    cat scripts/check-launch-consents.sql
    echo "rollback;"
  } | docker exec -i "$db_container" psql -U postgres -d postgres -v ON_ERROR_STOP=1 -q -X >/dev/null 2>&1
}

real_rows="('${user_id}', 'health_processing', '2026-11-29-eu', true, now()), ('${user_id}', 'ai_logging', '1.0-en', true, now())"
test_row="('${user_id}', 'ai_logging', '0.1-en', true, now())"

if ! run_check_with "$real_rows"; then
  echo "FAIL launch consents check: failed with only 1.0 and dated rows"
  exit 1
fi
if run_check_with "${real_rows}, ${test_row}"; then
  echo "FAIL launch consents check: passed with a 0.1-en row"
  exit 1
fi
echo "ok   launch consents check (passes with 1.0 and dated versions, fails on 0.1-en)"
