-- Blood pressure from the health app (2b, RF-39; Dr. Fatima's rulings of 27 Dec 2026, 6 and 6.1; architecture 5.3.7;
-- migration 20270118100000): the server refuses the numbers, keeps the time, the answer and the source, and a delete can
-- keep the time as the "deleted here" mark. Typed readings keep their checks (35_health_numbers_entry).
-- F = 6666... (consent, pushes, erases), G = 7777... (other user).
begin;
create extension if not exists pgtap with schema extensions;
select plan(38);

insert into auth.users (id, email) values
  ('66666666-6666-6666-6666-666666666666', 'f@example.test'),
  ('77777777-7777-7777-7777-777777777777', 'g@example.test');
insert into public.user_settings (user_id, consent_market) select u.id, 'eu' from auth.users u
  where u.id in ('66666666-6666-6666-6666-666666666666', '77777777-7777-7777-7777-777777777777');
insert into public.consents (user_id, purpose, consent_version, language, granted, decided_at)
  select u.id, 'health_processing', '1.0-eu', 'en', true, now() - interval '1 day' from auth.users u
  where u.id in ('66666666-6666-6666-6666-666666666666', '77777777-7777-7777-7777-777777777777');

create temporary table pushes (name text primary key, result jsonb) on commit drop;
grant select, insert on pushes to authenticated;

-- One reading from the health app, with the fields in p_changes on top. As the phone sends it.
create function pg_temp.reading(p_number int, p_changes jsonb default '{}') returns jsonb
language sql as $$
  select jsonb_build_object(
    'id', 'e5000000-0000-0000-0000-' || lpad(p_number::text, 12, '0'), 'number_type', 'blood_pressure', 'value', null,
    'value_secondary', null, 'unit', 'mmHg', 'measured_on', '2026-12-20', 'measured_at', '2026-12-20T07:30:00Z',
    'in_target_range', null, 'source', 'health', 'saved_at', '2026-12-20T08:00:00Z', 'deleted', false,
    'device_id', 'phone-a') || p_changes;
$$;
create function pg_temp.push(p_name text, p_op text, p_record jsonb) returns void
language sql as $$
  insert into pushes
  select p_name, public.sync_push('health_numbers', jsonb_build_array(jsonb_build_object('op', p_op, 'record', p_record)));
$$;
create function pg_temp.reason(p_name text) returns text
language sql as $$ select result -> 'rejected' -> 0 ->> 'reason' from pushes where name = p_name $$;

-- Schema --------------------------------------------------------------------------------------------------------------

select col_type_is('public', 'health_numbers', 'measured_at', 'timestamp with time zone',
  'measured_at is a moment, so a flight doesn''t move it');
select ok(not private.tombstone_content_columns('health_numbers') ? 'measured_at',
  'measured_at is not emptied on a tombstone: there it is the "deleted here" mark');
select ok(private.tombstone_retention() >= interval '30 days',
  'a mark stays at least as long as the 30 days of readings the phones look at (coverageDayCount)');

-- What a live reading from the health app may hold --------------------------------------------------------------------

select set_config('request.jwt.claims', '{"sub":"66666666-6666-6666-6666-666666666666","role":"authenticated"}', true);
set local role authenticated;

select pg_temp.push('unanswered', 'insert', pg_temp.reading(1));
select is(
  (select (result -> 'accepted' -> 0) - '{updated_at,saved_at,measured_at}'::text[] from pushes where name = 'unanswered'),
  '{"id": "e5000000-0000-0000-0000-000000000001", "number_type": "blood_pressure", "value": null,
    "value_secondary": null, "unit": "mmHg", "measured_on": "2026-12-20", "in_target_range": null, "source": "health",
    "date_set_on": null, "deleted": false, "device_id": "phone-a"}'::jsonb,
  'a reading without an answer is stored, with no numbers');
select is(
  (select (result -> 'accepted' -> 0 ->> 'measured_at')::timestamptz from pushes where name = 'unanswered'),
  '2026-12-20T07:30:00Z'::timestamptz, 'it keeps the moment it was measured');

