-- The scheduled purge (20261203100000_purge_job): tombstones older than
-- private.tombstone_retention() and AI read attempts older than 35 days are hard-deleted; live
-- rows and younger rows stay. The procedure commits, so it cannot run inside this transaction;
-- scripts/test-purge-job.sh calls it for real.
begin;
create extension if not exists pgtap with schema extensions;
select plan(17);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@example.test'),
  ('22222222-2222-2222-2222-222222222222', 'b@example.test');

-- Old timestamps need the triggers off: set_updated_at stamps now() on every write.
alter table public.checkins disable trigger set_updated_at;
alter table public.food_days disable trigger set_updated_at;
insert into public.checkins (id, user_id, day, mood, deleted, updated_at) values
  ('a0000000-0000-4000-8000-000000000001', '11111111-1111-1111-1111-111111111111', '2026-10-01', 3, true,
   now() - private.tombstone_retention() - interval '1 minute'),
  ('a0000000-0000-4000-8000-000000000002', '11111111-1111-1111-1111-111111111111', '2026-10-02', 3, true,
   now() - private.tombstone_retention() + interval '1 minute'),
  ('a0000000-0000-4000-8000-000000000003', '11111111-1111-1111-1111-111111111111', '2026-10-03', 3, false,
   now() - interval '400 days'),
  ('a0000000-0000-4000-8000-000000000004', '22222222-2222-2222-2222-222222222222', '2026-10-01', 4, true,
   now() - interval '60 days');
insert into public.food_days (id, user_id, day, source, deleted, updated_at) values
  ('b0000000-0000-4000-8000-000000000001', '11111111-1111-1111-1111-111111111111', '2026-10-01', 'tap', true,
   now() - interval '31 days');
alter table public.checkins enable trigger set_updated_at;
alter table public.food_days enable trigger set_updated_at;

insert into private.ai_log_attempts (id, user_id, local_day, kind, plan, counts, status, created_at) values
  ('c0000000-0000-4000-8000-000000000001', '11111111-1111-1111-1111-111111111111', '2026-10-20', 'meal_photo', 'free', true,
   'succeeded', now() - interval '35 days 1 minute'),
  ('c0000000-0000-4000-8000-000000000002', '11111111-1111-1111-1111-111111111111', '2026-10-27', 'meal_photo', 'free', true,
   'succeeded', now() - interval '34 days'),
  ('c0000000-0000-4000-8000-000000000003', '22222222-2222-2222-2222-222222222222', '2026-10-01', 'voice', 'plus', false,
   'succeeded', now() - interval '90 days');

select is(private.tombstone_retention(), interval '30 days', 'tombstones are kept 30 days');
select is(private.ai_log_attempts_retention(), interval '35 days', 'AI read attempts are kept 35 days');

-- Batches: a batch of 1 deletes one of the two expired check-in tombstones, the next the other.
select is(private.purge_tombstones_batch('checkins', 1), 1, 'a batch deletes at most its size');
select is(private.purge_tombstones_batch('checkins', 1), 1, 'the next batch deletes the next expired tombstone');
select is(private.purge_tombstones_batch('checkins', 1), 0, 'then nothing is left to delete in checkins');
select is(
  (select array_agg(id::text order by id) from public.checkins),
  array['a0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000003'],
  'a tombstone younger than the retention and an old live row stay');
select is(private.purge_tombstones_batch('food_days', 100), 1, 'other synced tables are purged too');
select throws_ok(
  $$ select private.purge_tombstones_batch('entitlements', 10) $$, '22023', null,
  'only synced tables can be purged');
select throws_ok(
  $$ select private.purge_tombstones_batch('checkins', 0) $$, '22023', null,
  'the batch size must be at least 1');

select is(private.purge_ai_log_attempts_batch(100), 2, 'AI read attempts older than 35 days go, any user or plan');
select is(
  (select array_agg(id::text) from private.ai_log_attempts),
  array['c0000000-0000-4000-8000-000000000002'],
  'an attempt younger than 35 days stays');

-- Access: app users can call none of it; the job runs as postgres.
select ok(
  not has_function_privilege('authenticated', 'private.purge_tombstones_batch(text, integer)', 'execute')
  and not has_function_privilege('anon', 'private.purge_tombstones_batch(text, integer)', 'execute'),
  'app users cannot purge tombstones');
select ok(
  not has_function_privilege('authenticated', 'private.purge_ai_log_attempts_batch(integer)', 'execute')
  and not has_function_privilege('anon', 'private.purge_ai_log_attempts_batch(integer)', 'execute'),
  'app users cannot purge AI read attempts');
select ok(
  not has_function_privilege('authenticated', 'private.purge_expired_rows(integer)', 'execute')
  and not has_function_privilege('anon', 'private.purge_expired_rows(integer)', 'execute'),
  'app users cannot run the purge job');
select is(
  (select p.prokind::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'private' and p.proname = 'purge_expired_rows'),
  'p',
  'the job is a procedure, so it can commit after each batch');
select ok(
  (select p.proconfig is null from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'private' and p.proname = 'purge_expired_rows'),
  'the procedure has no SET clause (that would forbid its commits)');

-- The schedule, when pg_cron is there (it is on local Supabase and hosted projects).
select ok(
  not exists (select 1 from pg_available_extensions where name = 'pg_cron')
  or exists (
    select 1 from cron.job
    where jobname = 'purge-expired-rows' and schedule = '15 3 * * *'
      and command = 'call private.purge_expired_rows()' and active),
  'the purge runs daily at 03:15 UTC');

select * from finish();
rollback;
