#!/usr/bin/env bash
# Runs the database tests against the local Supabase stack:
#   1. pgTAP tests in supabase/tests (RLS isolation, buddy sharing, export and deletion, guards),
#      plus a two-session concurrency check of the AI log quota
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

# Every migration needs a matching rollback script.
for migration in supabase/migrations/*.sql; do
  name="$(basename "$migration" .sql)"
  if [ ! -f "supabase/rollbacks/${name}.down.sql" ]; then
    echo "@tothe100/backend: missing rollback script supabase/rollbacks/${name}.down.sql"
    exit 1
  fi
done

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
# The purge procedure commits per batch, so it is called outside pgTAP too.
bash scripts/test-purge-job.sh "$db_container"
# The pre-launch check is a plain SQL file run by psql, not a migration, so it is tested here.
bash scripts/test-launch-consents-check.sh "$db_container"

echo "@tothe100/backend: checking rollback scripts"
check_empty_sql="
do \$\$
declare leftovers text;
begin
  select string_agg(n.nspname || '.' || c.relname, ', ') into leftovers
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind in ('r', 'v', 'm');
  if leftovers is not null then
    raise exception 'rollback left objects behind: %', leftovers;
  end if;
  if exists (select 1 from pg_namespace where nspname = 'private') then
    raise exception 'rollback left the private schema behind';
  end if;
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
             where n.nspname = 'public' and p.proname in (
               'has_consent', 'buddy_shared_status', 'export_user_data', 'delete_user_data',
               'sync_table_mode', 'sync_push', 'sync_pull', 'ai_log_reserve', 'ai_log_finish',
               'ai_log_quota', 'set_entitlement', 'sync_settle_window', 'sync_natural_key', 'sync_cursor_max_age',
               'focus_week_max_days', 'consent_markets', 'consent_market', 'consent_major',
               'health_consent_ok', 'health_consent_floors', 'sync_table_needs_health_consent',
               'health_erase_conflict', 'erase_my_health_data', 'health_erase_status', 'health_import_since',
               'account_deletion_start', 'account_deletion_step', 'account_deletions_due', 'account_deletion_receipt_found',
               'export_data_document')) then
    raise exception 'rollback left functions behind';
  end if;
end
\$\$;"

{
  echo "begin;"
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
