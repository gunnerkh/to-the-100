-- The weight from Apple Health or Health Connect, deleted in our app (architecture 5.3.4, H4; migration 20270113100000): the
-- mark stays, no weight comes back for the day, other columns stay, own rows only, the health agreement, the export, both
-- deletes, nothing for buddies. Tombstone guard: 19.
-- A = 1111... (consent, two phones, erases), B = 2222... (consent), C = 3333... (no health consent), D = 4444... (consent, two
-- phones after a restore).
begin;
create extension if not exists pgtap with schema extensions;
select plan(39);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@example.test'),
  ('22222222-2222-2222-2222-222222222222', 'b@example.test'),
  ('33333333-3333-3333-3333-333333333333', 'c@example.test'),
  ('44444444-4444-4444-4444-444444444444', 'd@example.test');
insert into public.user_settings (user_id, consent_market)
  select u.id, 'eu' from auth.users u where u.email like '%@example.test';
insert into public.consents (user_id, purpose, consent_version, language, granted, decided_at)
  select u.id, 'health_processing', '1.0-eu', 'en', true, now() - interval '1 day'
  from auth.users u where u.id in ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', '44444444-4444-4444-4444-444444444444');
insert into public.health_daily (id, user_id, day, weight_kg) values
  ('f6000000-0000-0000-0000-0000000000b1', '22222222-2222-2222-2222-222222222222', '2026-12-20', 80);

create temporary table pushes (name text primary key, result jsonb) on commit drop;
grant select, insert on pushes to authenticated;

select ok(
  exists (select 1 from information_schema.columns c
    where c.table_schema = 'public' and c.table_name = 'health_daily' and c.column_name = 'weight_deleted'
      and c.is_nullable = 'YES' and c.column_default is null),
  'the mark can be left out');

select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
set local role authenticated;

-- Saving, replacing, deleting --------------------------------------------------------------------------------------------

insert into pushes values ('save', public.sync_push('health_daily', $$[
  {"op": "insert", "record": {"id": "f6000000-0000-0000-0000-0000000000a1", "day": "2026-12-20", "deleted": false, "device_id": "phone-a", "weight_kg": 71.4, "weight_deleted": false}},
  {"op": "insert", "record": {"id": "f6000000-0000-0000-0000-0000000000a2", "day": "2026-12-22", "deleted": false, "device_id": "phone-a", "weight_kg": 70.9, "weight_deleted": false}}]$$));
select results_eq(
  $$ select day, weight_kg, weight_deleted from public.health_daily order by day $$,
  $$ values ('2026-12-20'::date, 71.4::numeric, null::boolean), ('2026-12-22'::date, 70.9::numeric, null::boolean) $$,
  'two days are saved; "not deleted" is stored as nothing');
insert into pushes values ('replace', public.sync_push('health_daily', $$[{"op": "update", "record": {
  "id": "f6000000-0000-0000-0000-0000000000a1", "day": "2026-12-20", "deleted": false, "weight_kg": null, "weight_deleted": false}}]$$));
select results_eq(
  $$ select weight_kg, weight_deleted, deleted from public.health_daily where day = '2026-12-20' $$,
  $$ values (null::numeric, null::boolean, false) $$,
  'a replaced weight leaves the day without a number and without the mark');
insert into pushes values ('refill', public.sync_push('health_daily', $$[{"op": "update", "record": {
  "id": "f6000000-0000-0000-0000-0000000000a1", "weight_kg": 71.4, "weight_deleted": false}}]$$));
select is((select weight_kg from public.health_daily where day = '2026-12-20'), 71.4, 'such a day can have a weight again');

reset role;
update public.health_daily set steps = 6000 where user_id = '11111111-1111-1111-1111-111111111111' and day = '2026-12-22';
set local role authenticated;
insert into pushes values ('delete', public.sync_push('health_daily', $$[{"op": "update", "record": {
  "id": "f6000000-0000-0000-0000-0000000000a2", "day": "2026-12-22", "deleted": false, "weight_kg": null, "weight_deleted": true}}]$$));
