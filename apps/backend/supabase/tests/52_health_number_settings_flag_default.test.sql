-- Health number settings sent as changed fields only (RF-251; migration 20270117200000; architecture 5.3.7): a first row without
-- the "leave blood sugar out" flag counts blood sugar, and a change that doesn't name a field keeps the stored one.
-- The rest of the table: 35. A = 1111... (consent, two phones), B = 2222... (direct writes).
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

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

select is(
  (select c.column_default::text from information_schema.columns c
   where c.table_schema = 'public' and c.table_name = 'health_number_settings' and c.column_name = 'blood_sugar_left_out'),
  'false', 'without a choice, blood sugar counts');
select throws_ok(
  $$ insert into public.health_number_settings (user_id, blood_sugar_left_out)
     values ('22222222-2222-2222-2222-222222222222', null) $$,
  '23514', null, 'a live row that names the flag as empty is still refused');
insert into public.health_number_settings (user_id, deleted) values ('22222222-2222-2222-2222-222222222222', true);
select is(
  (select s.blood_sugar_left_out from public.health_number_settings s where s.user_id = '22222222-2222-2222-2222-222222222222'),
  null, 'a deleted row keeps no flag, also not the default');

select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
set local role authenticated;

insert into pushes values ('first', public.sync_push('health_number_settings', $$[{"op": "insert", "record": {
  "id": "e2510000-0000-0000-0000-0000000000a1", "glucose_unit": "mg/dL", "deleted": false, "device_id": "phone-a"}}]$$));
select is((select jsonb_array_length(result -> 'accepted') from pushes where name = 'first'), 1,
  'a first row with only a unit is accepted');
select results_eq(
  $$ select blood_sugar_left_out, blood_sugar_left_out_on, glucose_unit, hba1c_unit from public.health_number_settings $$,
  $$ values (false, null::date, 'mg/dL', null::text) $$,
  'blood sugar counts, and the unit is stored');

insert into pushes values ('leave_out', public.sync_push('health_number_settings', $$[{"op": "update", "record": {
  "id": "e2510000-0000-0000-0000-0000000000a1", "blood_sugar_left_out": true, "blood_sugar_left_out_on": "2026-12-05",
  "deleted": false, "device_id": "phone-a"}}]$$));
select results_eq(
  $$ select blood_sugar_left_out, blood_sugar_left_out_on, glucose_unit from public.health_number_settings $$,
  $$ values (true, '2026-12-05'::date, 'mg/dL') $$,
  'leaving blood sugar out keeps the stored unit');

insert into pushes values ('unit', public.sync_push('health_number_settings', $$[{"op": "update", "record": {
  "id": "e2510000-0000-0000-0000-0000000000a1", "hba1c_unit": "mmol/mol", "deleted": false, "device_id": "phone-b"}}]$$));
select results_eq(
  $$ select blood_sugar_left_out, blood_sugar_left_out_on, glucose_unit, hba1c_unit from public.health_number_settings $$,
  $$ values (true, '2026-12-05'::date, 'mg/dL', 'mmol/mol') $$,
  'a unit from another phone keeps the choice to leave blood sugar out');
select is((select result -> 'accepted' -> 0 -> 'blood_sugar_left_out' from pushes where name = 'unit'), 'true'::jsonb,
  'the answer carries the whole row, so that phone learns of the choice at once');

insert into pushes values ('second_phone', public.sync_push('health_number_settings', $$[{"op": "insert", "record": {
  "id": "e2510000-0000-0000-0000-0000000000a2", "cholesterol_unit": "mg/dL", "deleted": false, "device_id": "phone-c"}}]$$));
select is((select result -> 'rekeyed' -> 0 ->> 'from_id' from pushes where name = 'second_phone'),
  'e2510000-0000-0000-0000-0000000000a2', 'the first row of another phone lands on the stored one');
select results_eq(
  $$ select blood_sugar_left_out, blood_sugar_left_out_on, cholesterol_unit from public.health_number_settings $$,
  $$ values (true, '2026-12-05'::date, 'mg/dL') $$,
  'and the default does not undo the choice');

insert into pushes values ('no_date', public.sync_push('health_number_settings', $$[{"op": "update", "record": {
  "id": "e2510000-0000-0000-0000-0000000000a1", "blood_sugar_left_out": false, "deleted": false, "device_id": "phone-a"}}]$$));
select is((select result -> 'rejected' -> 0 ->> 'reason' from pushes where name = 'no_date'), 'invalid',
  'the flag without its date is refused: they go together');
select results_eq(
  $$ select blood_sugar_left_out, blood_sugar_left_out_on from public.health_number_settings $$,
  $$ values (true, '2026-12-05'::date) $$,
  'and nothing changes');

reset role;
select * from finish();
rollback;
