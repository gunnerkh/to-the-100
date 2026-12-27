-- Confirmed sleep times in checkins (RF-210 part S; docs/architecture/rf210-answers-sync.md section 5; migration
-- 20270108200000): values, an older app that doesn't name them, clearing, two phones, own rows only, the health
-- agreement, the export, both deletes, nothing for buddies, and times sent only if there are none, which leave a cleared night empty (RF-227). Tombstone guard: 19. Exact wire record without times: 06.
-- A = 1111... (consent, two phones, erases), B = 2222... (consent), C = 3333... (no health consent).
begin;
create extension if not exists pgtap with schema extensions;
select plan(46);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@example.test'),
  ('22222222-2222-2222-2222-222222222222', 'b@example.test'),
  ('33333333-3333-3333-3333-333333333333', 'c@example.test');
insert into public.user_settings (user_id, consent_market)
  select u.id, 'eu' from auth.users u where u.email like '%@example.test';
insert into public.consents (user_id, purpose, consent_version, language, granted, decided_at)
  select u.id, 'health_processing', '1.0-eu', 'en', true, now() - interval '1 day'
  from auth.users u where u.id in ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222');
insert into public.checkins (id, user_id, day, sleep_start, sleep_end) values
  ('f5000000-0000-0000-0000-0000000000b1', '22222222-2222-2222-2222-222222222222', '2026-12-26', '2026-12-25T21:00:00Z', '2026-12-26T05:00:00Z');

create temporary table pushes (name text primary key, result jsonb) on commit drop;
grant select, insert on pushes to authenticated;

-- Values --------------------------------------------------------------------------------------------------------------

select col_type_is('public', 'checkins', 'sleep_start', 'timestamp with time zone', 'sleep_start is a time');
select col_type_is('public', 'checkins', 'sleep_end', 'timestamp with time zone', 'sleep_end is a time');

select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
set local role authenticated;

insert into pushes values ('bad', public.sync_push('checkins', $$[
  {"op": "insert", "record": {"id": "f5000000-0000-0000-0000-000000000001", "day": "2026-12-01", "deleted": false, "sleep_start": "2026-11-30T22:00:00Z", "sleep_end": null}},
  {"op": "insert", "record": {"id": "f5000000-0000-0000-0000-000000000002", "day": "2026-12-02", "deleted": false, "sleep_start": null, "sleep_end": "2026-12-02T06:00:00Z"}},
  {"op": "insert", "record": {"id": "f5000000-0000-0000-0000-000000000003", "day": "2026-12-03", "deleted": false, "sleep_start": "2026-12-03T06:00:01Z", "sleep_end": "2026-12-03T06:00:00Z"}},
  {"op": "insert", "record": {"id": "f5000000-0000-0000-0000-000000000004", "day": "2026-12-04", "deleted": false, "sleep_start": "2026-12-03T05:00:00Z", "sleep_end": "2026-12-04T06:00:01Z"}},
  {"op": "insert", "record": {"id": "f5000000-0000-0000-0000-000000000005", "day": "2026-12-05", "deleted": false, "sleep_start": "2026-12-03T16:00:00Z", "sleep_end": "2026-12-03T23:59:59Z"}},
  {"op": "insert", "record": {"id": "f5000000-0000-0000-0000-000000000006", "day": "2026-12-06", "deleted": false, "sleep_start": "2026-12-07T20:00:00Z", "sleep_end": "2026-12-08T00:00:00Z"}},
  {"op": "insert", "record": {"id": "f5000000-0000-0000-0000-000000000007", "day": "2026-12-07", "deleted": false, "sleep_start": "late", "sleep_end": "early"}}]$$));
select is(
  (select array_agg(r ->> 'reason') from pushes, jsonb_array_elements(result -> 'rejected') as r where name = 'bad'),
  array_fill('invalid'::text, array[7]),
  'refused: only one time, an end before the start, over 25 hours, another night (before and after), no time at all');
