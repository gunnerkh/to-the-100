-- A weight whose date was certainly wrong (RF-286; architecture 5.3.4; migration 20270131100000): the 14-hour limit on both
-- sides, the server's own yes, a yes that nothing takes back, an app that doesn't know the column, what empties it, own rows
-- only, the download, the export and both deletes. Tombstone guard: 19.
-- Days are counted from today in UTC, because the server's own yes compares with now.
-- A = 1111... (consent), B = 2222... (consent).
begin;
create extension if not exists pgtap with schema extensions;
select plan(38);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@example.test'),
  ('22222222-2222-2222-2222-222222222222', 'b@example.test');
insert into public.user_settings (user_id, consent_market)
  select u.id, 'eu' from auth.users u where u.email like '%@example.test';
insert into public.consents (user_id, purpose, consent_version, language, granted, decided_at)
  select u.id, 'health_processing', '1.0-eu', 'en', true, now() - interval '1 day' from auth.users u where u.email like '%@example.test';

create function pg_temp.day(p_offset integer) returns date language sql stable as $$
  select (now() at time zone 'UTC')::date + p_offset;
$$;
-- The last two digits of the ids are the row's number. p_more adds fields or replaces them.
create function pg_temp.push_health(p_op text, p_number integer, p_offset integer, p_more jsonb) returns jsonb language sql as $$
  select public.sync_push('health_daily', jsonb_build_array(jsonb_build_object('op', p_op, 'record', jsonb_build_object(
    'id', 'f7000000-0000-0000-0000-0000000000' || p_number, 'day', pg_temp.day(p_offset), 'deleted', false) || p_more)));
$$;
create function pg_temp.push_answer(p_op text, p_number integer, p_offset integer, p_more jsonb) returns jsonb language sql as $$
  select public.sync_push('periodic_answers', jsonb_build_array(jsonb_build_object('op', p_op, 'record', jsonb_build_object(
    'id', 'f8000000-0000-0000-0000-0000000000' || p_number, 'answered_on', pg_temp.day(p_offset), 'answer_type', 'weight',
    'deleted', false) || p_more)));
$$;
create function pg_temp.health(p_number integer) returns text language sql stable as $$
  select concat_ws(' ', coalesce(weight_kg::text, '-'), coalesce(date_was_wrong::text, '-'))
  from public.health_daily where id = ('f7000000-0000-0000-0000-0000000000' || p_number)::uuid;
$$;
create function pg_temp.answer(p_number integer) returns text language sql stable as $$
  select concat_ws(' ', coalesce(value::text, '-'), coalesce(date_was_wrong::text, '-'))
  from public.periodic_answers where id = ('f8000000-0000-0000-0000-0000000000' || p_number)::uuid;
$$;

create temporary table pushes (name text primary key, result jsonb) on commit drop;
grant select, insert on pushes to authenticated;

-- The 14-hour limit ------------------------------------------------------------------------------------------------------

select is(private.saved_before_its_day('2027-01-05', '2027-01-04 09:59:59.999999+00'), true, 'just over 14 hours before the day: early');
select is(private.saved_before_its_day('2027-01-05', '2027-01-04 10:00:00+00'), false, 'exactly 14 hours before it: not early');
select is(private.saved_before_its_day('2027-01-05', '2027-01-04 10:00:01+00'), false, 'just under 14 hours before it: not early');
select is(private.saved_before_its_day('2027-01-05', '2027-01-04 18:59:59+09'), true, 'the moment counts, not the local date');
select ok(
  not has_function_privilege('authenticated', 'private.saved_before_its_day(date, timestamptz)', 'execute')
  and not has_function_privilege('authenticated', 'private.keep_date_was_wrong()', 'execute'),
  'app users cannot call either function');

select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
set local role authenticated;

-- The server's own yes: an app that doesn't know the column ----------------------------------------------------------------

insert into pushes values ('early', pg_temp.push_health('insert', 10, 4, '{"weight_kg": 80}'));
select is((select result -> 'accepted' -> 0 -> 'date_was_wrong' from pushes where name = 'early'), 'true'::jsonb,
  'a weight for a day too far ahead gets a yes, and the answer says so');
