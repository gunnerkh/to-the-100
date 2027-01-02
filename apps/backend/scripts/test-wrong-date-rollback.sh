#!/usr/bin/env bash
# RF-286: rolling back 20270131100000_weight_date_was_wrong, with a sync before and after it:
# - the weights stay, and a push that still names date_was_wrong works;
# - when the migration runs again, stored rows have no yes and no new updated_at, and a phone's next yes is stored;
# - its row leaves the migration history, and nothing is left in the tombstone content list.
# Called by scripts/test.sh with the database container's name. The run is one rolled-back transaction.
set -euo pipefail

db_container="$1"
target="20270131100000"
cd "$(dirname "$0")/.."

# shellcheck source=lib/docker-timeout.sh
source scripts/lib/docker-timeout.sh

user="ffffffff-0000-4000-8000-00000000f286"
setup_sql="
insert into auth.users (id, email) values ('${user}', 'wrong-date-rollback@example.test');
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
    raise exception 'wrong date rollback: a push was refused: %', v_result -> 'rejected';
  end if;
end;
\$\$;
create function pg_temp.expect(p_what text, p_got text, p_wanted text) returns void language plpgsql as \$\$
begin
  if p_got is distinct from p_wanted then
    raise exception 'wrong date rollback: %: got %, not %', p_what, p_got, p_wanted;
  end if;
end;
\$\$;"

# The same two weights each time, with the phone's yes: one from the health app, one typed.
push_weights="
select pg_temp.push('health_daily', '{\"id\": \"28600000-0000-4000-8000-0000000000a1\", \"day\": \"2026-12-20\",
  \"weight_kg\": 80, \"date_was_wrong\": true, \"deleted\": false}');
select pg_temp.push('periodic_answers', '{\"id\": \"28600000-0000-4000-8000-0000000000a2\", \"answered_on\": \"2026-12-20\",
  \"answer_type\": \"weight\", \"value\": 80, \"date_was_wrong\": true, \"deleted\": false}');"
# $1: when. $2: the number and the yes that both tables should have.
expect_marks() { echo "
select pg_temp.expect('the weight from the health app $1', (select weight_kg || ' ' || coalesce(date_was_wrong::text, '-')
  from public.health_daily where user_id = '${user}'), '$2');
select pg_temp.expect('the typed weight $1', (select value || ' ' || coalesce(date_was_wrong::text, '-')
  from public.periodic_answers where user_id = '${user}'), '$2');"; }
# $1: when. The weights alone: after the rollback the yes has no column.
expect_weights() { echo "
select pg_temp.expect('the weights $1', (select weight_kg::text from public.health_daily where user_id = '${user}') || ' '
  || (select value::text from public.periodic_answers where user_id = '${user}'), '80.0 80.0');"; }

{
  echo "begin;"
  # 20270201100000 refuses while a number of drinks is marked as from a log; this transaction is rolled back.
  echo "set local tothe100.accept_log_mark_loss = 'yes';"
  # 20270202100000 refuses while there is time with people.
  echo "set local tothe100.accept_people_time_loss = 'yes';"
  echo "$setup_sql"
  echo "$push_weights"
  expect_marks 'before it' '80.0 true'
  for down in $(ls supabase/rollbacks/*.down.sql | sort -r); do
    [[ "$(basename "$down")" < "$target" ]] && break
    cat "$down"
  done
  echo "select pg_temp.expect('the migration history', (select count(*) from supabase_migrations.schema_migrations where version = '${target}')::text, '0');
    select pg_temp.expect('the tombstone content list', (private.tombstone_content_columns('health_daily') ? 'date_was_wrong'
      or private.tombstone_content_columns('periodic_answers') ? 'date_was_wrong')::text, 'false');
    select pg_temp.expect('the rest of that list', (private.tombstone_content_columns('health_daily') ? 'weight_deleted'
      and private.tombstone_content_columns('periodic_answers') ? 'item_answers')::text, 'true');"
  # Before the next push, which would bring back a weight the rollback had lost.
  expect_weights 'after it'
  echo "$push_weights"
  expect_weights 'sent again after it'
  echo "alter table public.health_daily disable trigger user;
    alter table public.periodic_answers disable trigger user;
    update public.health_daily set updated_at = now() - interval '20 days' where user_id = '${user}';
    update public.periodic_answers set updated_at = now() - interval '20 days' where user_id = '${user}';
    alter table public.health_daily enable trigger user;
    alter table public.periodic_answers enable trigger user;"
  for up in $(ls supabase/migrations/*.sql | sort); do
    [[ "$(basename "$up")" < "$target" ]] || cat "$up"
  done
  expect_marks 'when it runs again' '80.0 -'
  echo "select pg_temp.expect('rows with a new updated_at', ((select count(*) from public.health_daily where user_id = '${user}' and updated_at > now() - interval '19 days')
    + (select count(*) from public.periodic_answers where user_id = '${user}' and updated_at > now() - interval '19 days'))::text, '0');"
  echo "$push_weights"
  expect_marks 'sent again' '80.0 true'
  echo "rollback;"
} | docker_psql "$db_container" -o /dev/null

echo "ok   wrong date rollback (the weights stay and a sync works before and after it; run again, no phone downloads them again and a new yes is stored; its row leaves the migration history)"