select pg_temp.push('systolic', 'insert', pg_temp.reading(2, '{"value": 128}'));
select is(pg_temp.reason('systolic'), 'invalid', 'a systolic number from the health app is refused');
select pg_temp.push('diastolic', 'insert', pg_temp.reading(3, '{"value_secondary": 82}'));
select is(pg_temp.reason('diastolic'), 'invalid', 'a diastolic number from the health app is refused');
select pg_temp.push('both', 'insert', pg_temp.reading(4, '{"value": 128, "value_secondary": 82}'));
select is(pg_temp.reason('both'), 'invalid', 'both numbers together are refused');
select pg_temp.push('numbers_later', 'update', pg_temp.reading(1, '{"value": 128, "value_secondary": 82}'));
select is(pg_temp.reason('numbers_later'), 'invalid', 'an update can''t add the numbers either');
select pg_temp.push('other_type', 'insert', pg_temp.reading(5, '{"number_type": "hba1c", "unit": "percent"}'));
select is(pg_temp.reason('other_type'), 'invalid', 'only blood pressure comes from the health app');
select pg_temp.push('no_time', 'insert', pg_temp.reading(6, '{"measured_at": null}'));
select is(pg_temp.reason('no_time'), 'invalid', 'a reading from the health app needs its time');
select pg_temp.push('bad_answer', 'insert', pg_temp.reading(7, '{"in_target_range": "high"}'));
select is(pg_temp.reason('bad_answer'), 'invalid', 'the answer is Yes, No or Not sure, or not given yet');

select pg_temp.push('answered', 'update', pg_temp.reading(1, '{"in_target_range": "yes"}'));
select is((select result -> 'accepted' -> 0 ->> 'in_target_range' from pushes where name = 'answered'), 'yes',
  'the answer can follow later');

-- The day it got its date (RF-238) stays empty: the phone never sends one, and the triggers for a typed reading add none.
select pg_temp.push('no_day', 'insert', pg_temp.reading(8));
select pg_temp.push('no_day_named', 'update', pg_temp.reading(8, '{"in_target_range": "yes", "date_set_on": null}'));
select pg_temp.push('no_day_new_date', 'update', pg_temp.reading(8, '{"in_target_range": "no", "measured_on": "2026-12-19"}'));
select results_eq(
  $$ select measured_on, in_target_range, date_set_on from public.health_numbers
     where id = 'e5000000-0000-0000-0000-000000000008' $$,
  $$ values ('2026-12-19'::date, 'no', null::date) $$,
  'a reading from the health app has no day of its own, also after an answer and a change of its date');

-- Typed readings keep their checks ------------------------------------------------------------------------------------

select pg_temp.push('typed', 'insert', pg_temp.reading(11,
  '{"source": "manual", "measured_at": null, "value": 128, "value_secondary": 82, "in_target_range": "no"}'));
select is((select jsonb_array_length(result -> 'accepted') from pushes where name = 'typed'), 1,
  'a typed blood pressure is stored with its numbers, as before');
select pg_temp.push('typed_time', 'insert', pg_temp.reading(12,
  '{"source": "manual", "value": 128, "value_secondary": 82, "in_target_range": "no"}'));
select is(pg_temp.reason('typed_time'), 'invalid', 'a typed reading has no health app time');
select pg_temp.push('typed_empty', 'insert', pg_temp.reading(13,
  '{"source": "manual", "measured_at": null, "in_target_range": "no"}'));
select is(pg_temp.reason('typed_empty'), 'invalid', 'a typed reading needs its numbers');
select pg_temp.push('typed_half', 'insert', pg_temp.reading(14,
  '{"source": "manual", "measured_at": null, "value": 128, "in_target_range": "no"}'));
select is(pg_temp.reason('typed_half'), 'invalid', 'a typed blood pressure needs the diastolic number');
select pg_temp.push('typed_no_answer', 'insert', pg_temp.reading(15,
  '{"source": "manual", "measured_at": null, "value": 128, "value_secondary": 82}'));
select is(pg_temp.reason('typed_no_answer'), 'invalid', 'a typed reading needs its answer');
select pg_temp.push('no_source', 'insert', pg_temp.reading(16, '{"source": null}'));
select is(pg_temp.reason('no_source'), 'invalid', 'a live reading without a source is refused');

-- Deleting ------------------------------------------------------------------------------------------------------------

select pg_temp.push('no_day_delete', 'update', pg_temp.reading(8, '{"measured_at": null, "deleted": true}'));
select pg_temp.push('replaced', 'insert', pg_temp.reading(21, '{"measured_at": "2026-12-21T07:30:00Z"}'));
select pg_temp.push('replaced_delete', 'update', pg_temp.reading(21, '{"measured_at": null, "deleted": true}'));
select pg_temp.push('deleted_here', 'update', pg_temp.reading(1, '{"in_target_range": "yes", "deleted": true}'));
select pg_temp.push('revive', 'update', pg_temp.reading(1, '{"in_target_range": "yes"}'));
select is((select result -> 'accepted' -> 0 -> 'deleted' from pushes where name = 'revive'), 'true'::jsonb,
  'a later push from another phone doesn''t bring a deleted reading back');
