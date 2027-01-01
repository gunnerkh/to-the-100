-- The check-in day in which a reading got its date (RF-238; architecture 5.3.7; migration 20270115100000): the server stores
-- what the phone sends and never works it out; an app that doesn't name the day keeps it while the date stays the same and
-- clears it when that changes; own rows only, a restore, a delete, the export and "Delete my health information".
-- Tombstone guard: 19. Exact wire record without the day: 35.
-- A = 1111... (consent, pushes, erases), B = 2222... (other user, consent).
begin;
create extension if not exists pgtap with schema extensions;
select plan(23);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@example.test'),
  ('22222222-2222-2222-2222-222222222222', 'b@example.test');
insert into public.user_settings (user_id, consent_market)
  select u.id, 'eu' from auth.users u where u.email like '%@example.test';
insert into public.consents (user_id, purpose, consent_version, language, granted, decided_at)
  select u.id, 'health_processing', '1.0-eu', 'en', true, now() - interval '1 day'
  from auth.users u where u.email like '%@example.test';

create temporary table pushes (name text primary key, result jsonb) on commit drop;
grant select, insert on pushes to authenticated;

select col_type_is('public', 'health_numbers', 'date_set_on', 'date', 'date_set_on is a day, not a time');

select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
set local role authenticated;

-- An app that names the day ---------------------------------------------------------------------------------------------

insert into pushes values ('night', public.sync_push('health_numbers', $$[{"op": "insert", "record": {
  "id": "e2380000-0000-0000-0000-0000000000a1", "number_type": "blood_pressure", "value": 128, "value_secondary": 82, "unit": "mmHg",
  "measured_on": "2026-12-07", "in_target_range": "yes", "source": "manual", "saved_at": "2026-12-01T09:00:00Z",
  "deleted": false, "device_id": "phone-a", "date_set_on": "2026-12-06"}}]$$));
select is((select result -> 'accepted' -> 0 ->> 'date_set_on' from pushes where name = 'night'), '2026-12-06',
  'the phone''s day is stored and comes back in the answer, whatever the server''s clock says');
insert into pushes values ('edit', public.sync_push('health_numbers', $$[{"op": "update", "record": {
  "id": "e2380000-0000-0000-0000-0000000000a1", "number_type": "blood_pressure", "value": 131, "value_secondary": 82, "unit": "mmHg",
  "measured_on": "2026-12-07", "in_target_range": "yes", "source": "manual", "saved_at": "2026-12-01T09:00:00Z",
  "deleted": false, "device_id": "phone-a", "date_set_on": "2026-12-06"}}]$$));
select results_eq(
  $$ select measured_on, date_set_on from public.health_numbers where id = 'e2380000-0000-0000-0000-0000000000a1' $$,
  $$ values ('2026-12-07'::date, '2026-12-06'::date) $$,
  'another edit of the same date, with its day: the day stays');
insert into pushes values ('new_date', public.sync_push('health_numbers', $$[{"op": "update", "record": {
  "id": "e2380000-0000-0000-0000-0000000000a1", "number_type": "blood_pressure", "value": 128, "value_secondary": 82, "unit": "mmHg",
  "measured_on": "2026-12-09", "in_target_range": "yes", "source": "manual", "saved_at": "2026-12-01T09:00:00Z",
  "deleted": false, "device_id": "phone-a", "date_set_on": "2026-12-10"}}]$$));
select results_eq(
  $$ select measured_on, date_set_on from public.health_numbers where id = 'e2380000-0000-0000-0000-0000000000a1' $$,
  $$ values ('2026-12-09'::date, '2026-12-10'::date) $$,
  'a new date with a new day: both are stored');
insert into pushes values ('same_day', public.sync_push('health_numbers', $$[{"op": "update", "record": {
  "id": "e2380000-0000-0000-0000-0000000000a1", "number_type": "blood_pressure", "value": 128, "value_secondary": 82, "unit": "mmHg",
  "measured_on": "2026-12-11", "in_target_range": "yes", "source": "manual", "saved_at": "2026-12-01T09:00:00Z",
  "deleted": false, "device_id": "phone-a", "date_set_on": "2026-12-10"}}]$$));
select results_eq(
  $$ select measured_on, date_set_on from public.health_numbers where id = 'e2380000-0000-0000-0000-0000000000a1' $$,
  $$ values ('2026-12-11'::date, '2026-12-10'::date) $$,
  'a new date set in the same check-in day as the one before: the day stays, because the app named it');

