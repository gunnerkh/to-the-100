-- Activities and time with people (step 3c; migration 20270202100000): fixed kinds only and no free text, nothing filled in by
-- the server, a refused row doesn't take the others with it, two phones, deleted rows, the health agreement on every save,
-- what still works after a "no", the export, both deletes, buddies and the copy after a restore.
-- Own rows only: 02. The registry, tombstone, date and row guards: 14, 19, 44 and 65.
-- A = 1111... (agrees, later says no), B = 2222... (agrees), C = 3333... (never agreed).
begin;
create extension if not exists pgtap with schema extensions;
select plan(51);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@example.test'),
  ('22222222-2222-2222-2222-222222222222', 'b@example.test'),
  ('33333333-3333-3333-3333-333333333333', 'c@example.test');
insert into public.user_settings (user_id, consent_market)
  select u.id, 'eu' from auth.users u where u.email like '%@example.test';
insert into public.consents (user_id, purpose, consent_version, language, granted, decided_at)
  select u.id, 'health_processing', '1.0-eu', 'en', true, now() - interval '1 day'
  from auth.users u where u.id in ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222');
insert into public.people_time (id, user_id, day, kind) values
  ('69000000-0000-4000-8000-0000000000b1', '22222222-2222-2222-2222-222222222222', '2026-12-20', 'call');
insert into public.activities (id, user_id, day, activity_type) values
  ('69000000-0000-4000-8000-0000000000b2', '22222222-2222-2222-2222-222222222222', '2026-12-20', 'cycling');

create temporary table pushes (name text primary key, result jsonb) on commit drop;
grant select, insert on pushes to authenticated;

-- Schema -------------------------------------------------------------------------------------------------------------------

select is(public.sync_table_mode('people_time'), 'edit', 'people_time syncs in edit mode');
select is(public.sync_natural_key('people_time'), null::text[], 'it has no natural key: two rows of one day are two moments');
select results_eq(
  $$ select table_name::text collate "default", erase_with_health, include_in_export from private.user_data_tables
     where table_name in ('activities', 'people_time') order by 1 $$,
  $$ values ('activities', true, true), ('people_time', true, true) $$, 'both are exported and go with the health information');
select ok(public.sync_table_needs_health_consent('people_time') and public.sync_table_needs_health_consent('activities'),
  'both need the health agreement');
select is(
  (select string_agg(a.attname::text, ' ' order by a.attname collate "C") from pg_attribute a
   where a.attrelid = 'public.people_time'::regclass and a.attnum > 0 and not a.attisdropped),
  'day deleted device_id id kind updated_at user_id', 'people_time has no column for a name, a text, a note or minutes');
select is_empty(
  $$ select column_name from information_schema.columns where table_schema = 'public' and column_default is not null
       and ((table_name = 'activities' and column_name in ('day', 'activity_type', 'met', 'minutes', 'source'))
         or (table_name = 'people_time' and column_name in ('day', 'kind'))) $$,
  'the server has no value of its own for any answer');
select ok('people_time' in (select t.table_name from private.restored_tables() as t),
  'the copy after a restore takes people_time');
select ok(pg_get_functiondef('public.buddy_shared_status()'::regprocedure) not like '%people_time%'
  and pg_get_functiondef('public.buddy_shared_status()'::regprocedure) not like '%activities%', 'buddies see neither');

-- Kinds --------------------------------------------------------------------------------------------------------------------

select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
set local role authenticated;

insert into pushes select 'kinds', public.sync_push('people_time', jsonb_agg(jsonb_build_object('op', 'insert', 'record',
  jsonb_build_object('id', gen_random_uuid(), 'day', '2026-12-01', 'kind', k, 'deleted', false))))
  from unnest(array['family', 'friends', 'call']) as k;
select is((select jsonb_path_query_array(result, '$.accepted[*].kind') from pushes where name = 'kinds'),
  '["family", "friends", "call"]'::jsonb, 'every kind of time with people is stored');
insert into pushes select 'activity_kinds', public.sync_push('activities', jsonb_agg(jsonb_build_object('op', 'insert', 'record',
  jsonb_build_object('id', gen_random_uuid(), 'day', '2026-12-01', 'activity_type', k, 'deleted', false))))
  from unnest(array['walk', 'cycling', 'housework', 'gardening', 'swimming', 'strength', 'other']) as k;
