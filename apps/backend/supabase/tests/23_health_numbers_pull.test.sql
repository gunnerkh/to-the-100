-- RF-20 (review sprint 5 Dec 2026; architecture 5.3.7): the server half of health numbers sync that the phone now uses.
-- 35_health_numbers_entry proves the checks, push, RLS, the consent gate, the export and the erase. This file proves
-- the rest of the round trip: a second phone pulls both tables in the wire format it parses (platform-sync
-- toHealthNumberSyncRecord and toHealthNumberSettingsSyncRecord), and after "Delete my health information" a phone
-- that has not seen the erase is refused (health_erased, PT409) for both tables, so its queued rows never come back.
-- No migration: 20261217100000 already registers both tables, and sync_push, sync_pull and the health-epoch gate are
-- generic over the registry. One user E = 5555...; "phone A" and "phone B" are the same session with different device
-- ids and the health epoch each phone sends.
begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

insert into auth.users (id, email) values ('55555555-5555-5555-5555-555555555555', 'e@example.test');
insert into public.user_settings (user_id, consent_market) values ('55555555-5555-5555-5555-555555555555', 'eu');
insert into public.consents (user_id, purpose, consent_version, language, granted, decided_at) values
  ('55555555-5555-5555-5555-555555555555', 'health_processing', '1.0-eu', 'en', true, now() - interval '1 day');

create temporary table pushes (name text primary key, result jsonb) on commit drop;
grant select, insert on pushes to authenticated;
create temporary table refusals (name text primary key, code text, detail text) on commit drop;
grant select, insert on refusals to authenticated;

