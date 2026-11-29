-- Fair-use cap for Plus and family plan members (founder decision 36; Kataoka's details of
-- 1 Dec 2026): 30 AI reads per local day, reason 'fair_use' (not the Free 'daily_limit'),
-- Cancel, errors and lab reports don't count, the store's free month and family members are
-- covered, limits live in private.ai_log_limits. Migration 20261201100000.
begin;
create extension if not exists pgtap with schema extensions;
select plan(26);

insert into auth.users (id, email)
select ('00000000-0000-0000-0000-0000000001' || lpad(n::text, 2, '0'))::uuid, 'fair' || n || '@example.test'
from generate_series(1, 12) as n;
-- 01 plus at 29      02 family at 30 (all refunded)   03 free month with refunds and labs
-- 04 plus at cap, lab report   05 plus, yesterday's 30   06 plus, time-zone hop (24 h ceiling)
-- 07 plus, in flight   08 plus, stale reservations   09 free (regression)   10 upgrade mid-day
-- 11 config change   12 family at cap (quota)

insert into private.entitlements (user_id, plan, valid_until)
select ('00000000-0000-0000-0000-0000000001' || lpad(n::text, 2, '0'))::uuid,
       case when n in (2, 12) then 'family' else 'plus' end,
       case when n = 3 then now() + interval '25 days' else null end
from generate_series(1, 12) as n
where n not in (9, 10);

create function pg_temp.seed(p_user uuid, p_n integer, p_status text, p_reason text default null,
  p_kind text default 'meal_photo', p_day_offset integer default 0, p_age interval default interval '1 hour')
returns void
language sql
as $$
  insert into private.ai_log_attempts (user_id, local_day, kind, plan, counts, status, failure_reason, created_at)
  select p_user, private.ai_local_day('Europe/Berlin', now()) + p_day_offset, p_kind,
         private.effective_plan(p_user), private.effective_plan(p_user) = 'free' and p_kind <> 'lab_report',
         p_status, p_reason, now() - p_age
  from generate_series(1, p_n);
$$;

create function pg_temp.reserve(p_user uuid, p_kind text default 'meal_photo', p_tz text default 'Europe/Berlin')
returns jsonb
language sql
as $$ select public.ai_log_reserve(p_user, p_kind, p_tz) $$;

select pg_temp.seed('00000000-0000-0000-0000-000000000101', 29, 'succeeded');
select pg_temp.seed('00000000-0000-0000-0000-000000000102', 10, 'failed', 'cancelled');
select pg_temp.seed('00000000-0000-0000-0000-000000000102', 10, 'failed', 'vendor_error');
select pg_temp.seed('00000000-0000-0000-0000-000000000102', 10, 'failed', 'not_food');
select pg_temp.seed('00000000-0000-0000-0000-000000000103', 29, 'succeeded', null, 'voice');
select pg_temp.seed('00000000-0000-0000-0000-000000000103', 1, 'failed', 'cancelled');
select pg_temp.seed('00000000-0000-0000-0000-000000000103', 1, 'failed', 'timeout');
select pg_temp.seed('00000000-0000-0000-0000-000000000103', 1, 'failed', 'connection_lost');
select pg_temp.seed('00000000-0000-0000-0000-000000000103', 1, 'failed', 'invalid_response');
select pg_temp.seed('00000000-0000-0000-0000-000000000103', 5, 'succeeded', null, 'lab_report');
select pg_temp.seed('00000000-0000-0000-0000-000000000104', 30, 'succeeded');
select pg_temp.seed('00000000-0000-0000-0000-000000000105', 30, 'succeeded', null, 'meal_photo', -1, interval '25 hours');
select pg_temp.seed('00000000-0000-0000-0000-000000000106', 30, 'succeeded', null, 'meal_photo', -1, interval '3 hours');
select pg_temp.seed('00000000-0000-0000-0000-000000000106', 30, 'succeeded', null, 'meal_photo', 1, interval '2 hours');
select pg_temp.seed('00000000-0000-0000-0000-000000000107', 29, 'succeeded');
select pg_temp.seed('00000000-0000-0000-0000-000000000107', 1, 'reserved', null, 'meal_photo', 0, interval '10 seconds');
select pg_temp.seed('00000000-0000-0000-0000-000000000108', 29, 'succeeded');
select pg_temp.seed('00000000-0000-0000-0000-000000000108', 5, 'reserved', null, 'meal_photo', 0, interval '5 minutes');
select pg_temp.seed('00000000-0000-0000-0000-000000000109', 3, 'succeeded');
select pg_temp.seed('00000000-0000-0000-0000-000000000110', 3, 'succeeded');
select pg_temp.seed('00000000-0000-0000-0000-000000000111', 30, 'succeeded');
select pg_temp.seed('00000000-0000-0000-0000-000000000112', 30, 'succeeded', null, 'voice');

-- Access.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000101","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$ select * from private.ai_log_limits $$, '42501', null, 'a signed-in user cannot read the limits');
select throws_ok($$ update private.ai_log_limits set paid_daily = 1000 $$, '42501', null,
  'a signed-in user cannot change the limits');
reset role;
select ok(
  not has_function_privilege('authenticated', 'private.ai_paid_usage(uuid, date)', 'execute')
  and not has_function_privilege('anon', 'public.ai_log_reserve(uuid, text, text)', 'execute')
  and not has_function_privilege('authenticated', 'public.ai_log_quota(uuid, text)', 'execute'),
  'the cap functions stay service-role only');
select results_eq($$ select free_daily, free_rolling_24h, paid_daily, paid_rolling_24h from private.ai_log_limits $$,
  $$ values (3, 6, 30, 60) $$, 'limits config: Free 3 a day (6 in 24 h), Plus and family 30 a day (60 in 24 h)');