select is((select jsonb_path_query_array(result, '$.accepted[*].activity_type') from pushes where name = 'activity_kinds'),
  '["walk", "cycling", "housework", "gardening", "swimming", "strength", "other"]'::jsonb, 'every kind of activity is stored');

-- The refused rows are between two good ones. An answer names the row's id and nothing of what was in it.
insert into pushes values ('bad_people', public.sync_push('people_time', $$[
  {"op": "insert", "record": {"id": "69000000-0000-4000-8000-000000000001", "day": "2026-12-02", "kind": "family", "deleted": false}},
  {"op": "insert", "record": {"id": "69000000-0000-4000-8000-000000000002", "day": "2026-12-02", "kind": "lunch with my neighbour", "deleted": false}},
  {"op": "insert", "record": {"id": "69000000-0000-4000-8000-000000000003", "day": "2026-12-02", "kind": "neighbour", "deleted": false}},
  {"op": "insert", "record": {"id": "69000000-0000-4000-8000-000000000004", "day": "2026-12-02", "kind": "Family", "deleted": false}},
  {"op": "insert", "record": {"id": "69000000-0000-4000-8000-000000000005", "day": "2026-12-02", "kind": null, "deleted": false}},
  {"op": "insert", "record": {"id": "69000000-0000-4000-8000-000000000006", "day": null, "kind": "family", "deleted": false}},
  {"op": "insert", "record": {"id": "69000000-0000-4000-8000-000000000007", "day": "2026-12-02", "kind": "call", "deleted": false}}]$$));
select is((select jsonb_path_query_array(result, '$.accepted[*].id') from pushes where name = 'bad_people'),
  '["69000000-0000-4000-8000-000000000001", "69000000-0000-4000-8000-000000000007"]'::jsonb,
  'the rows before and after the refused ones are stored');
select is((select result -> 'rejected' from pushes where name = 'bad_people'),
  (select jsonb_agg(jsonb_build_object('id', '69000000-0000-4000-8000-00000000000' || n, 'reason', 'invalid') order by n)
   from generate_series(2, 6) as n),
  'refused, with only the id and the reason: free text, a new kind, other capitals, no kind, no day');
insert into pushes values ('bad_activities', public.sync_push('activities', $$[
  {"op": "insert", "record": {"id": "69000000-0000-4000-8000-000000000011", "day": "2026-12-02", "activity_type": "walk", "deleted": false}},
  {"op": "insert", "record": {"id": "69000000-0000-4000-8000-000000000012", "day": "2026-12-02", "activity_type": "a walk with my neighbour", "deleted": false}},
  {"op": "insert", "record": {"id": "69000000-0000-4000-8000-000000000013", "day": "2026-12-02", "activity_type": "yoga", "deleted": false}},
  {"op": "insert", "record": {"id": "69000000-0000-4000-8000-000000000014", "day": "2026-12-02", "activity_type": null, "deleted": false}},
  {"op": "insert", "record": {"id": "69000000-0000-4000-8000-000000000015", "day": "2026-12-02", "activity_type": "walk", "minutes": 0, "deleted": false}},
  {"op": "insert", "record": {"id": "69000000-0000-4000-8000-000000000016", "day": "2026-12-02", "activity_type": "walk", "minutes": 20, "deleted": false}}]$$));
select is((select jsonb_path_query_array(result, '$.accepted[*].id') from pushes where name = 'bad_activities'),
  '["69000000-0000-4000-8000-000000000011", "69000000-0000-4000-8000-000000000016"]'::jsonb, 'the same for activities');
select is((select result -> 'rejected' from pushes where name = 'bad_activities'),
  (select jsonb_agg(jsonb_build_object('id', '69000000-0000-4000-8000-00000000001' || n, 'reason', 'invalid') order by n)
   from generate_series(2, 5) as n),
  'refused, with only the id and the reason: free text, a new kind, no kind, 0 minutes');
insert into pushes values ('bad_edit', public.sync_push('activities', $$[{"op": "update", "record": {
  "id": "69000000-0000-4000-8000-000000000011", "activity_type": "a walk with my neighbour"}}]$$));
select is((select result -> 'rejected' from pushes where name = 'bad_edit'),
  '[{"id": "69000000-0000-4000-8000-000000000011", "reason": "invalid"}]'::jsonb, 'an edit can''t bring free text in');
