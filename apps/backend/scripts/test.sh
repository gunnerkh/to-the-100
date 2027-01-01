#!/usr/bin/env bash
# Runs the database tests against the local Supabase stack, after a naming check that needs no database:
#   0. scripts/check-naming.sh (RF-69): unique pgTAP prefixes, migration names and versions, a rollback per
#      migration, and new migrations sorting after the latest on main. Runs even when the database tests skip
#      Then what the restore rehearsal refuses to touch (scripts/test-server-restore-refusals.sh), also without a database
#   1. pgTAP tests in supabase/tests (RLS isolation, buddy sharing, export and deletion, guards),
#      plus two-session checks of the AI log quota, the buddy locks, the health erase and corrected consent times
#   2. rollback check: every down script, in reverse order, removes everything its migration
#      created, and the migrations apply cleanly again afterwards (inside one rolled-back
#      transaction, so the local database is left as it was)
#
# When the Supabase CLI or the local stack is not available (for example in the "Typecheck and
# test" CI job, which has no database), it prints why and exits 0, so `pnpm test` at the root stays
# green. It never skips silently. With REQUIRE_DATABASE=1 (the "Database tests" CI job) a skip is a
# failure instead.
set -euo pipefail

cd "$(dirname "$0")/.."
# shellcheck source=lib/docker-timeout.sh
source scripts/lib/docker-timeout.sh

# No database needed, so they run before any skip below.
bash scripts/check-naming.sh
bash scripts/test-server-restore-refusals.sh

skip() {
  if [ "${REQUIRE_DATABASE:-0}" = "1" ]; then
    echo "@tothe100/backend: FAILED: database tests required (REQUIRE_DATABASE=1) but $1"
    exit 1
  fi
  echo "@tothe100/backend: SKIPPED database tests: $1"
  echo "@tothe100/backend: to run them: cd apps/backend && supabase start && supabase db reset && pnpm test"
  exit 0
}

command -v supabase >/dev/null 2>&1 || skip "Supabase CLI not installed"
command -v docker >/dev/null 2>&1 || skip "Docker not installed"

project_id="$(sed -n 's/^project_id = "\(.*\)"/\1/p' supabase/config.toml)"
db_container="supabase_db_${project_id}"

# A hung Docker would block here forever: limit the call and fail clearly (not a skip: Docker is installed
# but broken, so the tests could not prove anything).
inspect_status=0
running="$(run_with_timeout "$docker_timeout_seconds" docker inspect -f '{{.State.Running}}' "$db_container" 2>/dev/null)" \
  || inspect_status=$?
if is_timeout_status "$inspect_status"; then
  docker_unresponsive_message "docker inspect ${db_container}" "$docker_timeout_seconds"
  exit 1
fi
[ "$running" = "true" ] || skip "local Supabase for '${project_id}' is not running"

psql_local() {
  docker_psql "$db_container" "$@"
}

# The database must have exactly the migrations in this folder, or the tests prove nothing.
expected="$(ls supabase/migrations | sed -n 's/^\([0-9]\{14\}\)_.*\.sql$/\1/p' | sort)"
applied_status=0
applied="$(psql_local -At -c 'select version from supabase_migrations.schema_migrations order by 1' 2>/dev/null)" \
  || applied_status=$?
if [ "$applied_status" = "124" ]; then
  docker_unresponsive_message "docker exec ${db_container} psql" "$docker_psql_timeout_seconds"
  exit 1
fi
if [ "$expected" != "$applied" ]; then
  echo "@tothe100/backend: local database migrations differ from supabase/migrations."
  echo "@tothe100/backend: run 'supabase db reset' in apps/backend, then test again."
  exit 1
fi

