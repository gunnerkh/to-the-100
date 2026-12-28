-- RF-226 (architecture 5.3.13): a "yes" beats another phone's "no" only if that phone had already received the "no".
-- Otherwise the "no" counts and the row stored second is marked. The numbers in the names are those of section 8.
-- Guards, which pass without the migration too: the two tests of 9, and the ones that say "guard".
-- One transaction, so now() stands still: every decision gets its arrival time (updated_at) by hand.
begin;
create extension if not exists pgtap with schema extensions;
select plan(52);

-- Helpers ------------------------------------------------------------------------------------------------------------------

-- A new person, so that no test sees another one's decisions.
create function pg_temp.person() returns uuid language plpgsql as $$
declare v_id uuid := gen_random_uuid();
begin
  insert into auth.users (id, email) values (v_id, v_id || '@example.test');
  insert into public.user_settings (user_id, consent_market) values (v_id, 'eu');
  return v_id;
end;
$$;
-- A decision as a phone sends it. p_made_after: how far it had downloaded. p_more adds or replaces fields.
create function pg_temp.decision(p_phone text, p_purpose text, p_granted boolean, p_sent timestamptz, p_made_after timestamptz,
  p_more jsonb default '{}') returns jsonb language sql as $$
  select jsonb_build_object('id', gen_random_uuid(), 'purpose', p_purpose, 'item', null,
    'consent_version', case p_purpose when 'health_processing' then '1.0-eu' else '1.0-en' end, 'language', 'en',
    'granted', p_granted, 'decided_at', p_sent, 'phone_decided_at', p_sent, 'made_after', p_made_after, 'deleted', false,
    'device_id', p_phone) || p_more;
$$;
create function pg_temp.push(p_user uuid, variadic p_records jsonb[]) returns jsonb language plpgsql as $$
declare v jsonb;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  select public.sync_push('consents', jsonb_agg(jsonb_build_object('op', 'insert', 'record', r) order by o)) into v
  from unnest(p_records) with ordinality as x (r, o);
  perform set_config('role', 'none', true);
  if jsonb_array_length(v -> 'accepted') <> cardinality(p_records) then
    raise exception 'not accepted: %', v;
  end if;
  return v -> 'accepted';
end;
$$;
create function pg_temp.arrived(p_id uuid, p_at timestamptz) returns void language plpgsql as $$
begin
  alter table public.consents disable trigger user;
  update public.consents set updated_at = p_at where id = p_id;
  alter table public.consents enable trigger user;
end;
$$;
-- Sends one decision that arrives p_hours_ago; returns its id.
create function pg_temp.say(p_user uuid, p_hours_ago numeric, p_record jsonb) returns uuid language plpgsql as $$
begin
  perform pg_temp.push(p_user, p_record);
  perform pg_temp.arrived((p_record ->> 'id')::uuid, now() - p_hours_ago * interval '1 hour');
  return (p_record ->> 'id')::uuid;
end;
$$;
create function pg_temp.ago(p_hours numeric) returns timestamptz language sql as $$ select now() - p_hours * interval '1 hour'; $$;
create function pg_temp.mark(p_id uuid) returns uuid language sql as $$
  select c.order_unknown_with from public.consents c where c.id = p_id;
$$;
-- The answer in force, as public.has_consent reads it.
create function pg_temp.answer(p_user uuid, p_purpose text default 'health_processing') returns text language sql as $$
  select case when c.granted then 'yes' else 'no' end from public.consents c
  where c.user_id = p_user and c.purpose = p_purpose and c.item is null and not c.deleted
  order by c.decided_at desc, c.updated_at desc limit 1;
$$;
-- Whether AI reading may run, as functions/_shared/supabaseRest.ts asks: health counts, the latest AI answer is "yes", and
-- there is no health "no" at or after it.
create function pg_temp.ai_on(p_user uuid) returns boolean language sql as $$
  select private.health_consent_ok_for(p_user) and coalesce((
    select a.granted and not exists (
      select 1 from public.consents h where h.user_id = p_user and h.purpose = 'health_processing' and not h.granted
        and h.decided_at >= a.decided_at)
    from public.consents a where a.user_id = p_user and a.purpose = 'ai_logging'
    order by a.decided_at desc, a.updated_at desc limit 1), false);
$$;
-- Phone A says "no" and phone B "yes"; neither had received the other. The clocks are off by the given amounts.
create function pg_temp.duel(p_purpose text, p_first text, p_no_clock interval, p_yes_clock interval) returns text
language plpgsql as $$
declare
  v_user uuid := pg_temp.person();
  v_no jsonb := pg_temp.decision('phone-a', p_purpose, false, pg_temp.ago(48) + p_no_clock, null);
  v_yes jsonb := pg_temp.decision('phone-b', p_purpose, true, pg_temp.ago(47) + p_yes_clock, null);
  v_first uuid;
  v_first_row jsonb;
  v_second uuid;
