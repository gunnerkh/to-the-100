#!/usr/bin/env bash
# RF-278: rolling back 20270130100000_date_and_row_limits, which changes sync_push where it stands.
# - before the rollback a day in 2999 and a row above the limit are refused; after it both are stored;
# - sync_push keeps its owner, and loses exactly what the migration added;
# - its row leaves the migration history;
# - the migration stops while a stored day is outside the limits, and runs again once that row is deleted. sync_push is then
#   the same as before the rollback.
# Called by scripts/test.sh with the database container's name. The run is one rolled-back transaction.
set -euo pipefail

db_container="$1"
target="20270130100000"
cd "$(dirname "$0")/.."

# shellcheck source=lib/docker-timeout.sh
source scripts/lib/docker-timeout.sh

user="ffffffff-0000-4000-8000-00000000f278"
setup_sql="
insert into auth.users (id, email) values ('${user}', 'limits-rollback@example.test');
insert into public.user_settings (user_id, consent_market) values ('${user}', 'eu');
insert into public.consents (user_id, purpose, consent_version, language, granted, decided_at)
  values ('${user}', 'health_processing', '1.0-eu', 'en', true, now() - interval '1 day');
insert into supabase_migrations.schema_migrations (version) values ('${target}') on conflict (version) do nothing;
create function pg_temp.push(p_n integer, p_day date) returns text language plpgsql as \$\$
declare v_result jsonb;
begin
  perform set_config('request.jwt.claims', '{\"sub\":\"${user}\",\"role\":\"authenticated\"}', true);
  perform set_config('role', 'authenticated', true);
  v_result := public.sync_push('checkins', jsonb_build_array(jsonb_build_object('op', 'insert', 'record', jsonb_build_object(
    'id', '27800000-0000-4000-8000-00000000000' || p_n, 'day', p_day, 'mood', 3))), 0,
    (public.server_restore_conflict(null) ->> 'current')::uuid);
  perform set_config('role', 'none', true);
  return coalesce(v_result -> 'rejected' -> 0 ->> 'reason', 'stored');
end;
\$\$;
create function pg_temp.sync_push_text() returns text language sql as \$\$
  select pg_get_functiondef('public.sync_push(text, jsonb, integer, uuid)'::regprocedure);
\$\$;
create temporary table saved_text on commit drop as select pg_temp.sync_push_text() as value;
create function pg_temp.expect(p_what text, p_got text, p_wanted text) returns void language plpgsql as \$\$
begin
  if p_got is distinct from p_wanted then
    raise exception 'limits rollback: %: got %, not %', p_what, p_got, p_wanted;
  end if;
end;
\$\$;"
# The limit is 1 before the rollback, so the second row is one too many.
low_limit_sql="create or replace function private.max_rows_per_table() returns integer language sql stable set search_path = '' as 'select 1';"

{
  echo "begin;"
  # 20270201100000 refuses while a number of drinks is marked as from a log; this transaction is rolled back.
  echo "set local tothe100.accept_log_mark_loss = 'yes';"
  # 20270202100000 refuses while there is time with people.
  echo "set local tothe100.accept_people_time_loss = 'yes';"
  echo "$setup_sql"
  echo "$low_limit_sql"
  echo "select pg_temp.expect('the first row before it', pg_temp.push(1, '2026-12-01'), 'stored');
    select pg_temp.expect('a row above the limit before it', pg_temp.push(2, '2026-12-02'), 'invalid');
    select pg_temp.expect('a far day before it', pg_temp.push(1, '2999-01-01'), 'invalid');"
  for down in $(ls supabase/rollbacks/*.down.sql | sort -r); do
    [[ "$(basename "$down")" < "$target" ]] && break
    cat "$down"
  done
  echo "select pg_temp.expect('the migration history', (select count(*) from supabase_migrations.schema_migrations where version = '${target}')::text, '0');
    select pg_temp.expect('the owner after it', (select pg_get_userbyid(proowner)::text from pg_proc where oid = 'public.sync_push(text, jsonb, integer, uuid)'::regprocedure), 'sync_writer');
    select pg_temp.expect('what is left in sync_push', (pg_temp.sync_push_text() ~ 'v_is_full|max_rows_per_table|too many rows')::text, 'false');
    select pg_temp.expect('a row above the limit after it', pg_temp.push(2, '2026-12-02'), 'stored');
    select pg_temp.expect('a far day after it', pg_temp.push(3, '2999-01-01'), 'stored');"
  # The migration with that row there. A block catches the error, so the transaction goes on.
  echo "do \$stops\$
    begin
      alter table public.checkins add constraint checkins_day_range_check
        check (deleted or (day >= date '1969-01-01' and day <= current_date + 400));
      raise exception 'limits rollback: the date limit was added over a day in 2999';
    exception when check_violation then null;
    end;
    \$stops\$;
    update public.checkins set deleted = true where user_id = '${user}' and day = '2999-01-01';"
  for up in $(ls supabase/migrations/*.sql | sort); do
    [[ "$(basename "$up")" < "$target" ]] || cat "$up"
  done
  echo "select pg_temp.expect('sync_push when it runs again', (pg_temp.sync_push_text() = (select value from saved_text))::text, 'true');
    select pg_temp.expect('the row limit when it runs again', private.max_rows_per_table()::text, '50000');
    select pg_temp.expect('a far day when it runs again', pg_temp.push(4, '2999-01-02'), 'invalid');"
  echo "rollback;"
} | docker_psql "$db_container" -o /dev/null

echo "ok   limits rollback (without it far days and more rows are stored, sync_push keeps its owner; the migration waits for a person when a day is outside, then runs again)"