reset role;

select results_eq(
  $$ select number_type, value, value_secondary, unit, measured_on, in_target_range, source, saved_at, date_set_on, measured_at
     from public.health_numbers where id = 'e5000000-0000-0000-0000-000000000001' $$,
  $$ values (null::text, null::numeric, null::numeric, null::text, null::date, null::text, null::text, null::timestamptz,
             null::date, '2026-12-20T07:30:00Z'::timestamptz) $$,
  'deleted here: only the time stays');
select is(
  (select jsonb_build_object('deleted', deleted, 'measured_at', measured_at) from public.health_numbers
   where id = 'e5000000-0000-0000-0000-000000000021'),
  '{"deleted": true, "measured_at": null}'::jsonb, 'replaced: nothing stays, not even the time');

-- Two deletes of one reading: the mark wins (Hirao, 27 Dec 2026) ----------------------------------------------------------

-- now() stands still in this transaction, so a row is aged before each push: a moved updated_at is then now().
create function pg_temp.age(p_number int) returns void
language plpgsql as $$
begin
  alter table public.health_numbers disable trigger user;
  update public.health_numbers set updated_at = now() - interval '1 hour'
    where id = ('e5000000-0000-0000-0000-' || lpad(p_number::text, 12, '0'))::uuid;
  alter table public.health_numbers enable trigger user;
end;
$$;
-- The whole row without its owner, and whether updated_at moved.
create function pg_temp.stored(p_number int) returns jsonb
language sql as $$
  select jsonb_strip_nulls(to_jsonb(h) - '{id,user_id,updated_at,measured_at}'::text[])
         || jsonb_build_object('mark', h.measured_at at time zone 'UTC', 'moved', h.updated_at = now())
  from public.health_numbers h where h.id = ('e5000000-0000-0000-0000-' || lpad(p_number::text, 12, '0'))::uuid;
$$;

set local role authenticated;
select pg_temp.push('two_1', 'insert', pg_temp.reading(41));
select pg_temp.push('two_2', 'update', pg_temp.reading(41, '{"measured_at": null, "deleted": true}'));
select pg_temp.push('late_1', 'insert', pg_temp.reading(42));
select pg_temp.push('late_2', 'update', pg_temp.reading(42, '{"measured_at": null, "deleted": true}'));
select pg_temp.push('again_1', 'insert', pg_temp.reading(43));
select pg_temp.push('again_2', 'update', pg_temp.reading(43, '{"measured_at": null, "deleted": true}'));
reset role;

select pg_temp.age(41);
set local role authenticated;
select pg_temp.push('two_3', 'update',
  pg_temp.reading(41, '{"in_target_range": "yes", "deleted": true, "device_id": "phone-b"}'));
reset role;
select is(pg_temp.stored(41),
  '{"deleted": true, "device_id": "phone-a", "mark": "2026-12-20T07:30:00", "moved": true}'::jsonb,
  'replaced, then deleted here: only the mark is added, and updated_at moves so other phones download it');

select pg_temp.age(41);
set local role authenticated;
select pg_temp.push('two_4', 'update', pg_temp.reading(41, '{"measured_at": "2026-12-25T07:30:00Z", "deleted": true}'));
reset role;
select is(pg_temp.stored(41),
  '{"deleted": true, "device_id": "phone-a", "mark": "2026-12-20T07:30:00", "moved": false}'::jsonb,
  'a second delete doesn''t change the first mark');

set local role authenticated;
select pg_temp.push('two_5', 'update', pg_temp.reading(41, '{"measured_at": null, "deleted": true}'));
reset role;
select is(pg_temp.stored(41),
  '{"deleted": true, "device_id": "phone-a", "mark": "2026-12-20T07:30:00", "moved": false}'::jsonb,
  'deleted here, then replaced: the mark stays');

select pg_temp.age(42);
set local role authenticated;
select pg_temp.push('late_3', 'update', pg_temp.reading(42, '{"in_target_range": "yes"}'));
reset role;
select is(pg_temp.stored(42),
  '{"deleted": true, "device_id": "phone-a", "mark": null, "moved": false}'::jsonb,
  'replaced, then a late live change: still deleted, and no mark');