insert into pushes values ('extra_field', public.sync_push('people_time', $$[{"op": "insert", "record": {
  "id": "69000000-0000-4000-8000-000000000008", "day": "2026-12-02", "kind": "call", "note": "my neighbour", "minutes": 30, "deleted": false}}]$$));
select is((select (result -> 'accepted' -> 0) - 'updated_at' from pushes where name = 'extra_field'),
  '{"id": "69000000-0000-4000-8000-000000000008", "day": "2026-12-02", "kind": "call", "deleted": false, "device_id": null}'::jsonb,
  'a field the table doesn''t have is left out, not stored');

-- Nothing is filled in -----------------------------------------------------------------------------------------------------

select is(
  (select (result -> 'accepted' -> 0) - 'updated_at' from pushes where name = 'bad_activities'),
  '{"id": "69000000-0000-4000-8000-000000000011", "day": "2026-12-02", "activity_type": "walk", "met": null, "minutes": null,
    "source": null, "deleted": false, "device_id": null}'::jsonb,
  'an activity without MET, minutes and source is stored, and all three stay empty');
insert into pushes values ('edit', public.sync_push('activities', $$[{"op": "update", "record": {
  "id": "69000000-0000-4000-8000-000000000016", "minutes": null}}]$$));
select is((select result -> 'accepted' -> 0 -> 'minutes' from pushes where name = 'edit'), 'null'::jsonb,
  'minutes can be taken out again');
insert into pushes values ('older_shape', public.sync_push('activities', $$[{"op": "insert", "record": {
  "id": "69000000-0000-4000-8000-000000000017", "day": "2026-12-02", "activity_type": "walk", "met": 3.5, "minutes": 30,
  "source": "tap", "deleted": false}}]$$));
select is((select jsonb_build_array(result -> 'accepted' -> 0 -> 'met', result -> 'accepted' -> 0 -> 'minutes',
    result -> 'accepted' -> 0 -> 'source') from pushes where name = 'older_shape'), '[3.5, 30, "tap"]'::jsonb,
  'a row with all three is stored as before');

-- Two phones, and deleting ---------------------------------------------------------------------------------------------------

insert into pushes values
  ('phone_a', public.sync_push('people_time', $$[{"op": "insert", "record": {"id": "69000000-0000-4000-8000-000000000021",
    "day": "2026-12-03", "kind": "friends", "deleted": false, "device_id": "phone-a"}}]$$)),
  ('phone_b', public.sync_push('people_time', $$[{"op": "insert", "record": {"id": "69000000-0000-4000-8000-000000000022",
    "day": "2026-12-03", "kind": "friends", "deleted": false, "device_id": "phone-b"}}]$$));
select is((select jsonb_build_array(jsonb_array_length(result -> 'accepted'), result -> 'rekeyed') from pushes where name = 'phone_b'),
  '[1, []]'::jsonb, 'the same kind on the same day from a second phone is a row of its own');
select is((select count(*)::int from public.people_time where day = '2026-12-03'), 2, 'and both are there');
insert into pushes values ('last_wins', public.sync_push('people_time', $$[{"op": "update", "record": {
  "id": "69000000-0000-4000-8000-000000000021", "kind": "family", "device_id": "phone-b"}}]$$));
select is((select kind from public.people_time where id = '69000000-0000-4000-8000-000000000021'), 'family',
  'of two edits of one row the last counts');

insert into pushes values ('delete', public.sync_push('people_time', $$[{"op": "update", "record": {
  "id": "69000000-0000-4000-8000-000000000021", "day": "2026-12-03", "kind": "family", "deleted": true, "device_id": "phone-a"}}]$$));
select is((select (result -> 'accepted' -> 0) - 'updated_at' from pushes where name = 'delete'),
  '{"id": "69000000-0000-4000-8000-000000000021", "day": null, "kind": null, "deleted": true, "device_id": "phone-a"}'::jsonb,
  'a deleted row keeps neither the day nor the kind');
insert into pushes values ('late_edit', public.sync_push('people_time', $$[{"op": "update", "record": {
  "id": "69000000-0000-4000-8000-000000000021", "day": "2026-12-03", "kind": "call", "deleted": false, "device_id": "phone-b"}}]$$));
