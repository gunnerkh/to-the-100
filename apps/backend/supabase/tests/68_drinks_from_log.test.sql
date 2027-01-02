-- A log and an own answer on two phones (RF-312 part 2, RF-267 part 3; migration 20270201100000): which number of drinks stays,
-- its "filled in from a log" mark, and the food groups of a log. Every case runs both ways: the second phone knows the row (an
-- update), or made the day itself (a new row that sync_push writes over the first). What older apps send: also 54.
-- Tombstone guard: 19. The exact record of a check-in: 06. A = 1111..., B = 2222... (another person).
begin;
create extension if not exists pgtap with schema extensions;
select plan(129);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@example.test'),
  ('22222222-2222-2222-2222-222222222222', 'b@example.test');
insert into public.user_settings (user_id, consent_market)
  select u.id, 'eu' from auth.users u where u.email like '%@example.test';
insert into public.consents (user_id, purpose, consent_version, language, granted, decided_at)
  select u.id, 'health_processing', '1.0-eu', 'en', true, now() - interval '1 day'
  from auth.users u where u.email like '%@example.test';
insert into public.checkins (id, user_id, day, drinks, drinks_seen, drinks_from_log, good_groups, device_id) values
  ('68000000-0000-4000-8000-000000000002', '22222222-2222-2222-2222-222222222222', '2026-10-02', 2, -1, true, '{fruit}', 'c');

-- Helpers (as in 54) ---------------------------------------------------------------------------------------------------------

create function pg_temp.act_as_a() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
  perform set_config('role', 'authenticated', true);
end;
$$;
create function pg_temp.push(p_change jsonb, p_epoch integer default 0) returns jsonb language plpgsql as $$
declare
  v_restore uuid := (select r.id from private.server_restores r order by r.restored_at desc limit 1);
  v_result jsonb;
begin
  perform pg_temp.act_as_a();
  v_result := public.sync_push('checkins', jsonb_build_array(p_change), p_epoch, v_restore);
  perform set_config('role', 'none', true);
  return v_result;
end;
$$;
-- The row in an answer, however it was taken; nothing when the push was refused.
create function pg_temp.answered(p_result jsonb) returns jsonb language sql as $$
  select coalesce(p_result -> 'accepted' -> 0, p_result -> 'rekeyed' -> 0 -> 'record');
$$;
-- A phone that says what it was showing always sends the mark too: empty for an own answer.
create function pg_temp.send(p_how text, p_day date, p_steps jsonb) returns jsonb language plpgsql as $$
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
    v_result := pg_temp.push(jsonb_build_object(
      'op', case when p_how = 'update' and v_place > 1 then 'update' else 'insert' end,
      'record', jsonb_build_object('id', v_id, 'day', p_day)
        || case when v_step ?& array['drinks', 'drinks_seen'] then '{"drinks_from_log": null}'::jsonb else '{}' end || v_step));
  end loop;
  return pg_temp.answered(v_result);
end;
$$;
-- The number, the phone it came from, and "log" when it has the mark.
create function pg_temp.drinks_of(p_row jsonb) returns text language sql as $$
  select concat_ws(' ', coalesce(p_row ->> 'drinks', '-'), coalesce(p_row ->> 'drinks_by', '-'),
    case when (p_row ->> 'drinks_from_log')::boolean then 'log' end, 'seen ' || (p_row ->> 'drinks_seen'));
$$;

-- The columns ----------------------------------------------------------------------------------------------------------------

select is(
  (select string_agg(concat_ws(' ', c.column_name, c.udt_name, c.is_nullable, c.column_default), ', ' order by c.column_name)
   from information_schema.columns c
   where c.table_schema = 'public' and c.table_name = 'checkins'
     and c.column_name in ('drinks_from_log', 'log_good_groups', 'log_limit_groups')),
  'drinks_from_log bool YES, log_good_groups _text YES, log_limit_groups _text YES', 'all three can be empty, and are by default');
select ok(not has_function_privilege('authenticated', 'private.join_log_groups()', 'execute')
  and not has_function_privilege('authenticated', 'private.keep_higher_drinks()', 'execute'),
  'app users cannot call the trigger functions');
