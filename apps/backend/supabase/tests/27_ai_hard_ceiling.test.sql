-- RF-16 (team decision T-RS9): a hidden hard ceiling of 20 AI attempts an hour and 60 in 24 hours per user, counting
-- every kind and every outcome, with its own refusal reason 'hard_ceiling'. Migration 20261221100000. Calls run as the
-- service role, like the ai-extract edge function.
begin;
create extension if not exists pgtap with schema extensions;
select plan(15);

insert into auth.users (id, email)
select ('00000000-0000-0000-0000-0000000027' || lpad(n::text, 2, '0'))::uuid, 'ceiling' || n || '@example.test'
from generate_series(1, 8) as n;
-- 01 free, 20 failed meal reads in the last hour      02 plus, 20 lab reports in the last hour
-- 03 plus, 19 cancelled voice reads in the last hour  04 plus, 60 mixed attempts over 2-23 hours ago
-- 05 plus, 59 over 24 hours                           06 plus, 20 attempts 61-70 minutes ago
-- 07 free at the Free limit and the ceiling           08 config change
insert into private.entitlements (user_id, plan, valid_until)
select ('00000000-0000-0000-0000-0000000027' || lpad(n::text, 2, '0'))::uuid, 'plus', null
from generate_series(1, 8) as n
where n not in (1, 7);

-- A zone where it is between 12:00 and 13:00 now, so "5 minutes ago" is always today (RF-330). Whole hours and no summer
-- time; the sign in these names is turned round: Etc/GMT-5 is UTC+5.
create function pg_temp.noon_zone()
returns text
language sql
stable
as $$
  select 'Etc/GMT' || case when h < 12 then '-' || (12 - h) when h > 12 then '+' || (h - 12) else '' end
  from (select extract(hour from now() at time zone 'UTC')::integer as h) as utc;
$$;

create function pg_temp.seed(p_user uuid, p_n integer, p_kind text, p_status text, p_reason text, p_age interval)
returns void
language sql
as $$
  insert into private.ai_log_attempts (user_id, local_day, kind, plan, counts, status, failure_reason, created_at)
  select p_user, private.ai_local_day(pg_temp.noon_zone(), now() - p_age - (n || ' seconds')::interval), p_kind,
         private.effective_plan(p_user), private.effective_plan(p_user) = 'free' and p_kind <> 'lab_report',
         p_status, p_reason, now() - p_age - (n || ' seconds')::interval
  from generate_series(1, p_n) as n;
$$;

create function pg_temp.reserve(p_user uuid, p_kind text default 'meal_photo')
returns jsonb
language sql
as $$ select public.ai_log_reserve(p_user, p_kind, pg_temp.noon_zone()) $$;

select pg_temp.seed('00000000-0000-0000-0000-000000002701', 20, 'meal_photo', 'failed', 'vendor_error', interval '5 minutes');
select pg_temp.seed('00000000-0000-0000-0000-000000002702', 20, 'lab_report', 'succeeded', null, interval '5 minutes');
select pg_temp.seed('00000000-0000-0000-0000-000000002703', 19, 'voice', 'failed', 'cancelled', interval '5 minutes');
select pg_temp.seed('00000000-0000-0000-0000-000000002704', 20, 'lab_report', 'succeeded', null, interval '2 hours');
select pg_temp.seed('00000000-0000-0000-0000-000000002704', 20, 'meal_photo', 'failed', 'timeout', interval '10 hours');
select pg_temp.seed('00000000-0000-0000-0000-000000002704', 20, 'voice', 'failed', 'not_food', interval '23 hours');
select pg_temp.seed('00000000-0000-0000-0000-000000002705', 59, 'lab_report', 'succeeded', null, interval '25 hours');
select pg_temp.seed('00000000-0000-0000-0000-000000002706', 20, 'lab_report', 'succeeded', null, interval '61 minutes');
select pg_temp.seed('00000000-0000-0000-0000-000000002707', 3, 'meal_photo', 'succeeded', null, interval '5 minutes');
select pg_temp.seed('00000000-0000-0000-0000-000000002707', 17, 'meal_photo', 'failed', 'vendor_error', interval '5 minutes');

-- Config ------------------------------------------------------------------------------------------------------------------