insert into pushes values ('good', public.sync_push('checkins', $$[
  {"op": "insert", "record": {"id": "f5000000-0000-0000-0000-000000000011", "day": "2026-12-11", "deleted": false, "sleep_start": "2026-12-11T06:00:00Z", "sleep_end": "2026-12-11T06:00:00Z"}},
  {"op": "insert", "record": {"id": "f5000000-0000-0000-0000-000000000012", "day": "2026-12-12", "deleted": false, "sleep_start": "2026-12-11T05:00:00Z", "sleep_end": "2026-12-12T06:00:00Z"}},
  {"op": "insert", "record": {"id": "f5000000-0000-0000-0000-000000000013", "day": "2026-12-13", "deleted": false, "sleep_start": "2026-12-12T00:00:00+09:00", "sleep_end": "2026-12-13T06:00:00+09:00"}},
  {"op": "insert", "record": {"id": "f5000000-0000-0000-0000-000000000014", "day": "2026-12-14", "deleted": false, "sleep_start": "2026-12-14T08:00:00-10:00", "sleep_end": "2026-12-14T23:45:00-10:00"}}]$$));
select is((select jsonb_array_length(result -> 'accepted') from pushes where name = 'good'), 3,
  'accepted: 0 hours, 25 hours, a night in Honolulu that ends the next day in UTC');
select is((select result -> 'rejected' from pushes where name = 'good'),
  '[{"id": "f5000000-0000-0000-0000-000000000013", "reason": "invalid"}]'::jsonb, 'and 30 hours in Tokyo is refused');
insert into pushes values ('tokyo', public.sync_push('checkins', $$[
  {"op": "insert", "record": {"id": "f5000000-0000-0000-0000-000000000013", "day": "2026-12-13", "deleted": false, "sleep_start": "2026-12-12T23:00:00+09:00", "sleep_end": "2026-12-13T06:00:00+09:00"}}]$$));
select is((select jsonb_array_length(result -> 'accepted') from pushes where name = 'tokyo'), 1,
  'accepted: a night in Tokyo that ends the day before in UTC');

-- An older app, clearing, two phones --------------------------------------------------------------------------------------

insert into pushes values ('confirm', public.sync_push('checkins', $$[{"op": "insert", "record": {
  "id": "f5000000-0000-0000-0000-0000000000a1", "day": "2026-12-26", "mood": 4, "deleted": false, "device_id": "phone-a",
  "sleep_start": "2026-12-25T22:00:00.000Z", "sleep_end": "2026-12-26T06:00:00.000Z"}}]$$));
select results_eq(
  $$ select (result -> 'accepted' -> 0 ->> 'sleep_start')::timestamptz, (result -> 'accepted' -> 0 ->> 'sleep_end')::timestamptz from pushes where name = 'confirm' $$,
  $$ values ('2026-12-25T22:00:00Z'::timestamptz, '2026-12-26T06:00:00Z'::timestamptz) $$,
  'the answer to the phone has both times');

insert into pushes values ('old_update', public.sync_push('checkins', $$[{"op": "update", "record": {
  "id": "f5000000-0000-0000-0000-0000000000a1", "day": "2026-12-26", "mood": 2, "deleted": false, "device_id": "old-app"}}]$$));
select results_eq(
  $$ select mood::int, sleep_start, sleep_end from public.checkins where day = '2026-12-26' $$,
  $$ values (2, '2026-12-25T22:00:00Z'::timestamptz, '2026-12-26T06:00:00Z'::timestamptz) $$,
  'an older app that does not name the times leaves them');
insert into pushes values ('old_insert', public.sync_push('checkins', $$[{"op": "insert", "record": {
  "id": "f5000000-0000-0000-0000-0000000000a2", "day": "2026-12-26", "mood": 3, "deleted": false, "device_id": "old-app"}}]$$));
select is((select result -> 'rekeyed' -> 0 -> 'record' ->> 'id' from pushes where name = 'old_insert'),
  'f5000000-0000-0000-0000-0000000000a1', 'its own new check-in for the day lands on the saved one');
select results_eq(
  $$ select mood::int, sleep_start from public.checkins where day = '2026-12-26' $$,
  $$ values (3, '2026-12-25T22:00:00Z'::timestamptz) $$,
  'and leaves the times too');

insert into pushes values ('phone_b', public.sync_push('checkins', $$[{"op": "insert", "record": {
  "id": "f5000000-0000-0000-0000-0000000000a3", "day": "2026-12-26", "mood": 3, "deleted": false, "device_id": "phone-b",
  "sleep_start": "2026-12-25T23:30:00.000Z", "sleep_end": "2026-12-26T05:00:00.000Z"}}]$$));
