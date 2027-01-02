#!/usr/bin/env bash
# Step 3c: rolling back 20270202100000_people_time drops the "time with people" table, so
# - it refuses while there is a live row, and runs when there is none (a deleted row has no content) or when the loss is accepted;
# - activities stay, also one without MET, minutes and source; its row leaves the migration history, and nothing is left in the
#   registry, the sync modes or sync_push;
# - the migration runs again after it.
# Called by scripts/test.sh with the database container's name. Every run is one rolled-back transaction.
set -euo pipefail

db_container="$1"
target="20270202100000"
cd "$(dirname "$0")/.."

# shellcheck source=lib/docker-timeout.sh
source scripts/lib/docker-timeout.sh

user="ffffffff-0000-4000-8000-0000000003c0"
# The local database may have rows of its own, so these runs start without any.
setup_sql="
insert into auth.users (id, email) values ('${user}', 'people-rollback@example.test');
delete from public.people_time;
insert into public.people_time (user_id, day, kind, deleted) values
  ('${user}', '2026-12-20', 'family', false), ('${user}', null, null, true);
insert into public.activities (user_id, day, activity_type) values ('${user}', '2026-12-20', 'walk');
insert into supabase_migrations.schema_migrations (version) values ('${target}') on conflict (version) do nothing;"

check_sql="
do \$\$
begin
  if exists (select 1 from supabase_migrations.schema_migrations where version = '${target}') then
    raise exception 'people rollback: ${target} is still in the migration history';
  end if;
  if to_regclass('public.people_time') is not null or public.sync_table_mode('people_time') is not null
    or exists (select 1 from private.user_data_tables where table_name = 'people_time')
    or pg_get_functiondef('public.sync_push(text, jsonb, integer, uuid)'::regprocedure) like '%only_deletes_logs%' then
    raise exception 'people rollback: something of it is left';
  end if;
  if (select count(*) from public.activities where user_id = '${user}' and activity_type = 'walk' and minutes is null) <> 1 then
    raise exception 'people rollback: the activity is gone or changed';
  end if;
end
\$\$;"

# $1: SQL before the rollback.
roll_back() {
  {
    echo "begin;"
    echo "$setup_sql"
    echo "$1"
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
}

# The message is checked too: a run that stopped for another reason proves nothing.
if refusal="$(roll_back "" 2>&1)"; then
  echo "FAIL people rollback: it deleted time with people without being told to"
  exit 1
fi
if ! grep -q "people_time has rows, and this rollback would delete them" <<<"$refusal"; then
  echo "FAIL people rollback: it stopped for another reason than the rows"
  echo "$refusal"
  exit 1
fi

roll_back "delete from public.people_time where not deleted;"
roll_back "set local tothe100.accept_people_time_loss = 'yes';"

echo "ok   people rollback (refused while there is time with people; runs with only deleted rows, or when the loss is accepted; activities stay; its row leaves the migration history)"
