-- Health numbers entry (F7; Dr. Fatima's ruling of 5 Dec 2026; decision 67; architecture 5.3.7; migration
-- 20261217100000; RF-72, 20261231100000): the reading's checks (a live one needs its save time), no photo or file
-- column, the "leave blood sugar out" settings row (one live row, no reason), row-level security, sync, tombstones that
-- keep nothing, the export and "Delete my health information".
-- A = 1111... (consent, pushes, erases), B = 2222... (other user, consent), C = 3333... (no health consent).
begin;
create extension if not exists pgtap with schema extensions;
select plan(35);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@example.test'),
  ('22222222-2222-2222-2222-222222222222', 'b@example.test'),
  ('33333333-3333-3333-3333-333333333333', 'c@example.test');

insert into public.user_settings (user_id, consent_market)
  select u.id, 'eu' from auth.users u;
insert into public.consents (user_id, purpose, consent_version, language, granted, decided_at)
  select u.id, 'health_processing', '1.0-eu', 'en', true, now() - interval '1 day'
  from auth.users u where u.id in ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222');

create temporary table pushes (name text primary key, result jsonb) on commit drop;
grant select, insert on pushes to authenticated;

-- Schema --------------------------------------------------------------------------------------------------------------

select columns_are('public', 'health_numbers',
  array['id', 'user_id', 'number_type', 'value', 'value_secondary', 'unit', 'measured_on', 'in_target_range', 'source',
        'saved_at', 'date_set_on', 'measured_at', 'updated_at', 'deleted', 'device_id'],
  'health_numbers has no photo, file or extraction column (decision 67)');
select columns_are('public', 'health_number_settings',
  array['id', 'user_id', 'blood_sugar_left_out', 'blood_sugar_left_out_on', 'glucose_unit', 'hba1c_unit',
        'cholesterol_unit', 'updated_at', 'deleted', 'device_id'],
  'health_number_settings holds the flag, its date and the units: no reason column (ruling 9)');
select is(public.sync_table_mode('health_number_settings'), 'edit', 'health_number_settings syncs in edit mode');
select is(public.sync_natural_key('health_number_settings'), '{}'::text[], 'one live settings row per user');
select ok(
  (select bool_and(erase_with_health and include_in_export) from private.user_data_tables
   where table_schema = 'public' and table_name in ('health_numbers', 'health_number_settings') and user_column = 'user_id')
  and (select count(*) from private.user_data_tables
       where table_schema = 'public' and table_name in ('health_numbers', 'health_number_settings')) = 2,
  'both tables are health tables in the registry: exported, erased with the health data, deleted with the account');
select ok(
  (select relrowsecurity from pg_class where oid = 'public.health_number_settings'::regclass),
  'row-level security is on for health_number_settings');

-- Checks (as postgres: constraints apply whatever the path) ---------------------------------------------------------

select throws_ok(
  $$ insert into public.health_numbers (user_id, number_type, value, unit, measured_on, in_target_range, source)
     values ('11111111-1111-1111-1111-111111111111', 'hba1c', 6.1, 'percent', '2026-11-01', 'yes', 'voice') $$,
  '23514', null, 'voice is not a source (decision 67)');
select throws_ok(
  $$ insert into public.health_numbers (user_id, number_type, value, value_secondary, unit, measured_on, in_target_range,
                                       source)
     values ('11111111-1111-1111-1111-111111111111', 'blood_pressure', 128, 82, 'mg/dL', '2026-11-01', 'yes', 'manual') $$,
  '23514', null, 'blood pressure is in mmHg only');
select throws_ok(
  $$ insert into public.health_numbers (user_id, number_type, value, unit, measured_on, in_target_range, source)
     values ('11111111-1111-1111-1111-111111111111', 'ldl_cholesterol', 3.2, 'percent', '2026-11-01', 'yes', 'manual') $$,
  '23514', null, 'cholesterol is in mmol/L or mg/dL only');
select throws_ok(
  $$ insert into public.health_numbers (user_id, number_type, value, value_secondary, unit, measured_on, in_target_range,
                                       source)
     values ('11111111-1111-1111-1111-111111111111', 'blood_pressure', 90, 90, 'mmHg', '2026-11-01', 'yes', 'manual') $$,
  '23514', null, 'the diastolic value must be below the systolic one');
select throws_ok(
  $$ insert into public.health_numbers (user_id, number_type, value, unit, measured_on, in_target_range, source)
     values ('11111111-1111-1111-1111-111111111111', 'fasting_glucose', 5.4, 'mmol/L', current_date + 2, 'yes', 'manual') $$,
  '23514', null, 'a measurement date in the future is refused');
