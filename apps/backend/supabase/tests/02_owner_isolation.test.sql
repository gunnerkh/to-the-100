-- Row-level security: a signed-in user only ever reads and writes their own rows.
-- User A = 1111..., user B = 2222.... Setup runs as postgres (bypasses RLS); every check runs as
-- the authenticated role with B's JWT claims, exactly like a request through the Data API.
begin;
create extension if not exists pgtap with schema extensions;
select plan(34);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@example.test'),
  ('22222222-2222-2222-2222-222222222222', 'b@example.test');

create temporary table u (id uuid) on commit drop;
insert into u values
  ('11111111-1111-1111-1111-111111111111'),
  ('22222222-2222-2222-2222-222222222222');
grant select on u to authenticated;

insert into public.profile (user_id, birth_year, language) select id, 1965, 'en' from u;
insert into public.consents (user_id, purpose, consent_version, granted, decided_at)
  select id, 'health_processing', 'v1', true, now() from u;
insert into public.checkins (user_id, day, mood) select id, '2026-11-27', 4 from u;
insert into public.food_days (user_id, day, good_groups, source)
  select id, '2026-11-27', '{vegetables}', 'tap' from u;
insert into public.activities (user_id, day, activity_type, met, minutes, source)
  select id, '2026-11-27', 'walking', 3.5, 30, 'tap' from u;
insert into public.health_daily (user_id, day, steps) select id, '2026-11-27', 6000 from u;
insert into public.extras (user_id, day, extra_type) select id, '2026-11-27', 'sauna' from u;
insert into public.health_numbers (user_id, number_type, value, unit, measured_on, in_target_range, source)
  select id, 'hba1c', 5.4, 'percent', '2026-10-01', 'yes', 'manual' from u;
insert into public.weekly_answers (user_id, week_start, social_days)
  select id, '2026-11-23', 3 from u;
insert into public.periodic_answers (user_id, answer_type, answered_on, value)
  select id, 'who5', '2026-11-01', 60 from u;
insert into public.tobacco (user_id, status) select id, 'never' from u;
insert into public.focus (user_id, week_start, pillar, action)
  select id, '2026-11-23', 'activity', 'walk_after_lunch' from u;
insert into public.score_snapshots (user_id, day, score, measured_count, config_version)
  select id, '2026-11-27', 64, 7, 'v1' from u;
insert into public.events (user_id, name, occurred_at) select id, 'sync_change_parked', now() from u;

