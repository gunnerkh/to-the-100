#!/usr/bin/env bash
# RF-261: rolling back 20270120100000_cursor_deletes_known. Phones keep the cursors it gave them, so the version before it
# must still take a cursor of three parts: refused, those tables would never sync again.
# - before the rollback a pull gives three parts; after it that cursor still works, and the next one has two;
# - after it the position alone decides whether a cursor expired;
# - its row leaves the migration history, and the migration runs again.
# Called by scripts/test.sh with the database container's name. The run is one rolled-back transaction.
set -euo pipefail

db_container="$1"
target="20270120100000"
cd "$(dirname "$0")/.."

# shellcheck source=lib/docker-timeout.sh
source scripts/lib/docker-timeout.sh

user="ffffffff-0000-4000-8000-00000000f261"
setup_sql="
insert into auth.users (id, email) values ('${user}', 'cursor-rollback@example.test');
insert into public.user_settings (user_id, consent_market) values ('${user}', 'eu');
insert into public.consents (user_id, purpose, consent_version, language, granted, decided_at)
  values ('${user}', 'health_processing', '1.0-eu', 'en', true, now() - interval '1 day');
insert into public.checkins (id, user_id, day, mood) values
  ('26100000-0000-4000-8000-000000000001', '${user}', '2026-11-01', 3),
  ('26100000-0000-4000-8000-000000000002', '${user}', '2026-11-02', 3);
alter table public.checkins disable trigger user;
update public.checkins set updated_at = now() - interval '5 days' where user_id = '${user}' and day = '2026-11-01';
update public.checkins set updated_at = now() - interval '2 days' where user_id = '${user}' and day = '2026-11-02';
alter table public.checkins enable trigger user;
insert into supabase_migrations.schema_migrations (version) values ('${target}') on conflict (version) do nothing;
create temporary table saved_cursor (value text) on commit drop;
create function pg_temp.pull(p_cursor text, p_limit integer) returns jsonb language plpgsql as \$\$
declare v_page jsonb;
begin
  perform set_config('request.jwt.claims', '{\"sub\":\"${user}\",\"role\":\"authenticated\"}', true);
  perform set_config('role', 'authenticated', true);
  v_page := public.sync_pull('checkins', p_cursor, p_limit, 0, (public.server_restore_conflict(null) ->> 'current')::uuid);
  perform set_config('role', 'none', true);
  return v_page;
end;
\$\$;
-- The last digit of each row's id, how many parts the next cursor has, and whether this one expired.
create function pg_temp.said(p_page jsonb) returns text language sql as \$\$
  select (select coalesce(string_agg(right(r.value ->> 'id', 1), ''), '') from jsonb_array_elements(p_page -> 'records') as r)
    || ' ' || coalesce(array_length(string_to_array(p_page ->> 'next_cursor', ','), 1), 0) || ' ' || (p_page ->> 'cursor_expired');
\$\$;
create function pg_temp.old_cursor() returns text language sql as \$\$
  select to_char((now() - interval '40 days') at time zone 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS.US\"Z\"')
    || ',26100000-0000-4000-8000-000000000001,' || to_char(now() at time zone 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS.US\"Z\"');
\$\$;
create function pg_temp.expect(p_what text, p_got text, p_wanted text) returns void language plpgsql as \$\$
begin
  if p_got is distinct from p_wanted then
    raise exception 'cursor rollback: %: got %, not %', p_what, p_got, p_wanted;
  end if;
end;
\$\$;"

{
  echo "begin;"
  # 20270201100000 refuses while a number of drinks is marked as from a log; this transaction is rolled back.
  echo "set local tothe100.accept_log_mark_loss = 'yes';"
  # 20270202100000 refuses while there is time with people.
  echo "set local tothe100.accept_people_time_loss = 'yes';"
  echo "$setup_sql"
  echo "insert into saved_cursor select pg_temp.pull(null, 1) ->> 'next_cursor';
    select pg_temp.expect('a cursor before it', (select array_length(string_to_array(value, ','), 1)::text from saved_cursor), '3');
    select pg_temp.expect('an old position before it', pg_temp.said(pg_temp.pull(pg_temp.old_cursor(), 10)), '12 3 false');"
  for down in $(ls supabase/rollbacks/*.down.sql | sort -r); do
    [[ "$(basename "$down")" < "$target" ]] && break
    cat "$down"
  done
  echo "select pg_temp.expect('the migration history', (select count(*) from supabase_migrations.schema_migrations where version = '${target}')::text, '0');
    select pg_temp.expect('the saved cursor after it', (select pg_temp.said(pg_temp.pull(value, 10)) from saved_cursor), '2 2 false');
    select pg_temp.expect('an old position after it', pg_temp.said(pg_temp.pull(pg_temp.old_cursor(), 10)), ' 0 true');"
  for up in $(ls supabase/migrations/*.sql | sort); do
    [[ "$(basename "$up")" < "$target" ]] || cat "$up"
  done
  echo "select pg_temp.expect('the saved cursor when it runs again', (select pg_temp.said(pg_temp.pull(value, 10)) from saved_cursor), '2 3 false');"
  echo "rollback;"
} | docker_psql "$db_container" -o /dev/null

echo "ok   cursor rollback (a phone's three-part cursor still works after it, the position alone decides again; its row leaves the migration history)"
