-- A decision can't be dated in the future (RF-225): a phone whose clock was ahead at a "yes" must not outrank a later "no".
-- A = 1111... (one phone, clock 3 days ahead at the "yes"), B = 2222... (a "no" from a second phone with the right clock).
begin;
create extension if not exists pgtap with schema extensions;
select plan(20);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@example.test'),
  ('22222222-2222-2222-2222-222222222222', 'b@example.test');
insert into public.user_settings (user_id, consent_market) values
  ('11111111-1111-1111-1111-111111111111', 'eu'),
  ('22222222-2222-2222-2222-222222222222', 'eu');

create temporary table pushes (name text primary key, result jsonb) on commit drop;
grant select, insert on pushes to authenticated;

create function pg_temp.decision(p_id text, p_purpose text, p_granted boolean, p_decided_at timestamptz)
returns jsonb language sql as $$
  select jsonb_build_object('op', 'insert', 'record', jsonb_build_object(
    'id', p_id, 'purpose', p_purpose, 'item', null, 'consent_version', case p_purpose when 'health_processing' then '1.0-eu' else '1.0-en' end,
    'language', 'en', 'granted', p_granted, 'decided_at', p_decided_at, 'deleted', false, 'device_id', 'phone-a'));
$$;

-- A: yes, AI yes and no in one push, all dated ahead, in the order the phone recorded them.
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
set local role authenticated;
insert into pushes values ('a_yes', public.sync_push('consents', jsonb_build_array(
  pg_temp.decision('a0000000-0000-0000-0000-000000000001', 'health_processing', true, now() + interval '3 days'),
  pg_temp.decision('a0000000-0000-0000-0000-000000000002', 'ai_logging', true, now() + interval '3 days 1 millisecond'))));