select results_eq(
  $$ select weight_kg, weight_deleted, deleted, steps from public.health_daily where day = '2026-12-22' $$,
  $$ values (null::numeric, true, false, 6000) $$,
  'deleted: the number goes, the mark is set, the row and its steps stay');

-- A phone that hadn't heard of the delete ----------------------------------------------------------------------------------

insert into pushes values ('late_update', public.sync_push('health_daily', $$[{"op": "update", "record": {
  "id": "f6000000-0000-0000-0000-0000000000a2", "day": "2026-12-22", "deleted": false, "device_id": "phone-b", "weight_kg": 70.9, "weight_deleted": false}}]$$));
select results_eq(
  $$ select r -> 'weight_kg', r -> 'weight_deleted' from (select result -> 'accepted' -> 0 as r from pushes where name = 'late_update') a $$,
  $$ values ('null'::jsonb, 'true'::jsonb) $$,
  'its weight is not taken, and its answer says that the day was deleted');
insert into pushes values ('late_insert', public.sync_push('health_daily', $$[{"op": "insert", "record": {
  "id": "f6000000-0000-0000-0000-0000000000a3", "day": "2026-12-22", "deleted": false, "device_id": "phone-b", "weight_kg": 68.0, "weight_deleted": false}}]$$));
select results_eq(
  $$ select r ->> 'id', r -> 'weight_kg', r -> 'weight_deleted' from (select result -> 'rekeyed' -> 0 -> 'record' as r from pushes where name = 'late_insert') a $$,
  $$ values ('f6000000-0000-0000-0000-0000000000a2', 'null'::jsonb, 'true'::jsonb) $$,
  'nor as a new row for the day, a corrected number included');
insert into pushes values ('clear_mark', public.sync_push('health_daily', $$[{"op": "update", "record": {
  "id": "f6000000-0000-0000-0000-0000000000a2", "weight_deleted": null}}]$$));
select is((select weight_deleted from public.health_daily where day = '2026-12-22'), true, 'a phone cannot take the mark back');
insert into pushes values ('old_app', public.sync_push('health_daily', $$[{"op": "update", "record": {
  "id": "f6000000-0000-0000-0000-0000000000a2", "weight_kg": 70.9}}]$$));
select results_eq(
  $$ select weight_kg, weight_deleted from public.health_daily where day = '2026-12-22' $$,
  $$ values (null::numeric, true) $$, 'a push that does not name the mark changes nothing either');
insert into pushes values ('other_day', public.sync_push('health_daily', $$[{"op": "update", "record": {
  "id": "f6000000-0000-0000-0000-0000000000a2", "day": "2026-12-21", "deleted": false, "weight_kg": 70.4, "weight_deleted": false}}]$$));
select results_eq(
  $$ select r ->> 'day', r -> 'weight_kg', r -> 'weight_deleted' from (select result -> 'accepted' -> 0 as r from pushes where name = 'other_day') a $$,
  $$ values ('2026-12-22', 'null'::jsonb, 'true'::jsonb) $$,
  'the marked row cannot move to another day, and the answer says so');
insert into pushes values ('after_other_day', public.sync_push('health_daily', $$[{"op": "insert", "record": {
  "id": "f6000000-0000-0000-0000-0000000000ab", "day": "2026-12-22", "deleted": false, "weight_kg": 70.4, "weight_deleted": false}}]$$));
select results_eq(
  $$ select id::text, day, weight_kg, weight_deleted from public.health_daily where day in ('2026-12-21', '2026-12-22') $$,
  $$ values ('f6000000-0000-0000-0000-0000000000a2', '2026-12-22'::date, null::numeric, true) $$,
  'so its own day still takes no weight, also under a new id');
insert into pushes values ('new_marked', public.sync_push('health_daily', $$[{"op": "insert", "record": {
  "id": "f6000000-0000-0000-0000-0000000000a4", "day": "2026-12-23", "deleted": false, "weight_kg": 70.1, "weight_deleted": true}}]$$));