select ok(
  (select bool_and(t.tgname::text collate "C" < 'tombstone_clear' collate "C") and count(*) = 2 from pg_trigger t
   where t.tgrelid = 'public.checkins'::regclass and t.tgname in ('join_log_groups', 'keep_higher_drinks')),
  'both triggers fire before a deleted row is emptied');
select throws_ok(
  $$ alter table public.checkins disable trigger keep_higher_drinks;
     update public.checkins set drinks = null where id = '68000000-0000-4000-8000-000000000002' $$,
  '23514', null, 'no mark without a number, also without the trigger');

-- 1. Which number of drinks stays ----------------------------------------------------------------------------------------------

create temporary table drink_cases (n integer, says text, steps jsonb, result text) on commit drop;
insert into drink_cases values
  -- A log and an own answer, neither phone has the other's yet
  (1, 'A says "None", B logged 2 without having it: 2 from the log', '[{"device_id": "a", "drinks": 0, "drinks_seen": -1}, {"device_id": "b", "drinks": 2, "drinks_seen": -1, "drinks_from_log": true}]', '2 b log'),
  (2, 'the other order: the same', '[{"device_id": "b", "drinks": 2, "drinks_seen": -1, "drinks_from_log": true}, {"device_id": "a", "drinks": 0, "drinks_seen": -1}]', '2 b log'),
  (3, 'an own 3 and a logged 2: the own answer', '[{"device_id": "a", "drinks": 3, "drinks_seen": -1}, {"device_id": "b", "drinks": 2, "drinks_seen": -1, "drinks_from_log": true}]', '3 a'),
  (4, 'the other order: the same', '[{"device_id": "b", "drinks": 2, "drinks_seen": -1, "drinks_from_log": true}, {"device_id": "a", "drinks": 3, "drinks_seen": -1}]', '3 a'),
  (5, 'an own 2 and a logged 2: the own answer', '[{"device_id": "a", "drinks": 2, "drinks_seen": -1}, {"device_id": "b", "drinks": 2, "drinks_seen": -1, "drinks_from_log": true}]', '2 a'),
  (6, 'the other order: the same', '[{"device_id": "b", "drinks": 2, "drinks_seen": -1, "drinks_from_log": true}, {"device_id": "a", "drinks": 2, "drinks_seen": -1}]', '2 a'),
  (7, 'both log: the higher one, not the sum', '[{"device_id": "a", "drinks": 2, "drinks_seen": -1, "drinks_from_log": true}, {"device_id": "b", "drinks": 3, "drinks_seen": -1, "drinks_from_log": true}]', '3 b log'),
  (8, 'the other order: the same', '[{"device_id": "b", "drinks": 3, "drinks_seen": -1, "drinks_from_log": true}, {"device_id": "a", "drinks": 2, "drinks_seen": -1, "drinks_from_log": true}]', '3 b log'),
  (9, 'a logged 3 that A lowers to 1 while B logs one more: 4 from the log', '[{"device_id": "a", "drinks": 3, "drinks_seen": -1, "drinks_from_log": true}, {"device_id": "a", "drinks": 1, "drinks_seen": 3}, {"device_id": "b", "drinks": 4, "drinks_seen": 3, "drinks_from_log": true}]', '4 b log'),
  (10, 'the other order: the same', '[{"device_id": "a", "drinks": 3, "drinks_seen": -1, "drinks_from_log": true}, {"device_id": "b", "drinks": 4, "drinks_seen": 3, "drinks_from_log": true}, {"device_id": "a", "drinks": 1, "drinks_seen": 3}]', '4 b log'),
  -- The person has seen the logged number
  (11, 'A saw the logged 2 and taps "None"', '[{"device_id": "b", "drinks": 2, "drinks_seen": -1, "drinks_from_log": true}, {"device_id": "a", "drinks": 0, "drinks_seen": 2}]', '0 a'),
  (12, 'or 1', '[{"device_id": "b", "drinks": 2, "drinks_seen": -1, "drinks_from_log": true}, {"device_id": "a", "drinks": 1, "drinks_seen": 2}]', '1 a'),
  (13, 'or the same 2: an own answer now', '[{"device_id": "b", "drinks": 2, "drinks_seen": -1, "drinks_from_log": true}, {"device_id": "a", "drinks": 2, "drinks_seen": 2}]', '2 a'),
  (14, 'or clears it', '[{"device_id": "b", "drinks": 2, "drinks_seen": -1, "drinks_from_log": true}, {"device_id": "a", "drinks": null, "drinks_seen": 2}]', '- -'),
  (15, 'the phone that logged it can correct it too', '[{"device_id": "b", "drinks": 2, "drinks_seen": -1, "drinks_from_log": true}, {"device_id": "b", "drinks": 0, "drinks_seen": 2}]', '0 b'),
  (16, 'after the None over the log (1), the next "None" counts', '[{"device_id": "a", "drinks": 0, "drinks_seen": -1}, {"device_id": "b", "drinks": 2, "drinks_seen": -1, "drinks_from_log": true}, {"device_id": "a", "drinks": 0, "drinks_seen": 2}]', '0 a'),
  -- More logs
  (17, 'B has the logged 2 and logs one more: 3', '[{"device_id": "a", "drinks": 2, "drinks_seen": -1, "drinks_from_log": true}, {"device_id": "b", "drinks": 3, "drinks_seen": 2, "drinks_from_log": true}]', '3 b log'),
  (18, 'sent again after a lost answer: still 3', '[{"device_id": "a", "drinks": 2, "drinks_seen": -1, "drinks_from_log": true}, {"device_id": "b", "drinks": 3, "drinks_seen": 2, "drinks_from_log": true}, {"device_id": "b", "drinks": 3, "drinks_seen": 2, "drinks_from_log": true}]', '3 b log'),
  (19, 'a log taken back', '[{"device_id": "a", "drinks": 2, "drinks_seen": -1, "drinks_from_log": true}, {"device_id": "b", "drinks": 1, "drinks_seen": 2, "drinks_from_log": true}]', '1 b log'),
  (20, 'but never over an own answer with the same number', '[{"device_id": "a", "drinks": 2, "drinks_seen": -1}, {"device_id": "b", "drinks": 1, "drinks_seen": 2, "drinks_from_log": true}]', '2 a'),
  (21, 'a log repeated after A confirmed its number: stays the own answer', '[{"device_id": "b", "drinks": 2, "drinks_seen": -1, "drinks_from_log": true}, {"device_id": "a", "drinks": 2, "drinks_seen": 2}, {"device_id": "b", "drinks": 2, "drinks_seen": -1, "drinks_from_log": true}]', '2 a'),
  (22, 'one phone clears its own 3 and logs 1, sent as one change', '[{"device_id": "a", "drinks": 3, "drinks_seen": -1}, {"device_id": "a", "drinks": 1, "drinks_seen": 3, "drinks_from_log": true}]', '1 a log'),
  (39, 'B has seen A''s own 3, clears it and logs 1, sent as one change: 3 stays (accepted)', '[{"device_id": "a", "drinks": 3, "drinks_seen": -1}, {"device_id": "b", "drinks": 1, "drinks_seen": 3, "drinks_from_log": true}]', '3 a'),
  (23, 'a day without an answer takes the log', '[{"device_id": "a", "mood": 4}, {"device_id": "b", "drinks": 2, "drinks_seen": -1, "drinks_from_log": true}]', '2 b log'),
  (40, 'both show the logged 3; A lowers it with a log to 2, B taps the same 3: the own answer', '[{"device_id": "a", "drinks": 3, "drinks_seen": -1, "drinks_from_log": true}, {"device_id": "a", "drinks": 2, "drinks_seen": 3, "drinks_from_log": true}, {"device_id": "b", "drinks": 3, "drinks_seen": 3}]', '3 b'),
  (41, 'the other order: the same', '[{"device_id": "a", "drinks": 3, "drinks_seen": -1, "drinks_from_log": true}, {"device_id": "b", "drinks": 3, "drinks_seen": 3}, {"device_id": "a", "drinks": 2, "drinks_seen": 3, "drinks_from_log": true}]', '3 b'),
  (42, 'B shows no number and sends none: the logged 3 stays, with its mark', '[{"device_id": "a", "drinks": 3, "drinks_seen": -1, "drinks_from_log": true}, {"device_id": "b", "drinks": null, "drinks_seen": -1}]', '3 a log'),
  -- Changes of something else
  (24, 'B changes only the mood: number, mark and phone stay', '[{"device_id": "a", "drinks": 2, "drinks_seen": -1, "drinks_from_log": true}, {"device_id": "b", "mood": 4}]', '2 a log'),
  (25, 'also when it says what it was showing', '[{"device_id": "a", "drinks": 2, "drinks_seen": -1, "drinks_from_log": true}, {"device_id": "b", "mood": 4, "drinks_seen": 2}]', '2 a log'),
  (26, 'A corrects 3 to 1; B, still showing 3, sends its whole row: 1', '[{"device_id": "a", "drinks": 3, "drinks_seen": -1, "drinks_from_log": true}, {"device_id": "a", "drinks": 1, "drinks_seen": 3}, {"device_id": "b", "mood": 4, "drinks": 3, "drinks_seen": 3, "drinks_from_log": true}]', '1 a'),
  (27, 'A goes back to 3 after a lost answer: 3', '[{"device_id": "a", "drinks": 3, "drinks_seen": -1, "drinks_from_log": true}, {"device_id": "a", "drinks": 1, "drinks_seen": 3}, {"device_id": "a", "drinks": 3, "drinks_seen": 3}]', '3 a'),
  (28, 'a change that names no phone and no drinks', '[{"device_id": "a", "drinks": 2, "drinks_seen": -1, "drinks_from_log": true}, {"rested": 4}]', '2 a log'),
  (29, 'an empty answer that had not seen a "None": "None" stays', '[{"device_id": "a", "drinks": 0, "drinks_seen": -1}, {"device_id": "b", "drinks": null, "drinks_seen": 3}]', '0 a'),
  -- Apps that don't know the mark (they don't say what they showed): as before, and never with a mark
  (30, 'an older app''s whole row with a higher number: no old mark next to it', '[{"device_id": "a", "drinks": 2, "drinks_seen": -1, "drinks_from_log": true}, {"device_id": "b", "drinks": 3}]', '3 b'),
  (31, 'with the same number: an own answer, still A''s', '[{"device_id": "a", "drinks": 2, "drinks_seen": -1, "drinks_from_log": true}, {"device_id": "b", "drinks": 2}]', '2 a'),
  (32, 'with "None": the logged number stays, with its mark', '[{"device_id": "a", "drinks": 2, "drinks_seen": -1, "drinks_from_log": true}, {"device_id": "b", "drinks": 0}]', '2 a log'),
  (33, 'without an answer: the same', '[{"device_id": "a", "drinks": 2, "drinks_seen": -1, "drinks_from_log": true}, {"device_id": "b", "drinks": null}]', '2 a log'),
  (34, 'two older apps: an empty answer still replaces a "None"', '[{"device_id": "a", "drinks": 0}, {"device_id": "b", "drinks": null}]', '- -'),
  (35, 'a log after an older app''s 1: the higher one', '[{"device_id": "a", "drinks": 1}, {"device_id": "b", "drinks": 2, "drinks_seen": -1, "drinks_from_log": true}]', '2 b log'),
  (36, 'a mark without what the phone was showing does not count', '[{"device_id": "a", "drinks": 2, "drinks_from_log": true}]', '2 a'),
  (37, 'a mark without a number does not count', '[{"device_id": "a", "drinks": null, "drinks_seen": -1, "drinks_from_log": true}]', '- -'),
  (38, 'a phone cannot name another phone for its number', '[{"device_id": "a", "drinks": 2, "drinks_seen": -1, "drinks_from_log": true, "drinks_by": "b"}, {"device_id": "b", "drinks": 0, "drinks_seen": -1, "drinks_by": "b"}]', '2 a log');
