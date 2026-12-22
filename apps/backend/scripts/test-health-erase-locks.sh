#!/usr/bin/env bash
# RF-129: the health erase in two real database sessions (pgTAP runs in one, so it cannot show these):
#   1. the same request twice at the same time: it runs once, and both calls get its epoch;
#   2. two different requests at the same time: both run, one after the other, with an epoch each.
# Called by scripts/test.sh with the running database container's name. It commits one test user and removes it on exit,
# so the local database is left as it was.
set -euo pipefail

db_container="$1"
user_id="ffffffff-0000-4000-8000-000000001290"

# shellcheck source=lib/docker-timeout.sh
source "$(dirname "$0")/lib/docker-timeout.sh"

psql_local() {
  docker_psql "$db_container" "$@"
}

out_dir="$(mktemp -d)"
cleanup() {
  psql_local -c "delete from auth.users where id = '${user_id}';" >/dev/null 2>&1 || true
}
trap 'cleanup; rm -rf "$out_dir"' EXIT
cleanup

# To stderr: erase_both runs in $(...), which would swallow it.
fail() {
  echo "FAIL health erase locks: $1" >&2
  cat "$out_dir"/* >&2 2>/dev/null || true
  exit 1
}

psql_local -c "insert into auth.users (id, email) values ('${user_id}', 'erase-locks@example.test');" >/dev/null

# Sends one request and keeps its transaction open for a second, so the other session has to wait for it.
erase() {
  psql_local -At <<<"begin;
    select set_config('request.jwt.claims', '{\"sub\":\"${user_id}\",\"role\":\"authenticated\"}', true);
    set local role authenticated;
    select 'epoch ' || public.erase_my_health_data('$1');
    select pg_sleep(1);
    commit;"
}

# Runs two requests at once and prints both epochs, sorted.
erase_both() {
  local pid_1 pid_2
  erase "$1" >"$out_dir/first" 2>&1 & pid_1=$!
  erase "$2" >"$out_dir/second" 2>&1 & pid_2=$!
  wait "$pid_1" || fail "an erase failed"
  wait "$pid_2" || fail "an erase failed"
  cat "$out_dir/first" "$out_dir/second" | sed -n 's/^epoch //p' | sort | paste -sd ' ' -
}

state() {
  psql_local -At -c "
    select (select epoch from private.health_epochs where user_id = '${user_id}')
      || ' ' || (select count(*) from private.health_erase_requests where user_id = '${user_id}')"
}

request_1="ffffffff-0000-4000-8000-000000001291"
request_2="ffffffff-0000-4000-8000-000000001292"
request_3="ffffffff-0000-4000-8000-000000001293"
request_4="ffffffff-0000-4000-8000-000000001294"

epochs="$(erase_both "$request_1" "$request_1")"
[ "$epochs" = "1 1" ] || fail "the same request twice: epochs '${epochs}', expected '1 1'"
[ "$(state)" = "1 1" ] || fail "the same request twice: '$(state)' (epoch, requests), expected '1 1'"

epochs="$(erase_both "$request_2" "$request_3")"
[ "$epochs" = "2 3" ] || fail "two requests: epochs '${epochs}', expected '2 3'"
[ "$(state)" = "3 3" ] || fail "two requests: '$(state)' (epoch, requests), expected '3 3'"

# 1 again, now that the user has an epoch row: only the lock on it makes the second call wait.
epochs="$(erase_both "$request_4" "$request_4")"
[ "$epochs" = "4 4" ] || fail "the same request twice, later: epochs '${epochs}', expected '4 4'"
[ "$(state)" = "4 4" ] || fail "the same request twice, later: '$(state)' (epoch, requests), expected '4 4'"

echo "ok   health erase locks (the same request twice at once runs once; two requests at once each run)"
