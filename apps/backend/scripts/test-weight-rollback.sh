#!/usr/bin/env bash
# Rolling back 20270113100000_health_weight_deleted forgets which weights people deleted, so
# - it refuses while a live day has the mark;
# - it runs when none has, and when the loss is accepted; the saved weights stay.
# After it, the migration's row is gone from the migration history, so the next deployment runs it again.
# Called by scripts/test.sh with the database container's name. Every run is one rolled-back transaction.
set -euo pipefail

db_container="$1"
target="20270113100000"
cd "$(dirname "$0")/.."

# shellcheck source=lib/docker-timeout.sh
source scripts/lib/docker-timeout.sh

# One day with a weight, one whose weight was deleted, and one deleted row.
setup_sql="
insert into auth.users (id, email) values ('ffffffff-0000-4000-8000-00000000f0b0', 'weight-rollback@example.test');
insert into public.health_daily (user_id, day, weight_kg, weight_deleted, deleted) values
  ('ffffffff-0000-4000-8000-00000000f0b0', '2026-12-20', 71.4, null, false),
  ('ffffffff-0000-4000-8000-00000000f0b0', '2026-12-22', null, true, false),
  ('ffffffff-0000-4000-8000-00000000f0b0', '2026-12-23', null, null, true);
insert into supabase_migrations.schema_migrations (version) values ('${target}') on conflict (version) do nothing;"

check_sql="
do \$\$
begin
  if exists (select 1 from supabase_migrations.schema_migrations where version = '${target}') then
    raise exception 'weight rollback: ${target} is still in the migration history';
  end if;
  if not exists (select 1 from public.health_daily
                 where user_id = 'ffffffff-0000-4000-8000-00000000f0b0' and day = '2026-12-20' and weight_kg = 71.4) then
    raise exception 'weight rollback: a saved weight is gone';
  end if;
end
\$\$;"

# Rolls back to before the target in a transaction that is undone. $1: SQL before it, $2: SQL after it.
# This database may have sleep times, answers to the alcohol questions (20270117100000), readings with a stored
# day (20270115100000) and readings from the health app (20270118100000) too; their own scripts check those refusals.
roll_back() {
  {
    echo "begin;"
    # 20270201100000 refuses while a number of drinks is marked as from a log; this transaction is rolled back.
    echo "set local tothe100.accept_log_mark_loss = 'yes';"
    # 20270202100000 refuses while there is time with people.
    echo "set local tothe100.accept_people_time_loss = 'yes';"
    echo "set local tothe100.accept_sleep_time_loss = 'yes';"
    echo "set local tothe100.accept_alcohol_answer_loss = 'yes';"
    echo "set local tothe100.accept_health_reading_loss = 'yes';"
    echo "set local tothe100.accept_reading_day_loss = 'yes';"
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

# The message is checked too: a run that stopped for another reason proves nothing.
if refusal="$(roll_back "" "" 2>&1)"; then
  echo "FAIL weight rollback: it forgot deleted weights without being told to"
  exit 1
fi
if ! grep -q "health_daily has weights that people deleted, and this rollback would forget that" <<<"$refusal"; then
  echo "FAIL weight rollback: it stopped for another reason than the deleted weights"
  echo "$refusal"
  exit 1
fi

roll_back "delete from public.health_daily where weight_deleted;" "$check_sql"
roll_back "set local tothe100.accept_weight_mark_loss = 'yes';" "$check_sql"

echo "ok   weight rollback (refused while there are deleted weights; runs without any, or when the loss is accepted; saved weights stay; its row leaves the migration history)"