select is(pg_temp.drinks_of(pg_temp.send(h.how, h.start + c.n, c.steps)), c.result, 'drinks, ' || h.how || ': ' || c.says)
from drink_cases c cross join (values ('update', '2026-07-20'::date), ('new row', '2026-07-20'::date + 45)) as h (how, start)
order by h.start, c.n;

select is(
  (select jsonb_build_array(pg_temp.drinks_of(r), r ->> 'sleep_end' is not null) from pg_temp.send('update', '2026-11-19',
    '[{"device_id": "a", "drinks": 2, "drinks_seen": -1, "drinks_from_log": true},
      {"sleep_start": "2026-11-18T22:00:00Z", "sleep_end": "2026-11-19T06:00:00Z", "sleep_only_if_empty": true}]') as r),
  '["2 a log", true]'::jsonb, 'sleep times sent alone leave the number, its mark and its phone');
select is_empty($$ select 1 from public.checkins where drinks_seen is not null $$, 'what a phone was showing is never stored');

-- 2. The food groups of a log ----------------------------------------------------------------------------------------------------

-- `result`: good groups, limit answer, limit groups, mood.
create temporary table food_cases (n integer, says text, steps jsonb, result jsonb) on commit drop;
insert into food_cases values
  (1, 'a log on a new day', '[{"log_good_groups": ["fruit"], "log_limit_groups": ["verySalty"]}]', '[["fruit"], true, ["verySalty"], null]'),
  (2, 'added to the other phone''s answers, each group once', '[{"mood": 5, "good_groups": ["fruit", "vegetables"], "limit_answer": true, "limit_groups": ["sugaryDrinks"]},
     {"log_good_groups": ["nutsSeeds", "fruit"], "log_limit_groups": ["verySalty", "sugaryDrinks"]}]',
   '[["fruit", "vegetables", "nutsSeeds"], true, ["sugaryDrinks", "verySalty"], 5]'),
  (3, '"None of these" and "No" give way', '[{"good_groups": [], "limit_answer": false, "limit_groups": null}, {"log_good_groups": ["fruit"], "log_limit_groups": ["verySalty"]}]',
   '[["fruit"], true, ["verySalty"], null]'),
  (4, 'sent again after a lost answer: nothing more', '[{"good_groups": ["vegetables"]}, {"log_good_groups": ["fruit"]}, {"log_good_groups": ["fruit"]}]', '[["vegetables", "fruit"], null, null, null]'),
  (5, 'a log without a group of one kind leaves that question alone', '[{"limit_answer": false}, {"log_good_groups": ["fruit"], "log_limit_groups": []}]', '[["fruit"], false, null, null]'),
  (6, 'the same for the good groups', '[{"mood": 3}, {"log_good_groups": [], "log_limit_groups": ["verySalty"]}]', '[null, true, ["verySalty"], 3]'),
  (7, 'two logs: both', '[{"log_good_groups": ["fruit"]}, {"log_good_groups": ["nutsSeeds"], "log_limit_groups": ["verySalty"]}]', '[["fruit", "nutsSeeds"], true, ["verySalty"], null]'),
  (8, 'an own answer still replaces the list, so a group can be taken out', '[{"log_good_groups": ["fruit", "nutsSeeds"], "log_limit_groups": ["verySalty"]}, {"good_groups": ["fruit"], "limit_answer": false, "limit_groups": null}]',
   '[["fruit"], false, null, null]'),
  (9, 'an own answer and a log in one change', '[{"good_groups": ["vegetables", "fruit"]}, {"good_groups": ["vegetables"], "limit_answer": false, "limit_groups": null, "log_good_groups": ["nutsSeeds"], "log_limit_groups": ["verySalty"]}]',
   '[["vegetables", "nutsSeeds"], true, ["verySalty"], null]'),
  (10, 'an older app''s whole row: its list counts, as before', '[{"log_good_groups": ["fruit"]}, {"mood": 4, "good_groups": ["vegetables"], "limit_answer": null, "limit_groups": null}]', '[["vegetables"], null, null, 4]');