select results_eq($$ select ceiling_hourly, ceiling_rolling_24h from private.ai_log_limits $$,
  $$ values (20, 60) $$, 'the ceiling is 20 attempts an hour and 60 in 24 hours (config row)');
select ok(
  not has_function_privilege('authenticated', 'private.ai_attempt_counts(uuid)', 'execute')
  and not has_function_privilege('anon', 'private.ai_attempt_counts(uuid)', 'execute'),
  'app users cannot call the counter');

set local role service_role;
create temporary table cr (name text primary key, result jsonb) on commit drop;

-- The hour ------------------------------------------------------------------------------------------------------------

insert into cr values ('free_failed', pg_temp.reserve('00000000-0000-0000-0000-000000002701'));
select is((select result - 'local_day' from cr where name = 'free_failed'),
  '{"allowed": false, "attempt_id": null, "plan": "free", "counts": true, "reason": "hard_ceiling"}'::jsonb,
  'Free: 20 failed reads in an hour (all refunded, under the Free limit) reach the ceiling');
select is((select count(*)::int from private.ai_log_attempts where user_id = '00000000-0000-0000-0000-000000002701'), 20,
  'a refusal at the ceiling stores nothing');
select is(pg_temp.reserve('00000000-0000-0000-0000-000000002702', 'lab_report') -> 'reason', '"hard_ceiling"'::jsonb,
  'Plus: 20 lab reports in an hour reach the ceiling (lab reports count here)');
select is(pg_temp.reserve('00000000-0000-0000-0000-000000002702', 'meal_photo') -> 'reason', '"hard_ceiling"'::jsonb,
  'the ceiling covers every kind: a meal photo is refused too');
select is(pg_temp.reserve('00000000-0000-0000-0000-000000002703', 'voice') -> 'allowed', 'true'::jsonb,
  'Plus: the 20th attempt of the hour is allowed');
select is(pg_temp.reserve('00000000-0000-0000-0000-000000002703', 'lab_report') -> 'reason', '"hard_ceiling"'::jsonb,
  'the 21st attempt of the hour is refused, even a lab report');
select is(pg_temp.reserve('00000000-0000-0000-0000-000000002706', 'lab_report') -> 'allowed', 'true'::jsonb,
  'attempts older than an hour leave the hourly ceiling');

-- The 24 hours ----------------------------------------------------------------------------------------------------------

select is(pg_temp.reserve('00000000-0000-0000-0000-000000002704', 'lab_report') -> 'reason', '"hard_ceiling"'::jsonb,
  '60 attempts of any kind and outcome in 24 hours reach the ceiling, with none in the last hour');
select is(pg_temp.reserve('00000000-0000-0000-0000-000000002705', 'lab_report') -> 'allowed', 'true'::jsonb,
  'attempts older than 24 hours do not count');

-- The plan limits keep their own reasons and sheets ---------------------------------------------------------------------

select is(pg_temp.reserve('00000000-0000-0000-0000-000000002707', 'meal_photo') -> 'reason', '"daily_limit"'::jsonb,
  'Free at both its limit and the ceiling: the Free limit answers first (its own sheet)');
select is(pg_temp.reserve('00000000-0000-0000-0000-000000002707', 'lab_report') -> 'reason', '"hard_ceiling"'::jsonb,
  'Free: a lab report (never limited by Free) still meets the ceiling');

-- The ceiling is config -------------------------------------------------------------------------------------------------

reset role;
select pg_temp.seed('00000000-0000-0000-0000-000000002708', 20, 'voice', 'failed', 'cancelled', interval '5 minutes');
update private.ai_log_limits set ceiling_hourly = 21;
set local role service_role;
select is(pg_temp.reserve('00000000-0000-0000-0000-000000002708', 'voice') -> 'allowed', 'true'::jsonb,
  'raising ceiling_hourly lets a 21st attempt through, no code change');
reset role;
update private.ai_log_limits set ceiling_hourly = 20;
select is(
  (select p.prosecdef from pg_proc p where p.oid = 'public.ai_log_reserve(uuid, text, text)'::regprocedure), false,
  'ai_log_reserve stays security invoker');

select * from finish();
rollback;