insert into pushes values ('today', pg_temp.push_health('insert', 11, 0, '{"weight_kg": 48}'));
select is(pg_temp.health(11), '48.0 -', 'a weight of today gets none');
insert into pushes values ('no_number', pg_temp.push_health('insert', 12, 5, '{"weight_kg": null}'));
select is(pg_temp.health(12), '- -', 'a day ahead without a number gets none');
insert into pushes values ('typed_early', pg_temp.push_answer('insert', 10, 4, '{"value": 80}'));
select is(pg_temp.answer(10), '80.0 true', 'a typed weight too far ahead gets a yes');
insert into pushes values ('typed_today', pg_temp.push_answer('insert', 11, 0, '{"value": 48}'));
select is(pg_temp.answer(11), '48.0 -', 'a typed weight of today gets none');
insert into pushes values ('waist', pg_temp.push_answer('insert', 12, 4, '{"answer_type": "waist", "value": 90, "date_was_wrong": true}'));
select is(pg_temp.answer(12), '90.0 -', 'a waist never has one, also when a phone sends it');

-- The phone's yes: first sent on or after the day ------------------------------------------------------------------------------

insert into pushes values ('late', pg_temp.push_health('insert', 20, -3, '{"weight_kg": 80, "date_was_wrong": true}'));
select is(pg_temp.health(20), '80.0 true', 'the phone''s yes is stored, although the day is over');
insert into pushes values ('typed_late', pg_temp.push_answer('insert', 20, -3, '{"value": 80, "date_was_wrong": true}'));
select is(pg_temp.answer(20), '80.0 true', 'also for a typed weight');
insert into pushes values ('false', pg_temp.push_health('insert', 21, -4, '{"weight_kg": 70, "date_was_wrong": false}'));
select is(pg_temp.health(21), '70.0 -', '"no" is stored as nothing');
insert into pushes values ('later_yes', pg_temp.push_health('update', 21, -4, '{"date_was_wrong": true}'));
select is(pg_temp.health(21), '70.0 true', 'a yes can come later, for a weight that is here already');

-- Nothing takes it back -----------------------------------------------------------------------------------------------------

insert into pushes values ('says_no', pg_temp.push_health('update', 20, -3, '{"weight_kg": 80, "date_was_wrong": false}'));
select is((select result -> 'accepted' -> 0 -> 'date_was_wrong' from pushes where name = 'says_no'), 'true'::jsonb,
  'a phone that says no doesn''t clear it, and the answer tells it');
insert into pushes values ('old_app', pg_temp.push_health('update', 20, -3, '{"weight_kg": 79.5}'));
select is(pg_temp.health(20), '79.5 true', 'nor does an app that doesn''t name the column, also with another number');
insert into pushes values ('other_id', pg_temp.push_health('insert', 22, -3, '{"weight_kg": 80, "date_was_wrong": null}'));
select results_eq(
  $$ select r ->> 'id', r -> 'date_was_wrong' from (select result -> 'rekeyed' -> 0 -> 'record' as r from pushes where name = 'other_id') a $$,
  $$ values ('f7000000-0000-0000-0000-000000000020', 'true'::jsonb) $$, 'nor a second phone''s new row for that day');
insert into pushes values ('typed_old_app', pg_temp.push_answer('update', 20, -3, '{"value": 79}'));
select is(pg_temp.answer(20), '79.0 true', 'a typed weight keeps it too');
insert into pushes values ('emptied', pg_temp.push_health('update', 20, -3, '{"weight_kg": null}'));
select is(pg_temp.health(20), '- true', 'it stays when a newer weight empties the number');
insert into pushes values ('copied_again', pg_temp.push_health('update', 20, -3, '{"weight_kg": 80}'));
select is(pg_temp.health(20), '80.0 true', 'and is there when the weight is copied again');
insert into pushes values ('emptied_again', pg_temp.push_health('update', 20, -3, '{"weight_kg": null}'));
insert into pushes values ('steps', pg_temp.push_health('update', 11, 0, '{"steps": 6000}'));
select is(pg_temp.health(11), '48.0 -', 'a normal weight stays normal when its row changes');

-- It goes with the weight -----------------------------------------------------------------------------------------------------

insert into pushes values ('delete', pg_temp.push_health('insert', 30, -5, '{"weight_kg": 80, "date_was_wrong": true}'));
insert into pushes values ('delete_2', pg_temp.push_health('update', 30, -5, '{"weight_kg": 80, "date_was_wrong": true, "deleted": true}'));
select is(pg_temp.health(30), '- -', 'a deleted row loses it, also when the delete still carries it');
insert into pushes values ('new_row', pg_temp.push_health('insert', 31, -5, '{"weight_kg": 80}'));
select is(pg_temp.health(31), '80.0 -', 'a new row for that day starts without it');
insert into pushes values ('deleted_here', pg_temp.push_health('insert', 32, -6, '{"weight_kg": 80, "date_was_wrong": true}'));
insert into pushes values ('deleted_here_2', pg_temp.push_health('update', 32, -6, '{"weight_kg": null, "weight_deleted": true, "date_was_wrong": true}'));
select is(pg_temp.health(32), '- -', 'a weight that the person deleted in the app loses it');
insert into pushes values ('deleted_here_3', pg_temp.push_health('update', 32, -6, '{"weight_kg": 80, "weight_deleted": false, "date_was_wrong": true}'));
select is(
  (select pg_temp.health(32) || ' ' || weight_deleted from public.health_daily where id = 'f7000000-0000-0000-0000-000000000032'),
  '- - true', 'and a phone that hadn''t heard of it brings back neither the weight nor the yes');
