-- RF-278 (migration 20270130100000): a day is from 1969-01-01 to 400 days after the server's date, and a person has at most
-- private.max_rows_per_table() rows in one table. A, B and C = 1111..., 2222... and 3333....
-- Not here: the rollback (scripts/test-limits-rollback.sh), copied rows after a restore (44), how long the count takes.
begin;
create extension if not exists pgtap with schema extensions;
select plan(45);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@example.test'),
  ('22222222-2222-2222-2222-222222222222', 'b@example.test'),
  ('33333333-3333-3333-3333-333333333333', 'c@example.test');
insert into public.user_settings (user_id, consent_market) select id, 'eu' from auth.users
where id::text ~ '^(1111|2222|3333)';
insert into public.consents (user_id, purpose, consent_version, language, granted, decided_at)
select id, 'health_processing', '1.0-eu', 'en', true, now() - interval '1 day' from auth.users
where id::text ~ '^(1111|2222|3333)';

-- Helpers ------------------------------------------------------------------------------------------------------------------

create function pg_temp.act_as(p_person text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', jsonb_build_object(
    'sub', (select u.id from auth.users u where u.email = p_person || '@example.test'), 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end;
$$;
create function pg_temp.push_all(p_person text, p_table text, p_changes jsonb, p_epoch integer default 0) returns jsonb
language plpgsql as $$
declare
  v_result jsonb;
begin
  perform pg_temp.act_as(p_person);
  v_result := public.sync_push(p_table, p_changes, p_epoch);
  perform set_config('role', 'none', true);
  return v_result;
end;
$$;
-- One change. Returns accepted, rekeyed, dropped, or the reason it was refused.
create function pg_temp.push(p_person text, p_table text, p_record jsonb, p_op text default 'insert', p_epoch integer default 0)
returns text language plpgsql as $$
declare
  v_result jsonb := pg_temp.push_all(p_person, p_table,
    jsonb_build_array(jsonb_build_object('op', p_op, 'record', p_record)), p_epoch);
begin
  return case
    when jsonb_array_length(v_result -> 'accepted') = 1 then 'accepted'
    when jsonb_array_length(v_result -> 'rekeyed') = 1 then 'rekeyed'
    when jsonb_array_length(v_result -> 'dropped') = 1 then 'dropped'
    else v_result -> 'rejected' -> 0 ->> 'reason'
  end;
end;
$$;
create function pg_temp.mood(p_n integer, p_day date, p_more jsonb default '{}') returns jsonb language sql as $$
  select jsonb_build_object('id', '65000000-0000-4000-8000-0000000000' || p_n, 'day', p_day, 'mood', 3) || p_more;
$$;

-- The eleven tables: the date with the limit, and the rest of a small row.
create temporary table samples (table_name text primary key, date_column text, rest jsonb) on commit drop;
insert into samples values
  ('checkins', 'day', '{"mood": 3}'),
  ('food_days', 'day', '{"source": "tap"}'),
  ('health_daily', 'day', '{"weight_kg": 70}'),
  ('score_snapshots', 'day', '{"score": 70, "measured_count": 8, "config_version": "v1"}'),
  ('activities', 'day', '{"activity_type": "walk", "met": 3.5, "minutes": 30, "source": "tap"}'),
  ('people_time', 'day', '{"kind": "family"}'),
  ('extras', 'day', '{"extra_type": "sauna"}'),
  ('weekly_answers', 'week_start', '{"social_days": 3}'),
  ('focus', 'week_start', '{"pillar": "activity", "action": "activity.walkAfterDinner"}'),
  ('focus_days', 'week_start', '{"action": "activity.walkAfterDinner", "source": "tap"}'),
  ('periodic_answers', 'answered_on', '{"answer_type": "purpose", "value": 3}');
create function pg_temp.sample(p_table text, p_date date) returns jsonb language sql as $$
  select s.rest || jsonb_build_object('id', gen_random_uuid(), s.date_column, p_date)
    || case when p_table = 'focus_days' then jsonb_build_object('day', p_date, 'marked_on', p_date) else '{}' end
  from samples s where s.table_name = p_table;
$$;
-- What sync_push says for each table, when it isn't p_wanted.
create function pg_temp.not_said(p_date date, p_wanted text) returns text language sql as $$
  with said as materialized (
    select s.table_name, pg_temp.push('a', s.table_name, pg_temp.sample(s.table_name, p_date)) as answer from samples s)
  select string_agg(table_name || ' ' || coalesce(answer, 'nothing'), ', ' order by table_name) from said
  where answer is distinct from p_wanted;
$$;
-- The constraint a row breaks, or 'stored'. Nothing stays.
create function pg_temp.broken(p_table text, p_record jsonb) returns text language plpgsql as $$
declare
  v_name text;
  v_columns text := (select string_agg(format('%I', k), ', ') from jsonb_object_keys(p_record) as k);
begin
  execute format('insert into public.%1$I (user_id, %2$s) select $2, %2$s from jsonb_populate_record(null::public.%1$I, $1)',
    p_table, v_columns)
  using p_record, '11111111-1111-1111-1111-111111111111'::uuid;
  raise exception 'undo' using errcode = 'P4444';
exception
  when check_violation then
    get stacked diagnostics v_name = constraint_name;
    return v_name;
  when sqlstate 'P4444' then
    return 'stored';
end;
$$;
-- The tables where another constraint than the new one refuses the date.
create function pg_temp.other_reason(p_date date) returns text language sql as $$
  select string_agg(s.table_name || ' ' || b.name, ', ' order by s.table_name)
  from samples s, lateral (select pg_temp.broken(s.table_name, pg_temp.sample(s.table_name, p_date)) as name) as b
  where b.name <> s.table_name || '_' || s.date_column || '_range_check';
$$;

-- 1. Dates -----------------------------------------------------------------------------------------------------------------

select is(pg_temp.not_said(current_date + 400, 'accepted'), null, 'all eleven tables take the last allowed day');
select is(pg_temp.not_said(current_date + 401, 'invalid'), null, 'one day later is refused');
select is(pg_temp.not_said('2999-01-01', 'invalid'), null, 'and so is the year 2999');
select is(pg_temp.not_said('1969-01-01', 'accepted'), null, 'they take the first allowed day');
select is(pg_temp.not_said('1969-12-31', 'accepted'), null, 'and the day of a phone that starts in 1970, west of UTC');
select is(pg_temp.not_said('1968-12-31', 'invalid'), null, 'one day before the first is refused');
select is(pg_temp.not_said('infinity', 'invalid'), null, 'a day without end is refused');
select is(pg_temp.not_said('-infinity', 'invalid'), null, 'a day before all others too');
select is(pg_temp.other_reason(current_date + 401), null, 'it is the new limit that refuses a later day');
select is(pg_temp.other_reason('1968-12-31'), null, 'and an earlier one');

create temporary table one_call on commit drop as
select pg_temp.push_all('a', 'checkins', jsonb_build_array(
  jsonb_build_object('op', 'insert', 'record', pg_temp.mood(11, '2026-12-01')),
  jsonb_build_object('op', 'insert', 'record', pg_temp.mood(12, '2999-01-02')),
  jsonb_build_object('op', 'insert', 'record', pg_temp.mood(13, '2026-12-03')))) as result;
select is((select jsonb_build_array(jsonb_path_query_array(result, '$.accepted[*].day'), result -> 'rejected') from one_call),
  '[["2026-12-01", "2026-12-03"], [{"id": "65000000-0000-4000-8000-000000000012", "reason": "invalid"}]]'::jsonb,
  'in one call the rows before and after a refused one are stored');
select is(pg_temp.push('a', 'checkins', '{"id": "65000000-0000-4000-8000-000000000011", "day": "2999-01-02"}', 'update'), 'invalid',
  'a stored day can''t be moved outside the limits');
select is((select day from public.checkins where id = '65000000-0000-4000-8000-000000000011'), '2026-12-01'::date, 'and stays where it was');

-- A row from before the limits.
alter table public.checkins drop constraint checkins_day_range_check;
insert into public.checkins (id, user_id, day, mood) values
  ('65000000-0000-4000-8000-000000000014', '11111111-1111-1111-1111-111111111111', '2999-01-01', 3);
alter table public.checkins add constraint checkins_day_range_check
  check (deleted or (day >= date '1969-01-01' and day <= current_date + 400)) not valid;
select is(pg_temp.push('a', 'checkins', '{"id": "65000000-0000-4000-8000-000000000014", "mood": 4}', 'update'), 'invalid',
  'a row from outside the limits can''t be edited');
select is(pg_temp.push('a', 'checkins', '{"id": "65000000-0000-4000-8000-000000000014", "deleted": true}', 'update'), 'accepted',
  'but it can be deleted');
select is(pg_temp.push('a', 'periodic_answers', '{"id": "65000000-0000-4000-8000-000000000015", "deleted": true}'), 'accepted',
  'a deleted row without a date is stored');

-- A new date column gets a limit, or a place in this list with a reason. focus_days: tied to week_start. counts_from: tied to
-- its week. measured_on and from_day: stricter limits of their own. date_set_on and the others: only next to another date, or
-- in a table with one row for each person.
select is(
  (select string_agg(c.relname || '.' || a.attname, ', ' order by (c.relname || '.' || a.attname) collate "C")
   from pg_class c join pg_namespace n on n.oid = c.relnamespace join pg_attribute a on a.attrelid = c.oid
   where n.nspname = 'public' and c.relkind = 'r' and public.sync_table_mode(c.relname::text) is not null
     and a.attnum > 0 and not a.attisdropped and a.atttypid = 'date'::regtype
     and not exists (select 1 from pg_constraint k where k.conrelid = c.oid and k.contype = 'c'
       and k.conname = c.relname || '_' || a.attname || '_range_check')),
  'focus.counts_from, focus_days.day, focus_days.marked_on, health_number_settings.blood_sugar_left_out_on, '
    || 'health_numbers.date_set_on, health_numbers.measured_on, review_days.from_day, tobacco.answered_on, tobacco.quit_date',
  'every other date of a synced table is known');

-- 2. sync_push is still the same function ----------------------------------------------------------------------------------

select ok((select p.prosecdef and pg_get_userbyid(p.proowner) = 'sync_writer' and p.proconfig = array['search_path=""']
  from pg_proc p where p.oid = 'public.sync_push(text, jsonb, integer, uuid)'::regprocedure),
  'sync_push keeps its owner, security definer and the empty search path');
select ok(has_function_privilege('authenticated', 'public.sync_push(text, jsonb, integer, uuid)', 'execute')
  and not has_function_privilege('anon', 'public.sync_push(text, jsonb, integer, uuid)', 'execute'), 'and its grants');
select matches(obj_description('public.sync_push(text, jsonb, integer, uuid)'::regprocedure, 'pg_proc'), '^The only write path',
  'and its comment');
select ok((select not bool_or(m.inherit_option) and bool_or(m.set_option) from pg_auth_members m
  where m.roleid = 'sync_writer'::regrole and m.member = 'postgres'::regrole), 'postgres no longer inherits sync_writer');
select ok(has_function_privilege('sync_writer', 'private.max_rows_per_table()', 'execute')
  and not has_function_privilege('authenticated', 'private.max_rows_per_table()', 'execute')
  and not has_function_privilege('anon', 'private.max_rows_per_table()', 'execute'), 'only sync_push reads the row limit');
select is(private.max_rows_per_table(), 50000, 'the row limit is 50,000');

-- 3. Rows, with a limit of 3 -----------------------------------------------------------------------------------------------

create or replace function private.max_rows_per_table() returns integer language sql stable set search_path = '' as 'select 3';

select is((select string_agg(pg_temp.push('b', 'checkins', pg_temp.mood(20 + n, '2026-12-20'::date + n)), ' ' order by n)
  from generate_series(1, 3) as n), 'accepted accepted accepted', 'rows up to the limit are stored');
select is(pg_temp.push('b', 'checkins', pg_temp.mood(24, '2026-12-24')), 'invalid', 'the next one is refused');
select is((select count(*)::int from public.checkins where user_id = '22222222-2222-2222-2222-222222222222'), 3, 'and not stored');
select is(pg_temp.push('b', 'checkins', '{"id": "65000000-0000-4000-8000-000000000021", "mood": 5}', 'update'), 'accepted',
  'in a full table an edit works');
select is(pg_temp.push('b', 'checkins', pg_temp.mood(22, '2026-12-22')), 'accepted', 'so does a row sent twice');
select is(pg_temp.push('b', 'checkins', pg_temp.mood(25, '2026-12-23', '{"mood": 1}')), 'rekeyed',
  'and a second row for a day that is there');
select is(pg_temp.push('b', 'checkins', '{"id": "65000000-0000-4000-8000-000000000021", "deleted": true}', 'update'), 'accepted',
  'and a delete');
select is(pg_temp.push('b', 'checkins', pg_temp.mood(24, '2026-12-24')), 'invalid', 'a deleted row still counts');

alter table public.checkins disable trigger user;
update public.checkins set updated_at = now() - interval '31 days' where id = '65000000-0000-4000-8000-000000000021';
alter table public.checkins enable trigger user;
select private.purge_tombstones_batch('checkins');
select is(pg_temp.push('b', 'checkins', pg_temp.mood(24, '2026-12-24')), 'accepted', 'after the daily clean-up there is room again');
select is(pg_temp.push('b', 'checkins', pg_temp.mood(26, '2026-12-26')), 'invalid', 'for one row');
select is(pg_temp.push('c', 'checkins', pg_temp.mood(31, '2026-12-24')), 'accepted', 'another person has a limit of their own');

-- The count is made once, before the first change of a call.
create temporary table c_calls (name text primary key, result jsonb) on commit drop;
select is(pg_temp.push('c', 'checkins', pg_temp.mood(32, '2026-12-25')), 'accepted', 'C has two of three rows');
insert into c_calls select 'three_new', pg_temp.push_all('c', 'checkins', jsonb_agg(
  jsonb_build_object('op', 'insert', 'record', pg_temp.mood(32 + n, '2026-12-25'::date + n)) order by n)) from generate_series(1, 3) as n;
select is((select jsonb_array_length(result -> 'accepted') from c_calls where name = 'three_new'), 3,
  'a call that starts below the limit is stored whole');
insert into c_calls select 'mixed', pg_temp.push_all('c', 'checkins', jsonb_build_array(
  jsonb_build_object('op', 'insert', 'record', pg_temp.mood(36, '2026-12-29')),
  jsonb_build_object('op', 'update', 'record', jsonb_build_object('id', '65000000-0000-4000-8000-000000000031', 'mood', 1)),
  jsonb_build_object('op', 'insert', 'record', pg_temp.mood(37, '2026-12-30'))));
select is((select result - '{dropped,rekeyed}'::text[] || jsonb_build_object('accepted',
    jsonb_path_query_array(result, '$.accepted[*].id')) from c_calls where name = 'mixed'),
  '{"accepted": ["65000000-0000-4000-8000-000000000031"], "rejected": [
    {"id": "65000000-0000-4000-8000-000000000036", "reason": "invalid"},
    {"id": "65000000-0000-4000-8000-000000000037", "reason": "invalid"}]}'::jsonb,
  'in a full table the edit between two new rows is stored, and both new rows are refused');