select results_eq($$ select deleted, day, kind from public.people_time where id = '69000000-0000-4000-8000-000000000021' $$,
  $$ values (true, null::date, null::text) $$, 'a late edit from another phone doesn''t bring it back');
insert into pushes values ('foreign', public.sync_push('people_time', $$[{"op": "update", "record": {
  "id": "69000000-0000-4000-8000-0000000000b1", "deleted": true}}]$$));
select is((select result -> 'dropped' from pushes where name = 'foreign'), '["69000000-0000-4000-8000-0000000000b1"]'::jsonb,
  'another person''s row can''t be deleted');

reset role;
alter table public.people_time disable trigger user;
update public.people_time set updated_at = now() - interval '1 hour';
alter table public.people_time enable trigger user;
set local role authenticated;
select is((select jsonb_build_array(count(*), count(*) filter (where (r ->> 'deleted')::boolean),
    count(*) filter (where r ->> 'id' like '%b1')) from jsonb_array_elements(public.sync_pull('people_time', null, 100) -> 'records') as r),
  '[8, 1, 0]'::jsonb, 'a new phone gets A''s seven rows and the deleted one, nothing of B');

-- No agreement ---------------------------------------------------------------------------------------------------------------

select set_config('request.jwt.claims', '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}', true);
select throws_ok($$ select public.sync_push('people_time', '[{"op": "insert", "record": {"id": "69000000-0000-4000-8000-000000000031",
  "day": "2026-12-04", "kind": "call", "deleted": false}}]') $$, 'PT403', 'consent_required', 'never agreed: time with people is not taken');
select throws_ok($$ select public.sync_push('activities', '[{"op": "insert", "record": {"id": "69000000-0000-4000-8000-000000000032",
  "day": "2026-12-04", "activity_type": "walk", "deleted": false}}]') $$, 'PT403', 'consent_required', 'nor is an activity');
select throws_ok($$ select public.sync_push('people_time', '[]') $$, 'PT403', 'consent_required', 'an empty push is refused too');
select throws_ok($$ select public.sync_pull('people_time', null, 10) $$, 'PT403', 'consent_required', 'and nothing is sent');

-- A says no. ------------------------------------------------------------------------------------------------------------------
reset role;
insert into public.consents (user_id, purpose, consent_version, language, granted, decided_at) values
  ('11111111-1111-1111-1111-111111111111', 'health_processing', '1.0-eu', 'en', false, now());
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
set local role authenticated;

select throws_ok($$ select public.sync_push('people_time', '[{"op": "insert", "record": {"id": "69000000-0000-4000-8000-000000000033",
  "day": "2026-12-04", "kind": "call", "deleted": false}}]') $$, 'PT403', 'consent_required', 'after a "no" a new row is refused');
select throws_ok($$ select public.sync_push('activities', '[{"op": "update", "record": {"id": "69000000-0000-4000-8000-000000000011",
  "minutes": 10}}]') $$, 'PT403', 'consent_required', 'so is an edit');
select throws_ok($$ select public.sync_push('people_time', '[
  {"op": "update", "record": {"id": "69000000-0000-4000-8000-000000000001", "deleted": true}},
  {"op": "update", "record": {"id": "69000000-0000-4000-8000-000000000007", "kind": "family"}}]') $$, 'PT403', 'consent_required',
  'a delete doesn''t let an edit through with it');
select throws_ok($$ select public.sync_push('people_time', '[{"op": "insert", "record": {"id": "69000000-0000-4000-8000-000000000034",
  "deleted": true}}]') $$, 'PT403', 'consent_required', 'nor is a row stored that the server never had');
select throws_ok($$ select public.sync_push('checkins', '[{"op": "update", "record": {"id": "69000000-0000-4000-8000-000000000035",
  "deleted": true}}]') $$, 'PT403', 'consent_required', 'other health tables are as before');
select throws_ok($$ select public.sync_push('people_time', '{"op": "update"}') $$, 'PT403', 'consent_required',
  'something that isn''t a list is refused the same way');
select is((select count(*)::int from public.people_time where not deleted), 7, 'nothing changed by any of these');