-- Runs one sync call and keeps its SQLSTATE and detail (throws_ok can't read the detail). As in 16.
create function pg_temp.refusal(p_name text, p_call text) returns void
language plpgsql as $$
declare
  v_code text;
  v_detail text;
begin
  execute p_call;
  insert into refusals values (p_name, null, null);
exception when others then
  get stacked diagnostics v_code = returned_sqlstate, v_detail = pg_exception_detail;
  insert into refusals values (p_name, v_code, v_detail);
end;
$$;

-- The measured date (and the "left out" date) is five days before the server's today, so the "not in the future"
-- checks hold on any CI clock.
create temporary table fixture on commit drop as select to_char(current_date - 5, 'YYYY-MM-DD') as measured_on;
grant select on fixture to authenticated;

-- Phone A pushes a reading and the settings row (epoch 0) ----------------------------------------------------------

select set_config('request.jwt.claims',
  '{"sub":"55555555-5555-5555-5555-555555555555","role":"authenticated"}', true);
set local role authenticated;

insert into pushes values ('reading', public.sync_push('health_numbers', jsonb_build_array(jsonb_build_object(
  'op', 'insert', 'record', jsonb_build_object(
    'id', 'e2300000-0000-0000-0000-000000000001', 'number_type', 'blood_pressure', 'value', 128,
    'value_secondary', 82, 'unit', 'mmHg', 'measured_on', (select measured_on from fixture),
    'in_target_range', 'not_sure', 'source', 'manual', 'saved_at', '2026-12-05T09:00:00Z', 'deleted', false,
    'device_id', 'phone-a'))), 0));
insert into pushes values ('settings', public.sync_push('health_number_settings', jsonb_build_array(jsonb_build_object(
  'op', 'insert', 'record', jsonb_build_object(
    'id', 'e2300000-0000-0000-0000-000000000011', 'blood_sugar_left_out', true,
    'blood_sugar_left_out_on', (select measured_on from fixture),
    'glucose_unit', 'mg/dL', 'hba1c_unit', null, 'cholesterol_unit', null, 'deleted', false,
    'device_id', 'phone-a'))), 0));
select is(
  (select jsonb_array_length(result -> 'accepted') from pushes where name = 'reading')
    + (select jsonb_array_length(result -> 'accepted') from pushes where name = 'settings'),
  2, 'phone A pushes a reading and the settings row');
reset role;

-- A pull returns only rows older than the settle window: age them as in 21.
alter table public.health_numbers disable trigger user;
update public.health_numbers set updated_at = now() - interval '1 hour'
  where user_id = '55555555-5555-5555-5555-555555555555';
alter table public.health_numbers enable trigger user;
alter table public.health_number_settings disable trigger user;
update public.health_number_settings set updated_at = now() - interval '1 hour'
  where user_id = '55555555-5555-5555-5555-555555555555';
alter table public.health_number_settings enable trigger user;

-- Phone B pulls both tables (epoch 0) --------------------------------------------------------------------------------

set local role authenticated;
select is(
  (public.sync_pull('health_numbers', null, 100, 0) -> 'records' -> 0) - '{updated_at,saved_at}'::text[],
  jsonb_build_object(
    'id', 'e2300000-0000-0000-0000-000000000001', 'number_type', 'blood_pressure', 'value', 128,
    'value_secondary', 82, 'unit', 'mmHg', 'measured_on', (select measured_on from fixture),
    'in_target_range', 'not_sure', 'source', 'manual', 'deleted', false, 'device_id', 'phone-a',
    -- The day it got its date (RF-238): none, as from an app that doesn't send it.
    'date_set_on', null,
    -- Only a reading from the health app has the moment it was measured (2b).
    'measured_at', null),
  'phone B pulls the reading as entered, in its unit, with no user_id');
select is(
  (public.sync_pull('health_numbers', null, 100, 0) -> 'records' -> 0 ->> 'saved_at')::timestamptz,
  '2026-12-05T09:00:00Z'::timestamptz,
  'the pulled reading keeps the save time phone A sent (export "date saved")');
select is(
  (public.sync_pull('health_number_settings', null, 100, 0) -> 'records' -> 0) - 'updated_at',
  jsonb_build_object(
    'id', 'e2300000-0000-0000-0000-000000000011', 'blood_sugar_left_out', true,
    'blood_sugar_left_out_on', (select measured_on from fixture), 'glucose_unit', 'mg/dL', 'hba1c_unit', null,
    'cholesterol_unit', null, 'deleted', false, 'device_id', 'phone-a'),
  'phone B pulls the settings row: the flag, its date and the units, no reason and no user_id');

-- Phone A deletes the health information; phone B has not seen it ------------------------------------------------------

select is(public.erase_my_health_data(gen_random_uuid()), 1, 'phone A''s erase returns epoch 1');

select pg_temp.refusal('numbers_pull', $$ select public.sync_pull('health_numbers', null, 100, 0) $$);
select pg_temp.refusal('settings_pull', $$ select public.sync_pull('health_number_settings', null, 100, 0) $$);
select pg_temp.refusal('numbers_push', $$ select public.sync_push('health_numbers', '[{"op": "update", "record": {
  "id": "e2300000-0000-0000-0000-000000000001", "deleted": true, "device_id": "phone-b"}}]'::jsonb, 0) $$);
select pg_temp.refusal('settings_push', $$ select public.sync_push('health_number_settings', '[{"op": "insert",
  "record": {"id": "e2300000-0000-0000-0000-000000000012", "blood_sugar_left_out": false, "deleted": false,
  "device_id": "phone-b"}}]'::jsonb, 0) $$);
select results_eq(
  $$ select name, code, detail from refusals order by name $$,
  $$ values ('numbers_pull', 'PT409', '1'), ('numbers_push', 'PT409', '1'),
            ('settings_pull', 'PT409', '1'), ('settings_push', 'PT409', '1') $$,
  'phone B with epoch 0 is refused for both tables, push and pull: health_erased with the epoch to adopt');

-- After phone B adopts epoch 1 -----------------------------------------------------------------------------------------

select is(jsonb_array_length(public.sync_pull('health_numbers', null, 100, 1) -> 'records'), 0,
  'with epoch 1, phone B pulls no reading: the erase left none');
select is(jsonb_array_length(public.sync_pull('health_number_settings', null, 100, 1) -> 'records'), 0,
  'with epoch 1, phone B pulls no settings row');
reset role;
select is(
  (select count(*)::int from public.health_number_settings where user_id = '55555555-5555-5555-5555-555555555555'),
  0, 'phone B''s refused settings push stored nothing');

select * from finish();
rollback;