select results_eq(
  $$ select sleep_start, sleep_end from public.checkins where day = '2026-12-26' $$,
  $$ values ('2026-12-25T23:30:00Z'::timestamptz, '2026-12-26T05:00:00Z'::timestamptz) $$,
  'two phones, one night: the last change wins, both times together');
insert into pushes values ('one_time', public.sync_push('checkins', $$[{"op": "update", "record": {
  "id": "f5000000-0000-0000-0000-0000000000a1", "sleep_start": null}}]$$));
select is((select result -> 'rejected' from pushes where name = 'one_time'),
  '[{"id": "f5000000-0000-0000-0000-0000000000a1", "reason": "invalid"}]'::jsonb, 'one time cannot be cleared alone');

insert into pushes values ('clear', public.sync_push('checkins', $$[{"op": "update", "record": {
  "id": "f5000000-0000-0000-0000-0000000000a1", "sleep_start": null, "sleep_end": null}}]$$));
select results_eq(
  $$ select mood::int, sleep_start, sleep_end from public.checkins where day = '2026-12-26' $$,
  $$ values (3, null::timestamptz, null::timestamptz) $$,
  'null clears both times, and nothing else');

-- A phone that hadn't heard of the clear sends its times from before the update (RF-227).
insert into pushes values ('import_cleared', public.sync_push('checkins', $$[{"op": "update", "record": {
  "id": "f5000000-0000-0000-0000-0000000000a1", "sleep_start": "2026-12-25T20:00:00Z", "sleep_end": "2026-12-26T04:00:00Z", "sleep_only_if_empty": true}}]$$));
select results_eq(
  $$ select r -> 'sleep_start', r -> 'sleep_end', r -> 'sleep_cleared' from (select result -> 'accepted' -> 0 as r from pushes where name = 'import_cleared') a $$,
  $$ values ('null'::jsonb, 'null'::jsonb, 'true'::jsonb) $$,
  'an import leaves a cleared night empty, and its answer says that it was cleared');
insert into pushes values ('import_cleared_again', public.sync_push('checkins', $$[
  {"op": "update", "record": {"id": "f5000000-0000-0000-0000-0000000000a1", "mood": 3, "sleep_cleared": false}},
  {"op": "update", "record": {"id": "f5000000-0000-0000-0000-0000000000a1", "sleep_start": "2026-12-25T20:00:00Z", "sleep_end": "2026-12-26T04:00:00Z", "sleep_only_if_empty": true, "sleep_cleared": null}}]$$));
select results_eq(
  $$ select mood::int, sleep_end, sleep_cleared from public.checkins where day = '2026-12-26' $$,
  $$ values (3, null::timestamptz, true) $$,
  'also after another answer, and a phone cannot say that it was not cleared');
insert into pushes values ('confirm_again', public.sync_push('checkins', $$[{"op": "update", "record": {
  "id": "f5000000-0000-0000-0000-0000000000a1", "sleep_start": "2026-12-25T22:00:00Z", "sleep_end": "2026-12-26T06:00:00Z"}}]$$));
select is((select sleep_end from public.checkins where day = '2026-12-26'), '2026-12-26T06:00:00Z'::timestamptz,
  'and they can be confirmed again');
select is((select sleep_cleared from public.checkins where day = '2026-12-26'), null, 'then the night no longer counts as cleared');

-- Times sent only if there are none yet (RF-227). Other phones may have saved the night since the sender's last download.
select ok(
  exists (select 1 from information_schema.columns col
    where col.table_schema = 'public' and col.table_name = 'checkins' and col.column_name = 'sleep_only_if_empty'
      and col.is_nullable = 'YES' and col.column_default is null),
  'the marker can be left out');
insert into pushes values ('import_late', public.sync_push('checkins', $$[{"op": "update", "record": {
  "id": "f5000000-0000-0000-0000-0000000000a1", "sleep_start": "2026-12-25T20:00:00Z", "sleep_end": "2026-12-26T04:00:00Z", "sleep_only_if_empty": true}}]$$));
select results_eq(
  $$ select mood::int, sleep_start, sleep_end, sleep_only_if_empty from public.checkins where day = '2026-12-26' $$,
  $$ values (3, '2026-12-25T22:00:00Z'::timestamptz, '2026-12-26T06:00:00Z'::timestamptz, null::boolean) $$,
  'an import leaves saved times and the other answers, and the marker is not stored');