select is(
  (select jsonb_build_array(r -> 'good_groups', r -> 'limit_answer', r -> 'limit_groups', r -> 'mood') from pg_temp.send(h.how, h.start + c.n, (
     select jsonb_agg(jsonb_build_object('device_id', 'phone-' || s.ordinality) || s.value order by s.ordinality)
     from jsonb_array_elements(c.steps) with ordinality as s)) as r),
  c.result, 'food, ' || h.how || ': ' || c.says)
from food_cases c cross join (values ('update', '2026-10-20'::date), ('new row', '2026-10-20'::date + 15)) as h (how, start)
order by h.start, c.n;

select is(
  (select jsonb_agg(pg_temp.push(jsonb_build_object('op', 'insert', 'record',
     jsonb_build_object('id', gen_random_uuid(), 'day', '2026-11-20', 'device_id', 'a') || b.fields)) -> 'rejected' -> 0 -> 'reason')
   from (values ('{"log_good_groups": ["pizza"]}'::jsonb), ('{"log_limit_groups": ["fruit"]}'), ('{"log_good_groups": [null]}')) as b (fields)),
  '["invalid", "invalid", "invalid"]'::jsonb, 'a group that does not exist is refused, as in an own answer');
select is_empty($$ select 1 from public.checkins where log_good_groups is not null or log_limit_groups is not null $$,
  'the groups of a log are never stored apart');

