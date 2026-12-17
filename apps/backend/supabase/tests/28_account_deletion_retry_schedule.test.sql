-- RF-19 (T-RS10): the hourly retry of unfinished account deletions and the 24-hour alert, scheduled with pg_cron in
-- each project. The local stack has no Vault secrets for the retry, so the call is a warning and no request.
begin;
create extension if not exists pgtap with schema extensions;
select plan(26);

select has_function('private', 'call_account_deletion_retry', 'the retry call exists');
-- 20261227100000 (Hirao, option 2): what sits in pg_net's queue is worthless if read there.
select unalike(
  (select prosrc from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'private' and p.proname = 'call_account_deletion_retry'),
  '%account_deletion_retry_key%', 'the job no longer reads the service-role key secret');
select alike(
  (select prosrc from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'private' and p.proname = 'call_account_deletion_retry'),
  '%''x-account-deletion-retry-secret'', $2%', 'the job sends the retry-only secret in its header');
-- 20261230100000 (RF-98): no gateway key at all. delete-account has verify_jwt = false and authorizes in code.
select unalike(
  (select prosrc from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'private' and p.proname = 'call_account_deletion_retry'),
  '%Authorization%', 'the job sends no Authorization header (no legacy anon JWT in the queue)');
select unalike(
  (select prosrc from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'private' and p.proname = 'call_account_deletion_retry'),
  '%account_deletion_retry_anon_key%', 'the job no longer reads the gateway key secret');
select ok(
  not has_function_privilege('authenticated', 'private.call_account_deletion_retry()', 'execute')
  and not has_function_privilege('anon', 'private.call_account_deletion_retry()', 'execute')
  and not has_function_privilege('service_role', 'private.call_account_deletion_retry()', 'execute'),
  'only the job (postgres) can make the retry call');
select is(private.call_account_deletion_retry(), null::bigint,
  'without the Vault secrets the call sends nothing and does not fail');
select ok(
  not has_function_privilege('authenticated', 'private.check_overdue_account_deletions()', 'execute')
  and not has_function_privilege('anon', 'private.check_overdue_account_deletions()', 'execute'),
  'app users cannot run the overdue check');
select ok(
  not has_function_privilege('authenticated', 'private.account_deletion_apple_handled(uuid)', 'execute')
  and not has_function_privilege('anon', 'private.account_deletion_apple_handled(uuid)', 'execute')
  and not has_function_privilege('service_role', 'private.account_deletion_apple_handled(uuid)', 'execute'),
  'only a person in the SQL editor (postgres) can close a failed Apple revoke');
