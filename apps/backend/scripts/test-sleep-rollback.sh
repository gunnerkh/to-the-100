#!/usr/bin/env bash
# RF-210 part S: rolling back 20270107100000_checkin_sleep_times must reach every phone that has sleep times. Their
# check-ins get a new updated_at, so the next pull returns them without the times and the phone knows that its copy is the
# only one. Called by scripts/test.sh with the database container's name. Everything runs in one rolled-back transaction.
set -euo pipefail

db_container="$1"
target="20270107100000"
cd "$(dirname "$0")/.."

# shellcheck source=lib/docker-timeout.sh
source scripts/lib/docker-timeout.sh

check_sql="
do \$\$
declare
  v_days text;
begin
  select string_agg(day::text, ',' order by day) into v_days from public.checkins
  where user_id = 'ffffffff-0000-4000-8000-00000000f0a0' and updated_at > now() - interval '1 hour';
  if v_days is distinct from '2026-12-26' then
    raise exception 'sleep rollback: phones download the check-ins of % again, not only 2026-12-26', coalesce(v_days, 'no day');
  end if;
end
\$\$;"

# One check-in with times, one without, both downloaded long ago.
{
  echo "begin;"
  cat <<'SQL'
insert into auth.users (id, email) values ('ffffffff-0000-4000-8000-00000000f0a0', 'sleep-rollback@example.test');
alter table public.checkins disable trigger set_updated_at;
insert into public.checkins (user_id, day, mood, sleep_start, sleep_end, updated_at) values
  ('ffffffff-0000-4000-8000-00000000f0a0', '2026-12-25', 3, null, null, now() - interval '20 days'),
  ('ffffffff-0000-4000-8000-00000000f0a0', '2026-12-26', 4, '2026-12-25T22:00:00Z', '2026-12-26T06:00:00Z', now() - interval '20 days');
alter table public.checkins enable trigger set_updated_at;
SQL
  for down in $(ls supabase/rollbacks/*.down.sql | sort -r); do
    [[ "$(basename "$down")" < "$target" ]] && break
    cat "$down"
  done
  echo "$check_sql"
  for up in $(ls supabase/migrations/*.sql | sort); do
    [[ "$(basename "$up")" < "$target" ]] || cat "$up"
  done
  echo "rollback;"
} | docker_psql "$db_container" -o /dev/null

echo "ok   sleep rollback (phones with sleep times download those check-ins again)"