insert into pushes values
  ('no_people', public.sync_push('people_time', $$[{"op": "update", "record": {"id": "69000000-0000-4000-8000-000000000001",
    "day": "2026-12-02", "kind": "family", "deleted": true, "device_id": "phone-a"}}]$$)),
  ('no_activity', public.sync_push('activities', $$[{"op": "update", "record": {"id": "69000000-0000-4000-8000-000000000011",
    "deleted": true}}]$$));
select is((select (result -> 'accepted' -> 0) - 'updated_at' from pushes where name = 'no_people'),
  '{"id": "69000000-0000-4000-8000-000000000001", "day": null, "kind": null, "deleted": true, "device_id": "phone-a"}'::jsonb,
  'after a "no" one row can still be deleted, and nothing of it is kept');
select results_eq(
  $$ select deleted, day, activity_type from public.activities where id = '69000000-0000-4000-8000-000000000011' $$,
  $$ values (true, null::date, null::text) $$, 'an activity too');
insert into pushes values ('no_foreign', public.sync_push('activities', $$[{"op": "update", "record": {
  "id": "69000000-0000-4000-8000-0000000000b2", "deleted": true}}]$$));
select is((select result -> 'dropped' from pushes where name = 'no_foreign'), '["69000000-0000-4000-8000-0000000000b2"]'::jsonb,
  'but never another person''s');
reset role;

-- Export, after the "no" -------------------------------------------------------------------------------------------------------

set local role service_role;
create temporary table export_a on commit drop as
  select public.export_user_data('11111111-1111-1111-1111-111111111111') -> 'tables' as tables;
reset role;
select is((select jsonb_build_array(jsonb_array_length(tables -> 'people_time'), jsonb_array_length(tables -> 'activities')) from export_a),
  '[6, 9]'::jsonb, 'after a "no" the export still has the live rows of both, without the deleted ones');
select is((select r - '{id,updated_at,device_id,deleted,user_id}'::text[] from export_a, jsonb_array_elements(tables -> 'people_time') as r
    where r ->> 'id' = '69000000-0000-4000-8000-000000000007'),
  '{"day": "2026-12-02", "kind": "call"}'::jsonb, 'with the day and the kind');

-- Delete my health information, after the "no" -----------------------------------------------------------------------------------

set local role authenticated;
select is(public.erase_my_health_data(gen_random_uuid()), 1, 'after a "no" A can delete the health information');
select is_empty($$ select id from public.people_time union all select id from public.activities $$,
  'every row of both is gone, the deleted ones too');
select throws_ok($$ select public.sync_push('people_time', '[{"op": "insert", "record": {"id": "69000000-0000-4000-8000-000000000007",
  "day": "2026-12-02", "kind": "call", "deleted": false}}]', 0) $$, 'PT409', 'health_erased',
  'a phone that hasn''t seen the delete can''t send old rows back');
select throws_ok($$ select public.sync_push('people_time', '[{"op": "update", "record": {"id": "69000000-0000-4000-8000-000000000007",
  "deleted": true}}]', 0) $$, 'PT409', 'health_erased', 'and learns of it when it only deletes');
reset role;
select is((select count(*)::int from public.people_time) + (select count(*)::int from public.activities), 2, 'B''s rows are untouched');

-- Delete the account -------------------------------------------------------------------------------------------------------------

set local role service_role;
select public.delete_user_data('22222222-2222-2222-2222-222222222222');
reset role;
select is_empty($$ select id from public.people_time union all select id from public.activities $$, 'account deletion removes both');

-- The check is closed to app users.
select ok(has_function_privilege('sync_writer', 'private.only_deletes_logs(text, jsonb)', 'execute')
  and not has_function_privilege('authenticated', 'private.only_deletes_logs(text, jsonb)', 'execute')
  and not has_function_privilege('anon', 'private.only_deletes_logs(text, jsonb)', 'execute'), 'only sync_push asks whether a push only deletes');
select ok((select p.prosecdef and pg_get_userbyid(p.proowner) = 'sync_writer' and p.proconfig = array['search_path=""']
  from pg_proc p where p.oid = 'public.sync_push(text, jsonb, integer, uuid)'::regprocedure),
  'sync_push keeps its owner, security definer and the empty search path');
select ok((select not bool_or(m.inherit_option) and bool_or(m.set_option) from pg_auth_members m
  where m.roleid = 'sync_writer'::regrole and m.member = 'postgres'::regrole), 'postgres doesn''t inherit sync_writer');

select * from finish();
rollback;