-- 3. Deletes -----------------------------------------------------------------------------------------------------------------------

create temporary table deleted_day on commit drop as
  select pg_temp.send('update', '2026-11-21', '[{"device_id": "a", "drinks": 2, "drinks_seen": -1, "drinks_from_log": true, "log_good_groups": ["fruit"]},
    {"device_id": "b", "drinks": 3, "drinks_seen": 2, "drinks_from_log": true, "log_good_groups": ["nutsSeeds"], "deleted": true}]') as r;
select is((select jsonb_build_array(r -> 'deleted', r -> 'drinks', r -> 'drinks_from_log', r -> 'good_groups', r -> 'log_good_groups') from deleted_day),
  '[true, null, null, null, null]'::jsonb, 'a deleted check-in has no number, no mark and no groups');
select is(
  (select jsonb_build_array(r -> 'deleted', r -> 'drinks', r -> 'drinks_from_log', r -> 'good_groups') from (
    select pg_temp.answered(pg_temp.push(jsonb_build_object('op', 'update', 'record',
      '{"day": "2026-11-21", "device_id": "a", "drinks": 3, "drinks_seen": 2, "drinks_from_log": true, "log_good_groups": ["fruit"], "deleted": false}'::jsonb
      || jsonb_build_object('id', d.r -> 'id')))) as r from deleted_day d) x),
  '[true, null, null, null]'::jsonb, 'a late log on it changes nothing');