select throws_ok(
  $$ insert into public.health_numbers (user_id, number_type, value, unit, measured_on, source)
     values ('11111111-1111-1111-1111-111111111111', 'fasting_glucose', 5.4, 'mmol/L', '2026-11-01', 'manual') $$,
  '23514', null, 'a live reading needs the target answer (ruling 5)');
select lives_ok(
  $$ insert into public.health_numbers (user_id, number_type, value, unit, measured_on, in_target_range, source) values
       ('11111111-1111-1111-1111-111111111111', 'hba1c', 48, 'mmol/mol', '2026-11-01', 'not_sure', 'lab_photo'),
       ('11111111-1111-1111-1111-111111111111', 'non_hdl_cholesterol', 150, 'mg/dL', current_date, 'no', 'manual') $$,
  'readings in each allowed unit, typed or from a lab photo, today or earlier, are stored as entered');
select throws_ok(
  $$ insert into public.health_numbers (user_id, number_type, value, unit, measured_on, in_target_range, source, saved_at)
     values ('11111111-1111-1111-1111-111111111111', 'hba1c', 6.1, 'percent', '2026-11-01', 'yes', 'manual', null) $$,
  '23514', null, 'RF-72: a live reading needs its save time (the export''s "date saved")');
select lives_ok(
  $$ insert into public.health_numbers (user_id, deleted, saved_at)
     values ('11111111-1111-1111-1111-111111111111', true, null) $$,
  'RF-72: a tombstone keeps no save time');
select throws_ok(
  $$ insert into public.health_number_settings (user_id, blood_sugar_left_out)
     values ('11111111-1111-1111-1111-111111111111', true) $$,
  '23514', null, 'leaving blood sugar out needs its date');
select throws_ok(
  $$ insert into public.health_number_settings (user_id, blood_sugar_left_out, glucose_unit)
     values ('11111111-1111-1111-1111-111111111111', false, 'mmol/mol') $$,
  '23514', null, 'a remembered unit must belong to the number');
delete from public.health_numbers;

-- Push ----------------------------------------------------------------------------------------------------------------

select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
set local role authenticated;

insert into pushes values ('reading', public.sync_push('health_numbers', $$[{"op": "insert", "record": {
  "id": "e2200000-0000-0000-0000-000000000001", "number_type": "fasting_glucose", "value": 97, "value_secondary": null,
  "unit": "mg/dL", "measured_on": "2026-11-20", "in_target_range": "yes", "source": "lab_photo",
  "saved_at": "2026-12-05T09:00:00Z", "deleted": false, "device_id": "phone-a"}}]$$));
select is(
  (select (result -> 'accepted' -> 0) - '{updated_at,saved_at}'::text[] from pushes where name = 'reading'),
  '{"id": "e2200000-0000-0000-0000-000000000001", "number_type": "fasting_glucose", "value": 97, "value_secondary": null,
    "unit": "mg/dL", "measured_on": "2026-11-20", "in_target_range": "yes", "source": "lab_photo",
    "date_set_on": null, "measured_at": null, "deleted": false, "device_id": "phone-a"}'::jsonb,
  'the wire record: the value and unit as entered, the date, the answer and the source, no user_id');
select is(
  (select saved_at from public.health_numbers where id = 'e2200000-0000-0000-0000-000000000001'),
  '2026-12-05T09:00:00Z'::timestamptz, 'saved_at is the phone''s save time, not the push time');
insert into pushes values ('bad_unit', public.sync_push('health_numbers', $$[{"op": "insert", "record": {
  "id": "e2200000-0000-0000-0000-000000000002", "number_type": "hba1c", "value": 6.1, "value_secondary": null,
  "unit": "mg/dL", "measured_on": "2026-11-20", "in_target_range": "yes", "source": "manual", "deleted": false}}]$$));
select is((select result -> 'rejected' -> 0 ->> 'reason' from pushes where name = 'bad_unit'), 'invalid',
  'a pushed reading in a unit that does not belong to its type is rejected');
insert into pushes values ('no_saved_at', public.sync_push('health_numbers', $$[{"op": "insert", "record": {
  "id": "e2200000-0000-0000-0000-000000000003", "number_type": "hba1c", "value": 6.1, "value_secondary": null,
  "unit": "percent", "measured_on": "2026-11-20", "in_target_range": "yes", "source": "manual", "saved_at": null,
  "deleted": false, "device_id": "phone-a"}}]$$));
select is((select result -> 'rejected' -> 0 ->> 'reason' from pushes where name = 'no_saved_at'), 'invalid',
  'RF-72: a pushed live reading without its save time is rejected as invalid, not an error');

