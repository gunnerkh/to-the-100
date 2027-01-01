-- Two phones, one day (RF-267; migration 20270119100000): the mark on a food day, the joined food groups, and which number of
-- drinks stays. Every case runs both ways: the second phone knows the row (an update), or made the day itself (a new row that
-- sync_push writes over the first). What happens to rows from before the migration: scripts/test-several-phones-rollback.sh.
-- Tombstone guard: 19. The exact record of a check-in: 06. A = 1111..., B = 2222... (another person).
begin;
create extension if not exists pgtap with schema extensions;
select plan(71);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@example.test'),
  ('22222222-2222-2222-2222-222222222222', 'b@example.test');
insert into public.user_settings (user_id, consent_market)
  select u.id, 'eu' from auth.users u where u.email like '%@example.test';
insert into public.consents (user_id, purpose, consent_version, language, granted, decided_at)
  select u.id, 'health_processing', '1.0-eu', 'en', true, now() - interval '1 day'
  from auth.users u where u.email like '%@example.test';
insert into public.food_days (id, user_id, day, good_groups, source, device_id) values
  ('54000000-0000-4000-8000-000000000002', '22222222-2222-2222-2222-222222222222', '2026-10-22', '{fruit}', 'tap', 'phone-c');

-- Helpers ------------------------------------------------------------------------------------------------------------------

create function pg_temp.act_as_a() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
  perform set_config('role', 'authenticated', true);
end;
$$;
-- One change as A. Knows the latest restore, if there is one.
create function pg_temp.push(p_table text, p_change jsonb) returns jsonb language plpgsql as $$
declare
  v_restore uuid := (select r.id from private.server_restores r order by r.restored_at desc limit 1);
  v_result jsonb;
begin
  perform pg_temp.act_as_a();
  v_result := public.sync_push(p_table, jsonb_build_array(p_change), 0, v_restore);
  perform set_config('role', 'none', true);
  return v_result;
end;
$$;
-- The row in an answer, however it was taken.
create function pg_temp.answered(p_result jsonb) returns jsonb language sql as $$
  select coalesce(p_result -> 'accepted' -> 0, p_result -> 'rekeyed' -> 0 -> 'record');
$$;
-- Sends the steps for one day, one after another. 'update': all for one row. 'new row': each phone made the day itself.
-- Returns the last answer.
create function pg_temp.send(p_table text, p_how text, p_day date, p_steps jsonb) returns jsonb language plpgsql as $$
declare
  v_id uuid := gen_random_uuid();
  v_step jsonb;
  v_place bigint;
  v_result jsonb;
begin
  for v_step, v_place in select e.value, e.ordinality from jsonb_array_elements(p_steps) with ordinality as e loop
    if p_how = 'new row' then
      v_id := gen_random_uuid();
    end if;
    v_result := pg_temp.push(p_table, jsonb_build_object(
      'op', case when p_how = 'update' and v_place > 1 then 'update' else 'insert' end,
      'record', jsonb_build_object('id', v_id, 'day', p_day) || v_step));
  end loop;
  return pg_temp.answered(v_result);
end;
$$;

-- The columns --------------------------------------------------------------------------------------------------------------

select is(
  (select string_agg(concat_ws(' ', c.table_name, c.column_name, c.data_type, c.is_nullable, c.column_default), ', ' order by c.column_name)
   from information_schema.columns c
   where c.table_schema = 'public' and c.column_name in ('several_phones', 'drinks_seen', 'drinks_by')),
  'checkins drinks_by text YES, checkins drinks_seen smallint YES, food_days several_phones boolean NO false',
  'the mark is yes or no and starts as no; the two columns for drinks can be empty');
select ok(not has_function_privilege('authenticated', 'private.mark_several_phones()', 'execute')
  and not has_function_privilege('authenticated', 'private.join_food_groups()', 'execute')
  and not has_function_privilege('authenticated', 'private.keep_higher_drinks()', 'execute'),
  'app users cannot call the trigger functions');
