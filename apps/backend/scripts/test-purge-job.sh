#!/usr/bin/env bash
# Runs the purge procedure for real (it commits after each batch, so pgTAP's one transaction
# cannot call it): two expired tombstones, one young tombstone, one live row and one old AI read
# attempt; two buddy links that ended long ago, one that ended lately and one active one (F10, G4); a 14-month-old
# product event (RF-18); batch size 1, so the batch loop runs more than once. Called by scripts/test.sh with the
# database container's name. It commits a test user and deletes it again (cascade) on exit.
set -euo pipefail

db_container="$1"
user_id="ffffffff-0000-4000-8000-00000000d0d0"

# shellcheck source=lib/docker-timeout.sh
source "$(dirname "$0")/lib/docker-timeout.sh"

psql_local() {
  docker_psql "$db_container" "$@"
}

cleanup() {
  psql_local -c "delete from auth.users where id = '${user_id}' or email like 'purge-buddy-%@example.test'" >/dev/null 2>&1 || true
}
trap cleanup EXIT
cleanup

psql_local -c "
  insert into auth.users (id, email) values ('${user_id}', 'purge@example.test');
  alter table public.checkins disable trigger set_updated_at;
  insert into public.checkins (user_id, day, deleted, updated_at) values
    ('${user_id}', '2026-09-01', true, now() - interval '40 days'),
    ('${user_id}', '2026-09-02', true, now() - interval '31 days'),
    ('${user_id}', '2026-09-03', true, now() - interval '2 days'),
    ('${user_id}', '2026-09-04', false, now() - interval '90 days');
  alter table public.checkins enable trigger set_updated_at;
  insert into private.ai_log_attempts (user_id, local_day, kind, plan, counts, status, created_at)
  values ('${user_id}', '2026-09-01', 'meal_photo', 'free', true, 'succeeded', now() - interval '40 days');
  insert into auth.users (id, email)
  select ('ffffffff-0000-4000-8000-00000000d0e' || n)::uuid, 'purge-buddy-' || n || '@example.test' from generate_series(1, 4) as n;
  alter table public.buddies disable trigger set_updated_at;
  insert into public.buddies (user_id, buddy_user_id, status, updated_at)
  select '${user_id}', ('ffffffff-0000-4000-8000-00000000d0e' || l.n)::uuid, l.status, now() - l.age
  from (values (1, 'ended', interval '40 days'), (2, 'ended', interval '31 days'), (3, 'ended', interval '2 days'),
               (4, 'active', interval '90 days')) as l (n, status, age);
  alter table public.buddies enable trigger set_updated_at;
  alter table public.events disable trigger set_updated_at;
  insert into public.events (user_id, name, occurred_at, updated_at)
  values ('${user_id}', 'sync_change_parked', now() - interval '14 months', now() - interval '14 months');
  alter table public.events enable trigger set_updated_at;" >/dev/null

psql_local -c "call private.purge_expired_rows(1)" >/dev/null

left="$(psql_local -At -c "
  select string_agg(day::text || ':' || deleted::text, ',' order by day) from public.checkins where user_id = '${user_id}'")"
attempts="$(psql_local -At -c "select count(*) from private.ai_log_attempts where user_id = '${user_id}'")"

links="$(psql_local -At -c "
  select string_agg(right(buddy_user_id::text, 1) || ':' || status, ',' order by buddy_user_id) from public.buddies
  where user_id = '${user_id}'")"
events="$(psql_local -At -c "select count(*) from public.events where user_id = '${user_id}'")"

if [ "$left" = "2026-09-03:true,2026-09-04:false" ] && [ "$attempts" = "0" ] \
  && [ "$links" = "3:ended,4:active" ] && [ "$events" = "0" ]; then
  echo "ok   purge job (expired tombstones, AI read attempts, old events and ended buddy links deleted in batches; young and live rows kept)"
else
  echo "FAIL purge job: check-ins left '${left}', attempts ${attempts}, buddy links '${links}', events ${events}" \
    "(expected '2026-09-03:true,2026-09-04:false', 0, '3:ended,4:active', 0)"
  exit 1
fi
