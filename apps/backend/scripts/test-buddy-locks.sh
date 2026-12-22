#!/usr/bin/env bash
# F10: the buddy locks, in two real database sessions (pgTAP runs in one, so it cannot show these):
#   1. both people leave at the same time: no deadlock, and both rows end;
#   2. a health "no" from two phones at the same time: one "no" row per item, not two;
#   3. a health "no" that waited for the lock is dated after the wait, so it is newer than what it waited for.
# Called by scripts/test.sh with the running database container's name. It commits two test users and a trigger that
# slows only their links down, and removes both on exit, so the local database is left as it was.
set -euo pipefail

db_container="$1"
user_a="ffffffff-0000-4000-8000-00000000f0a0"
user_b="ffffffff-0000-4000-8000-00000000f0b0"
link_ab="ffffffff-0000-4000-8000-00000000f0ab"
link_ba="ffffffff-0000-4000-8000-00000000f0ba"

# shellcheck source=lib/docker-timeout.sh
source "$(dirname "$0")/lib/docker-timeout.sh"

psql_local() {
  docker_psql "$db_container" "$@"
}

out_dir="$(mktemp -d)"
cleanup() {
  psql_local -c "
    drop trigger if exists aa_test_slow_link on public.buddies;
    drop function if exists private.test_slow_link();
    delete from auth.users where id in ('${user_a}', '${user_b}');" >/dev/null 2>&1 || true
}
trap 'cleanup; rm -rf "$out_dir"' EXIT
cleanup