begin
  if p_purpose = 'ai_logging' then
    -- The server takes an AI "yes" only while health is on.
    perform pg_temp.say(v_user, 90, pg_temp.decision('phone-c', 'health_processing', true, pg_temp.ago(20000), null));
  end if;
  v_first := pg_temp.say(v_user, 10, case p_first when 'no' then v_no else v_yes end);
  select to_jsonb(c) into v_first_row from public.consents c where c.id = v_first;
  v_second := pg_temp.say(v_user, 9, case p_first when 'no' then v_yes else v_no end);
  return pg_temp.answer(v_user, p_purpose)
    || case when pg_temp.mark(v_second) = v_first then ', second marked' else ', NOT MARKED' end
    || case when (select to_jsonb(c) from public.consents c where c.id = v_first) = v_first_row then '' else ', FIRST CHANGED' end
    || case when (select count(*) from public.consents c where c.user_id = v_user and c.purpose = p_purpose) = 2 then '' else ', EXTRA ROW' end;
end;
$$;

-- The columns ----------------------------------------------------------------------------------------------------------------

select is((select count(*)::int from pg_attribute a where a.attrelid = 'public.consents'::regclass and not a.attnotnull
    and a.attname in ('phone_decided_at', 'made_after', 'order_unknown_with', 'sharing_stopped')
    and col_description(a.attrelid, a.attnum) is not null), 4, 'four nullable columns, each with its note');
select is(col_description('public.consents'::regclass, (select a.attnum from pg_attribute a
    where a.attrelid = 'public.consents'::regclass and a.attname = 'decided_at')),
  'The place in the order. Not a proven time.', 'decided_at says that it is not a proven time');

-- A time a phone gets wrong must not cost the decision: both columns are text, and the trigger reads them.
select is((select string_agg(format_type(a.atttypid, a.atttypmod), ' ') from pg_attribute a
    where a.attrelid = 'public.consents'::regclass and a.attname in ('phone_decided_at', 'made_after')), 'text text',
  'the two times a phone adds are text, so an unreadable one can''t refuse the decision');
-- p_granted decides against the opposite answer of another phone, with p_field unreadable. By the clocks alone the "yes" would win.
create function pg_temp.unreadable(p_field text, p_value jsonb, p_granted boolean) returns text language plpgsql as $$
declare v_user uuid := pg_temp.person(); v_other uuid; v_id uuid;
begin
  v_other := pg_temp.say(v_user, 5, pg_temp.decision('phone-b', 'health_processing', not p_granted, pg_temp.ago(5), null));
  v_id := pg_temp.say(v_user, 1, pg_temp.decision('phone-a', 'health_processing', p_granted,
    case when p_granted then pg_temp.ago(1) else pg_temp.ago(9000) end, null, jsonb_build_object(p_field, p_value)));
  return pg_temp.answer(v_user) || case when pg_temp.mark(v_id) = v_other then ', marked' else ', NOT MARKED' end
    || (select coalesce(', KEPT ' || (to_jsonb(c) ->> p_field), '') from public.consents c where c.id = v_id);
exception when raise_exception then
  return 'REFUSED';
end;
$$;
create temporary table unreadable_values on commit drop as select v from unnest(array[
  to_jsonb('2026-12-20T10:00:00.123456Z,43a00000-0000-4000-8000-000000000001'::text), '"rubbish"', '""', '1766800000000', '{"a": 1}',
  '"now"', '"today"', '"infinity"', '"2026-12-20"', '"2026-02-30T10:00:00Z"']::jsonb[]) as v;
select is((select string_agg(distinct pg_temp.unreadable(f, v, false), ' / ') from unreadable_values, unnest(array['made_after', 'phone_decided_at']) as f),
  'no, marked', 'a "no" with an unreadable time is stored and counts: the whole cursor, garbage, a number, a word');
select is((select string_agg(distinct pg_temp.unreadable(f, v, true), ' / ') from unreadable_values, unnest(array['made_after', 'phone_decided_at']) as f),
  'no, marked', 'a "yes" with one is stored and loses');