select results_eq(
  $$ select (result -> 'accepted' -> 0 ->> 'sleep_end')::timestamptz, (result -> 'accepted' -> 0 ->> 'mood')::int from pushes where name = 'import_late' $$,
  $$ values ('2026-12-26T06:00:00Z'::timestamptz, 3) $$,
  'and its answer has what the account has');
insert into pushes values ('import_first', public.sync_push('checkins', $$[
  {"op": "insert", "record": {"id": "f5000000-0000-0000-0000-000000000021", "day": "2026-12-21", "mood": 5, "deleted": false}},
  {"op": "update", "record": {"id": "f5000000-0000-0000-0000-000000000021", "sleep_start": "2026-12-20T22:00:00Z", "sleep_end": "2026-12-21T06:00:00Z", "sleep_only_if_empty": true}}]$$));
select results_eq(
  $$ select mood::int, sleep_start, sleep_end, sleep_only_if_empty from public.checkins where day = '2026-12-21' $$,
  $$ values (5, '2026-12-20T22:00:00Z'::timestamptz, '2026-12-21T06:00:00Z'::timestamptz, null::boolean) $$,
  'an import fills a night without times, and nothing else');
insert into pushes values ('import_false', public.sync_push('checkins', $$[{"op": "update", "record": {
  "id": "f5000000-0000-0000-0000-000000000021", "sleep_start": "2026-12-20T23:00:00Z", "sleep_end": "2026-12-21T07:00:00Z", "sleep_only_if_empty": false}}]$$));
select results_eq(
  $$ select sleep_end, sleep_only_if_empty from public.checkins where day = '2026-12-21' $$,
  $$ values ('2026-12-21T07:00:00Z'::timestamptz, null::boolean) $$,
  'false is an ordinary change, and is not stored either');
insert into pushes values ('import_insert', public.sync_push('checkins', $$[
  {"op": "insert", "record": {"id": "f5000000-0000-0000-0000-000000000022", "day": "2026-12-22", "deleted": false, "sleep_start": "2026-12-21T22:00:00Z", "sleep_end": "2026-12-22T06:00:00Z", "sleep_only_if_empty": true}},
  {"op": "insert", "record": {"id": "f5000000-0000-0000-0000-000000000023", "day": "2026-12-21", "deleted": false, "sleep_start": "2026-12-20T20:00:00Z", "sleep_end": "2026-12-21T04:00:00Z", "sleep_only_if_empty": true}}]$$));
select results_eq(
  $$ select day, sleep_end, sleep_only_if_empty from public.checkins where day in ('2026-12-21', '2026-12-22') order by day $$,
  $$ values ('2026-12-21'::date, '2026-12-21T07:00:00Z'::timestamptz, null::boolean), ('2026-12-22'::date, '2026-12-22T06:00:00Z'::timestamptz, null::boolean) $$,
  'as a new check-in: saved for a new day, and the saved times stay when it lands on another phone''s');
insert into pushes values ('import_bad', public.sync_push('checkins', $$[{"op": "update", "record": {
  "id": "f5000000-0000-0000-0000-000000000022", "sleep_start": "2026-12-22T09:00:00Z", "sleep_end": null, "sleep_only_if_empty": true}}]$$));
select is((select jsonb_array_length(result -> 'accepted') from pushes where name = 'import_bad'), 1,
  'saved times also stay when the import itself could not be saved');
insert into pushes values ('import_tidy', public.sync_push('checkins', $$[
  {"op": "update", "record": {"id": "f5000000-0000-0000-0000-000000000021", "deleted": true, "sleep_start": "2026-12-20T20:00:00Z", "sleep_end": "2026-12-21T04:00:00Z", "sleep_only_if_empty": true}},
  {"op": "update", "record": {"id": "f5000000-0000-0000-0000-000000000022", "deleted": true}},
  {"op": "update", "record": {"id": "f5000000-0000-0000-0000-000000000022", "sleep_start": "2026-12-21T22:00:00Z", "sleep_end": "2026-12-22T06:00:00Z", "sleep_only_if_empty": true}}]$$));
select results_eq(
  $$ select day, deleted, sleep_end from public.checkins where day in ('2026-12-21', '2026-12-22') order by day $$,
  $$ values ('2026-12-21'::date, true, null::timestamptz), ('2026-12-22'::date, true, null::timestamptz) $$,
  'an import brings nothing back to a deleted check-in');