insert into pushes values ('typed_delete', pg_temp.push_answer('insert', 30, -5, '{"value": 80, "date_was_wrong": true}'));
insert into pushes values ('typed_delete_2', pg_temp.push_answer('update', 30, -5, '{"value": 80, "date_was_wrong": true, "deleted": true}'));
select is(pg_temp.answer(30), '- -', 'a deleted typed weight loses it');
select is((select count(*)::int from pushes where result -> 'rejected' <> '[]'::jsonb or result -> 'dropped' <> '[]'::jsonb), 0,
  'no push was refused on the way');

-- Own rows only -----------------------------------------------------------------------------------------------------------

-- A download leaves out the newest changes, so these rows get an older time.
reset role;
alter table public.health_daily disable trigger user;
update public.health_daily set updated_at = now() - interval '1 hour';
alter table public.health_daily enable trigger user;
set local role authenticated;

select results_eq(
  $$ select (r ->> 'day')::date from jsonb_array_elements(public.sync_pull('health_daily', null, 100) -> 'records') as r
     where (r ->> 'date_was_wrong')::boolean order by 1 $$,
  $$ values (pg_temp.day(-4)), (pg_temp.day(-3)), (pg_temp.day(4)) $$, 'A''s other phone downloads every yes');
reset role;
select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
set local role authenticated;
select is_empty(
  $$ select 1 from public.health_daily union all select 1 from public.periodic_answers $$, 'B sees none of A''s rows');
insert into pushes values ('foreign', pg_temp.push_health('update', 11, 0, '{"date_was_wrong": true}'));
insert into pushes values ('foreign_typed', pg_temp.push_answer('update', 11, 0, '{"date_was_wrong": true}'));
insert into pushes values ('b_own', pg_temp.push_health('insert', 40, -3, '{"weight_kg": 60, "date_was_wrong": true}'));
reset role;
select is(pg_temp.health(11) || ', ' || pg_temp.answer(11), '48.0 -, 48.0 -', 'and cannot mark A''s weights');
select unalike(pg_get_functiondef('public.buddy_shared_status()'::regprocedure), '%date_was_wrong%', 'buddies don''t get it');

-- Export ----------------------------------------------------------------------------------------------------------------

set local role service_role;
select results_eq(
  $$ select (r ->> 'day')::date, r -> 'weight_kg', r -> 'date_was_wrong'
     from jsonb_array_elements(public.export_user_data('11111111-1111-1111-1111-111111111111') -> 'tables' -> 'health_daily') as r
     where (r ->> 'day')::date in (pg_temp.day(-3), pg_temp.day(0), pg_temp.day(4)) order by 1 $$,
  $$ values (pg_temp.day(-3), 'null'::jsonb, 'true'::jsonb), (pg_temp.day(0), '48.0'::jsonb, 'null'::jsonb), (pg_temp.day(4), '80.0'::jsonb, 'true'::jsonb) $$,
  'the export has it, also for a day whose number was emptied');
select results_eq(
  $$ select (r ->> 'answered_on')::date from jsonb_array_elements(public.export_user_data('11111111-1111-1111-1111-111111111111') -> 'tables' -> 'periodic_answers') as r
     where (r ->> 'date_was_wrong')::boolean order by 1 $$,
  $$ values (pg_temp.day(-3)), (pg_temp.day(4)) $$, 'and for typed weights');
reset role;

-- Both deletes ------------------------------------------------------------------------------------------------------------

select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
set local role authenticated;
select is(public.erase_my_health_data(gen_random_uuid()), 1, 'A deletes the health information');
select is_empty($$ select 1 from public.health_daily union all select 1 from public.periodic_answers $$, 'every weight and every yes is gone');
reset role;
select is(pg_temp.health(40), '60.0 true', 'B''s weight is untouched');
set local role service_role;
select public.delete_user_data('22222222-2222-2222-2222-222222222222');
reset role;
select is_empty($$ select 1 from public.health_daily $$, 'account deletion removes it too');

select * from finish();
rollback;
