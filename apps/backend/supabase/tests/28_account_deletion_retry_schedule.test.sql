-- RF-19 (T-RS10): the hourly retry of unfinished account deletions and the 24-hour alert, scheduled with pg_cron in
-- each project. The local stack has no Vault secrets for the retry, so the call is a warning and no request.
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

select has_function('private', 'call_account_deletion_retry', 'the retry call exists');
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
-- person for 2 days.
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
select throws_ok($$ select private.check_overdue_account_deletions() $$, 'P0001',
  'account_deletions_overdue: 2 unfinished after 24 hours', 'the check fails the cron run with a count only');
select unalike(
  (select prosrc from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'private' and p.proname = 'check_overdue_account_deletions'),
  '%user_id%', 'the alert message never carries a user id');

select * from finish();
rollback;