-- An app from before the column --------------------------------------------------------------------------------------------

insert into pushes values ('old_edit', public.sync_push('health_numbers', $$[{"op": "update", "record": {
  "id": "e2380000-0000-0000-0000-0000000000a1", "number_type": "blood_pressure", "value": 133, "value_secondary": 82, "unit": "mmHg",
  "measured_on": "2026-12-11", "in_target_range": "yes", "source": "manual", "saved_at": "2026-12-01T09:00:00Z",
  "deleted": false, "device_id": "phone-a"}}]$$));
select results_eq(
  $$ select measured_on, date_set_on from public.health_numbers where id = 'e2380000-0000-0000-0000-0000000000a1' $$,
  $$ values ('2026-12-11'::date, '2026-12-10'::date) $$,
  'it changes the value: the stored day stays');
insert into pushes values ('old_retry', public.sync_push('health_numbers', $$[{"op": "insert", "record": {
  "id": "e2380000-0000-0000-0000-0000000000a1", "number_type": "blood_pressure", "value": 134, "value_secondary": 82, "unit": "mmHg",
  "measured_on": "2026-12-11", "in_target_range": "yes", "source": "manual", "saved_at": "2026-12-01T09:00:00Z",
  "deleted": false, "device_id": "phone-a"}}]$$));
select results_eq(
  $$ select measured_on, date_set_on from public.health_numbers where id = 'e2380000-0000-0000-0000-0000000000a1' $$,
  $$ values ('2026-12-11'::date, '2026-12-10'::date) $$,
  'it sends the reading as new again: the stored day stays');
insert into pushes values ('old_date', public.sync_push('health_numbers', $$[{"op": "update", "record": {
  "id": "e2380000-0000-0000-0000-0000000000a1", "number_type": "blood_pressure", "value": 128, "value_secondary": 82, "unit": "mmHg",
  "measured_on": "2026-12-12", "in_target_range": "yes", "source": "manual", "saved_at": "2026-12-01T09:00:00Z",
  "deleted": false, "device_id": "phone-a"}}]$$));
select results_eq(
  $$ select measured_on, date_set_on from public.health_numbers where id = 'e2380000-0000-0000-0000-0000000000a1' $$,
  $$ values ('2026-12-12'::date, null::date) $$,
  'it changes the date: the day of the old date is cleared');
insert into pushes values ('old_new', public.sync_push('health_numbers', $$[{"op": "insert", "record": {
  "id": "e2380000-0000-0000-0000-0000000000a2", "number_type": "blood_pressure", "value": 128, "value_secondary": 82, "unit": "mmHg",
  "measured_on": "2026-12-05", "in_target_range": "yes", "source": "manual", "saved_at": "2026-12-01T09:00:00Z",
  "deleted": false, "device_id": "phone-a"}}]$$));
select results_eq(
  $$ select measured_on, date_set_on from public.health_numbers where id = 'e2380000-0000-0000-0000-0000000000a2' $$,
  $$ values ('2026-12-05'::date, null::date) $$,
  'its new reading has no day: the server works none out');
insert into pushes values ('null_date', public.sync_push('health_numbers', $$[{"op": "update", "record": {
  "id": "e2380000-0000-0000-0000-0000000000a1", "number_type": "blood_pressure", "value": 128, "value_secondary": 82, "unit": "mmHg",
  "measured_on": "2026-12-11", "in_target_range": "yes", "source": "manual", "saved_at": "2026-12-01T09:00:00Z",
  "deleted": false, "device_id": "phone-a", "date_set_on": "2026-12-10"}}, {"op": "update", "record": {
  "id": "e2380000-0000-0000-0000-0000000000a1", "number_type": "blood_pressure", "value": 128, "value_secondary": 82, "unit": "mmHg",
  "measured_on": "2026-12-13", "in_target_range": "yes", "source": "manual", "saved_at": "2026-12-01T09:00:00Z",
  "deleted": false, "device_id": "phone-a", "date_set_on": null}}]$$));
select results_eq(
  $$ select measured_on, date_set_on from public.health_numbers where id = 'e2380000-0000-0000-0000-0000000000a1' $$,
  $$ values ('2026-12-13'::date, null::date) $$,
  'an app that names no day with a new date (null) clears it too');