select ok(
  (select bool_and(t.tgname::text collate "C" < 'tombstone_clear' collate "C") and count(*) = 3 from pg_trigger t
   where t.tgname in ('mark_several_phones', 'join_food_groups', 'keep_higher_drinks') and not t.tgisinternal),
  'the three triggers fire before a deleted row is emptied');

-- 1. More than one phone logged the day --------------------------------------------------------------------------------------

create temporary table food_cases (n integer, says text, steps jsonb, several boolean, good jsonb, limited jsonb) on commit drop;
insert into food_cases values
  (1, 'one phone, twice: no', '[{"device_id": "phone-a", "good_groups": ["fruit"], "limit_groups": []},
     {"device_id": "phone-a", "good_groups": ["fruit", "vegetables"], "limit_groups": []}]',
   false, '["fruit", "vegetables"]', '[]'),
  (2, 'two phones: yes, and their groups are joined, each once',
   '[{"device_id": "phone-a", "good_groups": ["fruit", "vegetables"], "limit_groups": ["sugaryDrinks"]},
     {"device_id": "phone-b", "good_groups": ["nutsSeeds", "fruit"], "limit_groups": ["verySalty"]}]',
   true, '["fruit", "vegetables", "nutsSeeds"]', '["sugaryDrinks", "verySalty"]'),
  (3, 'the other order: the same',
   '[{"device_id": "phone-b", "good_groups": ["nutsSeeds", "fruit"], "limit_groups": ["verySalty"]},
     {"device_id": "phone-a", "good_groups": ["fruit", "vegetables"], "limit_groups": ["sugaryDrinks"]}]',
   true, '["nutsSeeds", "fruit", "vegetables"]', '["verySalty", "sugaryDrinks"]'),
  (4, 'it stays after more logs of one phone',
   '[{"device_id": "phone-a", "good_groups": [], "limit_groups": []}, {"device_id": "phone-b", "good_groups": [], "limit_groups": []},
     {"device_id": "phone-b", "good_groups": [], "limit_groups": []}]', true, '[]', '[]'),
  (5, 'a phone cannot take it back',
   '[{"device_id": "phone-a", "good_groups": [], "limit_groups": []}, {"device_id": "phone-b", "good_groups": [], "limit_groups": []},
     {"device_id": "phone-b", "good_groups": [], "limit_groups": [], "several_phones": false}]', true, '[]', '[]'),
  (6, 'nor set it',
   '[{"device_id": "phone-a", "good_groups": [], "limit_groups": [], "several_phones": true},
     {"device_id": "phone-a", "good_groups": [], "limit_groups": [], "several_phones": true}]', false, '[]', '[]'),
  (7, 'a row that names no phone, after one that does: yes',
   '[{"device_id": "phone-a", "good_groups": [], "limit_groups": []}, {"device_id": null, "good_groups": [], "limit_groups": []}]',
   true, '[]', '[]'),
  (8, 'two rows that name no phone: yes, because nobody knows',
   '[{"device_id": null, "good_groups": [], "limit_groups": []}, {"device_id": null, "good_groups": [], "limit_groups": []}]',
   true, '[]', '[]');
select is(
  (select jsonb_build_array(r -> 'several_phones', r -> 'good_groups', r -> 'limit_groups')
   from pg_temp.send('food_days', h.how, date '2026-10-01' + c.n + h.days, (
     select jsonb_agg('{"source": "tap", "deleted": false}'::jsonb || s.value order by s.ordinality)
     from jsonb_array_elements(c.steps) with ordinality as s)) as r),
  jsonb_build_array(c.several, c.good, c.limited), 'food day, ' || h.how || ': ' || c.says)
from food_cases c cross join (values ('update', 0), ('new row', 10)) as h (how, days)
order by h.days, c.n;

select is((select f.several_phones from public.food_days f where f.day = '2026-10-03'), true, 'the answer is what is stored');

