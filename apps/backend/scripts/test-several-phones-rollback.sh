#!/usr/bin/env bash
# RF-267: rolling back 20270119100000_several_phones, with a sync before and after it, and what the migration does with rows
# that are there already:
# - after the rollback a push works, whatever it still names, and the last phone's groups and drinks replace the stored ones;
# - when the migration runs again, a live food day starts as "yes", a deleted one as "no", a number of drinks gets the row's
#   phone, and no row gets a new updated_at, so no phone downloads it again;
# - its row leaves the migration history, and nothing is left in the tombstone content list or the export.
# Called by scripts/test.sh with the database container's name. The run is one rolled-back transaction.
set -euo pipefail

db_container="$1"
target="20270119100000"
cd "$(dirname "$0")/.."

# shellcheck source=lib/docker-timeout.sh
source scripts/lib/docker-timeout.sh

user="ffffffff-0000-4000-8000-00000000f267"
setup_sql="
insert into auth.users (id, email) values ('${user}', 'several-phones-rollback@example.test');
insert into public.user_settings (user_id, consent_market) values ('${user}', 'eu');
insert into public.consents (user_id, purpose, consent_version, language, granted, decided_at)
  values ('${user}', 'health_processing', '1.0-eu', 'en', true, now() - interval '1 day');
insert into supabase_migrations.schema_migrations (version) values ('${target}') on conflict (version) do nothing;
create function pg_temp.push(p_table text, p_record jsonb) returns void language plpgsql as \$\$
declare v_result jsonb;
begin
  perform set_config('request.jwt.claims', '{\"sub\":\"${user}\",\"role\":\"authenticated\"}', true);
  perform set_config('role', 'authenticated', true);
  v_result := public.sync_push(p_table, jsonb_build_array(jsonb_build_object('op', 'insert', 'record', p_record)), 0,
    (public.server_restore_conflict(null) ->> 'current')::uuid);
  perform set_config('role', 'none', true);
  if v_result -> 'rejected' <> '[]'::jsonb then
    raise exception 'several phones rollback: a push was refused: %', v_result -> 'rejected';
  end if;
end;
\$\$;
create function pg_temp.expect(p_what text, p_got text, p_wanted text) returns void language plpgsql as \$\$
begin
  if p_got is distinct from p_wanted then
    raise exception 'several phones rollback: %: got %, not %', p_what, p_got, p_wanted;
  end if;
end;
\$\$;"

# $1: the phone. Both phones send the same two days; B's have an id of their own. A's third day is deleted.
food() { echo "select pg_temp.push('food_days', '{\"id\": \"26700000-0000-4000-8000-0000000000$1\", \"day\": \"$2\", \"device_id\": \"phone-$3\",
  \"good_groups\": [\"$4\"], \"limit_groups\": [], \"source\": \"tap\", \"several_phones\": false, \"deleted\": $5}');"; }
drinks() { echo "select pg_temp.push('checkins', '{\"id\": \"26700000-0000-4000-8000-0000000000$1\", \"day\": \"2026-12-20\",
  \"device_id\": \"phone-$2\", \"drinks\": $3, \"drinks_seen\": -1, \"deleted\": false}');"; }

{
  echo "begin;"
  # 20270201100000 refuses while a number of drinks is marked as from a log; this transaction is rolled back.
  echo "set local tothe100.accept_log_mark_loss = 'yes';"
  # 20270202100000 refuses while there is time with people.
  echo "set local tothe100.accept_people_time_loss = 'yes';"
  echo "$setup_sql"
  food a1 2026-12-20 a fruit false
  food b1 2026-12-20 b vegetables false
  food a2 2026-12-21 a fruit true
  drinks c1 a 3
  drinks c2 b 0
  echo "select pg_temp.expect('before it', (select several_phones || ' ' || good_groups::text from public.food_days
      where user_id = '${user}' and day = '2026-12-20'), 'true {fruit,vegetables}');
    select pg_temp.expect('the drinks before it', (select drinks || ' ' || drinks_by from public.checkins where user_id = '${user}'), '3 phone-a');"
  for down in $(ls supabase/rollbacks/*.down.sql | sort -r); do
    [[ "$(basename "$down")" < "$target" ]] && break
    cat "$down"
  done
  echo "select pg_temp.expect('the migration history', (select count(*) from supabase_migrations.schema_migrations where version = '${target}')::text, '0');
    select pg_temp.expect('the tombstone content list', (private.tombstone_content_columns('food_days') ? 'several_phones'
      or private.tombstone_content_columns('checkins') ?| array['drinks_seen', 'drinks_by'])::text, 'false');
    select pg_temp.expect('the export', (pg_get_functiondef('public.export_user_data(uuid)'::regprocedure) like '%drinks%')::text, 'false');
    select pg_temp.expect('the joined groups', (select good_groups::text from public.food_days where user_id = '${user}' and day = '2026-12-20'),
      '{fruit,vegetables}');"
  food b1 2026-12-20 b nutsSeeds false
  drinks c2 b 0
  echo "select pg_temp.expect('a push after it', (select good_groups::text from public.food_days where user_id = '${user}' and day = '2026-12-20'),
      '{nutsSeeds}');
    select pg_temp.expect('the drinks after it', (select drinks::text from public.checkins where user_id = '${user}'), '0');
    alter table public.food_days disable trigger user;
    alter table public.checkins disable trigger user;
    update public.food_days set updated_at = now() - interval '20 days' where user_id = '${user}';
    update public.checkins set updated_at = now() - interval '20 days' where user_id = '${user}';
    alter table public.food_days enable trigger user;
    alter table public.checkins enable trigger user;"
  for up in $(ls supabase/migrations/*.sql | sort); do
    [[ "$(basename "$up")" < "$target" ]] || cat "$up"
  done
  echo "select pg_temp.expect('days from before the migration', (select string_agg(several_phones::text, ' ' order by day) from public.food_days
      where user_id = '${user}'), 'true false');
    select pg_temp.expect('drinks from before the migration', (select drinks || ' ' || drinks_by from public.checkins where user_id = '${user}'), '0 phone-b');
    select pg_temp.expect('rows with a new updated_at', ((select count(*) from public.food_days where user_id = '${user}' and updated_at > now() - interval '19 days')
      + (select count(*) from public.checkins where user_id = '${user}' and updated_at > now() - interval '19 days'))::text, '0');"
  echo "rollback;"
} | docker_psql "$db_container" -o /dev/null

echo "ok   several phones rollback (a sync works before and after it; run again, stored days start as marked and no phone downloads them again; its row leaves the migration history)"
