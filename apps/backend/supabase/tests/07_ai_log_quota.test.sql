-- Free daily limit on AI logs (snap-confirm 6 and 11, paywall 11). The ai-extract edge function
-- calls ai_log_reserve before the vendor and ai_log_finish after it, as the service role.
-- Snap-confirm test cases covered here: 1 and 4 (a discarded result counts: the server only
-- sees a succeeded read), 3, 4a, 4b and 5. The real two-session concurrency check is in
-- scripts/test-ai-quota-concurrency.sh; here we check that reserve takes the per-user lock and
-- that in-flight reservations hold their slot.
begin;
create extension if not exists pgtap with schema extensions;
select plan(55);

-- One user per scenario, so the scenarios do not interfere.
insert into auth.users (id, email)
select ('00000000-0000-0000-0000-0000000000' || lpad(n::text, 2, '0'))::uuid, 'u' || n || '@example.test'
from generate_series(1, 16) as n;
-- 01 free (cases 3 and 4)   02 plus           03 family         04 expired plus
-- 05 free (case 4a)         06 free (4b)      07 free (paywall 11: lab + 2 meals)
-- 08 free (in flight)       09 free (stale)   10 free (time-zone hop)
-- 11 free (yesterday)       12 free (24-hour ceiling)   13 free (upgrade during the day)
-- 14 free (finish rules)    15 free (export and deletion)   16 other user

insert into private.entitlements (user_id, plan, valid_until) values
  ('00000000-0000-0000-0000-000000000002', 'plus', now() + interval '20 days'),
  ('00000000-0000-0000-0000-000000000003', 'family', null),
  ('00000000-0000-0000-0000-000000000004', 'plus', now() - interval '1 day');

-- Stale reservations: the edge function died more than 2 minutes ago.
insert into private.ai_log_attempts (user_id, local_day, kind, plan, counts, status, created_at)
select '00000000-0000-0000-0000-000000000009', private.ai_local_day('Europe/Berlin', now()),
       'meal_photo', 'free', true, 'reserved', now() - interval '5 minutes'
from generate_series(1, 3);
-- Yesterday's three reads (local day before today, 25 hours ago).
insert into private.ai_log_attempts (user_id, local_day, kind, plan, counts, status, created_at)
select '00000000-0000-0000-0000-000000000011', private.ai_local_day('Europe/Berlin', now()) - 1,
       'meal_photo', 'free', true, 'succeeded', now() - interval '25 hours'
from generate_series(1, 3);
-- Six reads in the last 3 hours on "yesterday" (only possible by switching time zones).
insert into private.ai_log_attempts (user_id, local_day, kind, plan, counts, status, created_at)
select '00000000-0000-0000-0000-000000000012', private.ai_local_day('Europe/Berlin', now()) - 1,
       'voice', 'free', true, 'succeeded', now() - interval '3 hours'
from generate_series(1, 6);

-- One read through the edge function's two calls. Returns the reserve answer.
create function pg_temp.read(p_user uuid, p_kind text, p_tz text, p_succeeded boolean, p_reason text default null)
returns jsonb
language plpgsql
as $$
declare
  v_reserve jsonb := public.ai_log_reserve(p_user, p_kind, p_tz);
begin
  if (v_reserve ->> 'allowed')::boolean then
    perform public.ai_log_finish(p_user, (v_reserve ->> 'attempt_id')::uuid, p_succeeded, p_reason);
  end if;
  return v_reserve;
end;
$$;

create temporary table r (name text primary key, result jsonb) on commit drop;
grant select, insert, update on r to service_role;

-- Access: only the service role.
select ok(
  not has_function_privilege('authenticated', 'public.ai_log_reserve(uuid, text, text)', 'execute')
  and not has_function_privilege('authenticated', 'public.ai_log_finish(uuid, uuid, boolean, text)', 'execute')
  and not has_function_privilege('authenticated', 'public.ai_log_quota(uuid, text)', 'execute')
  and not has_function_privilege('authenticated', 'public.set_entitlement(uuid, text, timestamptz)', 'execute')
  and not has_function_privilege('anon', 'public.ai_log_reserve(uuid, text, text)', 'execute')
  and not has_function_privilege('anon', 'public.ai_log_finish(uuid, uuid, boolean, text)', 'execute')
  and not has_function_privilege('anon', 'public.ai_log_quota(uuid, text)', 'execute')
  and not has_function_privilege('anon', 'public.set_entitlement(uuid, text, timestamptz)', 'execute'),
  'app users cannot reserve, refund, read the quota or set a plan');