-- 4. Sent again after a restore of the server -----------------------------------------------------------------------------------------

insert into private.server_restores (restored_to, since, markers_end_at)
values (now() - interval '3 days', now() - interval '4 days', clock_timestamp() + interval '1 month');
create temporary table stored_days on commit drop as
  select d.day, pg_temp.send('update', d.day, d.steps) ->> 'id' as id
  from (values
    ('2026-11-22'::date, '[{"device_id": "a", "drinks": 3, "drinks_seen": -1}]'::jsonb),
    ('2026-11-23', '[{"device_id": "a", "drinks": 3, "drinks_seen": -1}]'),
    ('2026-11-24', '[{"device_id": "a", "drinks": 2, "drinks_seen": -1, "drinks_from_log": true}]'),
    ('2026-11-25', '[{"device_id": "a", "drinks": 2, "drinks_seen": -1, "drinks_from_log": true}]'),
    -- Not sent again, so old enough for a download.
    ('2026-11-26', '[{"device_id": "a", "drinks": 2, "drinks_seen": -1, "drinks_from_log": true}]')) as d (day, steps);
alter table public.checkins disable trigger user;
update public.checkins set updated_at = now() - interval '2 days' where day between '2026-11-22' and '2026-11-26';
alter table public.checkins enable trigger user;
create function pg_temp.again(p_day date, p_hours integer, p_fields jsonb) returns jsonb language sql as $$
  select pg_temp.answered(pg_temp.push(jsonb_build_object('op', 'insert', 'original_stamp', now() - make_interval(hours => p_hours),
    'record', jsonb_build_object('id', s.id, 'day', s.day, 'device_id', 'b') || p_fields)))
  from stored_days s where s.day = p_day;