select is((select (r #>> '{0,made_after}') || ' ' || (r #>> '{0,phone_decided_at}') from pg_temp.push(pg_temp.person(),
    pg_temp.decision('phone-a', 'health_processing', false, pg_temp.ago(1), null,
      '{"made_after": "2026-11-20T12:00:00.5+09:00", "phone_decided_at": "2026-11-20T03:00:00.123Z"}')) as r),
  '2026-11-20T03:00:00.500000Z 2026-11-20T03:00:00.123000Z', 'a readable time is stored in one form, with six decimals');

-- 1. A "yes" that had not received the "no" ------------------------------------------------------------------------------------

select is((select string_agg(distinct pg_temp.duel('health_processing', f, n, y), ' / ')
    from unnest(array['no', 'yes']) as f,
      unnest(array['-1 year', '0', '1 year']::interval[]) as n, unnest(array['-1 year', '0', '1 year']::interval[]) as y),
  'no, second marked', '1: it loses with every clock, whichever arrives first');
create temporary table t (name text primary key, id uuid) on commit drop;
insert into t values ('u1', pg_temp.person());
insert into t select 'yes1', pg_temp.say(id, 5, pg_temp.decision('phone-b', 'health_processing', true, pg_temp.ago(5), null)) from t where name = 'u1';
insert into t select 'no1', pg_temp.say(id, 1, pg_temp.decision('phone-a', 'health_processing', false, pg_temp.ago(720), null)) from t where name = 'u1';
select is(pg_temp.answer((select id from t where name = 'u1')), 'no', '1: a "no" from a month ago that arrives today wins over today''s "yes"');
select is(pg_temp.mark((select id from t where name = 'no1')), (select id from t where name = 'yes1'), '1: and names it');
select ok((select n.decided_at >= y.decided_at + interval '1 millisecond' and n.decided_at = date_trunc('milliseconds', n.decided_at)
    from public.consents n, public.consents y where n.id = (select id from t where name = 'no1') and y.id = (select id from t where name = 'yes1')),
  '1: it goes at least a millisecond after, to a whole millisecond');
select is((select phone_decided_at::timestamptz from public.consents where id = (select id from t where name = 'no1')), pg_temp.ago(720),
  '1: the phone''s own time stays as sent');

-- 2. A "yes" that had received the "no" -----------------------------------------------------------------------------------------

-- The "no" arrives 5 hours ago.
create function pg_temp.knowing(p_made_after timestamptz, p_yes_clock interval) returns text language plpgsql as $$
declare v_user uuid := pg_temp.person(); v_no uuid; v_yes uuid;
begin
  v_no := pg_temp.say(v_user, 5, pg_temp.decision('phone-a', 'health_processing', false, pg_temp.ago(5), null));
  v_yes := pg_temp.say(v_user, 1, pg_temp.decision('phone-b', 'health_processing', true, pg_temp.ago(1) + p_yes_clock, p_made_after));
  return pg_temp.answer(v_user) || case when pg_temp.mark(v_yes) is null then '' when pg_temp.mark(v_yes) = v_no then ', marked' else ', WRONG MARK' end;
end;
$$;
select is((select string_agg(distinct pg_temp.knowing(pg_temp.ago(5), y), ' / ') from unnest(array['-1 year', '0', '1 year']::interval[]) as y),
  'yes', '2: it wins with a clock a year behind, right, or a year ahead');
select is((select string_agg(distinct pg_temp.knowing(pg_temp.ago(5) - interval '1 microsecond', y), ' / ')
    from unnest(array['-1 year', '0', '1 year']::interval[]) as y),
  'no, marked', '2: one microsecond short of the arrival, it loses');
select is((select string_agg(distinct pg_temp.knowing(m, '0'), ' / ') from unnest(array[now() + interval '1 hour', 'infinity']) as m),
  'no, marked', '2: a download position in the future counts as none');

-- 3. Several "no"s -------------------------------------------------------------------------------------------------------------

insert into t values ('u3', pg_temp.person());
insert into t select 'u3a', pg_temp.say(id, 9, pg_temp.decision('phone-a', 'health_processing', false, pg_temp.ago(9), null)) from t where name = 'u3';
insert into t select 'u3c', pg_temp.say(id, 7, pg_temp.decision('phone-c', 'health_processing', false, pg_temp.ago(7), null)) from t where name = 'u3';
insert into t select 'u3b', pg_temp.say(id, 6, pg_temp.decision('phone-b', 'health_processing', true, pg_temp.ago(6), pg_temp.ago(8))) from t where name = 'u3';
select is(pg_temp.answer((select id from t where name = 'u3')), 'no', '3: a "yes" that had received only the first of two loses');
select is(pg_temp.mark((select id from t where name = 'u3b')), (select id from t where name = 'u3c'), '3: marked with the one it had not received');
-- Phone C knows its own "no", not phone A's. The losing "yes" above lies between the two and must not hide A's.
insert into t select 'u3d', pg_temp.say(id, 5, pg_temp.decision('phone-c', 'health_processing', true, pg_temp.ago(5), null)) from t where name = 'u3';
select is(pg_temp.answer((select id from t where name = 'u3')) || ' ' || (pg_temp.mark((select id from t where name = 'u3d')) = (select id from t where name = 'u3a')),
  'no true', '3: a "yes" that lost does not make an earlier "no" count as replaced');