set local role service_role;

-- 01: the 30th read is allowed, the 31st is refused with its own reason.
select is(public.ai_log_quota('00000000-0000-0000-0000-000000000101', 'Europe/Berlin') - 'local_day',
  '{"plan": "plus", "daily_limit": 30, "remaining": 1, "limit_kind": "fair_use"}'::jsonb, 'Plus at 29: 1 read left');
create temporary table fr (name text primary key, result jsonb) on commit drop;
insert into fr values ('p30', pg_temp.reserve('00000000-0000-0000-0000-000000000101'));
select is(fr.result -> 'allowed', 'true'::jsonb, 'Plus: the 30th read of the day is allowed') from fr where name = 'p30';
select lives_ok(format($$ select public.ai_log_finish('00000000-0000-0000-0000-000000000101', %L, true) $$,
  (select result ->> 'attempt_id' from fr where name = 'p30')), 'the 30th read returns a result');
insert into fr values ('p31', pg_temp.reserve('00000000-0000-0000-0000-000000000101', 'voice'));
select is((select result - 'local_day' from fr where name = 'p31'),
  '{"allowed": false, "attempt_id": null, "plan": "plus", "counts": false, "reason": "fair_use"}'::jsonb,
  'Plus: the 31st read is refused with reason fair_use, not daily_limit');
select is((select count(*)::int from private.ai_log_attempts where user_id = '00000000-0000-0000-0000-000000000101'), 30,
  'a refused read stores nothing');

-- 02 and 03: refunds and lab reports don't count; family and the free month are covered.
select is(pg_temp.reserve('00000000-0000-0000-0000-000000000102') -> 'allowed', 'true'::jsonb,
  'family: 30 cancelled, failed or "no food" reads leave the cap untouched');
select is(public.ai_log_quota('00000000-0000-0000-0000-000000000103', 'Europe/Berlin') -> 'remaining', '1'::jsonb,
  'free month (Plus trial): 29 voice reads count; Cancel, time-out, dropped connection, invalid response and 5 lab reports do not');
select is(pg_temp.reserve('00000000-0000-0000-0000-000000000103') -> 'plan', '"plus"'::jsonb,
  'the store''s free month is Plus for the cap');
select is(pg_temp.reserve('00000000-0000-0000-0000-000000000103') -> 'reason', '"fair_use"'::jsonb,
  'free month: refused at 30 like Plus');

-- 04: lab reports stay allowed at the cap.
select is(pg_temp.reserve('00000000-0000-0000-0000-000000000104', 'lab_report') -> 'allowed', 'true'::jsonb,
  'Plus at the cap: a lab report is still allowed');
select is(pg_temp.reserve('00000000-0000-0000-0000-000000000104', 'meal_photo') -> 'reason', '"fair_use"'::jsonb,
  'Plus at the cap: a meal photo is refused');

-- 05 and 06: per local day, with the 24-hour ceiling against time-zone hops.
select is(pg_temp.reserve('00000000-0000-0000-0000-000000000105') -> 'allowed', 'true'::jsonb,
  'yesterday''s 30 reads do not count today');
select is(pg_temp.reserve('00000000-0000-0000-0000-000000000106') -> 'reason', '"fair_use"'::jsonb,
  '60 reads in 24 hours on other local days block more, whatever today''s count');

-- 07 and 08: in-flight reads hold a slot; stale reservations do not.
select is(pg_temp.reserve('00000000-0000-0000-0000-000000000107') -> 'reason', '"fair_use"'::jsonb,
  'a read still in flight holds the 30th slot');
select is(pg_temp.reserve('00000000-0000-0000-0000-000000000108') -> 'allowed', 'true'::jsonb,
  'reservations older than 2 minutes do not hold slots');

-- 09: Free is unchanged and keeps its own reason.
select is(pg_temp.reserve('00000000-0000-0000-0000-000000000109') - 'local_day',
  '{"allowed": false, "attempt_id": null, "plan": "free", "counts": true, "reason": "daily_limit"}'::jsonb,
  'Free: the 4th read is still refused with reason daily_limit');
select is(public.ai_log_quota('00000000-0000-0000-0000-000000000109', 'Europe/Berlin') - 'local_day',
  '{"plan": "free", "daily_limit": 3, "remaining": 0, "limit_kind": "free_daily"}'::jsonb, 'Free quota at the limit');

-- 10: reads made on Free count toward the cap after upgrading.
select lives_ok($$ select public.set_entitlement('00000000-0000-0000-0000-000000000110', 'plus', now() + interval '1 month') $$,
  'upgrade during the day');
select is(public.ai_log_quota('00000000-0000-0000-0000-000000000110', 'Europe/Berlin') -> 'remaining', '27'::jsonb,
  'after upgrading, 3 reads made on Free leave 27 under the cap');

-- 11: the cap is config.
update private.ai_log_limits set paid_daily = 31;
select is(pg_temp.reserve('00000000-0000-0000-0000-000000000111') -> 'allowed', 'true'::jsonb,
  'raising paid_daily in the config row lets a 31st read through, no code change');
update private.ai_log_limits set paid_daily = 30;

-- 12: the phone learns the cap before the camera opens.
select is(public.ai_log_quota('00000000-0000-0000-0000-000000000112', 'Europe/Berlin') - 'local_day' - 'daily_limit',
  '{"plan": "family", "remaining": 0, "limit_kind": "fair_use"}'::jsonb, 'family member at the cap: remaining 0, fair_use');
select is(public.ai_log_quota('00000000-0000-0000-0000-000000000112', 'Europe/Berlin') -> 'daily_limit', '30'::jsonb,
  'family members have the same 30 a day');

select * from finish();
rollback;