select results_eq(
  $$ select weight_kg, weight_deleted from public.health_daily where day = '2026-12-23' $$,
  $$ values (null::numeric, true) $$, 'a new row that says "deleted" never keeps a number');
insert into pushes values ('next_day', public.sync_push('health_daily', $$[{"op": "insert", "record": {
  "id": "f6000000-0000-0000-0000-0000000000a5", "day": "2026-12-24", "deleted": false, "weight_kg": 70.2, "weight_deleted": false}}]$$));
select is((select weight_kg from public.health_daily where day = '2026-12-24'), 70.2, 'a weight of another day is taken');
insert into pushes values ('range', public.sync_push('health_daily', $$[{"op": "insert", "record": {
  "id": "f6000000-0000-0000-0000-0000000000a6", "day": "2026-12-25", "deleted": false, "weight_kg": 19.9, "weight_deleted": false}}]$$));
select is((select result -> 'rejected' -> 0 ->> 'reason' from pushes where name = 'range'), 'invalid', 'a weight under 20 kg is refused');

-- A deleted row would lose the mark, and its day would be free for a new row (CodeRabbit on #603).
reset role;
update public.health_daily set steps = 5000 where id = 'f6000000-0000-0000-0000-0000000000a4';
set local role authenticated;
insert into pushes values ('tombstone', public.sync_push('health_daily', $$[{"op": "update", "record": {
  "id": "f6000000-0000-0000-0000-0000000000a4", "deleted": true}}]$$));
select results_eq(
  $$ select r -> 'deleted', r -> 'weight_deleted', r -> 'weight_kg', r -> 'steps' from (select result -> 'accepted' -> 0 as r from pushes where name = 'tombstone') a $$,
  $$ values ('false'::jsonb, 'true'::jsonb, 'null'::jsonb, 'null'::jsonb) $$,
  'a phone deletes the marked row: its content goes, the row and the mark stay, and the answer says so');
insert into pushes values ('after_tombstone', public.sync_push('health_daily', $$[{"op": "insert", "record": {
  "id": "f6000000-0000-0000-0000-0000000000a7", "day": "2026-12-23", "deleted": false, "weight_kg": 70.5, "weight_deleted": false}}]$$));
select results_eq(
  $$ select id::text, deleted, weight_kg, weight_deleted from public.health_daily where day = '2026-12-23' $$,
  $$ values ('f6000000-0000-0000-0000-0000000000a4', false, null::numeric, true) $$,
  'so a weight under a new id is not taken for that day either');
insert into pushes values ('marked_tombstone', public.sync_push('health_daily', $$[
  {"op": "insert", "record": {"id": "f6000000-0000-0000-0000-0000000000a8", "day": "2026-12-19", "deleted": true, "weight_deleted": true}},
  {"op": "insert", "record": {"id": "f6000000-0000-0000-0000-0000000000a9", "day": "2026-12-19", "deleted": false, "weight_kg": 70.6}}]$$));
select results_eq(
  $$ select id::text, deleted, weight_kg, weight_deleted from public.health_daily where day = '2026-12-19' $$,
  $$ values ('f6000000-0000-0000-0000-0000000000a8', false, null::numeric, true) $$,
  'nor when a new row comes with the mark and deleted at once');
insert into pushes values ('plain_tombstone', public.sync_push('health_daily', $$[
  {"op": "insert", "record": {"id": "f6000000-0000-0000-0000-0000000000aa", "day": "2026-12-18", "deleted": false, "weight_kg": 70.7}},
  {"op": "update", "record": {"id": "f6000000-0000-0000-0000-0000000000aa", "deleted": true}}]$$));
select results_eq(
  $$ select deleted, weight_kg, weight_deleted from public.health_daily where day = '2026-12-18' $$,
  $$ values (true, null::numeric, null::boolean) $$, 'a row without the mark is deleted as before');

-- Own rows only -----------------------------------------------------------------------------------------------------------

select is_empty($$ select 1 from public.health_daily where user_id = '22222222-2222-2222-2222-222222222222' $$, 'A cannot read B''s weight');
insert into pushes values ('foreign', public.sync_push('health_daily', $$[{"op": "update", "record": {
  "id": "f6000000-0000-0000-0000-0000000000b1", "weight_kg": null, "weight_deleted": true}}]$$));
select is((select result -> 'dropped' from pushes where name = 'foreign'), '["f6000000-0000-0000-0000-0000000000b1"]'::jsonb, 'A cannot delete B''s weight');
reset role;
select is((select weight_kg from public.health_daily where user_id = '22222222-2222-2222-2222-222222222222'), 80.0, 'B''s weight is as it was');

alter table public.health_daily disable trigger user;
update public.health_daily set updated_at = now() - interval '1 hour';
alter table public.health_daily enable trigger user;
set local role authenticated;
select set_eq(
  $$ select r ->> 'day' as day, (r ->> 'weight_kg')::numeric as kg, (r ->> 'weight_deleted')::boolean as gone
     from jsonb_array_elements(public.sync_pull('health_daily', null, 100) -> 'records') as r $$,
  $$ values ('2026-12-18', null::numeric, null::boolean), ('2026-12-19', null, true), ('2026-12-20', 71.4, null), ('2026-12-22', null, true),
            ('2026-12-23', null, true), ('2026-12-24', 70.2, null) $$,
  'a new phone gets A''s weights and the mark, nothing of B');
reset role;

-- Buddies -----------------------------------------------------------------------------------------------------------------

select unalike(pg_get_functiondef('public.buddy_shared_status()'::regprocedure), '%weight%', 'buddy_shared_status does not read weights');
select unalike(pg_get_viewdef('public.shared_status'::regclass), '%weight%', 'shared_status does not read them');

-- No agreement --------------------------------------------------------------------------------------------------------------

select set_config('request.jwt.claims',
  '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}', true);
set local role authenticated;
select throws_ok(
  $$ select public.sync_push('health_daily', '[{"op": "insert", "record": {"id": "f6000000-0000-0000-0000-0000000000c1", "day": "2026-12-20", "deleted": false, "weight_kg": 70}}]'::jsonb) $$,
  'PT403', 'consent_required', 'no health agreement: the weight is not taken');
reset role;

-- Export ----------------------------------------------------------------------------------------------------------------

set local role service_role;
select set_eq(
  $$ select r ->> 'day' as day, (r ->> 'weight_kg')::numeric as kg
     from jsonb_array_elements(public.export_user_data('11111111-1111-1111-1111-111111111111') -> 'tables' -> 'health_daily') as r $$,
  $$ values ('2026-12-19', null::numeric), ('2026-12-20', 71.4), ('2026-12-22', null), ('2026-12-23', null), ('2026-12-24', 70.2) $$,
  'the export has A''s weights; a day whose weight was deleted has no number');
select is_empty(
  $$ select 1 from jsonb_each(public.export_user_data('11111111-1111-1111-1111-111111111111') -> 'tables') as t,
     jsonb_array_elements(t.value) as r where r ?| array['weight_deleted', 'sleep_only_if_empty', 'sleep_cleared'] $$,
  'and none of the columns that only sync needs');
select ok(
  (select bool_and(r ? 'steps' and r ? 'user_id') from jsonb_array_elements(public.export_user_data('11111111-1111-1111-1111-111111111111') -> 'tables' -> 'health_daily') as r),
  'every other column is still in it');
reset role;

-- Delete my health information ------------------------------------------------------------------------------------------

select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
set local role authenticated;
select is(public.erase_my_health_data(gen_random_uuid()), 1, 'A deletes the health information');
select is_empty($$ select 1 from public.health_daily $$, 'every weight and every mark is gone');
select throws_ok(
  $$ select public.sync_push('health_daily', '[{"op": "insert", "record": {"id": "f6000000-0000-0000-0000-0000000000e1", "day": "2026-12-20", "deleted": false, "weight_kg": 71.4}}]'::jsonb, 0) $$,
  'PT409', 'health_erased', 'a weight that waited on another phone cannot come back');
reset role;
select is((select count(*)::int from public.health_daily where user_id = '22222222-2222-2222-2222-222222222222' and weight_kg is not null), 1, 'B''s weight is untouched');

-- Delete the account ------------------------------------------------------------------------------------------------------

set local role service_role;
select public.delete_user_data('22222222-2222-2222-2222-222222222222');
reset role;
select is_empty($$ select 1 from public.health_daily where user_id = '22222222-2222-2222-2222-222222222222' $$, 'account deletion removes the weight');

-- After a restore (20270109100000; architecture 5.3.12) -------------------------------------------------------------------
-- The server lost the weight and its deletion. Phone B still has the weight; phone A sends the mark without a stamp.

insert into private.server_restores (id, restored_to, since, markers_end_at) values
  ('f6000000-0000-4000-8000-0000000000d0', now() - interval '2 days', now() - interval '3 days', now() + interval '30 days');
create function pg_temp.push_d(p_record text, p_stamp timestamptz default null) returns jsonb language sql as $$
  select public.sync_push('health_daily',
    jsonb_build_array(jsonb_strip_nulls(jsonb_build_object('op', 'insert', 'original_stamp', p_stamp)) || jsonb_build_object('record', p_record::jsonb)),
    0, 'f6000000-0000-4000-8000-0000000000d0');
$$;
select set_config('request.jwt.claims',
  '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated"}', true);
set local role authenticated;

insert into pushes values ('restored_weight', pg_temp.push_d(
  '{"id": "f6000000-0000-0000-0000-0000000000d1", "day": "2026-12-20", "deleted": false, "weight_kg": 71.4, "weight_deleted": false}', now() - interval '1 day'));
select is((select weight_kg from public.health_daily where day = '2026-12-20'), 71.4, 'phone B is back first: its weight is stored again');
insert into pushes values ('restored_mark', pg_temp.push_d(
  '{"id": "f6000000-0000-0000-0000-0000000000d1", "day": "2026-12-20", "deleted": false, "weight_kg": null, "weight_deleted": true}'));
select results_eq(
  $$ select weight_kg, weight_deleted from public.health_daily where day = '2026-12-20' $$,
  $$ values (null::numeric, true) $$, 'phone A says it was deleted: the number goes');
insert into pushes values ('restored_newer', pg_temp.push_d(
  '{"id": "f6000000-0000-0000-0000-0000000000d1", "day": "2026-12-20", "deleted": false, "weight_kg": 71.9, "weight_deleted": false}', now()));
insert into pushes values ('restored_waiting', pg_temp.push_d(
  '{"id": "f6000000-0000-0000-0000-0000000000d1", "day": "2026-12-20", "deleted": false, "weight_kg": 71.9, "weight_deleted": false}'));
select results_eq(
  $$ select weight_kg, weight_deleted from public.health_daily where day = '2026-12-20' $$,
  $$ values (null::numeric, true) $$, 'neither a row sent again nor a waiting change brings a number back');
select is(
  (select result -> 'accepted' -> 0 -> 'weight_deleted' from pushes where name = 'restored_waiting'), 'true'::jsonb,
  'and the answer tells phone B');

insert into pushes values ('restored_offline', pg_temp.push_d(
  '{"id": "f6000000-0000-0000-0000-0000000000d2", "day": "2026-12-22", "deleted": false, "weight_kg": 70.9, "weight_deleted": false}'));
insert into pushes values ('restored_other_id', pg_temp.push_d(
  '{"id": "f6000000-0000-0000-0000-0000000000d3", "day": "2026-12-22", "deleted": false, "weight_kg": null, "weight_deleted": true}'));
select results_eq(
  $$ select id::text, weight_kg, weight_deleted from public.health_daily where day = '2026-12-22' $$,
  $$ values ('f6000000-0000-0000-0000-0000000000d2', null::numeric, true) $$,
  'the mark also beats an offline change that came first, under another id');
select is((select result -> 'rekeyed' -> 0 ->> 'from_id' from pushes where name = 'restored_other_id'),
  'f6000000-0000-0000-0000-0000000000d3', 'and phone A gets the id that stayed');
reset role;

select * from finish();
rollback;