select ok(
  has_function_privilege('service_role', 'public.ai_log_reserve(uuid, text, text)', 'execute')
  and has_function_privilege('service_role', 'public.ai_log_finish(uuid, uuid, boolean, text)', 'execute')
  and has_function_privilege('service_role', 'public.ai_log_quota(uuid, text)', 'execute')
  and has_function_privilege('service_role', 'public.set_entitlement(uuid, text, timestamptz)', 'execute'),
  'the service role (edge functions) can call all four');
select results_eq(
  $$ select table_schema, table_name, include_in_export from private.user_data_tables
     where table_schema = 'private' order by table_name $$,
  $$ values ('private'::text, 'account_deletion_requests'::text, false), ('private', 'ai_log_attempts', true),
            ('private', 'entitlements', true), ('private', 'health_epochs', false),
            ('private', 'health_erase_requests', false), ('private', 'restored_row_stamps', false) $$,
  'both server-only tables are in the export and deletion registry (and, deletion only, the F15 health epoch, the health erase requests, the deletion receipt registrations and the stamps of a server restore)');
select is_empty(
  $$ select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prosecdef
       and p.proname in ('ai_log_reserve', 'ai_log_finish', 'ai_log_quota', 'set_entitlement') $$,
  'quota functions run as the caller (security invoker)');

select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$ select count(*) from private.ai_log_attempts $$, '42501', null,
  'a signed-in user cannot read the attempts table');
select throws_ok(
  $$ select public.ai_log_finish('00000000-0000-0000-0000-000000000001', gen_random_uuid(), false, 'vendor_error') $$,
  '42501', null, 'a signed-in user cannot refund a read');
reset role;

set local role service_role;

-- Time zones: the local day, at the boundaries.
select is(private.ai_local_day('Asia/Tokyo', '2026-11-29 14:59:59+00'), '2026-11-29'::date,
  'Tokyo 23:59:59 is still the 29th');
select is(private.ai_local_day('Asia/Tokyo', '2026-11-29 15:00:00+00'), '2026-11-30'::date,
  'Tokyo midnight starts the 30th');
select is(private.ai_local_day('Asia/Baku', '2026-11-29 20:00:00+00'), '2026-11-30'::date,
  'Baku (UTC+4) is on the 30th at 20:00 UTC');
select is(
  array[private.ai_local_day('Europe/Berlin', '2026-11-29 22:59:59+00'),
        private.ai_local_day('Europe/Berlin', '2026-11-29 23:00:00+00'),
        private.ai_local_day('Europe/Berlin', '2026-06-29 21:59:59+00'),
        private.ai_local_day('Europe/Berlin', '2026-06-29 22:00:00+00')],
  array['2026-11-29', '2026-11-30', '2026-06-29', '2026-06-30']::date[],
  'Berlin midnight follows winter (UTC+1) and summer (UTC+2) time');
select throws_ok($$ select public.ai_log_reserve('00000000-0000-0000-0000-000000000016', 'meal_photo', 'Mars/Olympus') $$,
  '22023', null, 'an unknown time-zone name is refused');
select throws_ok($$ select public.ai_log_reserve('00000000-0000-0000-0000-000000000016', 'meal_photo', 'UTC+20') $$,
  '22023', null, 'a made-up POSIX offset is refused');
select throws_ok($$ select public.ai_log_reserve('00000000-0000-0000-0000-000000000016', 'meal_photo', null) $$,
  '22023', null, 'a missing time zone is refused');
select throws_ok($$ select public.ai_log_reserve('00000000-0000-0000-0000-000000000016', 'meal', 'Europe/Berlin') $$,
  '22023', null, 'an unknown kind is refused');

-- Free, case 3 and case 4: three reads that returned a result (saved or discarded, the server
-- cannot tell and does not need to), then a fourth attempt.
select is(public.ai_log_quota('00000000-0000-0000-0000-000000000001', 'Europe/Berlin'),
  jsonb_build_object('plan', 'free', 'local_day', private.ai_local_day('Europe/Berlin', now()),
                     'daily_limit', 3, 'remaining', 3, 'limit_kind', 'free_daily'),
  'a new free user has 3 AI logs left today');
insert into r select 'free_' || n, pg_temp.read('00000000-0000-0000-0000-000000000001', 'meal_photo', 'Europe/Berlin', true)
  from generate_series(1, 3) as n;
select is((select count(*)::int from r where name like 'free_%' and (result ->> 'allowed')::boolean), 3,
  'free: reads 1 to 3 are allowed');