-- An update that names neither the phone nor the groups
select is(
  (select jsonb_build_array(r -> 'several_phones', r -> 'good_groups', r -> 'source') from pg_temp.send('food_days', 'update', '2026-10-21',
    '[{"device_id": "phone-a", "good_groups": ["fruit"], "source": "tap"}, {"source": "voice"}]') as r),
  '[false, ["fruit"], "voice"]'::jsonb, 'an update that names no phone and no groups marks nothing and loses nothing');
select is(
  pg_temp.push('food_days', '{"op": "update", "record": {"id": "54000000-0000-4000-8000-000000000001", "good_groups": ["fruit"]}}')
    -> 'dropped', '["54000000-0000-4000-8000-000000000001"]'::jsonb, 'an update of a day the server does not have is dropped, as before');

-- Deleted, and made again
create temporary table deleted_day on commit drop as
  select pg_temp.send('food_days', 'update', '2026-10-22',
    '[{"device_id": "phone-a", "good_groups": ["fruit"], "limit_groups": ["verySalty"], "source": "tap", "deleted": false},
      {"device_id": "phone-b", "good_groups": ["vegetables"], "limit_groups": [], "source": "tap", "deleted": false},
      {"device_id": "phone-b", "good_groups": ["vegetables"], "limit_groups": [], "source": "tap", "deleted": true}]') as r;
select is(
  (select jsonb_build_array(r -> 'deleted', r -> 'several_phones', r -> 'good_groups', r -> 'limit_groups') from deleted_day),
  '[true, false, [], []]'::jsonb, 'a deleted day loses the mark and its groups');
select is(
  (select jsonb_build_array(r -> 'deleted', r -> 'several_phones', r -> 'good_groups') from (
    select pg_temp.answered(pg_temp.push('food_days', jsonb_build_object('op', 'update', 'record',
      '{"day": "2026-10-22", "device_id": "phone-a", "good_groups": ["fruit"], "limit_groups": [], "source": "tap", "deleted": false}'::jsonb
      || jsonb_build_object('id', d.r -> 'id')))) as r from deleted_day d) x),
  '[true, false, []]'::jsonb, 'a late log on the deleted row changes nothing');
select is(
  (select jsonb_build_array(r -> 'several_phones', r -> 'good_groups', r -> 'limit_groups') from pg_temp.send('food_days', 'update', '2026-10-22',
    '[{"device_id": "phone-a", "good_groups": ["nutsSeeds"], "limit_groups": [], "source": "tap", "deleted": false}]') as r),
  '[false, ["nutsSeeds"], []]'::jsonb, 'a new day after a delete has neither the mark nor the old groups');
select results_eq(
  $$ select f.several_phones, f.good_groups from public.food_days f where f.user_id = '22222222-2222-2222-2222-222222222222' $$,
  $$ values (false, '{fruit}'::text[]) $$, 'another person''s day is untouched');

-- 2. Which number of drinks stays --------------------------------------------------------------------------------------------

