#!/usr/bin/env bash
# RF-238: rolling back 20270115100000_health_numbers_date_set_on destroys the days on which readings got their date, so
# - it refuses while a reading has one;
# - it runs when none has, or when the loss is accepted: the readings stay, and the tombstone content list is as before.
# After it, the migration's row is gone from the migration history, so the next deployment runs it again.
# Called by scripts/test.sh with the database container's name. Every run is one rolled-back transaction.
set -euo pipefail

db_container="$1"
target="20270115100000"
cd "$(dirname "$0")/.."

# shellcheck source=lib/docker-timeout.sh
source scripts/lib/docker-timeout.sh

setup_sql="
insert into auth.users (id, email) values ('ffffffff-0000-4000-8000-00000000f238', 'reading-day-rollback@example.test');
insert into public.health_numbers (user_id, number_type, value, value_secondary, unit, measured_on, in_target_range, source, date_set_on) values
  ('ffffffff-0000-4000-8000-00000000f238', 'blood_pressure', 128, 82, 'mmHg', '2026-12-07', 'yes', 'manual', '2026-12-06');
insert into supabase_migrations.schema_migrations (version) values ('${target}') on conflict (version) do nothing;"

check_sql="
do \$\$
begin
  if exists (select 1 from supabase_migrations.schema_migrations where version = '${target}') then
    raise exception 'reading day rollback: ${target} is still in the migration history';
  end if;
  if private.tombstone_content_columns('health_numbers') ? 'date_set_on'
     or not private.tombstone_content_columns('health_numbers') ? 'saved_at' then
    raise exception 'reading day rollback: the tombstone content list of health_numbers is not as before';
  end if;
  if (select count(*) from public.health_numbers
      where user_id = 'ffffffff-0000-4000-8000-00000000f238' and value = 128 and measured_on = '2026-12-07') <> 1 then
    raise exception 'reading day rollback: the reading is gone or changed';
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
    # On the way: 20270117100000 refuses while there are alcohol answers, 20270118100000 while there are readings from
    # the health app.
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
  echo "FAIL reading day rollback: it destroyed stored days without being told to"
  exit 1
fi
if ! grep -q "health_numbers has days on which readings got their date, and this rollback would destroy them" <<<"$refusal"; then
  echo "FAIL reading day rollback: it stopped for another reason than the stored days"
  echo "$refusal"
  exit 1
fi

roll_back "update public.health_numbers set date_set_on = null where date_set_on is not null;" "$check_sql"
roll_back "set local tothe100.accept_reading_day_loss = 'yes';" "$check_sql"

echo "ok   reading day rollback (refused while a reading has a day; runs without any, or when the loss is accepted, and keeps the readings; its row leaves the migration history)"