-- KNOWN GAP (RF-19, Hirao's decision on #248). The queued request carries its headers until pg_net sends it. On
-- Supabase app users can read the queue and call net.http_post: pg_net grants its tables to PUBLIC, Supabase's
-- grant_pg_net_access grants http_post to anon and authenticated, and supabase_admin owns both, so a migration run as
-- postgres cannot revoke them (README "The queue"). `supabase test db` fails on any "not ok", TODO or not, so these two
-- assert that the gap is still there: each is the exact negation of the check we want ("neither anon nor authenticated
-- has it"). If Supabase ever closes the gap, they fail: then turn each back into that check (drop the outer `not`) and
-- update the README and architecture.md. Never send anything in a pg_net request that is worth reading from the queue.
-- The `is null or` guard makes both pass vacuously when pg_net is not installed (no queue, nothing to read): they
-- prove the gap only where pg_net exists, as on local Supabase and hosted projects.
select ok(
  to_regclass('net.http_request_queue') is null
  or not (not has_table_privilege('authenticated', 'net.http_request_queue', 'select')
          and not has_table_privilege('anon', 'net.http_request_queue', 'select')),
  'KNOWN GAP (RF-19): app users can still read the pg_net queue; flip this check when they cannot');
select ok(
  to_regprocedure('net.http_post(text, jsonb, jsonb, jsonb, integer)') is null
  or not (not has_function_privilege('authenticated', 'net.http_post(text, jsonb, jsonb, jsonb, integer)', 'execute')
          and not has_function_privilege('anon', 'net.http_post(text, jsonb, jsonb, jsonb, integer)', 'execute')),
  'KNOWN GAP (RF-19): app users can still call net.http_post; flip this check when they cannot');

-- The schedule, when pg_cron is there (it is on local Supabase and hosted projects).
select ok(
  not exists (select 1 from pg_available_extensions where name = 'pg_cron')
  or exists (
    select 1 from cron.job
    where jobname = 'retry-account-deletions' and schedule = '7 * * * *'
      and command = 'select private.call_account_deletion_retry()' and active),
  'the retry runs hourly');
select ok(
  not exists (select 1 from pg_available_extensions where name = 'pg_cron')
  or exists (
    select 1 from cron.job
    where jobname = 'check-overdue-account-deletions' and schedule = '37 * * * *'
      and command = 'select private.check_overdue_account_deletions()' and active),
  'the overdue check runs hourly');

-- Nothing overdue: the check passes.
select is(private.check_overdue_account_deletions(), 0, 'no overdue deletions: the check passes');

-- 1: finished 2 days ago. 2: auth step failing for 2 days. 3: auth step failing for 1 hour. 4: Apple revoke left for a
-- person for 2 days. now() is fixed for the whole transaction, so the boundary rows below are exact.
insert into private.account_deletions
  (user_id, requested_at, data_deleted_at, revenuecat_deleted_at, apple_required, apple_revoked_at, auth_deleted_at,
   attempts, last_error_code) values
  ('a1900000-0000-0000-0000-000000000001', now() - interval '2 days', now() - interval '2 days',
   now() - interval '2 days', false, null, now() - interval '2 days', 1, null),
  ('a1900000-0000-0000-0000-000000000002', now() - interval '2 days', now() - interval '2 days',
   now() - interval '2 days', false, null, null, 40, 'auth_http_500'),
  ('a1900000-0000-0000-0000-000000000003', now() - interval '1 hour', now() - interval '1 hour',
   now() - interval '1 hour', false, null, null, 1, 'auth_http_500'),
  ('a1900000-0000-0000-0000-000000000004', now() - interval '2 days', now() - interval '2 days',
   now() - interval '2 days', true, null, now() - interval '2 days', 1, 'apple_token_http_400');

select is(private.overdue_account_deletions(), 2,
  'unfinished after 24 hours: the failing auth step and the Apple revoke; not the finished one or the recent one');

-- 5: RevenueCat step failing for 2 days (auth waits behind it).
insert into private.account_deletions
  (user_id, requested_at, data_deleted_at, revenuecat_deleted_at, apple_required, auth_deleted_at, attempts,
   last_error_code) values
  ('a1900000-0000-0000-0000-000000000005', now() - interval '2 days', now() - interval '2 days', null, false, null, 40,
   'revenuecat_http_500');
select is(private.overdue_account_deletions(), 3, 'a failing RevenueCat step is overdue after 24 hours');

-- 6: requested exactly 24 hours ago. 7: 24 hours and 1 second ago.
insert into private.account_deletions
  (user_id, requested_at, data_deleted_at, revenuecat_deleted_at, apple_required, auth_deleted_at, attempts,
   last_error_code) values
  ('a1900000-0000-0000-0000-000000000006', now() - interval '24 hours', now() - interval '24 hours',
   now() - interval '24 hours', false, null, 24, 'auth_http_500');
select is(private.overdue_account_deletions(), 3, 'exactly 24 hours old: not overdue yet');
insert into private.account_deletions
  (user_id, requested_at, data_deleted_at, revenuecat_deleted_at, apple_required, auth_deleted_at, attempts,
   last_error_code) values
  ('a1900000-0000-0000-0000-000000000007', now() - interval '24 hours 1 second', now() - interval '24 hours',
   now() - interval '24 hours', false, null, 24, 'auth_http_500');
select is(private.overdue_account_deletions(), 4, 'one second past 24 hours: overdue');

select throws_ok($$ select private.check_overdue_account_deletions() $$, 'P0001',
  'account_deletions_overdue: 4 unfinished after 24 hours', 'the check fails the cron run with a count only');

-- The failed Apple revoke (4) is never retried. A person follows the README step and closes it.
select ok(private.account_deletion_apple_handled('a1900000-0000-0000-0000-000000000004'),
  'a person closes the failed Apple revoke');
select is(private.overdue_account_deletions(), 3, 'the closed Apple revoke no longer keeps the alert on');
select is((select (apple_revoked_at is null, apple_handled_at is not null, last_error_code, attempts)::text
           from private.account_deletions where user_id = 'a1900000-0000-0000-0000-000000000004'),
  '(t,t,apple_token_http_400,1)',
  'closing it records no revoke and keeps last_error_code and attempts');
select ok(
  not private.account_deletion_apple_handled('a1900000-0000-0000-0000-000000000004')
  and not private.account_deletion_apple_handled('a1900000-0000-0000-0000-000000000002')
  and not private.account_deletion_apple_handled('a1900000-0000-0000-0000-0000000000ff'),
  'nothing to close: already closed, no Apple step, or no such deletion');

-- 8: Apple revoke failed and the auth step is still failing. It cannot be closed until the auth user is deleted.
insert into private.account_deletions
  (user_id, requested_at, data_deleted_at, revenuecat_deleted_at, apple_required, auth_deleted_at, attempts,
   last_error_code) values
  ('a1900000-0000-0000-0000-000000000008', now() - interval '2 days', now() - interval '2 days',
   now() - interval '2 days', true, null, 40, 'auth_http_500');
select ok(
  not private.account_deletion_apple_handled('a1900000-0000-0000-0000-000000000008')
  and (select apple_handled_at is null from private.account_deletions
       where user_id = 'a1900000-0000-0000-0000-000000000008'),
  'a failed Apple revoke cannot be closed while the auth user still exists');

-- A closed row still expires 30 days after the auth user was deleted.
update private.account_deletions set auth_deleted_at = now() - interval '31 days'
where user_id = 'a1900000-0000-0000-0000-000000000004';
select private.purge_account_deletions();
select ok(
  not exists (select 1 from private.account_deletions where user_id = 'a1900000-0000-0000-0000-000000000004'),
  'the daily purge removes a closed Apple row 30 days after auth_deleted_at');
select unalike(
  (select prosrc from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'private' and p.proname = 'check_overdue_account_deletions'),
  '%user_id%', 'the alert message never carries a user id');

select * from finish();
rollback;