$$;
select is(pg_temp.drinks_of(pg_temp.again('2026-11-22', 30, '{"drinks": 1, "drinks_seen": -2, "drinks_from_log": true}')), '1 b log',
  'the newer row wins, with its own mark');
select is(pg_temp.drinks_of(pg_temp.again('2026-11-23', 60, '{"drinks": 4, "drinks_seen": -2, "drinks_from_log": true}')), '3 a',
  'an older one changes nothing');
select is(pg_temp.drinks_of(pg_temp.again('2026-11-24', 30, '{"drinks": 2, "drinks_seen": -2, "drinks_from_log": true}')), '2 a log',
  'the same number and mark: still the first phone''s');
select is(
  (select jsonb_build_array(pg_temp.drinks_of(r), r ->> 'sleep_end' is not null) from pg_temp.again('2026-11-25', 60,
    '{"drinks": 5, "drinks_seen": -2, "sleep_start": "2026-11-24T22:00:00Z", "sleep_end": "2026-11-25T06:00:00Z"}') as r),
  '["2 a log", true]'::jsonb, 'an older row that only fills in the night leaves the number, its mark and its phone');

-- Download, export, buddies, another person -----------------------------------------------------------------------------------------------

select pg_temp.act_as_a();
select is(
  (select r -> 'drinks_from_log' from jsonb_array_elements(public.sync_pull('checkins', null, 500, 0,
     (select (public.server_restore_conflict(null) ->> 'current')::uuid)) -> 'records') as r where r ->> 'day' = '2026-11-26'),
  'true'::jsonb, 'the download has the mark');
select is_empty($$ select 1 from public.checkins where user_id <> '11111111-1111-1111-1111-111111111111' $$, 'and nobody else''s day');
reset role;
select ok(
  (select bool_and(r ? 'drinks_from_log') and bool_or((r ->> 'drinks_from_log')::boolean)
     and not bool_or(r ?| array['drinks_seen', 'drinks_by', 'log_good_groups', 'log_limit_groups'])
   from jsonb_array_elements(public.export_user_data('11111111-1111-1111-1111-111111111111') -> 'tables' -> 'checkins') as r),
  'the mark is in the export, and nothing that only sync needs');
select ok(pg_get_functiondef('public.buddy_shared_status()'::regprocedure) not like '%drinks%'
  and pg_get_functiondef('public.buddy_shared_status()'::regprocedure) not like '%groups%', 'buddies see none of it');

-- "Delete my health information" ---------------------------------------------------------------------------------------------------------

-- After a restore the delete keeps empty markers (44). Here the ordinary one, which removes the rows.
delete from private.server_restores;
create temporary table late_log on commit drop as select jsonb_build_object('op', o.op, 'record', jsonb_build_object('id', s.id, 'day', s.day,
  'device_id', 'b', 'drinks', 3, 'drinks_seen', 2, 'drinks_from_log', true, 'log_good_groups', '["fruit"]'::jsonb)) as change, o.op
  from stored_days s, (values ('insert'), ('update')) as o (op) where s.day = '2026-11-24';
select pg_temp.act_as_a();
select is(public.erase_my_health_data(gen_random_uuid()), 1, 'A deletes the health information');
reset role;
select is_empty($$ select 1 from public.checkins where user_id = '11111111-1111-1111-1111-111111111111' $$, 'numbers, marks and groups are gone');
select throws_ok(format('select pg_temp.push(%L)', l.change), 'PT409', 'health_erased', 'a log that waited on the other phone is refused: ' || l.op)
from late_log l order by l.op;
reset role;
select is((select pg_temp.push(l.change, 1) -> 'dropped' from late_log l where l.op = 'update'), (select jsonb_build_array(s.id) from stored_days s where s.day = '2026-11-24'),
  'a change of a day that is gone is dropped, also from a phone that knows of the delete');
select is_empty($$ select 1 from public.checkins where user_id = '11111111-1111-1111-1111-111111111111' $$, 'nothing came back');
select is((select pg_temp.drinks_of(to_jsonb(c)) || ' ' || c.good_groups::text from public.checkins c where c.user_id = '22222222-2222-2222-2222-222222222222'),
  '2 c log {fruit}', 'another person''s day is untouched');

select * from finish();
rollback;