-- The same two, and a "yes" with a slow clock from a phone that had received both.
insert into t values ('u3y', pg_temp.person());
select pg_temp.say(id, 9, pg_temp.decision('phone-a', 'health_processing', false, pg_temp.ago(9), null)) from t where name = 'u3y';
select pg_temp.say(id, 7, pg_temp.decision('phone-c', 'health_processing', false, pg_temp.ago(7), null)) from t where name = 'u3y';
insert into t select 'u3e', pg_temp.say(id, 4, pg_temp.decision('phone-b', 'health_processing', true, pg_temp.ago(9000), pg_temp.ago(7))) from t where name = 'u3y';
select is(pg_temp.answer((select id from t where name = 'u3y')) || ' ' || coalesce(pg_temp.mark((select id from t where name = 'u3e'))::text, 'no mark'),
  'yes no mark', '3: a "yes" that had received both wins, without a mark');
insert into t values ('u3x', pg_temp.person());
insert into t select 'u3x1', pg_temp.say(id, 9, pg_temp.decision('phone-a', 'health_processing', false, pg_temp.ago(9), null)) from t where name = 'u3x';
insert into t select 'u3x2', pg_temp.say(id, 7, pg_temp.decision('phone-c', 'health_processing', false, pg_temp.ago(7), null)) from t where name = 'u3x';
insert into t select 'u3x3', pg_temp.say(id, 5, pg_temp.decision('phone-b', 'health_processing', true, pg_temp.ago(5), null)) from t where name = 'u3x';
select is(pg_temp.mark((select id from t where name = 'u3x3')), (select id from t where name = 'u3x2'), '3: of two it had not received, the mark names the latest');

-- 4. A new phone, which had received nothing --------------------------------------------------------------------------------------

create function pg_temp.new_phone(p_yes_again boolean, p_clock interval) returns text language plpgsql as $$
declare v_user uuid := pg_temp.person(); v_id uuid;
begin
  perform pg_temp.say(v_user, 9, pg_temp.decision('phone-a', 'health_processing', false, pg_temp.ago(9), null));
  if p_yes_again then
    perform pg_temp.say(v_user, 8, pg_temp.decision('phone-a', 'health_processing', true, pg_temp.ago(8), pg_temp.ago(9)));
  end if;
  v_id := pg_temp.say(v_user, 1, pg_temp.decision('new-phone', 'health_processing', true, pg_temp.ago(1) + p_clock, null));
  return pg_temp.answer(v_user) || case when pg_temp.mark(v_id) is null then '' else ', marked' end;
end;
$$;
select is((select string_agg(distinct pg_temp.new_phone(true, c), ' / ') from unnest(array['-1 year', '0', '1 year']::interval[]) as c),
  'yes', '4: guard: its "yes" is fine while a "yes" is in force, also after an old "no"');
select is((select string_agg(distinct pg_temp.new_phone(false, c), ' / ') from unnest(array['-1 year', '0', '1 year']::interval[]) as c),
  'no, marked', '4: and loses while a "no" is in force');

-- 5. One phone -----------------------------------------------------------------------------------------------------------------