-- `result`: the number, and the phone it came from.
create temporary table drink_cases (n integer, says text, steps jsonb, result text) on commit drop;
insert into drink_cases values
  (1, '3 from A, then "None" from B that had not seen it: 3', '[{"device_id": "a", "drinks": 3}, {"device_id": "b", "drinks": 0}]', '3 a'),
  (2, 'the other order: the same', '[{"device_id": "b", "drinks": 0}, {"device_id": "a", "drinks": 3}]', '3 a'),
  (3, 'B says it had none: 3', '[{"device_id": "a", "drinks": 3}, {"device_id": "b", "drinks": 0, "drinks_seen": -1}]', '3 a'),
  (4, 'B was showing 3: "None" is a correction', '[{"device_id": "a", "drinks": 3}, {"device_id": "b", "drinks": 0, "drinks_seen": 3}]', '0 b'),
  (5, 'and so is an empty answer', '[{"device_id": "a", "drinks": 3}, {"device_id": "b", "drinks": null, "drinks_seen": 3}]', '- -'),
  (6, 'B was showing another number: 3', '[{"device_id": "a", "drinks": 3}, {"device_id": "b", "drinks": 0, "drinks_seen": 2}]', '3 a'),
  (7, 'an empty answer that had not seen it: 3', '[{"device_id": "a", "drinks": 3}, {"device_id": "b", "drinks": null}]', '3 a'),
  (8, '1 from A, then 4 from B: the higher one', '[{"device_id": "a", "drinks": 1}, {"device_id": "b", "drinks": 4}]', '4 b'),
  (9, 'the other order: the same', '[{"device_id": "b", "drinks": 4}, {"device_id": "a", "drinks": 1}]', '4 b'),
  (10, 'one phone changes its own number', '[{"device_id": "a", "drinks": 3}, {"device_id": "a", "drinks": 0}]', '0 a'),
  (11, 'also when the other phone''s "None" was refused in between',
   '[{"device_id": "a", "drinks": 3}, {"device_id": "b", "drinks": 0}, {"device_id": "a", "drinks": 1}]', '1 a'),
  (12, 'B changes only the mood', '[{"device_id": "a", "drinks": 3}, {"device_id": "b", "mood": 4}]', '3 a'),
  (13, 'and A can still correct its number', '[{"device_id": "a", "drinks": 3}, {"device_id": "b", "mood": 4}, {"device_id": "a", "drinks": 0}]', '0 a'),
  (14, 'B sends the same number again: it stays A''s', '[{"device_id": "a", "drinks": 3}, {"device_id": "b", "drinks": 3}]', '3 a'),
  (15, 'a phone that is not known counts as another one', '[{"device_id": "a", "drinks": 3}, {"device_id": null, "drinks": 0}]', '3 a'),
  (16, 'and so does a number from an unknown phone', '[{"device_id": null, "drinks": 3}, {"device_id": null, "drinks": 0}]', '3 -'),
  (17, 'a phone cannot name another phone for its number',
   '[{"device_id": "a", "drinks": 3, "drinks_by": "b"}, {"device_id": "b", "drinks": 0, "drinks_by": "b"}]', '3 a');
select is(
  (select coalesce(r ->> 'drinks', '-') || ' ' || coalesce(r ->> 'drinks_by', '-') || coalesce(' seen ' || (r ->> 'drinks_seen'), '')
   from pg_temp.send('checkins', h.how, date '2026-11-01' + c.n + h.days, c.steps) as r),
  c.result, 'drinks, ' || h.how || ': ' || c.says)
from drink_cases c cross join (values ('update', 0), ('new row', 30)) as h (how, days)
order by h.days, c.n;

select is_empty($$ select 1 from public.checkins where drinks_seen is not null $$, 'what a phone was showing is never stored');
select is(
  (select jsonb_build_array(r -> 'deleted', r -> 'drinks', r -> 'drinks_seen', r -> 'drinks_by') from pg_temp.send('checkins', 'update', '2026-12-28',
    '[{"device_id": "a", "drinks": 3}, {"device_id": "b", "drinks": 0, "drinks_seen": 1, "deleted": true}]') as r),
  '[true, null, null, null]'::jsonb, 'a deleted check-in has no number and no phone for it, also when the number was not seen');

-- 3. Rows sent again after a restore of the server: the original stamp decides ----------------------------------------------

insert into private.server_restores (restored_to, since, markers_end_at)
values (now() - interval '3 days', now() - interval '4 days', clock_timestamp() + interval '1 month');
-- A stored the four days two days ago.
create temporary table stored_days on commit drop as
  select d.day, pg_temp.send('checkins', 'update', d.day, '[{"device_id": "a", "drinks": 3}]') ->> 'id' as id
  from (values ('2026-12-21'::date), ('2026-12-22'), ('2026-12-23')) as d (day);
create temporary table stored_food on commit drop as
  select d.day, pg_temp.send('food_days', 'update', d.day,
    '[{"device_id": "phone-a", "good_groups": ["fruit"], "limit_groups": [], "source": "tap"}]') ->> 'id' as id
  from (values ('2026-12-21'::date), ('2026-12-22')) as d (day);