-- After a server restore a phone sends its marks again as inserts, without original_stamp: with one, sync_push would give
-- back the stored tombstone and lose the mark.
select pg_temp.age(43);
set local role authenticated;
select pg_temp.push('again_3', 'insert', pg_temp.reading(43, '{"deleted": true, "device_id": "phone-b"}'));
reset role;
select is(pg_temp.stored(43),
  '{"deleted": true, "device_id": "phone-a", "mark": "2026-12-20T07:30:00", "moved": true}'::jsonb,
  'replaced, then the mark sent again as an insert: the mark is added');

-- The other phone, the other user, the export -------------------------------------------------------------------------

select is(
  (select count(*)::int from public.health_numbers
   where user_id = '66666666-6666-6666-6666-666666666666' and source = 'health' and not deleted),
  0, 'no live reading from the health app is left');
set local role authenticated;
select pg_temp.push('kept', 'insert', pg_temp.reading(31, '{"measured_at": "2026-12-22T07:30:00Z"}'));
reset role;

-- A pull returns only rows older than the settle window: age them as in 23.
alter table public.health_numbers disable trigger user;
update public.health_numbers set updated_at = now() - interval '1 hour'
  where user_id = '66666666-6666-6666-6666-666666666666';
alter table public.health_numbers enable trigger user;

set local role authenticated;
select is(
  (select (r ->> 'measured_at')::timestamptz
   from jsonb_array_elements(public.sync_pull('health_numbers', null, 100) -> 'records') r
   where r ->> 'id' = 'e5000000-0000-0000-0000-000000000001' and (r -> 'deleted')::boolean),
  '2026-12-20T07:30:00Z'::timestamptz, 'the other phone downloads the mark with its time');
select is(
  (select jsonb_build_object('value', r -> 'value', 'source', r -> 'source', 'answer', r -> 'in_target_range')
   from jsonb_array_elements(public.sync_pull('health_numbers', null, 100) -> 'records') r
   where r ->> 'id' = 'e5000000-0000-0000-0000-000000000031'),
  '{"value": null, "source": "health", "answer": null}'::jsonb,
  'the other phone downloads the unanswered reading without numbers');

select set_config('request.jwt.claims', '{"sub":"77777777-7777-7777-7777-777777777777","role":"authenticated"}', true);
select is_empty($$ select 1 from public.health_numbers $$, 'another user reads neither the readings nor the marks');
reset role;

select is(
  (select jsonb_agg(r ->> 'id' order by r ->> 'id')
   from jsonb_array_elements(public.export_user_data('66666666-6666-6666-6666-666666666666') -> 'tables'
                             -> 'health_numbers') r),
  '["e5000000-0000-0000-0000-000000000011", "e5000000-0000-0000-0000-000000000031"]'::jsonb,
  'the export has the typed and the unanswered reading, and no mark');
select ok(
  (select (r ->> 'measured_at')::timestamptz = '2026-12-22T07:30:00Z' and r ->> 'source' = 'health'
          and r -> 'value' = 'null'::jsonb and r -> 'value_secondary' = 'null'::jsonb
   from jsonb_array_elements(public.export_user_data('66666666-6666-6666-6666-666666666666') -> 'tables'
                             -> 'health_numbers') r
   where r ->> 'id' = 'e5000000-0000-0000-0000-000000000031'),
  'the export has its time and source; there are no numbers to give');

-- Both deletions ------------------------------------------------------------------------------------------------------

select set_config('request.jwt.claims', '{"sub":"66666666-6666-6666-6666-666666666666","role":"authenticated"}', true);
set local role authenticated;
select is(public.erase_my_health_data(gen_random_uuid()), 1, 'F deletes the health information');
reset role;
select is_empty($$ select 1 from public.health_numbers where user_id = '66666666-6666-6666-6666-666666666666' $$,
  'Delete my health information removes the readings and the marks');

insert into public.health_numbers (user_id, measured_at, deleted) values
  ('77777777-7777-7777-7777-777777777777', '2026-12-20T07:30:00Z', true);
select is(
  (select count(*)::int from public.health_numbers where user_id = '77777777-7777-7777-7777-777777777777'), 1,
  'G has a mark');
delete from auth.users where id = '77777777-7777-7777-7777-777777777777';
select is_empty($$ select 1 from public.health_numbers where user_id = '77777777-7777-7777-7777-777777777777' $$,
  'deleting the account removes the mark');

select * from finish();
rollback;