-- What the server refuses ------------------------------------------------------------------------------------------------

insert into pushes values ('bad', public.sync_push('health_numbers', $$[{"op": "insert", "record": {
  "id": "e2380000-0000-0000-0000-0000000000a3", "number_type": "blood_pressure", "value": 128, "value_secondary": 82, "unit": "mmHg",
  "measured_on": "2026-12-05", "in_target_range": "yes", "source": "manual", "saved_at": "2026-12-01T09:00:00Z",
  "deleted": false, "device_id": "phone-a", "date_set_on": "infinity"}}, {"op": "insert", "record": {
  "id": "e2380000-0000-0000-0000-0000000000a4", "number_type": "blood_pressure", "value": 128, "value_secondary": 82, "unit": "mmHg",
  "measured_on": "2026-12-05", "in_target_range": "yes", "source": "manual", "saved_at": "2026-12-01T09:00:00Z",
  "deleted": false, "device_id": "phone-a", "date_set_on": "tonight"}}]$$));
select is(
  (select array_agg(r ->> 'reason') from pushes, jsonb_array_elements(result -> 'rejected') as r where name = 'bad'),
  array['invalid', 'invalid'], 'a day that is not a day is refused as invalid');
-- 'infinity' is also the note between the two triggers.
insert into pushes values ('bad_update', public.sync_push('health_numbers', $$[
  {"op": "update", "record": {"id": "e2380000-0000-0000-0000-0000000000a1", "measured_on": "2026-12-13", "date_set_on": "2026-12-12"}},
  {"op": "update", "record": {"id": "e2380000-0000-0000-0000-0000000000a1", "measured_on": "2026-12-13", "date_set_on": "infinity"}},
  {"op": "update", "record": {"id": "e2380000-0000-0000-0000-0000000000a1", "measured_on": "2026-12-15", "date_set_on": "infinity"}},
  {"op": "update", "record": {"id": "e2380000-0000-0000-0000-0000000000a1", "measured_on": "2026-12-15", "date_set_on": "-infinity"}}]$$));
select is(
  (select array_agg(r ->> 'reason') from pushes, jsonb_array_elements(result -> 'rejected') as r where name = 'bad_update'),
  array['invalid', 'invalid', 'invalid'], 'nor is it in a change, with the same date or a new one');
select results_eq(
  $$ select measured_on, date_set_on from public.health_numbers where id = 'e2380000-0000-0000-0000-0000000000a1' $$,
  $$ values ('2026-12-13'::date, '2026-12-12'::date) $$,
  'and the reading keeps its date and its day');
insert into pushes values ('bad_delete', public.sync_push('health_numbers', $$[{"op": "insert", "record": {
  "id": "e2380000-0000-0000-0000-0000000000a6", "number_type": "blood_pressure", "value": 128, "value_secondary": 82, "unit": "mmHg",
  "measured_on": "2026-12-05", "in_target_range": "yes", "source": "manual", "saved_at": "2026-12-01T09:00:00Z",
  "deleted": false, "device_id": "phone-a", "date_set_on": "2026-12-05"}},
  {"op": "update", "record": {"id": "e2380000-0000-0000-0000-0000000000a6", "deleted": true, "date_set_on": "infinity"}}]$$));
select results_eq(
  $$ select deleted, date_set_on from public.health_numbers where id = 'e2380000-0000-0000-0000-0000000000a6' $$,
  $$ values (true, null::date) $$,
  'a delete goes through whatever day it names, and empties it');

-- Own rows only ---------------------------------------------------------------------------------------------------------

insert into pushes values ('mine', public.sync_push('health_numbers', $$[{"op": "update", "record": {
  "id": "e2380000-0000-0000-0000-0000000000a1", "number_type": "blood_pressure", "value": 128, "value_secondary": 82, "unit": "mmHg",
  "measured_on": "2026-12-14", "in_target_range": "yes", "source": "manual", "saved_at": "2026-12-01T09:00:00Z",
  "deleted": false, "device_id": "phone-a", "date_set_on": "2026-12-13"}}]$$));