select is_empty($$ select 1 from public.checkins where deleted and sleep_cleared is not null $$,
  'and a deleted check-in keeps nothing about cleared times');

-- A deleted check-in.
insert into pushes values ('delete', public.sync_push('checkins', $$[{"op": "update", "record": {
  "id": "f5000000-0000-0000-0000-000000000011", "deleted": true,
  "sleep_start": "2026-12-11T06:00:00Z", "sleep_end": "2026-12-11T06:00:00Z"}}]$$));
select results_eq(
  $$ select deleted, sleep_start, sleep_end from public.checkins where day = '2026-12-11' $$,
  $$ values (true, null::timestamptz, null::timestamptz) $$, 'a deleted check-in keeps no times');

-- Own rows only -----------------------------------------------------------------------------------------------------------

select is_empty($$ select 1 from public.checkins where user_id = '22222222-2222-2222-2222-222222222222' $$,
  'A cannot read B''s times');
insert into pushes values ('foreign', public.sync_push('checkins', $$[{"op": "update", "record": {
  "id": "f5000000-0000-0000-0000-0000000000b1", "sleep_start": null, "sleep_end": null}}]$$));
select is((select result -> 'dropped' from pushes where name = 'foreign'), '["f5000000-0000-0000-0000-0000000000b1"]'::jsonb,
  'A cannot clear B''s times');
reset role;
select is((select sleep_end from public.checkins where user_id = '22222222-2222-2222-2222-222222222222'), '2026-12-26T05:00:00Z'::timestamptz,
  'B''s times are as they were');

alter table public.checkins disable trigger user;
update public.checkins set updated_at = now() - interval '1 hour';
alter table public.checkins enable trigger user;
set local role authenticated;
select set_eq(
  $$ select r ->> 'day' as day, (r ->> 'sleep_end')::timestamptz as sleep_end from jsonb_array_elements(public.sync_pull('checkins', null, 100) -> 'records') as r $$,
  $$ values ('2026-12-11', null::timestamptz), ('2026-12-21', null), ('2026-12-22', null), ('2026-12-12', '2026-12-12T06:00:00Z'), ('2026-12-13', '2026-12-12T21:00:00Z'),
            ('2026-12-14', '2026-12-15T09:45:00Z'), ('2026-12-26', '2026-12-26T06:00:00Z') $$,
  'a new phone gets A''s times, nothing of B');
reset role;

-- Buddies -----------------------------------------------------------------------------------------------------------------

select is_empty(
  $$ select table_name, column_name from information_schema.columns c join information_schema.views v using (table_schema, table_name)
     where table_schema = 'public' and column_name like '%sleep%' $$,
  'no view has a sleep column');
select is_empty(
  $$ select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace and pg_get_function_result(p.oid) ilike '%sleep%' $$,
  'no function returns one');
select unalike(pg_get_functiondef('public.buddy_shared_status()'::regprocedure), '%sleep_%', 'buddy_shared_status does not read the times');
select unalike(pg_get_viewdef('public.shared_status'::regclass), '%sleep_%', 'shared_status does not read them');

-- No agreement --------------------------------------------------------------------------------------------------------------

select set_config('request.jwt.claims',
  '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}', true);
set local role authenticated;
select throws_ok(
  $$ select public.sync_push('checkins', '[{"op": "insert", "record": {"id": "f5000000-0000-0000-0000-0000000000c1", "day": "2026-12-26", "deleted": false, "sleep_start": "2026-12-25T22:00:00Z", "sleep_end": "2026-12-26T06:00:00Z"}}]'::jsonb) $$,
  'PT403', 'consent_required', 'no health agreement: the times are not taken');
select throws_ok($$ select public.sync_pull('checkins', null, 10) $$, 'PT403', 'consent_required',
  'no health agreement: the times are not sent');
reset role;

-- Export ----------------------------------------------------------------------------------------------------------------

set local role service_role;
select set_eq(
  $$ select r ->> 'day' as day, (r ->> 'sleep_start')::timestamptz as sleep_start
     from jsonb_array_elements(public.export_user_data('11111111-1111-1111-1111-111111111111') -> 'tables' -> 'checkins') as r $$,
  $$ values ('2026-12-12', '2026-12-11T05:00:00Z'::timestamptz), ('2026-12-13', '2026-12-12T14:00:00Z'),
            ('2026-12-14', '2026-12-14T18:00:00Z'), ('2026-12-26', '2026-12-25T22:00:00Z') $$,
  'the export has A''s times only');