select is((select result ->> 'counts' from r where name = 'free_1'), 'true', 'a free meal read counts');
insert into r values ('free_4', public.ai_log_reserve('00000000-0000-0000-0000-000000000001', 'voice', 'Europe/Berlin'));
select is((select result - 'local_day' from r where name = 'free_4'),
  '{"allowed": false, "attempt_id": null, "plan": "free", "counts": true, "reason": "daily_limit"}'::jsonb,
  'free: the 4th attempt (photo or voice) is refused with daily_limit (cases 3 and 4)');
select is((select count(*)::int from private.ai_log_attempts where user_id = '00000000-0000-0000-0000-000000000001'), 3,
  'a refused attempt stores nothing');
select is(public.ai_log_quota('00000000-0000-0000-0000-000000000001', 'Europe/Berlin') -> 'remaining', '0'::jsonb,
  'the quota shows none left, so the phone shows the limit sheet before the camera opens');

-- Case 5: a lab report after 3 meal logs.
insert into r values ('lab_after_3', pg_temp.read('00000000-0000-0000-0000-000000000001', 'lab_report', 'Europe/Berlin', true));
select is((select jsonb_build_array(result -> 'allowed', result -> 'counts') from r where name = 'lab_after_3'),
  '[true, false]'::jsonb, 'free: a lab report after 3 meal logs is allowed and does not count (case 5)');

-- Paywall 11: one lab import and two meal logs, then a third meal log goes through.
insert into r values ('p11_lab', pg_temp.read('00000000-0000-0000-0000-000000000007', 'lab_report', 'Europe/Berlin', true));
insert into r select 'p11_meal_' || n, pg_temp.read('00000000-0000-0000-0000-000000000007', 'meal_photo', 'Europe/Berlin', true)
  from generate_series(1, 3) as n;
select is((select result -> 'allowed' from r where name = 'p11_meal_3'), 'true'::jsonb,
  'free: after 1 lab import and 2 meal logs, a third meal log is allowed (paywall 11)');

-- Case 4a: two results, then a vendor error, a time-out, "no food found", a Cancel before the
-- result and a dropped connection. Only 2 count, so the next attempt is allowed.
insert into r select 'a4a_ok_' || n, pg_temp.read('00000000-0000-0000-0000-000000000005', 'meal_photo', 'Europe/Berlin', true)
  from generate_series(1, 2) as n;
insert into r select 'a4a_' || reason, pg_temp.read('00000000-0000-0000-0000-000000000005', 'meal_photo', 'Europe/Berlin', false, reason)
  from unnest(array['vendor_error', 'timeout', 'not_food', 'cancelled', 'connection_lost']) as reason;
select is((select count(*)::int from r where name like 'a4a_%' and (result ->> 'allowed')::boolean), 7,
  'free: failed reads never block the next attempt');
select is(public.ai_log_quota('00000000-0000-0000-0000-000000000005', 'Europe/Berlin') -> 'remaining', '1'::jsonb,
  'free: after 2 results and 5 failed reads, 1 AI log is left (case 4a)');
select is((select array_agg(failure_reason order by failure_reason) from private.ai_log_attempts
           where user_id = '00000000-0000-0000-0000-000000000005' and status = 'failed'),
  array['cancelled', 'connection_lost', 'not_food', 'timeout', 'vendor_error'],
  'each refund keeps its reason (for cost and error reports)');
insert into r values ('a4a_next', public.ai_log_reserve('00000000-0000-0000-0000-000000000005', 'meal_photo', 'Europe/Berlin'));
select is((select result -> 'allowed' from r where name = 'a4a_next'), 'true'::jsonb,
  'free: the next attempt after case 4a is allowed');

-- Case 4b: a read, "Retake photo" (a new read), then "Looks right": 2 count.
insert into r select 'a4b_' || n, pg_temp.read('00000000-0000-0000-0000-000000000006', 'meal_photo', 'Europe/Berlin', true)
  from generate_series(1, 2) as n;
select is(public.ai_log_quota('00000000-0000-0000-0000-000000000006', 'Europe/Berlin') -> 'remaining', '1'::jsonb,
  'free: a read and a retake count as 2 (case 4b)');

-- Finish rules.
insert into r values ('fin', pg_temp.read('00000000-0000-0000-0000-000000000014', 'meal_photo', 'Europe/Berlin', true));
select is(
  public.ai_log_finish('00000000-0000-0000-0000-000000000014',
    (select (result ->> 'attempt_id')::uuid from r where name = 'fin'), false, 'vendor_error') ->> 'status',
  'succeeded', 'a read that succeeded cannot be refunded afterwards');