# pgTAP runs through psql inside the database container, so no extra image (pg_prove) is needed.
# A file fails if psql errors, if any assertion is "not ok", or if the plan is not met.
echo "@tothe100/backend: running pgTAP tests"
failed=0
for test_file in supabase/tests/*.test.sql; do
  status=0
  output="$(psql_local -At < "$test_file" 2>&1)" || status=$?
  if [ "$status" = "124" ]; then
    echo "FAIL $(basename "$test_file"): timed out"
    docker_unresponsive_message "docker exec ${db_container} psql" "$docker_psql_timeout_seconds"
    exit 1
  fi
  if echo "$output" | grep -qE '^not ok|ERROR|# Looks like'; then
    echo "FAIL $(basename "$test_file")"
    echo "$output" | grep -E '^not ok|^#|ERROR' | sed 's/^/    /'
    failed=1
  else
    echo "ok   $(basename "$test_file") ($(echo "$output" | grep -c '^ok') assertions)"
  fi
done
[ "$failed" = "0" ] || exit 1

# Needs two real sessions, so it runs outside pgTAP (see the script).
bash scripts/test-ai-quota-concurrency.sh "$db_container"
bash scripts/test-buddy-locks.sh "$db_container"
bash scripts/test-health-erase-locks.sh "$db_container"
bash scripts/test-consent-time-locks.sh "$db_container"
# The purge procedure commits per batch, so it is called outside pgTAP too.
bash scripts/test-purge-job.sh "$db_container"
# The pre-launch checks are plain SQL files run by psql, not migrations, so they are tested here.
bash scripts/test-launch-consents-check.sh "$db_container"
bash scripts/test-launch-sign-in-check.sh "$db_container"

echo "@tothe100/backend: checking rollback scripts"
# With real buddy links and decisions; the check below runs on whatever rows the database has.
bash scripts/test-buddy-rollback.sh "$db_container"
bash scripts/test-sleep-rollback.sh "$db_container"
bash scripts/test-weight-rollback.sh "$db_container"
bash scripts/test-reading-day-rollback.sh "$db_container"
bash scripts/test-alcohol-rollback.sh "$db_container"
bash scripts/test-health-readings-rollback.sh "$db_container"
bash scripts/test-several-phones-rollback.sh "$db_container"
bash scripts/test-cursor-rollback.sh "$db_container"
bash scripts/test-limits-rollback.sh "$db_container"
bash scripts/test-wrong-date-rollback.sh "$db_container"
check_empty_sql="
do \$\$
declare leftovers text;
begin
  select string_agg(n.nspname || '.' || c.relname, ', ' order by c.relname) into leftovers
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind in ('r', 'v', 'm');
  if leftovers is not null then
    raise exception 'rollback left objects behind: %', leftovers;
  end if;
  if exists (select 1 from pg_namespace where nspname = 'private') then
    raise exception 'rollback left the private schema behind';
  end if;
  -- RF-70: every function in public, not a hand-kept list (which missed three deletion functions). Functions that
  -- belong to an extension are left out, as in test 01. Sorted, so the message is the same on every run.
  select string_agg(p.oid::regprocedure::text, ', ' order by p.oid::regprocedure::text) into leftovers
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and not exists (select 1 from pg_depend d
                    where d.classid = 'pg_proc'::regclass and d.objid = p.oid and d.deptype = 'e');
  if leftovers is not null then
    raise exception 'rollback left functions behind: %', leftovers;
  end if;
end
\$\$;"

{
  echo "begin;"
  # This database may have sleep times, deleted weights, readings (typed or from the health app) and alcohol answers;
  # nothing here is kept (the scripts above check the refusals).
  echo "set local tothe100.accept_sleep_time_loss = 'yes';"
  echo "set local tothe100.accept_weight_mark_loss = 'yes';"
  echo "set local tothe100.accept_reading_day_loss = 'yes';"
  echo "set local tothe100.accept_alcohol_answer_loss = 'yes';"
  echo "set local tothe100.accept_health_reading_loss = 'yes';"
  for down in $(ls supabase/rollbacks/*.down.sql | sort -r); do
    echo "\\echo rollback $(basename "$down")"
    cat "$down"
  done
  echo "$check_empty_sql"
  for up in $(ls supabase/migrations/*.sql | sort); do
    echo "\\echo re-apply $(basename "$up")"
    cat "$up"
  done
  echo "rollback;"
} | psql_local -o /dev/null

echo "@tothe100/backend: rollback scripts OK"