select set_config('request.jwt.claims',
  '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
select is_empty($$ select date_set_on from public.health_numbers $$, 'another user reads none of A''s days');
insert into pushes values ('other', public.sync_push('health_numbers', $$[{"op": "update", "record": {
  "id": "e2380000-0000-0000-0000-0000000000a1", "number_type": "blood_pressure", "value": 128, "value_secondary": 82, "unit": "mmHg",
  "measured_on": "2026-12-14", "in_target_range": "yes", "source": "manual", "saved_at": "2026-12-01T09:00:00Z",
  "deleted": false, "device_id": "phone-a", "date_set_on": "2026-12-01"}}]$$));
select is((select result -> 'dropped' ->> 0 from pushes where name = 'other'), 'e2380000-0000-0000-0000-0000000000a1',
  'another user''s change of A''s reading does nothing');
reset role;
select results_eq(
  $$ select measured_on, date_set_on from public.health_numbers where id = 'e2380000-0000-0000-0000-0000000000a1' $$,
  $$ values ('2026-12-14'::date, '2026-12-13'::date) $$,
  'and A''s day is as it was');

-- Sent again after the server was restored (5.3.12) -----------------------------------------------------------------------

select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
set local role authenticated;
insert into pushes values ('again', public.sync_push('health_numbers', $$[{"op": "insert", "original_stamp": "2026-12-07T13:00:00Z", "record": {
  "id": "e2380000-0000-0000-0000-0000000000a5", "number_type": "blood_pressure", "value": 128, "value_secondary": 82, "unit": "mmHg",
  "measured_on": "2026-12-07", "in_target_range": "yes", "source": "manual", "saved_at": "2026-12-01T09:00:00Z",
  "deleted": false, "device_id": "phone-a", "date_set_on": "2026-12-06"}}, {"op": "insert", "original_stamp": "2026-12-01T13:00:00Z", "record": {
  "id": "e2380000-0000-0000-0000-0000000000a1", "number_type": "blood_pressure", "value": 128, "value_secondary": 82, "unit": "mmHg",
  "measured_on": "2026-12-01", "in_target_range": "yes", "source": "manual", "saved_at": "2026-12-01T09:00:00Z",
  "deleted": false, "device_id": "phone-a", "date_set_on": "2026-12-01"}}]$$));
select results_eq(
  $$ select measured_on, date_set_on from public.health_numbers where id = 'e2380000-0000-0000-0000-0000000000a5' $$,
  $$ values ('2026-12-07'::date, '2026-12-06'::date) $$,
  'a reading the server lost comes back with its day');
select results_eq(
  $$ select measured_on, date_set_on from public.health_numbers where id = 'e2380000-0000-0000-0000-0000000000a1' $$,
  $$ values ('2026-12-14'::date, '2026-12-13'::date) $$,
  'an older version of a reading the server has changes neither the date nor the day');

-- Export, delete, erase ---------------------------------------------------------------------------------------------------

reset role;
select is(
  (select r ->> 'date_set_on' from jsonb_array_elements(
     public.export_user_data('11111111-1111-1111-1111-111111111111') -> 'tables' -> 'health_numbers') r where r ->> 'id' = 'e2380000-0000-0000-0000-0000000000a1'),
  '2026-12-13', 'the export has the day');
set local role authenticated;
insert into pushes values ('delete', public.sync_push('health_numbers', $$[{"op": "update", "record": {
  "id": "e2380000-0000-0000-0000-0000000000a1", "number_type": "blood_pressure", "value": 128, "value_secondary": 82, "unit": "mmHg",
  "measured_on": "2026-12-14", "in_target_range": "yes", "source": "manual", "saved_at": "2026-12-01T09:00:00Z",
  "deleted": true, "device_id": "phone-a", "date_set_on": "2026-12-13"}}, {"op": "update", "record": {
  "id": "e2380000-0000-0000-0000-0000000000a5", "number_type": "blood_pressure", "value": 128, "value_secondary": 82, "unit": "mmHg",
  "measured_on": "2026-12-08", "in_target_range": "yes", "source": "manual", "saved_at": "2026-12-01T09:00:00Z",
  "deleted": true, "device_id": "phone-a"}}]$$));
reset role;
select is_empty($$ select 1 from public.health_numbers where deleted and (date_set_on is not null or measured_on is not null) $$,
  'a deleted reading keeps neither the date nor the day (5.3.5), also with a new date in the same change');
set local role authenticated;
select is(public.erase_my_health_data(gen_random_uuid()), 1, 'A deletes the health information');
reset role;
select is_empty($$ select 1 from public.health_numbers where user_id = '11111111-1111-1111-1111-111111111111' $$,
  'and no reading is left');

select * from finish();
rollback;