create function pg_temp.together(p_no_phone text, p_yes_phone text, p_clock interval) returns text language plpgsql as $$
declare v_user uuid := pg_temp.person(); v jsonb;
begin
  v := pg_temp.push(v_user, pg_temp.decision(p_no_phone, 'health_processing', false, pg_temp.ago(3) + p_clock, null),
    pg_temp.decision(p_yes_phone, 'health_processing', true, pg_temp.ago(2) + p_clock, null));
  return pg_temp.answer(v_user) || case when pg_temp.mark((v #>> '{1,id}')::uuid) is null then '' else ', marked' end;
end;
$$;
select is((select string_agg(distinct pg_temp.together('phone-a', 'phone-a', c), ' / ') from unnest(array['-1 year', '0', '1 year']::interval[]) as c),
  'yes', '5: guard: "no", then "yes" from one phone, sent together: "yes" counts, no mark');
select is((select string_agg(distinct pg_temp.together(a, b, '0'), ' / ') from (values ('phone-a', 'phone-b'), (null, null), ('phone-a', null)) as x (a, b)),
  'no, marked', '5: the same from two phones, or from phones without a name: "no" counts');

-- Phone A, offline: "no", then "yes". Phone B's "yes", already here, has a later time, so the "no" was moved behind it.
insert into t values ('u5', pg_temp.person());
select pg_temp.say(id, 1, pg_temp.decision('phone-b', 'health_processing', true, pg_temp.ago(1), null)) from t where name = 'u5';
insert into t select 'u5_yes', (pg_temp.push(id, pg_temp.decision('phone-a', 'health_processing', false, pg_temp.ago(3), null),
  pg_temp.decision('phone-a', 'health_processing', true, pg_temp.ago(2), null)) #>> '{1,id}')::uuid from t where name = 'u5';
select is(pg_temp.answer((select id from t where name = 'u5')) || ' ' || coalesce(pg_temp.mark((select id from t where name = 'u5_yes'))::text, 'no mark'),
  'yes no mark', '5: also when the server had moved that "no" behind another phone''s "yes"');
-- One phone; its "yes" was refused and arrives after its "no".
create function pg_temp.late_yes(p_yes_sent timestamptz, p_no_sent timestamptz, p_no_more jsonb default '{}') returns text language plpgsql as $$
declare v_user uuid := pg_temp.person(); v_id uuid;
begin
  perform pg_temp.say(v_user, 2, pg_temp.decision('phone-a', 'health_processing', false, p_no_sent, null, p_no_more));
  v_id := pg_temp.say(v_user, 1, pg_temp.decision('phone-a', 'health_processing', true, p_yes_sent, null));
  return pg_temp.answer(v_user) || case when pg_temp.mark(v_id) is null then '' else ', marked' end;
end;
$$;
select is(pg_temp.late_yes(pg_temp.ago(3 - 72), pg_temp.ago(2 - 72)), 'no, marked',
  '5: a refused old "yes" from a clock 3 days ahead loses to the same phone''s later "no"');
select is(pg_temp.late_yes(pg_temp.ago(1), pg_temp.ago(2), '{"phone_decided_at": null}') || ' / '
    || pg_temp.late_yes(pg_temp.ago(1), pg_temp.ago(2), '{"phone_decided_at": "rubbish"}'),
  'no, marked / no, marked', '5: without a readable phone time on the "no", nothing shows that the "yes" came after it');

-- 6. A "no" that had received the "yes" ----------------------------------------------------------------------------------------

create function pg_temp.certain_no(p_phone text, p_made_after timestamptz) returns text language plpgsql as $$
declare v_user uuid := pg_temp.person(); v_id uuid;
begin
  perform pg_temp.say(v_user, 5, pg_temp.decision('phone-b', 'health_processing', true, pg_temp.ago(5), null));
  v_id := pg_temp.say(v_user, 1, pg_temp.decision(p_phone, 'health_processing', false, pg_temp.ago(9000), p_made_after));
  return pg_temp.answer(v_user) || case when pg_temp.mark(v_id) is null then '' else ', marked' end;
end;
$$;
select is(pg_temp.certain_no('phone-a', pg_temp.ago(5)), 'no', '6: it counts with a clock a year behind, and has no mark');
select is(pg_temp.certain_no('phone-b', null), 'no', '6: nor has a "no" from the phone that said "yes"');
select is(pg_temp.certain_no('phone-a', pg_temp.ago(5) - interval '1 microsecond'), 'no, marked', '6: one microsecond short, it has one');

-- 7. Each question ---------------------------------------------------------------------------------------------------------------

select is((select string_agg(distinct pg_temp.duel(p, f, '-1 year', '0'), ' / ')
    from unnest(array['health_processing', 'ai_logging', 'product_improvement']) as p, unnest(array['no', 'yes']) as f),
  'no, second marked', '7: health, AI reading and product improvement: no extra row, the other row unchanged');

-- Health on, AI reading on (phone B), then a health "no" from phone A, which had received only the health "yes".
insert into t values ('u7', pg_temp.person());
insert into t select 'h_yes', pg_temp.say(id, 20, pg_temp.decision('phone-b', 'health_processing', true, pg_temp.ago(20), null)) from t where name = 'u7';
insert into t select 'ai_yes', pg_temp.say(id, 18, pg_temp.decision('phone-b', 'ai_logging', true, pg_temp.ago(18), pg_temp.ago(20))) from t where name = 'u7';
select ok(pg_temp.ai_on((select id from t where name = 'u7')), '7: guard: AI reading is on');
insert into t select 'h_no', pg_temp.say(id, 16, pg_temp.decision('phone-a', 'health_processing', false, pg_temp.ago(9000), pg_temp.ago(19))) from t where name = 'u7';
select is(pg_temp.mark((select id from t where name = 'h_no')), (select id from t where name = 'ai_yes'), '7: a health "no" names an AI "yes" it had not received');
-- Phone A turns health on again.
insert into t select 'h_yes2', pg_temp.say(id, 14, pg_temp.decision('phone-a', 'health_processing', true, pg_temp.ago(14), pg_temp.ago(16))) from t where name = 'u7';
select is(pg_temp.answer((select id from t where name = 'u7')) || ' ' || pg_temp.ai_on((select id from t where name = 'u7')), 'yes false',
  '7: health on again never turns AI reading on');
-- Phone C had not received that health "no"; its clock is ahead.
insert into t select 'ai_yes2', pg_temp.say(id, 12, pg_temp.decision('phone-c', 'ai_logging', true, pg_temp.ago(-9000), pg_temp.ago(17))) from t where name = 'u7';
select ok(not pg_temp.ai_on((select id from t where name = 'u7')), '7: an AI "yes" that had not received a health "no" since replaced leaves AI reading off');
select is(pg_temp.mark((select id from t where name = 'ai_yes2')), (select id from t where name = 'h_no'), '7: and names that health "no"');
insert into t select 'ai_yes3', pg_temp.say(id, 10, pg_temp.decision('phone-c', 'ai_logging', true, pg_temp.ago(9000), pg_temp.ago(14))) from t where name = 'u7';
select ok(pg_temp.ai_on((select id from t where name = 'u7')) and (select a.decided_at > n.decided_at from public.consents a, public.consents n
    where a.id = (select id from t where name = 'ai_yes3') and n.id = (select id from t where name = 'h_no')),
  '7: an AI "yes" that had received it goes after it and counts, with a clock a year behind');
insert into t select 'ai_yes4', pg_temp.say(id, 8, pg_temp.decision('new-phone', 'ai_logging', true, pg_temp.ago(8), null)) from t where name = 'u7';
select ok(pg_temp.ai_on((select id from t where name = 'u7')) and pg_temp.mark((select id from t where name = 'ai_yes4')) is null,
  '7: guard: and stays on when a new phone says "yes" as well');

-- Product events go, also when the order is not known.
insert into t values ('u7p', pg_temp.person());
insert into t select 'p_yes', pg_temp.say(id, 5, pg_temp.decision('phone-b', 'product_improvement', true, pg_temp.ago(5), null)) from t where name = 'u7p';
insert into public.events (user_id, name, occurred_at) select id, 'sync_change_parked', now() from t where name = 'u7p';
insert into t select 'p_no', pg_temp.say(id, 1, pg_temp.decision('phone-a', 'product_improvement', false, pg_temp.ago(9000), null)) from t where name = 'u7p';
select is((select count(*)::int from public.events e where e.user_id = (select id from t where name = 'u7p')), 0, '7: product events go after an uncertain "no"');

-- 8. Sharing after an uncertain health "no" ------------------------------------------------------------------------------------

-- An owner who shares the score (with a decision) and the check-in (without one) with a buddy; an ended link has a switch on.
create function pg_temp.owner(p_name text) returns void language plpgsql as $$
declare v_user uuid := pg_temp.person(); v_buddy uuid := pg_temp.person(); v_link uuid := gen_random_uuid(); v_old uuid := pg_temp.person();
begin
  insert into t values (p_name, v_user), (p_name || '_buddy', v_buddy), (p_name || '_link', v_link);
  insert into public.buddies (id, user_id, buddy_user_id, status, share_score, share_checkin) values
    (v_link, v_user, v_buddy, 'active', true, true), (gen_random_uuid(), v_buddy, v_user, 'active', false, false),
    (gen_random_uuid(), v_user, v_old, 'ended', true, false);
  insert into public.consents (user_id, purpose, item, buddy_link_id, consent_version, language, granted, decided_at)
  values (v_user, 'buddy_sharing', 'score', v_link, '1.0-en', 'en', true, pg_temp.ago(100));
  insert into public.checkins (user_id, day, mood) values (v_user, current_date, 4);
  insert into private.health_epochs (user_id, epoch, erased_at) values (v_user, 3, pg_temp.ago(200));
  insert into t values (p_name || '_yes', pg_temp.say(v_user, 20, pg_temp.decision('phone-b', 'health_processing', true, pg_temp.ago(20), null)));
end;
$$;
-- "switches on, sharing no rows, link status, check-ins, epoch, erase requests"
create function pg_temp.state_of(p_name text) returns text language sql as $$
  select concat_ws(' ', b.share_score::int + b.share_steps::int + b.share_checkin::int + b.share_focus::int,
    (select count(*) from public.consents c where c.user_id = b.user_id and c.purpose = 'buddy_sharing' and not c.granted), b.status,
    (select count(*) from public.checkins c where c.user_id = b.user_id and not c.deleted),
    (select e.epoch from private.health_epochs e where e.user_id = b.user_id),
    (select count(*) from private.health_erase_requests r where r.user_id = b.user_id))
  from public.buddies b where b.id = (select id from t where name = p_name || '_link');
$$;
select pg_temp.owner('o8');
insert into t select 'o8_no', (pg_temp.push(id, pg_temp.decision('phone-a', 'health_processing', false, pg_temp.ago(9000), null)) #>> '{0,id}')::uuid
from t where name = 'o8';
select is(pg_temp.state_of('o8'), '0 0 active 1 3 0',
  '8: the switches are off, no sharing "no" is written, and the link, the health rows, the epoch and the erase requests are as before');
select is((select c.sharing_stopped from public.consents c where c.id = (select id from t where name = 'o8_no')),
  (select jsonb_build_array(jsonb_build_object('link_id', id, 'item', 'checkin'), jsonb_build_object('link_id', id, 'item', 'score')) from t where name = 'o8_link'),
  '8: the "no" lists what it switched off, on the active link only');
select is((select c.updated_at from public.consents c where c.id = (select id from t where name = 'o8_no')),
  (select b.updated_at from public.buddies b where b.id = (select id from t where name = 'o8_link')), '8: guard: and its arrival is when that happened');
delete from public.buddies where id = (select id from t where name = 'o8_link');
select is(jsonb_array_length((select c.sharing_stopped from public.consents c where c.id = (select id from t where name = 'o8_no'))), 2,
  '8: the list outlives the link');
select ok((select bool_or((r ->> 'id')::uuid = (select id from t where name = 'o8_no') and r -> 'sharing_stopped' <> 'null'
      and r ->> 'order_unknown_with' = (select id::text from t where name = 'o8_yes') and r ? 'phone_decided_at' and r ? 'made_after')
    from jsonb_array_elements(public.export_user_data((select id from t where name = 'o8')) -> 'tables' -> 'consents') as r),
  '8: the owner''s export has the mark and the list');
-- The "no" had received the health "yes" but not the AI "yes": as an answer about health it is clear (Dr. Fatima, 27 Dec 2026).
select pg_temp.owner('o8c');
insert into t select 'o8c_ai', pg_temp.say(id, 18, pg_temp.decision('phone-b', 'ai_logging', true, pg_temp.ago(18), pg_temp.ago(20))) from t where name = 'o8c';
insert into t select 'o8c_no', pg_temp.say(id, 5, pg_temp.decision('phone-a', 'health_processing', false, pg_temp.ago(5), pg_temp.ago(19))) from t where name = 'o8c';
select is(pg_temp.state_of('o8c') || (select case when c.order_unknown_with = (select id from t where name = 'o8c_ai') then ' names AI' else ' OTHER MARK' end
      || coalesce(' ' || c.sharing_stopped::text, ' no list') from public.consents c where c.id = (select id from t where name = 'o8c_no')),
  '0 1 active 1 3 0 names AI no list', '8: a health "no" marked only because of an AI "yes" writes the sharing "no" as usual');
-- A new health "yes" brings back neither AI reading nor sharing.
select pg_temp.owner('o8b');
insert into t select 'o8b_ai', pg_temp.say(id, 18, pg_temp.decision('phone-b', 'ai_logging', true, pg_temp.ago(18), pg_temp.ago(20))) from t where name = 'o8b';
insert into t select 'o8b_no', pg_temp.say(id, 5, pg_temp.decision('phone-a', 'health_processing', false, pg_temp.ago(9000), null)) from t where name = 'o8b';
insert into t select 'o8b_yes2', pg_temp.say(id, 1, pg_temp.decision('phone-a', 'health_processing', true, pg_temp.ago(1), pg_temp.ago(5))) from t where name = 'o8b';
select is(pg_temp.answer((select id from t where name = 'o8b')) || ' ' || pg_temp.ai_on((select id from t where name = 'o8b')) || ' ' || pg_temp.state_of('o8b'),
  'yes false 0 0 active 1 3 0', '8: a new health "yes" restores neither AI reading nor sharing');

-- 9. As before (guards) ---------------------------------------------------------------------------------------------------------

select pg_temp.owner('o9');
insert into t select 'o9_no', pg_temp.say(id, 5, pg_temp.decision('phone-a', 'health_processing', false, pg_temp.ago(5), pg_temp.ago(20))) from t where name = 'o9';
select is(pg_temp.state_of('o9') || ' ' || coalesce((select c.sharing_stopped::text from public.consents c where c.id = (select id from t where name = 'o9_no')), 'no list'),
  '0 1 active 1 3 0 no list', '9: guard: a certain health "no" still writes the sharing "no"');
create function pg_temp.old_app(p_first text) returns text language plpgsql as $$
declare
  v_user uuid := pg_temp.person();
  v_old jsonb := '{"phone_decided_at": null}';
  v_no jsonb := pg_temp.decision('phone-a', 'health_processing', false, pg_temp.ago(5), null, v_old);
  v_yes jsonb := pg_temp.decision('phone-b', 'health_processing', true, pg_temp.ago(4), null, v_old);
  v_second uuid;
begin
  perform pg_temp.say(v_user, 3, case p_first when 'no' then v_no else v_yes end);
  v_second := pg_temp.say(v_user, 2, case p_first when 'no' then v_yes else v_no end);
  return pg_temp.answer(v_user) || case when pg_temp.mark(v_second) is null then '' else ', marked' end;
end;
$$;
select is(pg_temp.old_app('no') || ' ' || pg_temp.old_app('yes'), 'yes yes', '9: guard: without phone_decided_at the later time counts, as in pgTAP 42');

-- 10. What a phone and a buddy can't do -------------------------------------------------------------------------------------------

select is((select count(*)::int from unnest(array[true, false]) as g, unnest(array['{}', '{"phone_decided_at": null}']::jsonb[]) as more,
    lateral pg_temp.push(pg_temp.person(), pg_temp.decision('phone-a', 'health_processing', g, pg_temp.ago(1), null,
      more || jsonb_build_object('order_unknown_with', gen_random_uuid(), 'sharing_stopped', '[{"item": "score"}]'::jsonb))) as r
    where r #>> '{0,order_unknown_with}' is not null or jsonb_typeof(r #> '{0,sharing_stopped}') <> 'null'), 0,
  '10: a mark or a list sent by a phone is ignored');
select ok(not has_table_privilege('authenticated', 'public.consents', 'insert, update') and not has_table_privilege('sync_writer', 'public.consents', 'update')
  and not has_any_column_privilege('authenticated', 'public.consents', 'insert, update')
  and not has_any_column_privilege('anon', 'public.consents', 'select, insert, update'), '10: guard: nobody can write around sync_push or change a stored decision');
create function pg_temp.sees_lists(p_user uuid) returns integer language plpgsql as $$
declare v integer;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  select count(*) into v from public.consents c where c.sharing_stopped is not null;
  perform set_config('role', 'none', true);
  return v;
end;
$$;
select is(pg_temp.sees_lists((select id from t where name = 'o8b')) || ' ' || pg_temp.sees_lists((select id from t where name = 'o8b_buddy')), '1 0',
  '10: the owner can read the list, the buddy can''t');

-- 11. After a restore --------------------------------------------------------------------------------------------------------------

-- The same steps as private.prepare_restored_server: the restored server lost everybody's decisions, and they are copied back
-- with triggers off. (pgTAP 44 covers the rest of it.)
create schema restore_old;
create table restore_old.consents as select * from public.consents;
create temporary table answers_before on commit drop as select u.id, pg_temp.answer(u.id) as answer from auth.users u;
alter table public.consents disable trigger user;
delete from public.consents;
select private.copy_from_old_database('public', 'consents');
alter table public.consents enable trigger user;
select ok((select count(*) from public.consents c where c.order_unknown_with is not null) > 20
  and not exists (select to_jsonb(o) from restore_old.consents o except select to_jsonb(c) from public.consents c)
  and not exists (select 1 from answers_before a where a.answer is distinct from pg_temp.answer(a.id)),
  '11: copied decisions keep their times, marks, lists and result');
-- A "yes" that only its phone still had is sent again: it had not received the "no" of 5 hours ago.
insert into t select 'again', pg_temp.say(id, 0, pg_temp.decision('phone-b', 'health_processing', true, pg_temp.ago(0.5), pg_temp.ago(6))) from t where name = 'o9';
select is(pg_temp.answer((select id from t where name = 'o9')) || ' ' || (pg_temp.mark((select id from t where name = 'again')) = (select id from t where name = 'o9_no')),
  'no true', '11: a "yes" sent again loses to a "no" it had not received');

select * from finish();
rollback;