select is_empty(
  $$ select 1 from jsonb_each(public.export_user_data('11111111-1111-1111-1111-111111111111') -> 'tables') as t,
     jsonb_array_elements(t.value) as r where r ?| array['sleep_only_if_empty', 'sleep_cleared'] $$,
  'and not the two columns that only sync needs');
select ok(
  (select bool_and(r ? 'mood' and r ? 'done_at' and r ? 'user_id') from jsonb_array_elements(public.export_user_data('11111111-1111-1111-1111-111111111111') -> 'tables' -> 'checkins') as r),
  'every other column is still in it');
reset role;

-- Delete my health information ------------------------------------------------------------------------------------------

select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
set local role authenticated;
select is(public.erase_my_health_data(gen_random_uuid()), 1, 'A deletes the health information');
select is_empty($$ select 1 from public.checkins $$, 'every check-in with its times is gone');
select throws_ok(
  $$ select public.sync_push('checkins', '[{"op": "insert", "record": {"id": "f5000000-0000-0000-0000-0000000000e1", "day": "2026-12-26", "deleted": false, "sleep_start": "2026-12-25T22:00:00Z", "sleep_end": "2026-12-26T06:00:00Z"}}]'::jsonb, 0) $$,
  'PT409', 'health_erased', 'times that waited on another phone cannot come back');
reset role;
select is((select count(*)::int from public.checkins where user_id = '22222222-2222-2222-2222-222222222222' and sleep_end is not null), 1,
  'B''s times are untouched');

-- Delete the account ------------------------------------------------------------------------------------------------------

set local role service_role;
select public.delete_user_data('22222222-2222-2222-2222-222222222222');
reset role;
select is_empty($$ select 1 from public.checkins where user_id = '22222222-2222-2222-2222-222222222222' $$,
  'account deletion removes the times');

-- A phone may also say that a night was cleared (RF-231): after a restore the server can have lost the night it knew.
-- Last, because A has no check-ins left here (health epoch 1).
set local role authenticated;
insert into pushes values ('mark', public.sync_push('checkins', $$[
  {"op": "insert", "record": {"id": "f5000000-0000-0000-0000-000000000031", "day": "2026-11-21", "deleted": false, "sleep_start": null, "sleep_end": null, "sleep_cleared": true}},
  {"op": "insert", "record": {"id": "f5000000-0000-0000-0000-000000000032", "day": "2026-11-22", "deleted": false, "sleep_start": "2026-11-21T22:00:00Z", "sleep_end": "2026-11-22T06:00:00Z", "sleep_cleared": true}},
  {"op": "insert", "record": {"id": "f5000000-0000-0000-0000-000000000033", "day": "2026-11-23", "deleted": false, "sleep_start": null, "sleep_end": null}},
  {"op": "insert", "record": {"id": "f5000000-0000-0000-0000-000000000034", "day": "2026-11-24", "deleted": false, "sleep_start": null, "sleep_end": null, "sleep_cleared": false}},
  {"op": "insert", "record": {"id": "f5000000-0000-0000-0000-000000000035", "day": "2026-11-25", "deleted": true, "sleep_cleared": true}},
  {"op": "insert", "record": {"id": "f5000000-0000-0000-0000-000000000036", "day": "2026-11-26", "deleted": false}},
  {"op": "update", "record": {"id": "f5000000-0000-0000-0000-000000000036", "sleep_start": null, "sleep_end": null, "sleep_cleared": true}},
  {"op": "update", "record": {"id": "f5000000-0000-0000-0000-000000000031", "sleep_start": "2026-11-20T22:00:00Z", "sleep_end": "2026-11-21T06:00:00Z", "sleep_only_if_empty": true}}]$$, 1));
select results_eq(
  $$ select extract(day from day)::int, sleep_end is not null, sleep_cleared from public.checkins where day between '2026-11-21' and '2026-11-26' order by day $$,
  $$ values (21, false, true), (22, true, null), (23, false, null), (24, false, null), (25, false, null), (26, false, true) $$,
  'the mark is kept for a night without times, new or stored, and an import respects it; not with times, not as false, not once deleted; without it "no times" is just that');
reset role;

select * from finish();
rollback;