select is(
  public.ai_log_finish('00000000-0000-0000-0000-000000000014',
    (select (result ->> 'attempt_id')::uuid from r where name = 'fin'), true) ->> 'status',
  'succeeded', 'finishing twice is safe and changes nothing');
insert into r values ('fin2', public.ai_log_reserve('00000000-0000-0000-0000-000000000014', 'meal_photo', 'Europe/Berlin'));
select throws_ok(
  format($$ select public.ai_log_finish('00000000-0000-0000-0000-000000000014', %L, false) $$,
         (select result ->> 'attempt_id' from r where name = 'fin2')),
  '22023', null, 'a refund needs a reason');
select throws_ok(
  format($$ select public.ai_log_finish('00000000-0000-0000-0000-000000000014', %L, false, 'bored') $$,
         (select result ->> 'attempt_id' from r where name = 'fin2')),
  '22023', null, 'a refund needs a known reason');
select throws_ok(
  format($$ select public.ai_log_finish('00000000-0000-0000-0000-000000000014', %L, true, 'timeout') $$,
         (select result ->> 'attempt_id' from r where name = 'fin2')),
  '22023', null, 'a success has no failure reason');
select throws_ok(
  format($$ select public.ai_log_finish('00000000-0000-0000-0000-000000000016', %L, false, 'timeout') $$,
         (select result ->> 'attempt_id' from r where name = 'fin2')),
  'P0002', null, 'an attempt cannot be finished under another user''s id');
select throws_ok(
  $$ select public.ai_log_finish('00000000-0000-0000-0000-000000000014', gen_random_uuid(), true) $$,
  'P0002', null, 'an unknown attempt is refused');

-- In flight: reservations hold their slot until finished, so parallel reads cannot overshoot.
insert into r select 'flight_' || n, public.ai_log_reserve('00000000-0000-0000-0000-000000000008', 'meal_photo', 'Europe/Berlin')
  from generate_series(1, 4) as n;
select is(
  (select array_agg((result ->> 'allowed')::boolean order by name) from r where name like 'flight_%'),
  array[true, true, true, false],
  'free: three reads still in flight use all three slots; a fourth is refused');
select ok(
  exists (select 1 from pg_locks l where l.locktype = 'advisory' and l.pid = pg_backend_pid()
          and l.granted and l.mode = 'ExclusiveLock'),
  'reserve holds a transaction-level advisory lock, so reserves for one user run one at a time');
insert into r values ('flight_refund', to_jsonb(public.ai_log_finish('00000000-0000-0000-0000-000000000008',
  (select (result ->> 'attempt_id')::uuid from r where name = 'flight_1'), false, 'timeout')));
select is(public.ai_log_reserve('00000000-0000-0000-0000-000000000008', 'meal_photo', 'Europe/Berlin') -> 'allowed',
  'true'::jsonb, 'free: a refund frees the slot for the next read');

-- Stale reservations (the function died, the phone got nothing) do not count.
select is(public.ai_log_reserve('00000000-0000-0000-0000-000000000009', 'meal_photo', 'Europe/Berlin') -> 'allowed',
  'true'::jsonb, 'free: reservations left unfinished for more than 2 minutes do not hold a slot');

-- Local midnight resets the count.
select is(public.ai_log_reserve('00000000-0000-0000-0000-000000000011', 'meal_photo', 'Europe/Berlin') -> 'allowed',
  'true'::jsonb, 'free: yesterday''s 3 reads do not count today');

-- Time-zone hop: at any instant Kiritimati (UTC+14) and Pago Pago (UTC-11) are on different
-- dates, so this is deterministic whatever the clock says.
insert into r select 'hop_' || n, pg_temp.read('00000000-0000-0000-0000-000000000010', 'meal_photo', 'Pacific/Kiritimati', true)
  from generate_series(1, 3) as n;
insert into r values ('hop_4', public.ai_log_reserve('00000000-0000-0000-0000-000000000010', 'meal_photo', 'Pacific/Kiritimati'));
insert into r values ('hop_west', public.ai_log_reserve('00000000-0000-0000-0000-000000000010', 'meal_photo', 'Pacific/Pago_Pago'));
select is((select result -> 'allowed' from r where name = 'hop_4'), 'false'::jsonb,
  'free: the 4th read on the same local day is refused');
select is((select result -> 'allowed' from r where name = 'hop_west'), 'true'::jsonb,
  'free: a read in a time zone that is still on the previous date uses that date''s slots');