alter table public.checkins disable trigger user;
alter table public.food_days disable trigger user;
update public.checkins set updated_at = now() - interval '2 days' where day between '2026-12-21' and '2026-12-23';
update public.food_days set updated_at = now() - interval '2 days' where day between '2026-12-21' and '2026-12-22';
alter table public.checkins enable trigger user;
alter table public.food_days enable trigger user;

create function pg_temp.again(p_table text, p_id text, p_hours integer, p_fields jsonb) returns jsonb language sql as $$
  select pg_temp.answered(pg_temp.push(p_table, jsonb_build_object('op', 'insert', 'original_stamp', now() - make_interval(hours => p_hours),
    'record', jsonb_build_object('id', p_id) || p_fields)));
$$;
select is((select pg_temp.again('checkins', s.id, 30, '{"day": "2026-12-21", "device_id": "b", "drinks": 0, "drinks_seen": -2}') ->> 'drinks'
  from stored_days s where s.day = '2026-12-21'), '0', 'a newer "None" sent again wins');
select is((select pg_temp.again('checkins', s.id, 60, '{"day": "2026-12-22", "device_id": "b", "drinks": 0, "drinks_seen": -2}') ->> 'drinks'
  from stored_days s where s.day = '2026-12-22'), '3', 'an older one does not');
select is((select pg_temp.again('checkins', s.id, 30, '{"day": "2026-12-23", "device_id": "b", "drinks": 0}') ->> 'drinks'
  from stored_days s where s.day = '2026-12-23'), '3', 'a newer one from an app that does not say what it showed keeps the higher number');
select is((select jsonb_build_array(r -> 'several_phones', r -> 'good_groups') from (
    select pg_temp.again('food_days', s.id, 30,
      '{"day": "2026-12-21", "device_id": "phone-b", "good_groups": ["vegetables"], "limit_groups": [], "source": "tap"}') as r
    from stored_food s where s.day = '2026-12-21') x),
  '[true, ["fruit", "vegetables"]]'::jsonb, 'a newer food day of another phone, sent again, marks the day and joins the groups');
select is((select jsonb_build_array(r -> 'several_phones', r -> 'good_groups') from (
    select pg_temp.again('food_days', s.id, 60,
      '{"day": "2026-12-22", "device_id": "phone-b", "good_groups": ["vegetables"], "limit_groups": [], "source": "tap"}') as r
    from stored_food s where s.day = '2026-12-22') x),
  '[false, ["fruit"]]'::jsonb, 'an older one changes nothing: a phone marks its own days when it follows a restore');

-- Download, export, buddies ---------------------------------------------------------------------------------------------------

select pg_temp.act_as_a();
select is(
  (select r -> 'several_phones' from jsonb_array_elements(public.sync_pull('food_days', null, 500, 0,
     (select (public.server_restore_conflict(null) ->> 'current')::uuid)) -> 'records') as r where r ->> 'day' = '2026-12-22'),
  'false'::jsonb, 'every download has the mark, also when it is "no"');
reset role;
select ok(
  (select bool_and(r ? 'several_phones') and bool_or((r ->> 'several_phones')::boolean) from jsonb_array_elements(
    public.export_user_data('11111111-1111-1111-1111-111111111111') -> 'tables' -> 'food_days') as r), 'the mark is in the export');
select is_empty(
  $$ select 1 from jsonb_array_elements(public.export_user_data('11111111-1111-1111-1111-111111111111') -> 'tables' -> 'checkins') as r
     where r ?| array['drinks_seen', 'drinks_by', 'sleep_only_if_empty', 'sleep_cleared'] or not r ? 'drinks' $$,
  'the number of drinks is in the export, and nothing that only sync needs');
select ok(pg_get_functiondef('public.buddy_shared_status()'::regprocedure) not like '%several_phones%'
  and pg_get_functiondef('public.buddy_shared_status()'::regprocedure) not like '%drinks%', 'buddies see none of it');

select * from finish();
rollback;
