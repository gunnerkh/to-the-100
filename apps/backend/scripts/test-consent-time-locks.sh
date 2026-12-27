#!/usr/bin/env bash
# RF-225: two phones of one person send decisions at the same time (pgTAP runs in one session, so it can't show these):
#   1. both dated in the future: the second waits for the first, and gets a later time. Without the wait neither sees the
#      other's row, and both can get the same millisecond;
#   2. a health "no" with a past time and then a decision dated ahead, against a health "no" dated ahead: a health "no" also
#      takes the buddy lock, and both must take the two locks in the same order, or Postgres stops one of them.
# Called by scripts/test.sh with the running database container's name. It commits one test user and removes it on exit,
# so the local database is left as it was.
set -euo pipefail

db_container="$1"
user_id="ffffffff-0000-4000-8000-000000002250"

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

fail() {
  echo "FAIL consent time locks: $1" >&2
  cat "$out_dir"/* >&2 2>/dev/null || true
  exit 1
}

psql_local -c "insert into auth.users (id, email) values ('${user_id}', 'consent-locks@example.test');
  insert into public.user_settings (user_id, consent_market) values ('${user_id}', 'eu');" >/dev/null

# SQL that sends one decision.
push() { # last two digits of the id, purpose, version, granted, days from now
  echo "select 'accepted ' || jsonb_array_length(public.sync_push('consents', jsonb_build_array(jsonb_build_object('op', 'insert',
    'record', jsonb_build_object('id', 'ffffffff-0000-4000-8000-0000000022$1', 'purpose', '$2', 'item', null, 'consent_version', '$3',
      'language', 'en', 'granted', $4, 'decided_at', now() + interval '$5 days', 'deleted', false, 'device_id', 'phone')))) -> 'accepted');"
}

# Runs the SQL as one phone's transaction, and prints the time just before it commits.
phone() {
  psql_local -At <<<"begin;
    select set_config('request.jwt.claims', '{\"sub\":\"${user_id}\",\"role\":\"authenticated\"}', true);
    set local role authenticated;
    $1
    select 'end ' || clock_timestamp();
    commit;"
}

# Starts the first phone in the background, runs the second while the first one sleeps, and waits for both.
both() { # first phone's SQL (with one pg_sleep(1.5)), second phone's SQL, accepted by the first, accepted by the second
  local first overlap=0
  phone "$1" >"$out_dir/first" 2>&1 & first=$!
  for _ in $(seq 100); do
    overlap="$(psql_local -At -c "select count(*) from pg_stat_activity where query like '%pg_sleep(1.5)%' and pid <> pg_backend_pid()")"
    [ "$overlap" = "0" ] || break
    sleep 0.05
  done
  [ "$overlap" != "0" ] || fail "the first phone was never seen waiting, so the two did not overlap"
  phone "$2" >"$out_dir/second" 2>&1 || fail "the second phone's push failed"
  wait "$first" || fail "the first phone's push failed"
  [ "$(grep -c '^accepted 1$' "$out_dir/first")" = "$3" ] && [ "$(grep -c '^accepted 1$' "$out_dir/second")" = "$4" ] \
    || fail "a decision was not accepted"
}

both "$(push 51 product_improvement 1.0-en true 3) select pg_sleep(1.5);" "$(push 52 product_improvement 1.0-en false 3)" 1 1
first_end="$(sed -n 's/^end //p' "$out_dir/first")"
later="$(psql_local -At -c "
  select c.decided_at >= date_trunc('milliseconds', '${first_end}'::timestamptz)
  from public.consents c where c.id = 'ffffffff-0000-4000-8000-000000002252'")"
[ "$later" = "t" ] || fail "the second decision did not wait for the first (its time is before the first one's commit)"

both "$(push 53 health_processing 1.0-eu false -1) select pg_sleep(1.5); $(push 54 product_improvement 1.0-en true 3)" \
  "$(push 55 health_processing 1.0-eu false 3)" 2 1

echo "ok   consent time locks (two phones at once: the second decision waits and is later; a health \"no\" on both never blocks)"
