#!/usr/bin/env bash
# RF-225: two phones of one person send a decision dated in the future at the same time (pgTAP runs in one session, so it
# can't show this). The second one waits for the first, and gets a later time. Without the wait neither sees the other's
# row, and both can get the same millisecond.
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

psql_local -c "insert into auth.users (id, email) values ('${user_id}', 'consent-locks@example.test');" >/dev/null

# Sends one decision dated 3 days ahead, waits $3 seconds, and prints the time just before it commits.
decide() { # id, granted, seconds
  psql_local -At <<<"begin;
    select set_config('request.jwt.claims', '{\"sub\":\"${user_id}\",\"role\":\"authenticated\"}', true);
    set local role authenticated;
    select 'accepted ' || jsonb_array_length(public.sync_push('consents', jsonb_build_array(jsonb_build_object('op', 'insert', 'record',
      jsonb_build_object('id', '$1', 'purpose', 'product_improvement', 'item', null, 'consent_version', '1.0-en', 'language', 'en',
        'granted', $2, 'decided_at', now() + interval '3 days', 'deleted', false, 'device_id', 'phone')))) -> 'accepted');
    select pg_sleep($3);
    select 'end ' || clock_timestamp();
    commit;"
}

decide "ffffffff-0000-4000-8000-000000002251" true 1.5 >"$out_dir/first" 2>&1 & first=$!
for _ in $(seq 100); do
  [ "$(psql_local -At -c "select count(*) from pg_stat_activity where query like '%pg_sleep(1.5)%' and pid <> pg_backend_pid()")" = "0" ] || break
  sleep 0.05
done
decide "ffffffff-0000-4000-8000-000000002252" false 0 >"$out_dir/second" 2>&1 || fail "the second decision failed"
wait "$first" || fail "the first decision failed"
grep -q '^accepted 1$' "$out_dir/first" && grep -q '^accepted 1$' "$out_dir/second" || fail "a decision was not accepted"

first_end="$(sed -n 's/^end //p' "$out_dir/first")"
later="$(psql_local -At -c "
  select c.decided_at >= date_trunc('milliseconds', '${first_end}'::timestamptz)
  from public.consents c where c.id = 'ffffffff-0000-4000-8000-000000002252'")"
[ "$later" = "t" ] || fail "the second decision did not wait for the first (its time is before the first one's commit)"

echo "ok   consent time locks (two corrected decisions at once: the second waits and is later)"
