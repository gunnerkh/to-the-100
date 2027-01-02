#!/usr/bin/env bash
# Rolling back 20270118100000_health_numbers_from_health loses the readings from the health app and the "deleted here"
# marks, so
# - it refuses while there is a reading from the health app, or a mark;
# - it runs when there is neither, and when the loss is accepted; typed readings stay.
# After it, the migration's row is gone from the migration history, so the next deployment runs it again.
# Called by scripts/test.sh with the database container's name. Every run is one rolled-back transaction.
set -euo pipefail

db_container="$1"
target="20270118100000"
cd "$(dirname "$0")/.."

# shellcheck source=lib/docker-timeout.sh
source scripts/lib/docker-timeout.sh

user="ffffffff-0000-4000-8000-00000000f0b1"
# One typed reading, one from the health app, and one that was deleted here.
setup_sql="
insert into auth.users (id, email) values ('${user}', 'readings-rollback@example.test');
insert into public.health_numbers (user_id, number_type, value, value_secondary, unit, measured_on, in_target_range, source)
  values ('${user}', 'blood_pressure', 128, 82, 'mmHg', '2026-12-20', 'yes', 'manual');
insert into public.health_numbers (user_id, number_type, unit, measured_on, measured_at, source)
  values ('${user}', 'blood_pressure', 'mmHg', '2026-12-21', '2026-12-21T07:30:00Z', 'health');
insert into public.health_numbers (user_id, measured_at, deleted) values ('${user}', '2026-12-22T07:30:00Z', true);
insert into supabase_migrations.schema_migrations (version) values ('${target}') on conflict (version) do nothing;"
drop_readings_sql="delete from public.health_numbers where source = 'health';"
drop_marks_sql="delete from public.health_numbers where deleted and measured_at is not null;"

check_sql="
do \$\$
begin
  if exists (select 1 from supabase_migrations.schema_migrations where version = '${target}') then
    raise exception 'readings rollback: ${target} is still in the migration history';
  end if;
  if (select count(*) from public.health_numbers where user_id = '${user}' and value = 128 and not deleted) <> 1 then
    raise exception 'readings rollback: a typed reading is gone';
  end if;
  if not exists (select 1 from pg_trigger where tgrelid = 'public.health_numbers'::regclass and tgname = 'tombstone_wins'
                 and tgfoid = 'private.keep_tombstone()'::regprocedure and tgenabled = 'O') then
    raise exception 'readings rollback: the shared tombstone_wins trigger is not back';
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

# $1: what the database still has, $2: SQL before the rollback. The message is checked too: a run that stopped for
# another reason proves nothing.
expect_refusal() {
  local refusal
  if refusal="$(roll_back "$2" "" 2>&1)"; then
    echo "FAIL readings rollback: it lost $1 without being told to"
    exit 1
  fi
  if ! grep -q "health_numbers has readings from the health app or deleted-here marks" <<<"$refusal"; then
    echo "FAIL readings rollback: it stopped for another reason than $1"
    echo "$refusal"
    exit 1
  fi
}

expect_refusal "a reading from the health app" "$drop_marks_sql"
expect_refusal "a mark" "$drop_readings_sql"

roll_back "$drop_readings_sql $drop_marks_sql" "$check_sql"
roll_back "set local tothe100.accept_health_reading_loss = 'yes';" "$check_sql"

echo "ok   readings rollback (refused while there is a reading from the health app or a mark; runs without either, or when the loss is accepted; typed readings stay; its row leaves the migration history)"
