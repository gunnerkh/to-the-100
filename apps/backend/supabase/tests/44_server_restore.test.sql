-- RF-231 (architecture 5.3.12): after a restore from a backup no newer row is lost and nothing deleted or withdrawn comes
-- back. Part 1 prepares a restored server (private.prepare_restored_server) from a small "old database"; part 2 is what
-- phones then meet in sync_push and sync_pull. One transaction, so now() stands still: rows get their times by hand.
-- Not covered here: loading the old database and scripts/save-restored-stamps.sql (its statement is repeated below):
-- scripts/rehearse-restore.sh does that with real dumps.
begin;
create extension if not exists pgtap with schema extensions;
select plan(152);

-- Helpers ------------------------------------------------------------------------------------------------------------------

create function pg_temp.act_as(p_user text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end;
$$;
create function pg_temp.latest_restore() returns uuid language sql as $$
  select id from private.server_restores order by restored_at desc limit 1;
$$;
-- One push or pull as p_user. By default the phone knows the latest restore.
create function pg_temp.push(p_user text, p_table text, p_changes jsonb, p_epoch integer default 0,
  p_restore uuid default pg_temp.latest_restore()) returns jsonb language plpgsql as $$
declare v_result jsonb;
begin
  perform pg_temp.act_as(p_user);
  v_result := public.sync_push(p_table, p_changes, p_epoch, p_restore);
  perform set_config('role', 'none', true);
  return v_result;
end;
$$;
create function pg_temp.pull(p_user text, p_table text, p_epoch integer default 0,
  p_restore uuid default pg_temp.latest_restore()) returns jsonb language plpgsql as $$
declare v_result jsonb;
begin
  perform pg_temp.act_as(p_user);
  v_result := public.sync_pull(p_table, null, 500, p_epoch, p_restore);
  perform set_config('role', 'none', true);
  return v_result;
end;
$$;
-- A row a phone sends again: the record, with the stamp the server gave it before the restore beside it.
create function pg_temp.again(p_record jsonb, p_stamp timestamptz) returns jsonb language sql as $$
  select jsonb_build_array(jsonb_build_object('op', 'insert', 'record', p_record, 'original_stamp', p_stamp));
$$;
create function pg_temp.fresh(p_record jsonb) returns jsonb language sql as $$
  select jsonb_build_array(jsonb_build_object('op', 'insert', 'record', p_record));
$$;
-- The error of a statement: code, message and detail.
create function pg_temp.refusal(p_sql text) returns jsonb language plpgsql as $$
declare v_code text; v_message text; v_detail text;
begin
  execute p_sql;
  return null;
exception when others then
  get stacked diagnostics v_code = returned_sqlstate, v_message = message_text, v_detail = pg_exception_detail;
  return jsonb_build_object('code', v_code, 'message', v_message, 'detail', v_detail);
end;
$$;
-- Gives a row the server time it would have had.
create function pg_temp.stamp(p_table text, p_id uuid, p_at timestamptz) returns void language plpgsql as $$
begin
  execute format('alter table public.%I disable trigger user', p_table);
  execute format('update public.%I set updated_at = $1 where id = $2', p_table) using p_at, p_id;
  execute format('alter table public.%I enable trigger user', p_table);
end;
$$;
-- Lets a minute pass for a user's check-ins and their saved stamps.
create function pg_temp.minute_later(p_user uuid) returns void language plpgsql as $$
begin
  alter table public.checkins disable trigger user;
  update public.checkins set updated_at = updated_at - interval '1 minute' where user_id = p_user;
  alter table public.checkins enable trigger user;
  update private.restored_row_stamps set stored_at = stored_at - interval '1 minute'
  where user_id = p_user and table_name = 'checkins';
end;
$$;

-- The people:
--   A and D erased the health information after the backup (D never answered the wheelchair question).   B erased long before it, and changed much after it.
--   C deleted the account after the backup.             F signed up later with C's old email address.
--   E is missing from the old database without a reason. G changed the market after the backup.
--   S has two phones and is used in part 2.
--   N signed out or lost the phone after the backup, so no phone sends anything again. The old database has it all.
--   W withdrew the health agreement after the backup and deleted nothing.
insert into auth.users (id, email) values
  ('43000000-0000-4000-8000-00000000000a', 'rf231-a@example.test'),
  ('43000000-0000-4000-8000-00000000000b', 'rf231-b@example.test'),
  ('43000000-0000-4000-8000-00000000000c', 'rf231-c@example.test'),
  ('43000000-0000-4000-8000-00000000000d', 'rf231-d@example.test'),
  ('43000000-0000-4000-8000-00000000000e', 'rf231-e@example.test'),
  ('43000000-0000-4000-8000-000000000001', 'rf231-g@example.test'),
  ('43000000-0000-4000-8000-000000000002', 'rf231-s@example.test'),
  ('43000000-0000-4000-8000-000000000003', 'rf231-n@example.test'),
  ('43000000-0000-4000-8000-000000000004', 'rf231-w@example.test');
select private.set_consent_floor('health_processing', m, 1, '1.0-' || m, 'pgTAP 44: start every market at 1',
  'test 44', 'test 44')
from unnest(public.consent_markets()) as m
where exists (select 1 from private.consent_floors f
              where f.purpose = 'health_processing' and f.market = m and f.required_major <> 1);
insert into public.user_settings (id, user_id, consent_market)
select ('43500000-0000-4000-8000-00000000000' || right(u.id::text, 1))::uuid, u.id, 'eu'
from auth.users u where u.email like 'rf231-%';
insert into public.consents (user_id, purpose, consent_version, language, granted, decided_at)
select u.id, 'health_processing', '1.0-eu', 'en', true, now() - interval '20 days'
from auth.users u where u.email like 'rf231-%';

-- Tables and rights --------------------------------------------------------------------------------------------------------

select is((select count(*)::int from pg_class c where c.oid in ('private.server_restores'::regclass,
  'private.restored_row_stamps'::regclass) and c.relrowsecurity), 2, 'row-level security is on for both new tables');
select ok(not has_table_privilege('authenticated', 'private.server_restores', 'select, insert, update, delete')
  and not has_table_privilege('authenticated', 'private.restored_row_stamps', 'select, insert, update, delete')
  and not has_table_privilege('anon', 'private.server_restores', 'select, insert, update, delete')
  and not has_table_privilege('anon', 'private.restored_row_stamps', 'select, insert, update, delete'),
  'app roles cannot read or write them');
select ok(not has_function_privilege('authenticated', 'private.prepare_restored_server(timestamptz, text[])', 'execute')
  and not has_function_privilege('service_role', 'private.prepare_restored_server(timestamptz, text[])', 'execute'),
  'only the database owner can prepare a restored server');
select results_eq(
  $$ select table_schema::text, include_in_export, erase_with_health from private.user_data_tables
     where table_name = 'restored_row_stamps' $$,
  $$ values ('private'::text, false, false) $$, 'the stamps are registered: not exported; the erase handles them itself');
select is((select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname in ('sync_push', 'sync_pull')), 2, 'one sync_push and one sync_pull');

-- No restore yet -----------------------------------------------------------------------------------------------------------

select is(pg_temp.latest_restore(), null, 'a normal server has no restore');
select is(jsonb_array_length(pg_temp.push('43000000-0000-4000-8000-000000000002', 'checkins', pg_temp.fresh(
  '{"id": "43c00000-0000-4000-8000-000000000001", "day": "2026-10-01", "mood": 3}'), 0, null) -> 'accepted'), 1,
  'a phone that knows no restore pushes');
select ok(pg_temp.pull('43000000-0000-4000-8000-000000000002', 'checkins', 0, null) ? 'records', 'and pulls');
select is(pg_temp.refusal($$ select pg_temp.push('43000000-0000-4000-8000-000000000002', 'checkins', '[]', 0,
  '43ff0000-0000-4000-8000-000000000001') $$) ->> 'code', 'PT410',
  'a phone that knows a restore this server does not is refused: the server was restored and not prepared');

-- The pushes above left their health epoch for this transaction; the setup below is not a push.
select set_config('tothe100.push_health_epoch', '', true);

-- Part 1: preparing a restored server --------------------------------------------------------------------------------------
-- The backup is from 25 hours ago. The operator enters 24 hours ago, an hour too late. So `since` is 48 hours ago.

insert into public.profile (id, user_id, birth_year, height_cm, wheelchair) values
  ('43100000-0000-4000-8000-00000000000a', '43000000-0000-4000-8000-00000000000a', 1960, 165, true),
  ('43100000-0000-4000-8000-00000000000d', '43000000-0000-4000-8000-00000000000d', 1961, 166, null);
insert into public.checkins (id, user_id, day, mood) values
  ('43200000-0000-4000-8000-00000000000a', '43000000-0000-4000-8000-00000000000a', '2026-11-01', 4),
  ('43200000-0000-4000-8000-0000000000b1', '43000000-0000-4000-8000-00000000000b', '2026-11-01', 4),
  ('43200000-0000-4000-8000-0000000000b2', '43000000-0000-4000-8000-00000000000b', '2026-11-02', 4),
  ('43200000-0000-4000-8000-0000000000b3', '43000000-0000-4000-8000-00000000000b', '2026-11-03', 4),
  ('43200000-0000-4000-8000-00000000000c', '43000000-0000-4000-8000-00000000000c', '2026-11-01', 4),
  ('43200000-0000-4000-8000-00000000000e', '43000000-0000-4000-8000-00000000000e', '2026-11-01', 4);
insert into public.events (user_id, name, occurred_at) values
  ('43000000-0000-4000-8000-00000000000a', 'checkin_completed', now() - interval '5 days'),
  ('43000000-0000-4000-8000-00000000000a', 'sync_change_parked', now() - interval '5 days'),
  ('43000000-0000-4000-8000-00000000000b', 'sync_change_parked', now() - interval '5 days');
insert into public.buddies (id, user_id, buddy_user_id, share_score) values
  ('43d00000-0000-4000-8000-0000000000ba', '43000000-0000-4000-8000-00000000000b', '43000000-0000-4000-8000-00000000000a', false),
  ('43d00000-0000-4000-8000-0000000000ab', '43000000-0000-4000-8000-00000000000a', '43000000-0000-4000-8000-00000000000b', false);
insert into private.health_epochs (user_id, epoch, erased_at) values
  ('43000000-0000-4000-8000-00000000000b', 1, now() - interval '10 days');

-- N and W before the backup. n4 already lived through an earlier restore: it has an original stamp.
insert into public.checkins (id, user_id, day, mood, sleep_start, sleep_end) values
  ('43200000-0000-4000-8000-000000000031', '43000000-0000-4000-8000-000000000003', '2026-11-01', 3, null, null),
  ('43200000-0000-4000-8000-000000000032', '43000000-0000-4000-8000-000000000003', '2026-11-02', 3, null, null),
  ('43200000-0000-4000-8000-000000000033', '43000000-0000-4000-8000-000000000003', '2026-11-03', 3, null, null),
  ('43200000-0000-4000-8000-000000000034', '43000000-0000-4000-8000-000000000003', '2026-11-04', 3, null, null),
  ('43200000-0000-4000-8000-000000000035', '43000000-0000-4000-8000-000000000003', '2026-11-05', 3,
   '2026-11-04T22:00:00Z', '2026-11-05T06:00:00Z'),
  ('43200000-0000-4000-8000-000000000038', '43000000-0000-4000-8000-000000000003', '2026-11-08', 3, null, null),
  ('43200000-0000-4000-8000-000000000039', '43000000-0000-4000-8000-000000000003', '2026-11-09', 3, null, null),
  ('43200000-0000-4000-8000-000000000041', '43000000-0000-4000-8000-000000000004', '2026-11-01', 3, null, null);
do $$
declare v_ids uuid[] := array(select c.id from public.checkins c
  where c.user_id in ('43000000-0000-4000-8000-000000000003', '43000000-0000-4000-8000-000000000004'));
begin
  -- The ids first: stamp() can't change a table that is still being read.
  for i in 1 .. cardinality(v_ids) loop
    perform pg_temp.stamp('checkins', v_ids[i], now() - interval '5 days');
  end loop;
end;
$$;
-- Two people were signed in at the time of the backup.
insert into auth.sessions (id, user_id, created_at, updated_at) values
  ('43900000-0000-4000-8000-000000000003', '43000000-0000-4000-8000-000000000003', now() - interval '6 days', now() - interval '6 days'),
  ('43900000-0000-4000-8000-000000000002', '43000000-0000-4000-8000-000000000002', now() - interval '6 days', now() - interval '6 days');
insert into auth.refresh_tokens (token, user_id, session_id, revoked, created_at, updated_at) values
  ('pgtap-44-n', '43000000-0000-4000-8000-000000000003', '43900000-0000-4000-8000-000000000003', false, now() - interval '6 days', now() - interval '6 days'),
  ('pgtap-44-no-session', '43000000-0000-4000-8000-000000000002', null, false, now() - interval '6 days', now() - interval '6 days');

-- Everything is older than `since`, except two of B's check-ins.
select pg_temp.stamp('profile', '43100000-0000-4000-8000-00000000000a', now() - interval '5 days');
select pg_temp.stamp('profile', '43100000-0000-4000-8000-00000000000d', now() - interval '5 days');
select pg_temp.stamp('user_settings', ('43500000-0000-4000-8000-00000000000' || n)::uuid, now() - interval '5 days')
from unnest(array['a', 'b', 'c', 'd', 'e', '1', '2', '3', '4']) as n;
select pg_temp.stamp('checkins', '43c00000-0000-4000-8000-000000000001', now() - interval '5 days');
select pg_temp.stamp('checkins', '43200000-0000-4000-8000-00000000000a', now() - interval '5 days');
select pg_temp.stamp('checkins', '43200000-0000-4000-8000-0000000000b1', now() - interval '5 days');
select pg_temp.stamp('checkins', '43200000-0000-4000-8000-0000000000b2', now() - interval '30 hours');
select pg_temp.stamp('checkins', '43200000-0000-4000-8000-0000000000b3', now() - interval '30 hours');
select pg_temp.stamp('checkins', '43200000-0000-4000-8000-00000000000c', now() - interval '5 days');
select pg_temp.stamp('checkins', '43200000-0000-4000-8000-00000000000e', now() - interval '5 days');

select throws_ok($$ select private.prepare_restored_server(now() - interval '24 hours') $$, '55000', null,
  'without the old database nothing is prepared');

-- What scripts/save-restored-stamps.sql does, before the migrations.
create schema restore_old;
create table restore_old.restore_times as
  select now() - interval '24 hours' as restored_to, null::timestamptz as loaded_at, null::timestamptz as prepared_at;
create table restore_old.saved_row_stamps as
  select 'checkins'::text as table_name, t.id as record_id, t.updated_at from public.checkins t
  where t.updated_at > now() - interval '48 hours';

-- A migration changes two check-ins: b1 is older than `since`, b2 is not. b3 is left alone.
update public.checkins set device_id = 'migration'
where id in ('43200000-0000-4000-8000-0000000000b1', '43200000-0000-4000-8000-0000000000b2');

-- The old database: the backup, and what happened after it.
create table restore_old.users as select * from auth.users;
create table restore_old.identities as select * from auth.identities;
create table restore_old.consents as select * from public.consents;
create table restore_old.user_settings as select * from public.user_settings;
create table restore_old.buddies as select * from public.buddies;
create table restore_old.health_epochs as select * from private.health_epochs;
create table restore_old.health_erase_requests as select * from private.health_erase_requests;
create table restore_old.account_deletions as select * from private.account_deletions;
create table restore_old.account_deletion_receipts as select * from private.account_deletion_receipts;
create table restore_old.consent_floors as select * from private.consent_floors;
create table restore_old.consent_floor_changes as select * from private.consent_floor_changes;

-- The synced tables and the stamps. Of the synced tables only what was stamped after `since`.
do $$
declare v_table text;
begin
  for v_table in select c.relname from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
    and public.sync_table_mode(c.relname::text) = 'edit' and c.relname <> 'user_settings'
  loop
    execute format('create table restore_old.%1$I as select * from public.%1$I where updated_at > now() - interval ''48 hours''
      and device_id is distinct from ''migration''', v_table);
  end loop;
end;
$$;
create table restore_old.restored_row_stamps as select * from private.restored_row_stamps;
-- B's b2 as the old server had it: the migration above ran only here.
insert into restore_old.checkins select * from public.checkins where id = '43200000-0000-4000-8000-0000000000b2';
update restore_old.checkins set device_id = null, updated_at = now() - interval '30 hours'
where id = '43200000-0000-4000-8000-0000000000b2';

-- N after the backup: a new day (n6), an edit (n1), a delete (n2), day 3 deleted and filled in again under another id (n7),
-- a night that was cleared (n5), day 9 deleted and taken by the row of day 8 (n9, n8), and a day with a stamp from an earlier restore (n4). W: an edit, then the "no" further on.
insert into restore_old.checkins (id, user_id, day, mood, sleep_start, sleep_end, sleep_cleared, updated_at, deleted) values
  ('43200000-0000-4000-8000-000000000036', '43000000-0000-4000-8000-000000000003', '2026-11-06', 5, null, null, null, now() - interval '12 hours', false),
  ('43200000-0000-4000-8000-000000000031', '43000000-0000-4000-8000-000000000003', '2026-11-01', 5, null, null, null, now() - interval '12 hours', false),
  ('43200000-0000-4000-8000-000000000032', '43000000-0000-4000-8000-000000000003', '2026-11-02', null, null, null, null, now() - interval '12 hours', true),
  ('43200000-0000-4000-8000-000000000037', '43000000-0000-4000-8000-000000000003', '2026-11-03', 5, null, null, null, now() - interval '11 hours', false),
  ('43200000-0000-4000-8000-000000000033', '43000000-0000-4000-8000-000000000003', '2026-11-03', null, null, null, null, now() - interval '12 hours', true),
  ('43200000-0000-4000-8000-000000000035', '43000000-0000-4000-8000-000000000003', '2026-11-05', 3, null, null, true, now() - interval '12 hours', false),
  ('43200000-0000-4000-8000-000000000038', '43000000-0000-4000-8000-000000000003', '2026-11-09', 5, null, null, null, now() - interval '11 hours', false),
  ('43200000-0000-4000-8000-000000000039', '43000000-0000-4000-8000-000000000003', '2026-11-09', null, null, null, null, now() - interval '12 hours', true),
  ('43200000-0000-4000-8000-000000000034', '43000000-0000-4000-8000-000000000003', '2026-11-04', 5, null, null, null, now() - interval '12 hours', false),
  ('43200000-0000-4000-8000-000000000041', '43000000-0000-4000-8000-000000000004', '2026-11-01', 5, null, null, null, now() - interval '12 hours', false);
insert into restore_old.restored_row_stamps values ('43000000-0000-4000-8000-000000000003', 'checkins',
  '43200000-0000-4000-8000-000000000034', now() - interval '20 days', now() - interval '12 hours');
insert into restore_old.consents
  (id, user_id, purpose, consent_version, language, granted, decided_at, updated_at, deleted) values
  ('43a00000-0000-4000-8000-000000000041', '43000000-0000-4000-8000-000000000004', 'health_processing', '1.0-eu', 'en', false,
   now() - interval '11 hours', now() - interval '11 hours', false);
-- N's days at both ends of what the server takes (RF-278).
insert into restore_old.checkins (id, user_id, day, mood, updated_at, deleted) values
  ('43200000-0000-4000-8000-00000000003a', '43000000-0000-4000-8000-000000000003', '1969-01-01', 5, now() - interval '12 hours', false),
  ('43200000-0000-4000-8000-00000000003b', '43000000-0000-4000-8000-000000000003', current_date + 400, 5, now() - interval '12 hours', false);
-- C's deletion was still running when the old database was saved: a row was left. It must not come back.
insert into restore_old.checkins (id, user_id, day, mood, updated_at, deleted) values
  ('43200000-0000-4000-8000-0000000000c2', '43000000-0000-4000-8000-00000000000c', '2026-11-08', 5, now() - interval '12 hours', false);
insert into restore_old.restored_row_stamps values ('43000000-0000-4000-8000-00000000000c', 'checkins',
  '43200000-0000-4000-8000-0000000000c2', now() - interval '20 days', now() - interval '12 hours');

insert into restore_old.health_epochs values ('43000000-0000-4000-8000-00000000000a', 1, now() - interval '10 hours'),
  ('43000000-0000-4000-8000-00000000000d', 1, now() - interval '10 hours');
insert into restore_old.health_erase_requests (user_id, request_id, epoch, erased_at) values
  ('43000000-0000-4000-8000-00000000000a', '43e00000-0000-4000-8000-00000000000a', 1, now() - interval '10 hours');
insert into restore_old.account_deletions
  (user_id, requested_at, data_deleted_at, revenuecat_deleted_at, apple_required, auth_deleted_at, attempts, updated_at)
values ('43000000-0000-4000-8000-00000000000c', now() - interval '9 hours', now() - interval '9 hours',
  now() - interval '9 hours', false, now() - interval '9 hours', 1, now() - interval '9 hours');
insert into restore_old.account_deletion_receipts values (decode(repeat('43', 32), 'hex'), now() - interval '9 hours');
delete from restore_old.users where id in ('43000000-0000-4000-8000-00000000000c', '43000000-0000-4000-8000-00000000000e');
delete from restore_old.consents where user_id in ('43000000-0000-4000-8000-00000000000c', '43000000-0000-4000-8000-00000000000e');
delete from restore_old.user_settings where user_id in ('43000000-0000-4000-8000-00000000000c', '43000000-0000-4000-8000-00000000000e');
update restore_old.users set email = 'rf231-b-new@example.test' where id = '43000000-0000-4000-8000-00000000000b';
create temporary table new_user on commit drop as
  select * from auth.users where id = '43000000-0000-4000-8000-00000000000c';
update new_user set id = '43000000-0000-4000-8000-00000000000f';
insert into restore_old.users select * from new_user;
-- B: health off, health on, sharing on again, and no to product improvement.
insert into restore_old.consents
  (id, user_id, purpose, item, buddy_link_id, consent_version, language, granted, decided_at, updated_at, deleted) values
  ('43a00000-0000-4000-8000-0000000000b1', '43000000-0000-4000-8000-00000000000b', 'health_processing', null, null,
   '1.0-eu', 'en', false, now() - interval '8 hours', now() - interval '8 hours', false),
  ('43a00000-0000-4000-8000-0000000000b2', '43000000-0000-4000-8000-00000000000b', 'health_processing', null, null,
   '1.0-eu', 'en', true, now() - interval '7 hours', now() - interval '7 hours', false),
  ('43a00000-0000-4000-8000-0000000000b3', '43000000-0000-4000-8000-00000000000b', 'buddy_sharing', 'score',
   '43d00000-0000-4000-8000-0000000000ba', '1.0-en', 'en', true, now() - interval '6 hours', now() - interval '6 hours', false),
  ('43a00000-0000-4000-8000-0000000000b4', '43000000-0000-4000-8000-00000000000b', 'product_improvement', null, null,
   '1.0-en', 'en', false, now() - interval '6 hours', now() - interval '6 hours', false);
update restore_old.buddies set share_score = true, updated_at = now() - interval '6 hours'
where id = '43d00000-0000-4000-8000-0000000000ba';
update restore_old.user_settings set consent_market = 'uk', updated_at = now() - interval '6 hours'
where id = '43500000-0000-4000-8000-000000000001';
update restore_old.consent_floors set required_major = 2 where purpose = 'health_processing' and market = 'ww';
insert into restore_old.consent_floor_changes
  (id, purpose, market, old_required_major, new_required_major, text_version, reason, changed_by, db_role, changed_at)
select max(id) + 5, 'health_processing', 'ww', 1, 2, '2.0-ww', 'pgTAP 44: a floor raised after the backup', 'test 44',
  'postgres', now() - interval '6 hours'
from restore_old.consent_floor_changes;

select throws_ok($$ select private.prepare_restored_server(now() - interval '24 hours') $$, '55000', null,
  'nor while the old database is still being loaded');
update restore_old.restore_times set loaded_at = now();
select throws_ok($$ select private.prepare_restored_server(now() - interval '20 hours') $$, '55000', null,
  'nor with another time than the one the stamps were saved for');
select throws_ok($$ select private.prepare_restored_server(now() + interval '1 hour') $$, '22023', null,
  'nor with a time that has not come');
alter table restore_old.buddies rename to buddies_not_loaded;
select throws_ok($$ select private.prepare_restored_server(now() - interval '24 hours') $$, '55000', null,
  'nor with a table missing');
alter table restore_old.buddies_not_loaded rename to buddies;
alter table restore_old.buddies rename column share_focus to share_other;
select throws_ok($$ select private.prepare_restored_server(now() - interval '24 hours') $$, '55000', null,
  'nor with a column missing');
alter table restore_old.buddies rename column share_other to share_focus;
alter table restore_old.consents rename column decided_at to decided_other;
select throws_like($$ select private.prepare_restored_server(now() - interval '24 hours') $$, '%consents.decided_at%',
  'nor when the decisions miss a column');
alter table restore_old.consents rename column decided_other to decided_at;
alter table restore_old.weekly_answers rename to weekly_answers_not_loaded;
select throws_like($$ select private.prepare_restored_server(now() - interval '24 hours') $$, '%weekly_answers%',
  'nor with a synced table missing, and it says which');
select results_eq($$ select check_name, problems from private.check_restored_server() where check_name like 'not loaded%' $$,
  $$ values ('not loaded from the old database: public.weekly_answers'::text, 1::bigint) $$,
  'the check names it too, instead of stopping at it');

-- A table that can't be read may be left out, but never what holds an erase, a deleted account, a decision or an account.
select is((select string_agg(t || ' ' || (pg_temp.refusal(format(
    'select private.prepare_restored_server(now() - interval ''24 hours'', array[%L, %L])', 'weekly_answers', t)) ->> 'code'), ', ' order by t)
  from unnest(array['users', 'identities', 'account_deletions', 'account_deletion_receipts', 'health_epochs',
    'health_erase_requests', 'consent_floors', 'consent_floor_changes', 'user_settings', 'consents', 'buddies',
    'restored_row_stamps', 'no_such_table']) as t),
  'account_deletion_receipts 22023, account_deletions 22023, buddies 22023, consent_floor_changes 22023, consent_floors 22023, '
  'consents 22023, health_epochs 22023, health_erase_requests 22023, identities 22023, no_such_table 22023, '
  'restored_row_stamps 22023, user_settings 22023, users 22023', 'only the synced answers can be left out');
select is(pg_temp.refusal($$ select private.prepare_restored_server(now() - interval '24 hours', array[null]) $$) ->> 'code',
  '22023', 'an empty name is refused');
create temporary table left_out_try (rows_left bigint, people_left bigint, people_at_most bigint, checkins_copied bigint,
  stamps_copied bigint, left_out text[], problems text) on commit drop;
do $$
declare v_try left_out_try;
begin
  -- weekly_answers can't be read at all; of checkins a part was read, for the count.
  perform private.prepare_restored_server(now() - interval '24 hours', array['checkins', 'weekly_answers']);
  select l.known_rows, l.known_people, l.people_at_most into v_try.rows_left, v_try.people_left, v_try.people_at_most
  from private.left_out_tables() l where l.table_name = 'checkins';
  v_try.checkins_copied := (select count(*) from public.checkins where id = '43200000-0000-4000-8000-000000000036');
  v_try.stamps_copied := (select count(*) from private.restored_row_stamps where record_id = '43200000-0000-4000-8000-000000000034');
  v_try.left_out := (select r.left_out from private.server_restores r);
  v_try.problems := (select string_agg(c.check_name, ',') from private.check_restored_server() c where c.problems > 0);
  if (select l.known_rows from private.left_out_tables() l where l.table_name = 'weekly_answers') is not null then
    v_try.problems := 'a table that was not read must not say how many rows';
  end if;
  raise exception using errcode = 'P4444', message = to_jsonb(v_try)::text;
exception when sqlstate 'P4444' then
  -- Undone, so the real preparation below starts from the same place.
  insert into left_out_try select * from jsonb_populate_record(null::left_out_try, sqlerrm::jsonb);
end;
$$;
select results_eq($$ select checkins_copied, stamps_copied, left_out, problems from left_out_try $$,
  $$ values (0::bigint, 0::bigint, array['checkins', 'weekly_answers'], null::text) $$,
  'a left-out table and its stamps are not copied, the restore remembers it, and the check can still pass');
select results_eq($$ select rows_left, people_left, people_at_most from left_out_try $$,
  $$ select 13::bigint, 3::bigint, (select count(*) from restore_old.users) $$,
  'the report counts the rows and people it can see, and everyone it may concern (N 11 rows, W 1, B 1)');
alter table restore_old.weekly_answers_not_loaded rename to weekly_answers;
select is((select count(*)::int from private.server_restores), 0, 'a refused try leaves no restore');
select ok((select sum(problems) > 0 from private.check_restored_server()), 'the check finds the restored server not prepared');
select ok((select bool_and(c.problems > 0) from private.check_restored_server() c where c.check_name in
  ('health rows from before an erase', 'rows of deleted accounts', 'product events after a no', 'no restore recorded',
   'sign-ins from before the restore', 'differs from the old database: public.checkins', 'differs from the old database: private.restored_row_stamps',
   'differs from the old database: public.consents', 'differs from the old database: private.health_epochs')),
  'and names what is wrong');

-- E is missing from the old database. Someone there now has E's email address, or E's Apple sign-in. The database's own
-- error would show the address, so the preparation looks first and names the two accounts only.
create function pg_temp.names_both_and_no_address(p_refusal jsonb) returns text language sql as $$
  select concat_ws(', ', p_refusal ->> 'code',
    case when p_refusal::text like '%43000000-0000-4000-8000-00000000000e%43000000-0000-4000-8000-00000000000d%' then 'both ids' end,
    case when p_refusal::text ~ 'rf231|example.test' then 'an address' else 'no address' end);
$$;
update restore_old.users set email = 'rf231-e@example.test' where id = '43000000-0000-4000-8000-00000000000d';
select is(pg_temp.names_both_and_no_address(pg_temp.refusal(
  $$ select private.prepare_restored_server(now() - interval '24 hours') $$)), '55000, both ids, no address',
  'an email address that another account has now is refused, by the two ids and without the address');
update restore_old.users set email = 'rf231-d@example.test' where id = '43000000-0000-4000-8000-00000000000d';
insert into auth.identities (id, user_id, provider, provider_id, identity_data) values
  ('43400000-0000-4000-8000-00000000000e', '43000000-0000-4000-8000-00000000000e', 'apple', 'rf231-apple', '{}');
insert into restore_old.identities select * from auth.identities where id = '43400000-0000-4000-8000-00000000000e';
update restore_old.identities set id = '43400000-0000-4000-8000-00000000000d', user_id = '43000000-0000-4000-8000-00000000000d'
where id = '43400000-0000-4000-8000-00000000000e';
select is(pg_temp.names_both_and_no_address(pg_temp.refusal(
  $$ select private.prepare_restored_server(now() - interval '24 hours') $$)), '55000, both ids, no address',
  'and so is a sign-in method');
delete from auth.identities where id = '43400000-0000-4000-8000-00000000000e';
delete from restore_old.identities where id = '43400000-0000-4000-8000-00000000000d';

select isnt(private.prepare_restored_server(now() - interval '24 hours'), null, 'then it is prepared');

select is_empty($$ select check_name, problems from private.check_restored_server() where problems > 0 $$,
  'the check finds nothing left to do');
insert into public.consents (id, user_id, purpose, consent_version, language, granted, decided_at) values
  ('43a00000-0000-4000-8000-0000000000ff', '43000000-0000-4000-8000-00000000000b', 'marketing', '1.0-en', 'en', true, now());
insert into public.buddies (id, user_id, buddy_user_id) values
  ('43d00000-0000-4000-8000-0000000000ff', '43000000-0000-4000-8000-00000000000a', '43000000-0000-4000-8000-000000000001');
select results_eq($$ select check_name, problems from private.check_restored_server() where problems > 0 order by check_name $$,
  $$ values ('not in the old database: public.buddies'::text, 1::bigint), ('not in the old database: public.consents', 1) $$,
  'a decision or a buddy link that only the backup has is reported');
create temporary table n6 on commit drop as select * from public.checkins where id = '43200000-0000-4000-8000-000000000036';
delete from public.consents where id = '43a00000-0000-4000-8000-0000000000ff';
delete from public.buddies where id = '43d00000-0000-4000-8000-0000000000ff';
alter table public.checkins disable trigger user;
update public.checkins set mood = 1 where id = '43200000-0000-4000-8000-000000000036';
select results_eq($$ select check_name, problems from private.check_restored_server() where problems > 0 $$,
  $$ values ('differs from the old database: public.checkins'::text, 1::bigint) $$, 'one changed answer fails the check');
update public.checkins c set mood = n6.mood from n6 where c.id = n6.id;
alter table public.checkins enable trigger user;
select is((select count(*)::int from auth.sessions) + (select count(*)::int from auth.refresh_tokens), 0,
  'every sign-in from the backup is ended');
insert into auth.sessions (id, user_id, created_at, updated_at) values
  ('43900000-0000-4000-8000-00000000000f', '43000000-0000-4000-8000-000000000003', now() - interval '1 day', now()),
  ('43900000-0000-4000-8000-00000000000e', '43000000-0000-4000-8000-000000000003', clock_timestamp(), clock_timestamp());
select results_eq($$ select check_name, problems from private.check_restored_server() where problems > 0 $$,
  $$ values ('sign-ins from before the restore'::text, 1::bigint) $$, 'an old one fails the check, a new one does not');
delete from auth.sessions;
select throws_ok($$ select private.prepare_restored_server(now() - interval '24 hours') $$, '55000', null,
  'it is not prepared twice');

-- What only the old database still knew. No phone has come back.
select results_eq(
  $$ select right(id::text, 1), extract(day from day)::int, mood::int, sleep_end, sleep_cleared, deleted, updated_at
     from public.checkins where user_id = '43000000-0000-4000-8000-000000000003'
       and id::text !~ '[ab]$' order by 1 $$,
  $$ values ('1'::text, 1, 5, null::timestamptz, null::boolean, false, now() - interval '12 hours'),
            ('2', 2, null, null, null, true, now() - interval '12 hours'),
            ('3', 3, null, null, null, true, now() - interval '12 hours'),
            ('4', 4, 5, null, null, false, now() - interval '12 hours'),
            ('5', 5, 3, null, true, false, now() - interval '12 hours'),
            ('6', 6, 5, null, null, false, now() - interval '12 hours'),
            ('7', 3, 5, null, null, false, now() - interval '11 hours'),
            ('8', 9, 5, null, null, false, now() - interval '11 hours'),
            ('9', 9, null, null, null, true, now() - interval '12 hours') $$,
  'N''s new day, edit, deletes, moved days and cleared night are back, each with the time it had');
select results_eq($$ select day from public.checkins where user_id = '43000000-0000-4000-8000-000000000003'
    and id::text ~ '[ab]$' order by day $$,
  $$ values ('1969-01-01'::date), (current_date + 400) $$, 'and so are the days at both ends of what the server takes');
select is((select private.restored_row_version('checkins', c.user_id, to_jsonb(c)) from public.checkins c
  where c.id = '43200000-0000-4000-8000-000000000034'), now() - interval '20 days', 'a stamp from an earlier restore still counts');
select is((select private.restored_row_version('checkins', c.user_id, to_jsonb(c)) from public.checkins c
  where c.id = '43200000-0000-4000-8000-000000000036'), now() - interval '12 hours', 'the other copies need none');

-- W: the answers are back, unused, and W can still delete them.
select results_eq(
  $$ select mood::int, private.health_consent_ok_for(user_id) from public.checkins where user_id = '43000000-0000-4000-8000-000000000004' $$,
  $$ values (5, false) $$, 'W''s row is copied, and the withdrawal is in force');
select results_eq(
  $$ select restored_to, since, markers_end_at = restored_at + interval '12 months' from private.server_restores $$,
  $$ values (now() - interval '24 hours', now() - interval '48 hours', true) $$,
  'the restore is recorded, with the margin of 24 hours and an end date for the markers');
select throws_ok($$ update private.server_restores set markers_end_at = restored_at + interval '13 months' $$, '23514', null,
  'the end date is at most 12 months after the restore');

-- Erases and deleted accounts
select is((select count(*)::int from public.checkins where user_id = '43000000-0000-4000-8000-00000000000a'), 0,
  'A''s health rows are erased again');
select results_eq(
  $$ select height_cm::int, wheelchair from public.profile where user_id = '43000000-0000-4000-8000-00000000000a' $$,
  $$ values (165, null::boolean) $$, 'A''s wheelchair answer is empty again, the other answers stay');
select results_eq($$ select name from public.events where user_id = '43000000-0000-4000-8000-00000000000a' $$,
  $$ values ('sync_change_parked'::text) $$, 'the events that reveal health went too, the other one stays');
select results_eq(
  $$ select epoch, erased_at from private.health_epochs where user_id = '43000000-0000-4000-8000-00000000000a' $$,
  $$ values (1, now() - interval '10 hours') $$, 'A''s epoch and erase time are the old ones');
select is((select count(*)::int from private.health_erase_requests where user_id = '43000000-0000-4000-8000-00000000000a'), 1,
  'the request id is back, so a repeat deletes nothing');
select is((select count(*)::int from public.checkins where user_id = '43000000-0000-4000-8000-00000000000b'), 3,
  'B''s rows, added after an erase the backup knew, stay');
select is((select count(*)::int from public.checkins where user_id = '43000000-0000-4000-8000-00000000000c')
  + (select count(*)::int from public.consents where user_id = '43000000-0000-4000-8000-00000000000c')
  + (select count(*)::int from auth.users where id = '43000000-0000-4000-8000-00000000000c'), 0,
  'C''s account and data are gone again');
select results_eq(
  $$ select data_deleted_at, revenuecat_deleted_at, auth_deleted_at from private.account_deletions
     where user_id = '43000000-0000-4000-8000-00000000000c' $$,
  $$ values (null::timestamptz, null::timestamptz, null::timestamptz) $$, 'the hourly retry runs every step for C once more');
select is((select count(*)::int from private.account_deletion_receipts
  where receipt_hash = decode(repeat('43', 32), 'hex')), 1, 'C''s receipt is back');
select is((select count(*)::int from public.checkins where user_id = '43000000-0000-4000-8000-00000000000e')
  + (select count(*)::int from auth.users where id = '43000000-0000-4000-8000-00000000000e'), 2,
  'E is missing from the old database but not in its deletions: nothing of E is deleted');

-- Accounts, consents, sharing, floors
select results_eq(
  $$ select right(id::text, 1), email::text from auth.users
     where id in ('43000000-0000-4000-8000-00000000000b', '43000000-0000-4000-8000-00000000000f') order by 1 $$,
  $$ values ('b'::text, 'rf231-b-new@example.test'::text), ('f', 'rf231-c@example.test') $$,
  'B keeps the changed email, and F is there with the address C had');
select results_eq(
  $$ select id, granted, updated_at from public.consents where user_id = '43000000-0000-4000-8000-00000000000b'
       and id::text like '43a00000%' order by id $$,
  $$ select id, granted, updated_at from restore_old.consents
     where user_id = '43000000-0000-4000-8000-00000000000b' and id::text like '43a00000%' order by id $$,
  'B''s decisions are back with their old times');
select is((select count(*)::int from public.consents where user_id = '43000000-0000-4000-8000-00000000000b'),
  (select count(*)::int from restore_old.consents where user_id = '43000000-0000-4000-8000-00000000000b'),
  'and the copied health "no" wrote no new decision');
select ok((select bool_and(to_jsonb(c) = to_jsonb(o)) and count(*) = (select count(*) from restore_old.consents)
    from restore_old.consents o join public.consents c on c.id = o.id)
  and not exists (select 1 from private.restored_row_stamps s where s.table_name = 'consents'),
  'every decision is as it was, with its decided_at and updated_at, and no step gave one a stamp');
select is((select share_score from public.buddies where id = '43d00000-0000-4000-8000-0000000000ba'), true,
  'the sharing B turned on again after a health "no" is on');
select is((select count(*)::int from public.events where user_id = '43000000-0000-4000-8000-00000000000b'), 0,
  'B said no to product improvement, so B''s events are gone');
select is((select required_major from private.consent_floors where purpose = 'health_processing' and market = 'ww'), 2,
  'the raised floor is back');
select throws_ok($$ update private.consent_floors set required_major = 0 $$, '42501', null, 'and the floors are guarded again');
select lives_ok($$ select private.set_consent_floor('health_processing', 'ww', 3, '3.0-ww', 'pgTAP 44: the next change',
  'test 44') $$, 'a later floor change gets a free number');
select is((select count(*)::int from pg_trigger t join pg_class c on c.oid = t.tgrelid
  join pg_namespace n on n.oid = c.relnamespace where n.nspname in ('public', 'private') and t.tgenabled = 'D'), 0,
  'every trigger is on again');

-- Stamps of the rows the preparation or a migration changed
select results_eq(
  $$ select record_id, original_stamp from private.restored_row_stamps
     where user_id::text like '43000000-%' order by record_id $$,
  $$ values ('43100000-0000-4000-8000-00000000000a'::uuid, now() - interval '48 hours'),
            ('43100000-0000-4000-8000-00000000000d', now() - interval '48 hours'),
            ('43200000-0000-4000-8000-000000000034', now() - interval '20 days'),
            ('43200000-0000-4000-8000-0000000000b1', now() - interval '48 hours'),
            ('43200000-0000-4000-8000-0000000000b2', now() - interval '30 hours') $$,
  'a changed row keeps the time it had, or `since` if it was older; an unchanged or copied row needs none, unless it had one (n4). D has the same stamp as A, so it does not show who had a wheelchair answer');

-- Part 2: what a phone meets -----------------------------------------------------------------------------------------------

create temporary table answers (name text primary key, result jsonb) on commit drop;

-- The restore id comes before everything else
insert into answers values ('push', pg_temp.refusal($$ select pg_temp.push('43000000-0000-4000-8000-000000000002', 'checkins',
  '[]', 0, null) $$)), ('pull', pg_temp.refusal($$ select pg_temp.pull('43000000-0000-4000-8000-000000000002', 'checkins', 0,
  null) $$));
select is((select count(*)::int from answers where result ->> 'code' = 'PT410' and result ->> 'message' = 'server_restored'), 2,
  'a phone that names no restore is refused, push and pull');
select is((select (result ->> 'detail')::jsonb from answers where name = 'push'),
  (select jsonb_build_object('current', id, 'restores', jsonb_build_array(jsonb_build_object('id', id, 'since', since)))
   from private.server_restores),
  'the detail names the current restore, and every restore with its `since`');
select is(pg_temp.refusal($$ select pg_temp.push('43000000-0000-4000-8000-000000000002', 'checkins', '[]', 0,
  '43ff0000-0000-4000-8000-000000000001') $$) ->> 'code', 'PT410', 'an unknown id is refused');
select is(pg_temp.refusal($$ select pg_temp.push('43000000-0000-4000-8000-00000000000a', 'checkins', '[]', 0, null) $$)
  ->> 'code', 'PT410', 'the restore comes before the health epoch');
select ok(pg_temp.pull('43000000-0000-4000-8000-000000000002', 'checkins') ? 'records', 'the current id passes');

-- W's phone is refused, and "Delete my health information" works without an agreement.
select is(array[pg_temp.refusal($$ select pg_temp.pull('43000000-0000-4000-8000-000000000004', 'checkins') $$) ->> 'code',
  pg_temp.refusal($$ select pg_temp.push('43000000-0000-4000-8000-000000000004', 'checkins', '[]') $$) ->> 'code'],
  array['PT403', 'PT403'], 'W''s answers are neither sent nor taken');
select pg_temp.act_as('43000000-0000-4000-8000-000000000004');
select public.erase_my_health_data('43e00000-0000-4000-8000-000000000004');
reset role;
select is((select count(*)::int from public.checkins where user_id = '43000000-0000-4000-8000-000000000004')
  + (select count(*)::int from private.restored_row_stamps where user_id = '43000000-0000-4000-8000-000000000004'
     and table_name <> 'profile'), 0, 'and W can delete them');

-- W agrees again on a new phone. Its answer from setup carries the oldest stamp there is, so it loses to any real answer.
-- Then the server is restored a second time: that valid answer is not "from before the erase".
create temporary table second_restore (stored timestamptz, problems text) on commit drop;
do $$
declare v_table record; v_problems text; v_stored timestamptz;
begin
  insert into public.consents (user_id, purpose, consent_version, language, granted, decided_at)
  values ('43000000-0000-4000-8000-000000000004', 'health_processing', '1.0-eu', 'en', true, clock_timestamp());
  perform pg_temp.push('43000000-0000-4000-8000-000000000004', 'tobacco', pg_temp.again(
    '{"id": "43b00000-0000-4000-8000-000000000044", "status": "current", "products": ["cigarettes"]}', '1970-01-01T00:00:00Z'), 1);
  v_stored := (select original_stamp from private.restored_row_stamps where record_id = '43b00000-0000-4000-8000-000000000044');
  -- The second old database: the server as it is now.
  for v_table in select c.table_schema, c.table_name from private.restored_tables() c loop
    execute format('drop table restore_old.%I', v_table.table_name);
    execute format('create table restore_old.%2$I as select * from %1$I.%2$I', v_table.table_schema, v_table.table_name);
  end loop;
  truncate restore_old.saved_row_stamps;
  for v_table in select c.table_name from private.restored_tables() c where c.is_synced or c.table_name = 'user_settings' loop
    execute format('insert into restore_old.saved_row_stamps select %1$L, id, updated_at from public.%1$I', v_table.table_name);
  end loop;
  update restore_old.restore_times set prepared_at = null, restored_to = now() - interval '1 hour';
  perform private.prepare_restored_server(now() - interval '1 hour');
  select string_agg(c.check_name || ' ' || c.problems, ', ') into v_problems
  from private.check_restored_server() c where c.problems > 0;
  raise exception using errcode = 'P4444', message = jsonb_build_object('stored', v_stored, 'problems', v_problems)::text;
exception when sqlstate 'P4444' then
  -- Undone: the tests below go on after the first restore.
  insert into second_restore select * from jsonb_populate_record(null::second_restore, sqlerrm::jsonb);
end;
$$;
select results_eq('select stored, problems from second_restore', $$ values ('1970-01-01T00:00:00Z'::timestamptz, null::text) $$,
  'an answer from setup stored after an erase does not make the check of a second restore fail');

-- N signs in on a phone after all. The same version changes nothing; an edit that was never sent wins.
insert into answers values
  ('n_same', pg_temp.push('43000000-0000-4000-8000-000000000003', 'checkins', pg_temp.again(
    '{"id": "43200000-0000-4000-8000-000000000036", "day": "2026-11-06", "mood": 1}', now() - interval '12 hours')));
select results_eq($$ select mood::int, updated_at from public.checkins where id = '43200000-0000-4000-8000-000000000036' $$,
  $$ values (5, now() - interval '12 hours') $$, 'a phone that sends the version that was copied changes nothing');
insert into answers values
  ('n_older', pg_temp.push('43000000-0000-4000-8000-000000000003', 'checkins', pg_temp.again(
    '{"id": "43200000-0000-4000-8000-000000000032", "day": "2026-11-02", "mood": 1}', now() - interval '20 hours')));
select is((select deleted from public.checkins where id = '43200000-0000-4000-8000-000000000032'), true,
  'an older copy on it does not bring back the day N deleted');
insert into answers values
  ('n_edit', pg_temp.push('43000000-0000-4000-8000-000000000003', 'checkins', pg_temp.fresh(
    '{"id": "43200000-0000-4000-8000-000000000036", "day": "2026-11-06", "mood": 2}')));
select is((select mood::int from public.checkins where id = '43200000-0000-4000-8000-000000000036'), 2,
  'an edit that was never sent wins');

-- Two versions of one row, in both orders. Day 10: the older one first. Day 11: the newer one first.
insert into answers values
  ('v2', pg_temp.push('43000000-0000-4000-8000-000000000002', 'checkins', pg_temp.again(
    '{"id": "43c00000-0000-4000-8000-000000000010", "day": "2026-10-10", "mood": 2}', now() - interval '40 hours')));
select is(jsonb_array_length((select result -> 'accepted' from answers where name = 'v2')), 1, 'a row the server lost is stored');
select is((select original_stamp from private.restored_row_stamps where record_id = '43c00000-0000-4000-8000-000000000010'),
  now() - interval '40 hours', 'with the stamp it had');
select is((select updated_at from public.checkins where id = '43c00000-0000-4000-8000-000000000010'), now(),
  'and a new updated_at, so other phones download it');
select pg_temp.minute_later('43000000-0000-4000-8000-000000000002');
insert into answers values
  ('v3', pg_temp.push('43000000-0000-4000-8000-000000000002', 'checkins', pg_temp.again(
    '{"id": "43c00000-0000-4000-8000-000000000010", "day": "2026-10-10", "mood": 3}', now() - interval '30 hours')));
select is((select mood::int from public.checkins where id = '43c00000-0000-4000-8000-000000000010'), 3,
  'the older version first: the newer one wins');
select pg_temp.minute_later('43000000-0000-4000-8000-000000000002');
insert into answers values
  ('same', pg_temp.push('43000000-0000-4000-8000-000000000002', 'checkins', pg_temp.again(
    '{"id": "43c00000-0000-4000-8000-000000000010", "day": "2026-10-10", "mood": 1}', now() - interval '30 hours')));
select is((select (result -> 'accepted' -> 0 ->> 'mood')::int from answers where name = 'same'), 3,
  'the same stamp again: the phone gets the stored row');
select isnt((select updated_at from public.checkins where id = '43c00000-0000-4000-8000-000000000010'), now(),
  'and nothing is written');

insert into answers values
  ('w3', pg_temp.push('43000000-0000-4000-8000-000000000002', 'checkins', pg_temp.again(
    '{"id": "43c00000-0000-4000-8000-000000000011", "day": "2026-10-11", "mood": 3}', now() - interval '30 hours')));
select pg_temp.minute_later('43000000-0000-4000-8000-000000000002');
insert into answers values
  ('w2', pg_temp.push('43000000-0000-4000-8000-000000000002', 'checkins', pg_temp.again(
    '{"id": "43c00000-0000-4000-8000-000000000011", "day": "2026-10-11", "mood": 2}', now() - interval '40 hours')));
select is((select mood::int from public.checkins where id = '43c00000-0000-4000-8000-000000000011'), 3,
  'the newer version first: it stays');
select is((select (result -> 'accepted' -> 0 ->> 'mood')::int from answers where name = 'w2'), 3,
  'and the phone with the older one gets it');

-- A new edit
insert into answers values
  ('edit', pg_temp.push('43000000-0000-4000-8000-000000000002', 'checkins', pg_temp.fresh(
    '{"id": "43c00000-0000-4000-8000-000000000011", "day": "2026-10-11", "mood": 5}')));
select pg_temp.minute_later('43000000-0000-4000-8000-000000000002');
insert into answers values
  ('late', pg_temp.push('43000000-0000-4000-8000-000000000002', 'checkins', pg_temp.again(
    '{"id": "43c00000-0000-4000-8000-000000000011", "day": "2026-10-11", "mood": 4}', now() - interval '25 hours')));
select is((select mood::int from public.checkins where id = '43c00000-0000-4000-8000-000000000011'), 5,
  'an edit made after the restore beats every row sent again');

-- Deletes
insert into answers values
  ('grave', pg_temp.push('43000000-0000-4000-8000-000000000002', 'checkins', pg_temp.again(
    '{"id": "43c00000-0000-4000-8000-000000000012", "day": "2026-10-12", "mood": 2, "deleted": true}',
    now() - interval '40 hours')));
select results_eq(
  $$ select deleted, mood is null from public.checkins where id = '43c00000-0000-4000-8000-000000000012' $$,
  $$ values (true, true) $$, 'a delete the server lost is stored, without content');
insert into answers values
  ('revive', pg_temp.push('43000000-0000-4000-8000-000000000002', 'checkins', pg_temp.again(
    '{"id": "43c00000-0000-4000-8000-000000000012", "day": "2026-10-12", "mood": 4}', now() - interval '30 hours')));
select is((select result -> 'accepted' -> 0 -> 'deleted' from answers where name = 'revive'), 'true'::jsonb,
  'a live copy sent later, even a newer one, does not bring it back');
insert into answers values
  ('delete', pg_temp.push('43000000-0000-4000-8000-000000000002', 'checkins', pg_temp.again(
    '{"id": "43c00000-0000-4000-8000-000000000010", "day": "2026-10-10", "deleted": true}', now() - interval '47 hours')));
select is((select deleted from public.checkins where id = '43c00000-0000-4000-8000-000000000010'), true,
  'a delete sent again wins over a newer live row');

-- The same day under two ids
insert into answers values
  ('day_1', pg_temp.push('43000000-0000-4000-8000-000000000002', 'checkins', pg_temp.again(
    '{"id": "43c00000-0000-4000-8000-000000000013", "day": "2026-10-13", "mood": 3}', now() - interval '35 hours')));
select pg_temp.minute_later('43000000-0000-4000-8000-000000000002');
insert into answers values
  ('day_2', pg_temp.push('43000000-0000-4000-8000-000000000002', 'checkins', pg_temp.again(
    '{"id": "43c00000-0000-4000-8000-000000000014", "day": "2026-10-13", "mood": 2}', now() - interval '40 hours')));
select is((select result -> 'rekeyed' -> 0 from answers where name = 'day_2') #- '{record,updated_at}',
  jsonb_build_object('from_id', '43c00000-0000-4000-8000-000000000014', 'record',
    (select to_jsonb(c) - '{user_id,updated_at}'::text[] from public.checkins c
     where c.id = '43c00000-0000-4000-8000-000000000013')), 'an older row for the same day is rekeyed to the stored one');
select is((select mood::int from public.checkins where id = '43c00000-0000-4000-8000-000000000013'), 3, 'which stays as it is');
insert into answers values
  ('day_3', pg_temp.push('43000000-0000-4000-8000-000000000002', 'checkins', pg_temp.again(
    '{"id": "43c00000-0000-4000-8000-000000000015", "day": "2026-10-13", "mood": 5}', now() - interval '30 hours')));
select is((select result -> 'rekeyed' -> 0 -> 'record' ->> 'id' from answers where name = 'day_3'),
  '43c00000-0000-4000-8000-000000000013', 'a newer row for the same day is rekeyed too');
select results_eq(
  $$ select c.mood::int, s.original_stamp from public.checkins c join private.restored_row_stamps s on s.record_id = c.id
     where c.id = '43c00000-0000-4000-8000-000000000013' $$,
  $$ values (5, now() - interval '30 hours') $$, 'and its answers and its stamp win');

-- Sleep times (section 4): a row sent again that loses still gives its night, or "I removed it", to a stored row that has
-- neither. N = 22:00 to 06:00. Each night here is another day.
create function pg_temp.night(p_id text, p_day date, p_more jsonb default '{}') returns jsonb language sql as $$
  select jsonb_build_object('id', '43c00000-0000-4000-8000-0000000000' || p_id, 'day', p_day, 'mood', 1,
    'sleep_start', (p_day - 1) + time '22:00', 'sleep_end', p_day + time '06:00') || p_more;
$$;
create function pg_temp.cleared(p_id text, p_day date) returns jsonb language sql as $$
  select pg_temp.night(p_id, p_day, '{"sleep_start": null, "sleep_end": null, "sleep_cleared": true}');
$$;
create function pg_temp.mood(p_id text, p_day date, p_more jsonb default '{}') returns jsonb language sql as $$
  select jsonb_build_object('id', '43c00000-0000-4000-8000-0000000000' || p_id, 'day', p_day, 'mood', 4) || p_more;
$$;
-- S pushes, then a minute passes. The answer is kept under p_name.
create function pg_temp.s_push(p_name text, p_changes jsonb) returns void language plpgsql as $$
begin
  insert into answers values (p_name, pg_temp.push('43000000-0000-4000-8000-000000000002', 'checkins', p_changes));
  perform pg_temp.minute_later('43000000-0000-4000-8000-000000000002');
end;
$$;
create function pg_temp.on_day(p_day date) returns table (mood int, wakes timestamptz, cleared boolean) language sql as $$
  select c.mood::int, c.sleep_end, c.sleep_cleared from public.checkins c
  where c.user_id = '43000000-0000-4000-8000-000000000002' and c.day = p_day;
$$;

select pg_temp.s_push('n1_mood', pg_temp.fresh(pg_temp.mood('31', '2026-11-11')));
select pg_temp.s_push('n1', pg_temp.again(pg_temp.night('31', '2026-11-11'), now() - interval '40 hours'));
select results_eq($$ select * from pg_temp.on_day('2026-11-11') $$,
  $$ values (4, '2026-11-11T06:00:00Z'::timestamptz, null::boolean) $$,
  'a newer answer from another phone wins, and the older row still fills the night');
select results_eq(
  $$ select r ->> 'mood', (r ->> 'sleep_end')::timestamptz, (r ->> 'updated_at')::timestamptz
     from (select result -> 'accepted' -> 0 as r from answers where name = 'n1') a $$,
  $$ values ('4', '2026-11-11T06:00:00Z'::timestamptz, now()) $$,
  'the phone gets the filled row, which has a new time so other phones download it');
select is((select original_stamp from private.restored_row_stamps where record_id = '43c00000-0000-4000-8000-000000000031'),
  now() - interval '1 minute', 'and the row keeps the version it had');

select pg_temp.s_push('n2_mood', pg_temp.fresh(pg_temp.mood('32', '2026-11-12')));
select pg_temp.s_push('n2', pg_temp.again(pg_temp.night('33', '2026-11-12'), now() - interval '40 hours'));
select results_eq(
  $$ select r ->> 'from_id', r -> 'record' ->> 'id', r -> 'record' ->> 'mood', (r -> 'record' ->> 'sleep_end')::timestamptz
     from (select result -> 'rekeyed' -> 0 as r from answers where name = 'n2') a $$,
  $$ values ('43c00000-0000-4000-8000-000000000033', '43c00000-0000-4000-8000-000000000032', '4', '2026-11-12T06:00:00Z'::timestamptz) $$,
  'the same for the same day under another id');

-- The stored row was itself sent again, without the night. Filling it doesn't make it newer than it is.
select pg_temp.s_push('n3_mood', pg_temp.again(pg_temp.mood('34', '2026-11-13'), now() - interval '35 hours'));
select pg_temp.s_push('n3', pg_temp.again(pg_temp.night('34', '2026-11-13'), now() - interval '40 hours'));
select pg_temp.s_push('n3_newer', pg_temp.again(
  pg_temp.night('34', '2026-11-13', '{"mood": 5, "sleep_end": "2026-11-13T07:00:00Z"}'), now() - interval '30 hours'));
select results_eq($$ select * from pg_temp.on_day('2026-11-13') $$,
  $$ values (5, '2026-11-13T07:00:00Z'::timestamptz, null::boolean) $$,
  'a newer correction still wins over a row that was filled');
select pg_temp.s_push('n3_older', pg_temp.again(pg_temp.night('34', '2026-11-13'), now() - interval '40 hours'));
select is((select wakes from pg_temp.on_day('2026-11-13')), '2026-11-13T07:00:00Z'::timestamptz,
  'and an older night never replaces a stored one');

-- Cleared before the restore, and the server lost the day.
select pg_temp.s_push('n4', pg_temp.again(pg_temp.cleared('35', '2026-11-14'), now() - interval '30 hours'));
select pg_temp.s_push('n4_older', pg_temp.again(pg_temp.night('35', '2026-11-14'), now() - interval '40 hours'));
select pg_temp.s_push('n4_other', pg_temp.again(pg_temp.night('36', '2026-11-14'), now() - interval '40 hours'));
select results_eq($$ select * from pg_temp.on_day('2026-11-14') $$, $$ values (1, null::timestamptz, true) $$,
  'a night cleared before the restore: the row sent again says so, and older nights stay out, under either id');
select pg_temp.s_push('n4_newer', pg_temp.again(pg_temp.night('35', '2026-11-14'), now() - interval '26 hours'));
select results_eq($$ select * from pg_temp.on_day('2026-11-14') $$,
  $$ values (1, '2026-11-14T06:00:00Z'::timestamptz, null::boolean) $$, 'a night confirmed after that clear wins');

-- The clear itself comes in a row that loses.
select pg_temp.s_push('n5_mood', pg_temp.fresh(pg_temp.mood('37', '2026-11-15')));
select pg_temp.s_push('n5', pg_temp.again(pg_temp.cleared('37', '2026-11-15'), now() - interval '30 hours'));
select pg_temp.s_push('n5_older', pg_temp.again(pg_temp.night('38', '2026-11-15'), now() - interval '40 hours'));
select results_eq($$ select * from pg_temp.on_day('2026-11-15') $$, $$ values (4, null::timestamptz, true) $$,
  'a losing row passes on that the night was cleared, and an older night stays out');

-- Cleared after the restore, by an ordinary edit.
select pg_temp.s_push('n6', pg_temp.again(pg_temp.night('39', '2026-11-16'), now() - interval '30 hours'));
select pg_temp.s_push('n6_clear', '[{"op": "update", "record": {"id": "43c00000-0000-4000-8000-000000000039",
  "sleep_start": null, "sleep_end": null}}]');
select pg_temp.s_push('n6_older', pg_temp.again(pg_temp.night('39', '2026-11-16'), now() - interval '40 hours'));
select results_eq($$ select * from pg_temp.on_day('2026-11-16') $$, $$ values (1, null::timestamptz, true) $$,
  'a night cleared after the restore stays cleared');

-- A deleted check-in.
select pg_temp.s_push('n7', pg_temp.again(pg_temp.mood('3a', '2026-11-17', '{"deleted": true}'), now() - interval '40 hours'));
select pg_temp.s_push('n7_night', pg_temp.again(pg_temp.night('3a', '2026-11-17'), now() - interval '30 hours'));
select pg_temp.s_push('n7_clear', pg_temp.again(pg_temp.cleared('3a', '2026-11-17'), now() - interval '30 hours'));
select ok((select c.deleted and c.sleep_end is null and c.sleep_cleared is null from public.checkins c
  where c.id = '43c00000-0000-4000-8000-00000000003a'), 'a deleted check-in is never filled');

-- An app from before the mark.
select pg_temp.s_push('n8_mood', pg_temp.fresh(pg_temp.mood('3b', '2026-11-18')));
insert into answers values
  ('n8', pg_temp.push('43000000-0000-4000-8000-000000000002', 'checkins',
    pg_temp.again(pg_temp.mood('3b', '2026-11-18'), now() - interval '40 hours')
    || pg_temp.again(pg_temp.night('3b', '2026-11-18', '{"sleep_start": null, "sleep_end": null}'), now() - interval '39 hours')));
select is((select updated_at from public.checkins where id = '43c00000-0000-4000-8000-00000000003b'), now() - interval '1 minute',
  'a losing row that says nothing about the night, or "no times" without the mark, writes nothing');
select pg_temp.minute_later('43000000-0000-4000-8000-000000000002');
select pg_temp.s_push('n8_night', pg_temp.again(pg_temp.night('3b', '2026-11-18'), now() - interval '41 hours'));
select is((select wakes from pg_temp.on_day('2026-11-18')), '2026-11-18T06:00:00Z'::timestamptz,
  'and "no times" without the mark does not count as cleared: it may only mean that there never were any');

-- A row that says another day under the same id is not the same night.
select pg_temp.s_push('n9_mood', pg_temp.fresh(pg_temp.mood('3c', '2026-11-19')));
select pg_temp.s_push('n9', pg_temp.again(pg_temp.night('3c', '2026-11-20'), now() - interval '40 hours'));
select results_eq($$ select * from pg_temp.on_day('2026-11-19') $$, $$ values (4, null::timestamptz, null::boolean) $$,
  'a night of another day is not filled in');

-- A row that wins but says nothing about the night ("no times" without the mark) leaves a stored night alone. The two rows
-- in both orders, under one id and under two; the end is the same. Its other empty answers do count ("rested" is emptied).
create function pg_temp.no_times(p_id text, p_day date, p_more jsonb default '{}') returns jsonb language sql as $$
  select pg_temp.mood(p_id, p_day, '{"rested": null, "sleep_start": null, "sleep_end": null}' || p_more);
$$;
select pg_temp.s_push('k1_night', pg_temp.again(pg_temp.night('41', '2026-11-21', '{"rested": 2}'), now() - interval '40 hours'));
select pg_temp.s_push('k1', pg_temp.again(pg_temp.no_times('41', '2026-11-21'), now() - interval '30 hours'));
select pg_temp.s_push('k2', pg_temp.again(pg_temp.no_times('42', '2026-11-22'), now() - interval '30 hours'));
select pg_temp.s_push('k2_night', pg_temp.again(pg_temp.night('42', '2026-11-22', '{"rested": 2}'), now() - interval '40 hours'));
select pg_temp.s_push('k3_night', pg_temp.again(pg_temp.night('43', '2026-11-23', '{"rested": 2}'), now() - interval '40 hours'));
select pg_temp.s_push('k3', pg_temp.again(pg_temp.no_times('44', '2026-11-23', '{"sleep_cleared": false}'), now() - interval '30 hours'));
select pg_temp.s_push('k4', pg_temp.again(pg_temp.no_times('45', '2026-11-24'), now() - interval '30 hours'));
select pg_temp.s_push('k4_night', pg_temp.again(pg_temp.night('46', '2026-11-24', '{"rested": 2}'), now() - interval '40 hours'));
select results_eq(
  $$ select c.day, c.mood::int, c.rested::int, c.sleep_start, c.sleep_end, c.sleep_cleared, s.original_stamp
     from public.checkins c join private.restored_row_stamps s on s.record_id = c.id and s.stored_at = c.updated_at
     where c.user_id = '43000000-0000-4000-8000-000000000002' and c.day between '2026-11-21' and '2026-11-24' order by c.day $$,
  $$ select d::date, 4, null::int, (d - interval '2 hours')::timestamptz, (d + interval '6 hours')::timestamptz, null::boolean,
       now() - interval '30 hours'
     from generate_series('2026-11-21'::timestamp, '2026-11-24', '1 day') as d $$,
  'the newer row wins, also with its empty answers, but "no times" without the mark leaves the night, in either order');
select is((select result -> 'accepted' -> 0 ->> 'sleep_end' is not null from answers where name = 'k1')
  and (select result -> 'rekeyed' -> 0 -> 'record' ->> 'sleep_end' is not null from answers where name = 'k3'), true,
  'and the phone gets the night back in the answer');

select pg_temp.s_push('k5_night', pg_temp.again(pg_temp.night('47', '2026-11-25'), now() - interval '40 hours'));
select pg_temp.s_push('k5', pg_temp.again(pg_temp.cleared('47', '2026-11-25'), now() - interval '30 hours'));
select pg_temp.s_push('k6_night', pg_temp.again(pg_temp.night('48', '2026-11-26'), now() - interval '40 hours'));
select pg_temp.s_push('k6', pg_temp.again(pg_temp.cleared('49', '2026-11-26'), now() - interval '30 hours'));
select results_eq($$ select * from pg_temp.on_day('2026-11-25') union all select * from pg_temp.on_day('2026-11-26') $$,
  $$ values (1, null::timestamptz, true), (1, null, true) $$, 'a winning row with the mark does clear it, under either id');
select pg_temp.s_push('k7_clear', '[{"op": "insert", "record": {"id": "43c00000-0000-4000-8000-000000000041",
  "day": "2026-11-21", "mood": 4, "sleep_start": null, "sleep_end": null}}]');
select results_eq($$ select * from pg_temp.on_day('2026-11-21') $$, $$ values (4, null::timestamptz, true) $$,
  'an ordinary edit without an original stamp clears it, as always');
select pg_temp.s_push('k8', pg_temp.again(pg_temp.no_times('42', '2026-11-22', '{"deleted": true}'), now() - interval '20 hours'));
select ok((select c.deleted and c.sleep_start is null and c.sleep_end is null and c.sleep_cleared is null from public.checkins c
  where c.id = '43c00000-0000-4000-8000-000000000042'), 'a delete sent again keeps no night');

-- Stamps that make no sense
select is(pg_temp.push('43000000-0000-4000-8000-000000000002', 'checkins', '[{"op": "insert", "original_stamp": "soon",
  "record": {"id": "43c00000-0000-4000-8000-000000000016", "day": "2026-10-16", "mood": 3}}]') -> 'rejected' -> 0 ->> 'reason',
  'invalid', 'a stamp that is no time is refused');
select is(pg_temp.push('43000000-0000-4000-8000-000000000002', 'checkins', '[{"op": "update", "original_stamp": "2026-10-16",
  "record": {"id": "43c00000-0000-4000-8000-000000000011", "mood": 1}}]') -> 'rejected' -> 0 ->> 'reason',
  'invalid', 'and so is a stamp on an update: it would win without a comparison');

-- Rows the preparation or a migration changed lose to a later edit from a phone, also one from the hour the operator missed
insert into answers values
  ('b1', pg_temp.push('43000000-0000-4000-8000-00000000000b', 'checkins', pg_temp.again(
    '{"id": "43200000-0000-4000-8000-0000000000b1", "day": "2026-11-01", "mood": 1}', now() - interval '24 hours 30 minutes'), 1)),
  ('b2', pg_temp.push('43000000-0000-4000-8000-00000000000b', 'checkins', pg_temp.again(
    '{"id": "43200000-0000-4000-8000-0000000000b2", "day": "2026-11-02", "mood": 1}', now() - interval '31 hours'), 1)),
  ('profile', pg_temp.push('43000000-0000-4000-8000-00000000000a', 'profile', pg_temp.again(
    '{"id": "43100000-0000-4000-8000-00000000000a", "birth_year": 1960, "height_cm": 170, "wheelchair": true}',
    now() - interval '24 hours 30 minutes'), 0));
select is((select mood::int from public.checkins where id = '43200000-0000-4000-8000-0000000000b1'), 1,
  'a row a migration changed loses to the phone''s later edit');
select is((select mood::int from public.checkins where id = '43200000-0000-4000-8000-0000000000b2'), 4,
  'and keeps winning over an edit older than its own time');
select results_eq(
  $$ select height_cm::int, wheelchair from public.profile where user_id = '43000000-0000-4000-8000-00000000000a' $$,
  $$ values (170, null::boolean) $$, 'the profile takes the later edit, but the erased wheelchair answer stays empty');

-- The market came from the old database, stamped 6 hours ago
select is(pg_temp.push('43000000-0000-4000-8000-000000000001', 'user_settings', pg_temp.again(
  '{"id": "43500000-0000-4000-8000-000000000001", "consent_market": "eu"}', now() - interval '7 hours'))
  -> 'accepted' -> 0 ->> 'consent_market', 'uk', 'the copied market beats a phone''s older one');
select is(pg_temp.push('43000000-0000-4000-8000-000000000001', 'user_settings', pg_temp.again(
  '{"id": "43500000-0000-4000-8000-000000000001", "consent_market": "jp"}', now() - interval '5 hours'))
  -> 'accepted' -> 0 ->> 'consent_market', 'jp', 'and loses to a newer one');

-- A phone whose health epoch is higher than the server's ---------------------------------------------------------------------

select is(pg_temp.refusal($$ select pg_temp.push('43000000-0000-4000-8000-00000000000b', 'checkins', '[]', 4) $$),
  '{"code": "PT412", "message": "health_epoch_ahead", "detail": "1"}'::jsonb, 'a push with a higher epoch is refused');
select is(pg_temp.refusal($$ select pg_temp.pull('43000000-0000-4000-8000-00000000000b', 'checkins', 4) $$) ->> 'code',
  'PT412', 'a pull too');
select is((select count(*)::int from public.checkins where user_id = '43000000-0000-4000-8000-00000000000b'), 3,
  'nothing is deleted');
select ok(pg_temp.push('43000000-0000-4000-8000-00000000000b', 'consents', '[]', 4) ? 'accepted'
  and pg_temp.pull('43000000-0000-4000-8000-00000000000b', 'user_settings', 4) ? 'records', 'consents and the market pass');
-- Support sets the server's epoch to the phone's (5.3.12, section 6).
update private.health_epochs set epoch = 4 where user_id = '43000000-0000-4000-8000-00000000000b';
select ok(pg_temp.push('43000000-0000-4000-8000-00000000000b', 'checkins', '[]', 4) ? 'accepted', 'then that phone syncs');
select is(pg_temp.refusal($$ select pg_temp.pull('43000000-0000-4000-8000-00000000000b', 'checkins', 1) $$) ->> 'code',
  'PT409', 'and the other phones follow, as after an erase');
select is((select count(*)::int from public.checkins where user_id = '43000000-0000-4000-8000-00000000000b'), 3,
  'no row on the server is lost');

-- The purge waits, for the markers a phone could bring back ----------------------------------------------------------------

insert into public.extras (id, user_id, day, extra_type, deleted) values
  ('43f00000-0000-4000-8000-000000000001', '43000000-0000-4000-8000-000000000002', '2026-10-01', 'walk', true);
select pg_temp.stamp('extras', '43f00000-0000-4000-8000-000000000001', now() - interval '31 days');
select pg_temp.stamp('checkins', '43c00000-0000-4000-8000-000000000012', now() - interval '31 days');
select private.purge_tombstones_batch(t, 10000) from unnest(array['checkins', 'extras']) as t;
select is((select count(*)::int from public.checkins where id = '43c00000-0000-4000-8000-000000000012'), 1,
  'after a restore an old delete marker stays');
select is((select count(*)::int from public.extras where id = '43f00000-0000-4000-8000-000000000001'), 0,
  'but not in extras, whose markers keep the kind of extra');

-- Export and both deletes ------------------------------------------------------------------------------------------------------

select ok(not (public.export_user_data('43000000-0000-4000-8000-000000000002') -> 'tables') ? 'restored_row_stamps'
  and public.export_user_data('43000000-0000-4000-8000-000000000002')::text not like '%43c00000-0000-4000-8000-000000000012%',
  'the export has no stamps and no delete markers');
select ok((select count(*) > 0 from private.restored_row_stamps where user_id = '43000000-0000-4000-8000-000000000002'),
  'S has stamps');

-- S: the first phone sends its older profile, deletes the health information, and only then the second phone comes back. It
-- has a newer height, still has the old wheelchair answer, and has not heard of the delete (epoch 0). G does the same
-- without a wheelchair answer.
insert into public.consents (user_id, purpose, consent_version, language, granted, decided_at) values
  ('43000000-0000-4000-8000-000000000001', 'health_processing', '1.0-jp', 'ja', true, now());
insert into answers values
  ('s_profile', pg_temp.push('43000000-0000-4000-8000-000000000002', 'profile', pg_temp.again(
    '{"id": "43100000-0000-4000-8000-000000000002", "birth_year": 1962, "height_cm": 160, "wheelchair": true}',
    now() - interval '40 hours'))),
  ('g_profile', pg_temp.push('43000000-0000-4000-8000-000000000001', 'profile', pg_temp.again(
    '{"id": "43100000-0000-4000-8000-000000000001", "birth_year": 1963, "height_cm": 161}', now() - interval '40 hours')));
select pg_temp.stamp('profile', '43100000-0000-4000-8000-000000000002', now() - interval '1 minute');
select pg_temp.stamp('profile', '43100000-0000-4000-8000-000000000001', now() - interval '1 minute');
-- S's first phone also sent an older review day and market. "Delete my health information" keeps both rows.
select pg_temp.push('43000000-0000-4000-8000-000000000002', 'review_days', pg_temp.again(
  jsonb_build_object('id', '43b00000-0000-4000-8000-000000000002', 'from_day', current_date, 'day', 'mon'), now() - interval '40 hours'));
select pg_temp.push('43000000-0000-4000-8000-000000000002', 'user_settings', pg_temp.again(
  '{"id": "43500000-0000-4000-8000-000000000002", "consent_market": "eu"}', now() - interval '20 hours'));
update private.restored_row_stamps set stored_at = now() - interval '1 minute' where table_name = 'profile'
  and record_id in ('43100000-0000-4000-8000-000000000002', '43100000-0000-4000-8000-000000000001');
select pg_temp.act_as('43000000-0000-4000-8000-000000000002');
select public.erase_my_health_data('43e00000-0000-4000-8000-000000000002');
reset role;
select pg_temp.act_as('43000000-0000-4000-8000-000000000001');
select public.erase_my_health_data('43e00000-0000-4000-8000-000000000001');
reset role;
select results_eq(
  $$ select table_name, record_id, original_stamp, stored_at from private.restored_row_stamps
     where user_id in ('43000000-0000-4000-8000-000000000001', '43000000-0000-4000-8000-000000000002')
       and table_name not in ('review_days', 'user_settings') order by record_id $$,
  $$ values ('profile'::text, '43100000-0000-4000-8000-000000000001'::uuid, now() - interval '40 hours', now()),
            ('profile', '43100000-0000-4000-8000-000000000002', now() - interval '40 hours', now()) $$,
  'after the erase no stamp of a health row stays, and the profile''s is the same with and without a wheelchair answer');
insert into answers values
  ('s_second', pg_temp.push('43000000-0000-4000-8000-000000000002', 'profile', pg_temp.again(
    '{"id": "43100000-0000-4000-8000-000000000002", "birth_year": 1962, "height_cm": 172, "wheelchair": true}',
    now() - interval '30 hours'), 0));
select results_eq(
  $$ select height_cm::int, wheelchair from public.profile where user_id = '43000000-0000-4000-8000-000000000002' $$,
  $$ values (172, null::boolean) $$, 'the second phone''s newer height wins, its wheelchair answer does not come back');
select pg_temp.push('43000000-0000-4000-8000-000000000002', 'profile', pg_temp.again(
  '{"id": "43100000-0000-4000-8000-0000000000ff", "birth_year": 1962, "height_cm": 173, "wheelchair": true}',
  now() - interval '29 hours'), 0);
select results_eq(
  $$ select height_cm::int, wheelchair from public.profile where user_id = '43000000-0000-4000-8000-000000000002' $$,
  $$ values (173, null::boolean) $$, 'nor when that phone has the profile under another id');
-- Last, because S's agreement doesn't count in the new market.
select pg_temp.push('43000000-0000-4000-8000-000000000002', 'review_days', pg_temp.again(
  jsonb_build_object('id', '43b00000-0000-4000-8000-000000000002', 'from_day', current_date, 'day', 'sat'), now() - interval '30 hours'));
select pg_temp.push('43000000-0000-4000-8000-000000000002', 'user_settings', pg_temp.again(
  '{"id": "43500000-0000-4000-8000-000000000002", "consent_market": "uk"}', now() - interval '10 hours'));
select results_eq(
  $$ select r.day::text, u.consent_market::text from public.review_days r join public.user_settings u using (user_id)
     where r.id = '43b00000-0000-4000-8000-000000000002' $$,
  $$ values ('sat', 'uk') $$, 'the review day and the market keep their stamps, so a newer one from the second phone still wins');
select is((select count(*)::int from private.restored_row_stamps where user_id = '43000000-0000-4000-8000-000000000002'
    and table_name not in ('profile', 'review_days', 'user_settings'))
  + (select count(*)::int from public.checkins where user_id = '43000000-0000-4000-8000-000000000002'), 0,
  '"Delete my health information" removes the health rows, their markers and their stamps');
set local role service_role;
select lives_ok($$ select public.delete_user_data('43000000-0000-4000-8000-00000000000b') $$, 'the service role deletes B''s data');
reset role;
select is((select count(*)::int from private.restored_row_stamps where user_id = '43000000-0000-4000-8000-00000000000b'), 0,
  'and B''s stamps go with it');

-- A second restore ---------------------------------------------------------------------------------------------------------------

create temporary table first_restore on commit drop as select id from private.server_restores;
insert into private.server_restores (restored_to, since, restored_at, markers_end_at)
values (now() - interval '10 days', now() - interval '11 days', clock_timestamp() + interval '1 second',
  clock_timestamp() + interval '1 month');
insert into answers values ('second', pg_temp.refusal(format(
  $$ select pg_temp.pull('43000000-0000-4000-8000-000000000001', 'user_settings', 0, %L) $$, (select id from first_restore))));
select is((select result ->> 'code' from answers where name = 'second'), 'PT410', 'the first id is no longer enough');
select is((select jsonb_array_length((result ->> 'detail')::jsonb -> 'restores') from answers where name = 'second'), 2,
  'the detail lists both restores');
select ok(pg_temp.pull('43000000-0000-4000-8000-000000000001', 'user_settings') ? 'records', 'the second id passes');

-- Without a restore the purge works as before.
delete from private.server_restores;
insert into public.checkins (id, user_id, day, mood, deleted) values
  ('43c00000-0000-4000-8000-000000000020', '43000000-0000-4000-8000-000000000001', '2026-10-20', null, true);
select pg_temp.stamp('checkins', '43c00000-0000-4000-8000-000000000020', now() - interval '31 days');
select private.purge_tombstones_batch('checkins', 10000);
select is((select count(*)::int from public.checkins where id = '43c00000-0000-4000-8000-000000000020'), 0,
  'without a restore a delete marker goes after 30 days');

-- Rows that exchanged a unique value after the backup --------------------------------------------------------------------------
-- A unique index is checked row by row, so the copy must free the old values before it writes the new ones. Each case is
-- copied on its own. A chain is tried in both directions, because the order of the rows decides which one fails.

drop schema if exists restore_old cascade;
create schema restore_old;
insert into auth.users (id, email)
select format('43000000-0000-4000-8000-0000000000%s', n)::uuid, format('rf231-key%s@example.test', n)
from generate_series(51, 58) as n;
insert into auth.identities (id, user_id, provider, provider_id, identity_data)
select format('43400000-0000-4000-8000-0000000000%s', n)::uuid, format('43000000-0000-4000-8000-0000000000%s', n)::uuid,
  'apple', 'rf231-key' || n, '{}' from generate_series(51, 52) as n;
insert into public.checkins (id, user_id, day, mood)
select format('43200000-0000-4000-8000-0000000000%s', n)::uuid, '43000000-0000-4000-8000-000000000051',
  '2026-10-01'::date + n, 3 from generate_series(51, 58) as n;
insert into public.review_days (id, user_id, from_day, day)
select format('43b00000-0000-4000-8000-0000000000%s', n)::uuid, '43000000-0000-4000-8000-000000000051',
  current_date - n, 'sat' from generate_series(51, 52) as n;

create table restore_old.users as select * from auth.users where email like 'rf231-key%';
create table restore_old.identities as select * from auth.identities where provider_id like 'rf231-key%';
create table restore_old.checkins as select * from public.checkins where user_id = '43000000-0000-4000-8000-000000000051';
create table restore_old.review_days as select * from public.review_days where user_id = '43000000-0000-4000-8000-000000000051';
-- 51 and 52 swap. 53 to 55 move up one place, 56 to 58 move down one. A new row takes the place that 53 left.
create function pg_temp.moved(n integer) returns integer language sql as $$
  select case when n = 51 then 52 when n = 52 then 51 when n in (53, 54) then n + 1 when n = 55 then 60
    when n in (57, 58) then n - 1 when n = 56 then 61 end;
$$;
update restore_old.users set email = format('rf231-key%s@example.test', pg_temp.moved(right(id::text, 2)::int));
update restore_old.identities set provider_id = 'rf231-key' || pg_temp.moved(right(id::text, 2)::int);
update restore_old.checkins set day = '2026-10-01'::date + pg_temp.moved(right(id::text, 2)::int), mood = 5,
  updated_at = now() - interval '12 hours';
update restore_old.review_days set from_day = current_date - pg_temp.moved(right(id::text, 2)::int),
  updated_at = now() - interval '12 hours';
create temporary table new_rows on commit drop as select * from restore_old.users where id::text like '%53';
update new_rows set id = '43000000-0000-4000-8000-000000000059', email = 'rf231-key53@example.test';
insert into restore_old.users select * from new_rows;
insert into restore_old.checkins (id, user_id, day, mood, updated_at, deleted) values
  ('43200000-0000-4000-8000-000000000059', '43000000-0000-4000-8000-000000000051', '2026-10-01'::date + 53, 5,
   now() - interval '12 hours', false);

-- As prepare_restored_server does it: triggers off, except on the tables of Supabase.
create function pg_temp.copy_rows(p_schema text, p_table text, p_from integer, p_to integer) returns void language plpgsql as $$
begin
  if p_schema <> 'auth' then execute format('alter table %I.%I disable trigger user', p_schema, p_table); end if;
  perform private.copy_from_old_database(p_schema, p_table, format('right(o.id::text, 2)::int between %s and %s', p_from, p_to));
  if p_schema <> 'auth' then execute format('alter table %I.%I enable trigger user', p_schema, p_table); end if;
end;
$$;
-- Old rows that are missing here or differ in any column.
create function pg_temp.not_copied(p_schema text, p_table text) returns integer language plpgsql as $$
declare v_count integer;
begin
  execute format('select count(*) from restore_old.%2$I o left join %1$I.%2$I t on t.id = o.id
    where to_jsonb(t) is distinct from to_jsonb(o)', p_schema, p_table) into v_count;
  return v_count;
end;
$$;
select lives_ok($$ select pg_temp.copy_rows('public', 'checkins', 51, 52) $$, 'two check-ins that exchanged days are copied');
select lives_ok($$ select pg_temp.copy_rows('public', 'checkins', 53, 55) $$, 'and three that each moved to the next day');
select lives_ok($$ select pg_temp.copy_rows('public', 'checkins', 56, 58) $$, 'or to the day before');
select lives_ok($$ select pg_temp.copy_rows('public', 'checkins', 59, 59) $$, 'and a new one on the day that was left');
select is(pg_temp.not_copied('public', 'checkins'), 0, 'every one is exactly the old one, with its old time');
select lives_ok($$ select pg_temp.copy_rows('auth', 'users', 51, 52) $$, 'two accounts that exchanged email addresses are copied');
select lives_ok($$ select pg_temp.copy_rows('auth', 'users', 53, 55) $$, 'and three where each took the address of the next');
select lives_ok($$ select pg_temp.copy_rows('auth', 'users', 56, 58) $$, 'or of the one before');
select lives_ok($$ select pg_temp.copy_rows('auth', 'users', 59, 59) $$, 'and a new account with the address that was left');
select is(pg_temp.not_copied('auth', 'users'), 0, 'every account is exactly the old one');
select lives_ok($$ select pg_temp.copy_rows('public', 'review_days', 51, 52) $$, 'the same for another table with answers');
select is(pg_temp.not_copied('public', 'review_days'), 0, 'exactly');
select lives_ok($$ select pg_temp.copy_rows('auth', 'identities', 51, 52) $$, 'and for sign-in methods, whose key can''t be empty');
select is(pg_temp.not_copied('auth', 'identities'), 0, 'exactly');

-- The copy knows three ways to free a value: mark the row as deleted, empty the value, or take the row out and add it again.
-- A new table must fit one of them. The third would take rows of other tables with it if they pointed to this one.
select is_empty($$
  select c.table_name, i.indexrelid::regclass::text
  from private.restored_tables() c
  join pg_index i on i.indrelid = format('%I.%I', c.table_schema, c.table_name)::regclass and i.indisunique and not i.indisprimary
  where i.indexprs is not null
    or case when exists (select 1 from pg_attribute a where a.attrelid = i.indrelid and a.attname = 'deleted')
      then coalesce(pg_get_expr(i.indpred, i.indrelid), '') <> '(NOT deleted)'
      else not exists (select 1 from pg_attribute a where a.attrelid = i.indrelid and a.attnum = any (i.indkey) and not a.attnotnull)
        and exists (select 1 from pg_constraint f where f.contype = 'f' and f.confrelid = i.indrelid) end
$$, 'every unique value in the restored tables can be freed');

select * from finish();
rollback;