select is(jsonb_array_length((select result -> 'accepted' from pushes where name = 'a_yes')), 2, 'decisions dated ahead are stored, not refused');
select ok((select (result #>> '{accepted,0,decided_at}')::timestamptz <= clock_timestamp() from pushes where name = 'a_yes'),
  'the phone gets the corrected time back');
select ok(public.health_consent_ok(), 'the "yes" counts');
insert into pushes values ('a_no', public.sync_push('consents', jsonb_build_array(
  pg_temp.decision('a0000000-0000-0000-0000-000000000003', 'health_processing', false, now() + interval '3 days 2 milliseconds'))));
select ok(not public.health_consent_ok(), 'a "no" after it counts, dated ahead as well');
select is((select array_agg(c.id::text order by c.decided_at) from public.consents c),
  array['a0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000003'],
  'corrected times keep the order in which the decisions were sent');
-- Phones keep whole milliseconds. Two corrected times in one millisecond would tie there, and an old "yes" could win.
insert into pushes values ('a_many', public.sync_push('consents', (select jsonb_agg(
  pg_temp.decision('a0000000-0000-0000-0000-0000000001' || lpad(n::text, 2, '0'), 'product_improvement', n % 2 = 1, now() + interval '4 days'))
  from generate_series(1, 20) as n)));
select is((select count(distinct date_trunc('milliseconds', c.decided_at))::int from public.consents c), 23,
  'no two of them get the same millisecond');
select is((select count(*)::int from public.consents c where c.decided_at <> date_trunc('milliseconds', c.decided_at)), 0,
  'a phone can store a corrected time exactly');
select is((select array_agg(c.id::text order by c.decided_at) from public.consents c where c.purpose = 'product_improvement'),
  (select array_agg(c.id::text order by c.id) from public.consents c where c.purpose = 'product_improvement'),
  'and many sent together keep their order');

-- The same decision sent again: the stored one comes back unchanged.
insert into pushes values ('a_again', public.sync_push('consents', jsonb_build_array(
  pg_temp.decision('a0000000-0000-0000-0000-000000000001', 'health_processing', true, now() + interval '3 days'))));
select is((select result #> '{accepted,0,decided_at}' from pushes where name = 'a_again'),
  (select result #> '{accepted,0,decided_at}' from pushes where name = 'a_yes'), 'a retry gets the same corrected time');
select ok(not public.health_consent_ok(), 'and does not bring the "yes" back');
reset role;

-- B: the "yes" came from a phone 3 days ahead; the "no" is made a moment later on a phone with the right time.
select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
set local role authenticated;
insert into pushes values ('b_yes', public.sync_push('consents', jsonb_build_array(
  pg_temp.decision('b0000000-0000-0000-0000-000000000001', 'health_processing', true, now() + interval '3 days'))));
insert into pushes values ('b_no', public.sync_push('consents', jsonb_build_array(
  pg_temp.decision('b0000000-0000-0000-0000-000000000002', 'health_processing', false, clock_timestamp()))));
select ok(not public.health_consent_ok(), 'a "no" from a phone with the right time counts');
select throws_ok($$ select public.sync_push('checkins', '[]'::jsonb) $$, 'PT403', null, 'and health data is refused from then on');

insert into pushes values ('b_no_time', public.sync_push('consents', jsonb_build_array(
  pg_temp.decision('b0000000-0000-0000-0000-000000000004', 'product_improvement', true, null))));
select is((select result #>> '{rejected,0,reason}' from pushes where name = 'b_no_time'), 'invalid', 'a decision without a time is still refused');

-- A decision made offline keeps its real time.
insert into pushes values ('b_offline', public.sync_push('consents', jsonb_build_array(
  pg_temp.decision('b0000000-0000-0000-0000-000000000003', 'product_improvement', true, '2026-11-30T09:00:00Z'))));
select is((select c.decided_at from public.consents c where c.id = 'b0000000-0000-0000-0000-000000000003'),
  '2026-11-30T09:00:00Z'::timestamptz, 'a time in the past is kept as it is');

-- Two phones answered in the same millisecond, so nobody knows which came first: the "no" counts, in either order. It moves
-- a microsecond, which phones don't keep, so it never passes a decision made a millisecond later.
insert into pushes values ('b_later_yes', public.sync_push('consents', jsonb_build_array(
  pg_temp.decision('b0000000-0000-0000-0000-000000000005', 'product_improvement', true, '2026-11-30T09:00:00.001Z'))));
insert into pushes values ('b_tie_no', public.sync_push('consents', jsonb_build_array(
  pg_temp.decision('b0000000-0000-0000-0000-000000000006', 'product_improvement', false, '2026-11-30T09:00:00Z'))));
select is((select array_agg(c.granted order by c.decided_at) from public.consents c where c.purpose = 'product_improvement'),
  array[true, false, true], 'a "no" comes after a stored "yes" with the same time, and before a later "yes"');
select is((select date_trunc('milliseconds', c.decided_at) from public.consents c where c.id = 'b0000000-0000-0000-0000-000000000006'),
  '2026-11-30T09:00:00Z'::timestamptz, 'and keeps the time its phone has');
insert into pushes values ('b_no_first', public.sync_push('consents', jsonb_build_array(
  pg_temp.decision('b0000000-0000-0000-0000-000000000010', 'product_improvement', false, '2026-11-30T10:00:00Z'))));
insert into pushes values ('b_tie_yes', public.sync_push('consents', jsonb_build_array(
  pg_temp.decision('b0000000-0000-0000-0000-000000000011', 'product_improvement', true, '2026-11-30T10:00:00Z'))));
select is((select c.id from public.consents c where c.purpose = 'product_improvement' order by c.decided_at desc limit 1),
  'b0000000-0000-0000-0000-000000000010'::uuid, 'a "yes" comes before a stored "no" with the same time');
insert into pushes values ('b_other', public.sync_push('consents', jsonb_build_array(
  pg_temp.decision('b0000000-0000-0000-0000-000000000007', 'health_processing', false, '2026-11-30T09:00:00Z'))));
select is((select c.decided_at from public.consents c where c.id = 'b0000000-0000-0000-0000-000000000007'),
  '2026-11-30T09:00:00Z'::timestamptz, 'answers to different questions may share a time');
-- A little more or less than -infinity is still -infinity: without a check, a tie there would never end.
set local statement_timeout = '3s';
select lives_ok($$ select public.sync_push('consents', jsonb_build_array(
  pg_temp.decision('b0000000-0000-0000-0000-000000000008', 'product_improvement', true, '-infinity'),
  pg_temp.decision('b0000000-0000-0000-0000-000000000009', 'product_improvement', false, '-infinity'))) $$,
  'a "yes" and a "no" without a real time do not hang');
set local statement_timeout = 0;
reset role;

-- Every way in, not only sync_push.
insert into public.consents (user_id, purpose, consent_version, granted, decided_at)
values ('22222222-2222-2222-2222-222222222222', 'marketing', '1.0-en', true, 'infinity');
select ok((select c.decided_at < clock_timestamp() + interval '1 second' from public.consents c where c.purpose = 'marketing'), 'a direct insert is corrected too');

select * from finish();
rollback;