fail() {
  echo "FAIL buddy locks: $1"
  cat "$out_dir"/* 2>/dev/null || true
  exit 1
}

# Named to fire before end_opposite_buddy_link: each session holds its first row for a second before it goes for the
# other one. Without the lock on both people this always deadlocks.
psql_local -c "
  insert into auth.users (id, email) values ('${user_a}', 'lock-a@example.test'), ('${user_b}', 'lock-b@example.test');
  insert into public.buddies (id, user_id, buddy_user_id) values
    ('${link_ab}', '${user_a}', '${user_b}'), ('${link_ba}', '${user_b}', '${user_a}');
  create function private.test_slow_link() returns trigger language plpgsql as \$\$ begin perform pg_sleep(1); return null; end \$\$;
  create trigger aa_test_slow_link after update on public.buddies for each row
    when (new.status = 'ended' and new.user_id in ('${user_a}', '${user_b}')) execute function private.test_slow_link();" >/dev/null

as_user() {
  echo "select set_config('request.jwt.claims', '{\"sub\":\"$1\",\"role\":\"authenticated\"}', true); set local role authenticated;"
}

# 1. leave_buddy_link takes the other person's row id: B leaves A's row, A leaves B's row.
psql_local -At <<<"begin; $(as_user "$user_b") select public.leave_buddy_link('${link_ab}'); commit;" >"$out_dir/b_leaves" 2>&1 &
pid_b=$!
psql_local -At <<<"begin; $(as_user "$user_a") select public.leave_buddy_link('${link_ba}'); commit;" >"$out_dir/a_leaves" 2>&1 &
pid_a=$!
status_a=0; status_b=0
wait "$pid_a" || status_a=$?
wait "$pid_b" || status_b=$?
[ "$status_a" = "0" ] && [ "$status_b" = "0" ] || fail "two people leaving at once: one of the calls failed"
ended="$(psql_local -At -c "select count(*) from public.buddies where id in ('${link_ab}', '${link_ba}') and status = 'ended'")"
[ "$ended" = "2" ] || fail "two people leaving at once: ${ended} rows ended, expected 2"

# 2. A shares the score; two phones of A push a health "no" at the same time. The first keeps its transaction open.
psql_local -c "
  drop trigger aa_test_slow_link on public.buddies;
  delete from public.buddies where id in ('${link_ab}', '${link_ba}');
  insert into public.buddies (id, user_id, buddy_user_id, share_score) values
    ('${link_ab}', '${user_a}', '${user_b}', true), ('${link_ba}', '${user_b}', '${user_a}', false);
  insert into public.consents (user_id, purpose, item, buddy_link_id, consent_version, granted, decided_at)
  values ('${user_a}', 'buddy_sharing', 'score', '${link_ab}', '1.0-en', true, now() - interval '1 hour');" >/dev/null

health_no() {
  echo "select public.sync_push('consents', '[{\"op\": \"insert\", \"record\": {\"id\": \"$1\", \"purpose\": \"health_processing\",
    \"consent_version\": \"1.0-eu\", \"language\": \"en\", \"granted\": false, \"decided_at\": \"2026-12-01T10:00:00Z\"}}]') -> 'accepted' -> 0 ->> 'id';"
}
no_1="ffffffff-0000-4000-8000-00000000f001"
no_2="ffffffff-0000-4000-8000-00000000f002"
psql_local -At <<<"begin; $(as_user "$user_a") $(health_no "$no_1") select pg_sleep(1); commit;" >"$out_dir/no_1" 2>&1 &
pid_a=$!
psql_local -At <<<"begin; $(as_user "$user_a") $(health_no "$no_2") select pg_sleep(1); commit;" >"$out_dir/no_2" 2>&1 &
pid_b=$!
wait "$pid_a" || fail "a health no was not stored"
wait "$pid_b" || fail "a health no was not stored"
result="$(psql_local -At -c "
  select (select count(*) from public.consents where user_id = '${user_a}' and purpose = 'health_processing' and not granted)
    || ' ' || (select count(*) from public.consents where user_id = '${user_a}' and purpose = 'buddy_sharing' and not granted)
    || ' ' || (select share_score from public.buddies where id = '${link_ab}')")"
[ "$result" = "2 1 false" ] || fail "two health nos at once: '${result}' (health nos, sharing nos, switch), expected '2 1 false'"

# 3. Another session holds A's lock, as a switch change will (PR 3), and commits a "yes" at the end of it.
psql_local -c "update public.buddies set share_score = true where id = '${link_ab}'" >/dev/null
psql_local -At <<<"begin; select private.lock_people('${user_a}'); select pg_sleep(2);
  insert into public.consents (user_id, purpose, item, buddy_link_id, consent_version, granted, decided_at)
  values ('${user_a}', 'buddy_sharing', 'score', '${link_ab}', '1.1-en', true, clock_timestamp()); commit;" >"$out_dir/holder" 2>&1 &
pid_a=$!
# Start only once the lock is held (up to 10 seconds).
held=0
for _ in $(seq 1 50); do
  held="$(psql_local -At -c "select count(*) from pg_locks where locktype = 'advisory' and granted
    and ((classid::bigint << 32) | objid::bigint) = hashtextextended('family:${user_a}', 0)")"
  [ "$held" = "1" ] && break
  sleep 0.2
done
[ "$held" = "1" ] || fail "the holding session never took the lock"
psql_local -At <<<"begin; $(as_user "$user_a") $(health_no "ffffffff-0000-4000-8000-00000000f003") commit;" >"$out_dir/no_3" 2>&1 \
  || fail "a health no that waits for the lock was not stored"
wait "$pid_a" || fail "the holding session failed"
result="$(psql_local -At -c "
  select c.granted || ' ' || c.consent_version || ' ' || (select share_score from public.buddies where id = '${link_ab}')
  from public.consents c where c.user_id = '${user_a}' and c.purpose = 'buddy_sharing'
  order by c.decided_at desc, c.updated_at desc limit 1")"
[ "$result" = "false 1.1-en false" ] || fail "a health no after a wait: '${result}', expected the latest decision 'false 1.1-en false'"

echo "ok   buddy locks (two people leave at once, two health nos at once, and a health no that waits its turn)"