insert into pushes values ('settings_a', public.sync_push('health_number_settings', $$[{"op": "insert", "record": {
  "id": "e2200000-0000-0000-0000-000000000011", "blood_sugar_left_out": true, "blood_sugar_left_out_on": "2026-12-05",
  "glucose_unit": "mg/dL", "hba1c_unit": null, "cholesterol_unit": null, "deleted": false, "device_id": "phone-a"}}]$$));
select is(jsonb_array_length((select result -> 'accepted' from pushes where name = 'settings_a')), 1,
  'phone A stores "leave blood sugar out" with its date');
insert into pushes values ('settings_b', public.sync_push('health_number_settings', $$[{"op": "insert", "record": {
  "id": "e2200000-0000-0000-0000-000000000012", "blood_sugar_left_out": false, "blood_sugar_left_out_on": null,
  "glucose_unit": null, "hba1c_unit": "percent", "cholesterol_unit": null, "deleted": false, "device_id": "phone-b"}}]$$));
select is(
  (select result -> 'rekeyed' -> 0 ->> 'from_id' from pushes where name = 'settings_b'),
  'e2200000-0000-0000-0000-000000000012',
  'a second phone''s first settings row is rekeyed onto the live one (one live row per user)');
reset role;
select is(
  (select count(*)::int from public.health_number_settings
   where user_id = '11111111-1111-1111-1111-111111111111' and not deleted),
  1, 'still one live settings row');

-- Isolation and the consent gate ------------------------------------------------------------------------------------

select set_config('request.jwt.claims',
  '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
set local role authenticated;
select is_empty($$ select 1 from public.health_numbers $$, 'another user reads none of A''s readings');
select is_empty($$ select 1 from public.health_number_settings $$, 'another user reads none of A''s settings');
select throws_ok(
  $$ insert into public.health_number_settings (user_id, blood_sugar_left_out)
     values ('11111111-1111-1111-1111-111111111111', false) $$,
  '42501', null, 'another user cannot write A''s settings');
select throws_ok(
  $$ update public.health_number_settings set blood_sugar_left_out = false
     where user_id = '11111111-1111-1111-1111-111111111111' $$,
  '42501', null, 'another user cannot change A''s settings (RF-15: no direct writes at all)');
select set_config('request.jwt.claims',
  '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}', true);
select throws_ok(
  $$ select public.sync_pull('health_number_settings', null, 10) $$,
  'PT403', 'consent_required', 'without the health consent, the settings are not pulled');
reset role;

-- Export, then a delete that keeps nothing --------------------------------------------------------------------------

select is(
  (select r ->> 'saved_at' is not null and r ->> 'source' = 'lab_photo' and r ->> 'unit' = 'mg/dL'
   from jsonb_array_elements(public.export_user_data('11111111-1111-1111-1111-111111111111') -> 'tables'
                             -> 'health_numbers') r),
  true, 'the export has the reading as entered, its source and the date saved (ruling 6)');
select is(
  jsonb_array_length(public.export_user_data('11111111-1111-1111-1111-111111111111') -> 'tables'
                     -> 'health_number_settings'),
  1, 'the export has the settings row');

select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
set local role authenticated;
insert into pushes values ('delete', public.sync_push('health_numbers', $$[{"op": "update", "record": {
  "id": "e2200000-0000-0000-0000-000000000001", "number_type": "fasting_glucose", "value": 97, "value_secondary": null,
  "unit": "mg/dL", "measured_on": "2026-11-20", "in_target_range": "yes", "source": "lab_photo",
  "saved_at": "2026-12-05T09:00:00Z", "deleted": true, "device_id": "phone-a"}}]$$));
reset role;
select results_eq(
  $$ select number_type, value, unit, measured_on, in_target_range, source, saved_at from public.health_numbers
     where id = 'e2200000-0000-0000-0000-000000000001' $$,
  $$ values (null::text, null::numeric, null::text, null::date, null::text, null::text, null::timestamptz) $$,
  'a deleted reading keeps no value, unit, date, answer, source or saved time (5.3.5)');
select is(
  jsonb_array_length(public.export_user_data('11111111-1111-1111-1111-111111111111') -> 'tables' -> 'health_numbers'),
  0, 'the export leaves the deleted reading out');

-- Delete my health information --------------------------------------------------------------------------------------

set local role authenticated;
select is(public.erase_my_health_data(gen_random_uuid()), 1, 'A deletes the health information');
reset role;
select is_empty(
  $$ select 1 from public.health_numbers where user_id = '11111111-1111-1111-1111-111111111111'
     union all
     select 1 from public.health_number_settings where user_id = '11111111-1111-1111-1111-111111111111' $$,
  'Delete my health information removes every reading and the settings row (flag, date and units)');

select * from finish();
rollback;
