#!/usr/bin/env bash
# RF-210 part S: rolling back 20270108200000_checkin_sleep_times destroys the sleep times people confirmed, so
# - it refuses while a check-in has any;
# - it runs when none has;
# - it runs when the loss is accepted, and then reaches every phone that has sleep times: their check-ins get a new
#   updated_at, so the next pull returns them without the times and the phone knows that its copy is the only one.
# After it, the migration's row is gone from the migration history, so the next deployment runs it again.
# Called by scripts/test.sh with the database container's name. Every run is one rolled-back transaction.
set -euo pipefail

db_container="$1"
target="20270108200000"
cd "$(dirname "$0")/.."

# shellcheck source=lib/docker-timeout.sh
source scripts/lib/docker-timeout.sh

# One check-in with times, one without, both downloaded long ago.
setup_sql="
insert into auth.users (id, email) values ('ffffffff-0000-4000-8000-00000000f0a0', 'sleep-rollback@example.test');
alter table public.checkins disable trigger set_updated_at;
insert into public.checkins (user_id, day, mood, sleep_start, sleep_end, updated_at) values
  ('ffffffff-0000-4000-8000-00000000f0a0', '2026-12-25', 3, null, null, now() - interval '20 days'),
  ('ffffffff-0000-4000-8000-00000000f0a0', '2026-12-26', 4, '2026-12-25T22:00:00Z', '2026-12-26T06:00:00Z', now() - interval '20 days');
alter table public.checkins enable trigger set_updated_at;
insert into supabase_migrations.schema_migrations (version) values ('${target}') on conflict (version) do nothing;"

history_sql="
do \$\$
begin
  if exists (select 1 from supabase_migrations.schema_migrations where version = '${target}') then
    raise exception 'sleep rollback: ${target} is still in the migration history';
  end if;
end
\$\$;"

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

# Rolls back to before the target in a transaction that is undone. $1: SQL before it, $2: SQL after it.
roll_back() {
  {
    echo "begin;"
    # 20270201100000 refuses while a number of drinks is marked as from a log; this transaction is rolled back.
    echo "set local tothe100.accept_log_mark_loss = 'yes';"
    # 20270202100000 refuses while there is time with people.
    echo "set local tothe100.accept_people_time_loss = 'yes';"
    # On the way: 20270113100000 refuses while there are deleted weights, 20270115100000 while a reading has a stored day,
    # 20270117100000 while there are alcohol answers, 20270118100000 while there are readings from the health app.
    echo "set local tothe100.accept_weight_mark_loss = 'yes';"
    echo "set local tothe100.accept_reading_day_loss = 'yes';"
    echo "set local tothe100.accept_alcohol_answer_loss = 'yes';"
    echo "set local tothe100.accept_health_reading_loss = 'yes';"
    echo "$setup_sql"
    echo "$1"
    for down in $(ls supabase/rollbacks/*.down.sql | sort -r); do
      [[ "$(basename "$down")" < "$target" ]] && break
      cat "$down"
    done
    echo "$2"
    for up in $(ls supabase/migrations/*.sql | sort); do
      [[ "$(basename "$up")" < "$target" ]] || cat "$up"
    done
    echo "rollback;"
  } | docker_psql "$db_container" -o /dev/null
}

# The ending that a refused run never reaches must not be what stops it, so the message is checked too.
if refusal="$(roll_back "" "" 2>&1)"; then
  echo "FAIL sleep rollback: it destroyed confirmed sleep times without being told to"
  exit 1
fi
if ! grep -q "checkins has confirmed sleep times, and this rollback would destroy them" <<<"$refusal"; then
  echo "FAIL sleep rollback: it stopped for another reason than the sleep times"
  echo "$refusal"
  exit 1
fi

roll_back "update public.checkins set sleep_start = null, sleep_end = null where sleep_end is not null;" "$history_sql"
roll_back "set local tothe100.accept_sleep_time_loss = 'yes';" "$history_sql $check_sql"

echo "ok   sleep rollback (refused while there are sleep times; runs without any, or when the loss is accepted, and phones then download those check-ins again; its row leaves the migration history)"