-- Events are written once and never edited. C agrees to them first.
insert into public.consents (user_id, purpose, consent_version, language, granted, decided_at) values
  ('33333333-3333-3333-3333-333333333333', 'product_improvement', '1.0-en', 'en', true, now() - interval '1 hour');
create function pg_temp.event(p_n integer) returns jsonb language sql as $$
  select jsonb_build_object('id', '65000000-0000-4000-8000-0000000000' || p_n, 'name', 'sync_change_parked', 'occurred_at', now());
$$;
select is((select string_agg(pg_temp.push('c', 'events', pg_temp.event(40 + n)), ' ') from generate_series(1, 3) as n),
  'accepted accepted accepted', 'events up to the limit are stored');
select is(pg_temp.push('c', 'events', pg_temp.event(44)), 'invalid', 'the next event is refused');
select is(pg_temp.push('c', 'events', pg_temp.event(41)), 'accepted', 'a stored event sent again is not');
select is((select count(*)::int from public.events where user_id = '33333333-3333-3333-3333-333333333333'), 3,
  'and there are still three');

select is((select string_agg(pg_temp.push('b', 'consents', jsonb_build_object('id', gen_random_uuid(), 'purpose', 'marketing',
    'consent_version', '1.0-en', 'language', 'en', 'granted', false, 'decided_at', now() - make_interval(hours => 5 - n))), ' ')
  from generate_series(1, 4) as n), 'accepted accepted accepted accepted', 'a "no" is never refused');
select is((select count(*)::int from public.consents where user_id = '22222222-2222-2222-2222-222222222222'), 5,
  'also far above the limit');

select pg_temp.act_as('b');
select is(public.erase_my_health_data(gen_random_uuid()), 1, 'B deletes the health information');
reset role;
select is(pg_temp.push('b', 'checkins', pg_temp.mood(26, '2026-12-26'), 'insert', 1), 'accepted', 'that makes room at once');

select * from finish();
rollback;