select ok(
  (select (result ->> 'local_day')::date from r where name = 'hop_west')
    < (select (result ->> 'local_day')::date from r where name = 'hop_1'),
  'the attempt is stored under the local date of the time zone sent');
select is(public.ai_log_reserve('00000000-0000-0000-0000-000000000012', 'meal_photo', 'Europe/Berlin') -> 'allowed',
  'false'::jsonb, 'free: 6 counted reads in the last 24 hours block a 7th, whatever the local date');

-- Plus, family and expired Plus.
insert into r select 'plus_' || n, pg_temp.read('00000000-0000-0000-0000-000000000002', 'meal_photo', 'Asia/Tokyo', true)
  from generate_series(1, 10) as n;
select is(
  (select count(*)::int from r where name like 'plus_%' and (result ->> 'allowed')::boolean and not (result ->> 'counts')::boolean),
  10, 'Plus: 10 reads in a day, all allowed, none counted');
select is(public.ai_log_quota('00000000-0000-0000-0000-000000000002', 'Asia/Tokyo') - 'local_day',
  '{"plan": "plus", "daily_limit": 30, "remaining": 20, "limit_kind": "fair_use"}'::jsonb,
  'Plus: the quota shows the fair-use cap (30 a day, 20261201100000 migration; see 08_ai_fair_use_cap)');
insert into r select 'family_' || n, pg_temp.read('00000000-0000-0000-0000-000000000003', 'voice', 'Asia/Baku', true)
  from generate_series(1, 5) as n;
select is((select count(*)::int from r where name like 'family_%' and (result ->> 'allowed')::boolean), 5,
  'family plan member: no limit');
insert into r select 'expired_' || n, pg_temp.read('00000000-0000-0000-0000-000000000004', 'meal_photo', 'Europe/Berlin', true)
  from generate_series(1, 4) as n;
select is(
  (select array_agg(result ->> 'plan' || ':' || (result ->> 'allowed') order by name) from r where name like 'expired_%'),
  array['free:true', 'free:true', 'free:true', 'free:false'],
  'an expired Plus entitlement is treated as Free');

-- Upgrading during the day lifts the limit at once; going back to Free restores it.
insert into r select 'up_' || n, pg_temp.read('00000000-0000-0000-0000-000000000013', 'meal_photo', 'Europe/Berlin', true)
  from generate_series(1, 3) as n;
select is(public.set_entitlement('00000000-0000-0000-0000-000000000013', 'plus', now() + interval '1 month') ->> 'plan',
  'plus', 'set_entitlement stores the plan');
select is(public.ai_log_reserve('00000000-0000-0000-0000-000000000013', 'meal_photo', 'Europe/Berlin') -> 'allowed',
  'true'::jsonb, 'after upgrading, a 4th read on the same day is allowed');
select lives_ok($$ select public.set_entitlement('00000000-0000-0000-0000-000000000013', 'free') $$,
  'set_entitlement can return a user to Free');
select is(public.ai_log_reserve('00000000-0000-0000-0000-000000000013', 'meal_photo', 'Europe/Berlin') -> 'allowed',
  'false'::jsonb, 'back on Free, the reads made on Free still count; the one made on Plus does not');
select throws_ok($$ select public.set_entitlement('00000000-0000-0000-0000-000000000013', 'gold') $$,
  '22023', null, 'an unknown plan is refused');

-- Export and deletion include both tables.
select lives_ok($$ select pg_temp.read('00000000-0000-0000-0000-000000000015', 'meal_photo', 'Europe/Berlin', true),
                          public.set_entitlement('00000000-0000-0000-0000-000000000015', 'plus') $$,
  'setup for export');
select is(
  (select jsonb_build_array(jsonb_array_length(d -> 'tables' -> 'ai_log_attempts'),
                            d -> 'tables' -> 'entitlements' -> 0 ->> 'plan')
   from (select public.export_user_data('00000000-0000-0000-0000-000000000015') as d) as x),
  '[1, "plus"]'::jsonb, 'export includes the user''s AI log attempts and plan');
select results_eq(
  $$ select table_name, rows_deleted from public.delete_user_data('00000000-0000-0000-0000-000000000015')
     where table_name in ('ai_log_attempts', 'entitlements') order by table_name $$,
  $$ values ('ai_log_attempts'::text, 1::bigint), ('entitlements', 1::bigint) $$,
  'deletion removes the user''s AI log attempts and plan');

select * from finish();
rollback;
