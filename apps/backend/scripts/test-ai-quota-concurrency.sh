#!/usr/bin/env bash
# Two reserves at the free limit, at the same time, in two real database sessions: exactly one
# may get the last slot. pgTAP runs in one session, so it cannot show this; this script can.
# Called by scripts/test.sh with the running database container's name. It commits a test user
# and deletes it again (cascade) on exit, so the local database is left as it was.
set -euo pipefail

db_container="$1"
user_id="ffffffff-0000-4000-8000-00000000c0c0"

# shellcheck source=lib/docker-timeout.sh
source "$(dirname "$0")/lib/docker-timeout.sh"

psql_local() {
  docker_psql "$db_container" "$@"
}

cleanup() {
  psql_local -c "delete from auth.users where id = '${user_id}'" >/dev/null 2>&1 || true
}
trap cleanup EXIT
cleanup

# A free user with 2 of 3 reads used today.
psql_local -c "
  insert into auth.users (id, email) values ('${user_id}', 'concurrency@example.test');
  insert into private.ai_log_attempts (user_id, local_day, kind, plan, counts, status)
  select '${user_id}', private.ai_local_day('Europe/Berlin', now()), 'meal_photo', 'free', true, 'succeeded'
  from generate_series(1, 2);" >/dev/null

# Each session reserves, then keeps its transaction open for a second, so the two overlap.
reserve_sql="
  begin;
  set local role service_role;
  select public.ai_log_reserve('${user_id}', 'meal_photo', 'Europe/Berlin') ->> 'allowed';
  select pg_sleep(1);
  commit;"

out_dir="$(mktemp -d)"
psql_local -At <<<"$reserve_sql" >"$out_dir/a" 2>&1 &
pid_a=$!
psql_local -At <<<"$reserve_sql" >"$out_dir/b" 2>&1 &
pid_b=$!
wait "$pid_a" "$pid_b"

answers="$(cat "$out_dir/a" "$out_dir/b" | grep -E '^(true|false)$' | sort | tr '\n' ' ')"
stored="$(psql_local -At -c "select count(*) from private.ai_log_attempts where user_id = '${user_id}'")"
rm -rf "$out_dir"

if [ "$answers" = "false true " ] && [ "$stored" = "3" ]; then
  echo "ok   ai_log_reserve concurrency (two reserves at 2 of 3: one allowed, one refused, 3 stored)"
else
  echo "FAIL ai_log_reserve concurrency: answers '${answers}', attempts stored ${stored} (expected 'false true', 3)"
  exit 1
fi