-- Act as B.
select set_config('request.jwt.claims',
  '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
set local role authenticated;

-- Reads: B sees exactly one row per table, and it is B's own.
select results_eq('select user_id from public.profile', $$ values (auth.uid()) $$, 'profile: own row only');
select results_eq('select user_id from public.consents', $$ values (auth.uid()) $$, 'consents: own row only');
select results_eq('select user_id from public.checkins', $$ values (auth.uid()) $$, 'checkins: own row only');
select results_eq('select user_id from public.food_days', $$ values (auth.uid()) $$, 'food_days: own row only');
select results_eq('select user_id from public.activities', $$ values (auth.uid()) $$, 'activities: own row only');
select results_eq('select user_id from public.health_daily', $$ values (auth.uid()) $$, 'health_daily: own row only');
select results_eq('select user_id from public.extras', $$ values (auth.uid()) $$, 'extras: own row only');
select results_eq('select user_id from public.health_numbers', $$ values (auth.uid()) $$, 'health_numbers: own row only');
select results_eq('select user_id from public.weekly_answers', $$ values (auth.uid()) $$, 'weekly_answers: own row only');
select results_eq('select user_id from public.periodic_answers', $$ values (auth.uid()) $$, 'periodic_answers: own row only');
select results_eq('select user_id from public.tobacco', $$ values (auth.uid()) $$, 'tobacco: own row only');
select results_eq('select user_id from public.focus', $$ values (auth.uid()) $$, 'focus: own row only');
select results_eq('select user_id from public.score_snapshots', $$ values (auth.uid()) $$, 'score_snapshots: own row only');
select results_eq('select user_id from public.events', $$ values (auth.uid()) $$, 'events: own row only');

-- Writes to A's rows match nothing.
select is_empty($$ update public.profile set birth_year = 1950
  where user_id = '11111111-1111-1111-1111-111111111111' returning id $$, 'cannot update another user''s profile');
select is_empty($$ update public.checkins set mood = 1
  where user_id = '11111111-1111-1111-1111-111111111111' returning id $$, 'cannot update another user''s check-in');
select is_empty($$ update public.health_numbers set in_target_range = 'no'
  where user_id = '11111111-1111-1111-1111-111111111111' returning id $$, 'cannot update another user''s health number');
select is_empty($$ update public.score_snapshots set score = 100
  where user_id = '11111111-1111-1111-1111-111111111111' returning id $$, 'cannot update another user''s score');
select is_empty($$ delete from public.food_days
  where user_id = '11111111-1111-1111-1111-111111111111' returning id $$, 'cannot delete another user''s food day');
select is_empty($$ delete from public.health_daily
  where user_id = '11111111-1111-1111-1111-111111111111' returning id $$, 'cannot delete another user''s daily totals');

-- Inserting as someone else, or moving an own row to someone else, is refused.
select throws_ok($$ insert into public.checkins (user_id, day)
  values ('11111111-1111-1111-1111-111111111111', '2026-11-28') $$,
  '42501', null, 'cannot insert a row for another user');
select throws_ok($$ update public.weekly_answers set user_id = '11111111-1111-1111-1111-111111111111' $$,
  '42501', null, 'cannot hand an own row over to another user');

-- Own writes work, and user_id defaults to the caller.
select lives_ok($$ insert into public.checkins (day, mood) values ('2026-11-28', 3) $$, 'can insert own check-in');
select lives_ok($$ update public.checkins set mood = 5 where day = '2026-11-28' $$, 'can update own check-in');

-- updated_at is set by the server, whatever the client sends.
select results_eq(
  $$ with ins as (
       insert into public.extras (day, extra_type, updated_at)
       values ('2026-11-28', 'cold_swim', '2000-01-01') returning updated_at)
     select updated_at from ins $$,
  $$ select now() $$,
  'insert ignores a client updated_at');
select results_eq(
  $$ with upd as (
       update public.extras set updated_at = '2000-01-01'
       where extra_type = 'cold_swim' returning updated_at)
     select updated_at from upd $$,
  $$ select now() $$,
  'update ignores a client updated_at');

-- Consents are append-only.
select throws_ok($$ update public.consents set granted = false $$, '42501', null, 'consents cannot be edited');
select throws_ok($$ delete from public.consents $$, '42501', null, 'consents cannot be deleted');
select lives_ok($$ insert into public.consents (purpose, consent_version, granted, decided_at)
  values ('marketing', 'v1', false, now()) $$, 'a new consent decision is a new row');

-- Events need the product_improvement consent, and stop again when it is withdrawn.
select throws_ok($$ insert into public.events (name, occurred_at) values ('checkin_completed', now()) $$,
  '42501', null, 'no events without product_improvement consent');
insert into public.consents (purpose, consent_version, granted, decided_at)
  values ('product_improvement', 'v1', true, now() - interval '1 minute');
select lives_ok($$ insert into public.events (name, occurred_at) values ('checkin_completed', now()) $$,
  'events accepted after consent');
-- Even with consent, a name that is not a lower-case code is rejected by the check constraint.
select throws_ok($$ insert into public.events (name, occurred_at) values ('Drinks Logged!', now()) $$,
  '23514', null, 'event names must be lower-case codes');
insert into public.consents (purpose, consent_version, granted, decided_at)
  values ('product_improvement', 'v1', false, now());
select throws_ok($$ insert into public.events (name, occurred_at) values ('checkin_completed', now()) $$,
  '42501', null, 'events refused again after withdrawal');

-- Anonymous callers get nothing at all.
reset role;
set local role anon;
select throws_ok($$ select * from public.checkins $$, '42501', null, 'anon cannot read synced tables');

select * from finish();
rollback;
