-- Row-level security: a signed-in user only ever reads and writes their own rows.
-- User A = 1111..., user B = 2222.... Setup runs as postgres (bypasses RLS); every check runs as
-- the authenticated role with B's JWT claims, exactly like a request through the Data API.
-- RF-15: the Data API only reads. Every write goes through public.sync_push, so the write cases call it.
begin;
create extension if not exists pgtap with schema extensions;
select plan(50);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@example.test'),
  ('22222222-2222-2222-2222-222222222222', 'b@example.test');

create temporary table u (id uuid) on commit drop;
insert into u values
  ('11111111-1111-1111-1111-111111111111'),
  ('22222222-2222-2222-2222-222222222222');
grant select on u to authenticated;

insert into public.profile (user_id, birth_year, language) select id, 1965, 'en' from u;
-- A health-data grant that counts (13.4), as in 05: sync_push refuses health tables without it.
insert into public.user_settings (user_id, consent_market) select id, 'eu' from u;
insert into public.consents (user_id, purpose, consent_version, language, granted, decided_at)
  select id, 'health_processing', '1.0-eu', 'en', true, now() - interval '1 day' from u;
insert into public.checkins (user_id, day, mood) select id, '2026-11-27', 4 from u;
insert into public.food_days (user_id, day, good_groups, source)
  select id, '2026-11-27', '{vegetables}', 'tap' from u;
insert into public.activities (user_id, day, activity_type, met, minutes, source)
  select id, '2026-11-27', 'walk', 3.5, 30, 'tap' from u;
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
-- RF-68: the three tables added after round 1.
insert into public.focus_days (user_id, week_start, day, action, source, marked_on)
  select id, '2026-11-23', '2026-11-27', 'walk_after_lunch', 'tap', '2026-11-27' from u;
insert into public.health_number_settings (user_id, blood_sugar_left_out, glucose_unit)
  select id, false, 'mmol/L' from u;
-- RF-210.
insert into public.setup_answers (user_id, question, answer) select id, 'main_focus', 'sleep' from u;
insert into public.review_days (user_id, from_day, day) select id, '2026-11-20', 'mon' from u;
insert into public.people_time (user_id, day, kind) select id, '2026-11-27', 'family' from u;

-- A's check-in id, for the push that tries to change it; push results, so each push runs once.
create temporary table a_rows on commit drop as
  select id from public.checkins where user_id = '11111111-1111-1111-1111-111111111111';
create temporary table a_settings on commit drop as
  select id from public.user_settings where user_id = '11111111-1111-1111-1111-111111111111';
create temporary table pushes (name text primary key, result jsonb) on commit drop;
grant select on a_rows to authenticated;
grant select on a_settings to authenticated;
grant select, insert on pushes to authenticated;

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
select results_eq('select user_id from public.user_settings', $$ values (auth.uid()) $$, 'user_settings: own row only');
select results_eq('select user_id from public.focus_days', $$ values (auth.uid()) $$, 'focus_days: own row only');
select results_eq('select user_id from public.health_number_settings', $$ values (auth.uid()) $$,
  'health_number_settings: own row only');
select results_eq('select user_id from public.setup_answers', $$ values (auth.uid()) $$, 'setup_answers: own row only');
select results_eq('select user_id from public.review_days', $$ values (auth.uid()) $$, 'review_days: own row only');
select results_eq('select user_id from public.people_time', $$ values (auth.uid()) $$, 'people_time: own row only');

-- Direct writes are refused outright (RF-15): `authenticated` has SELECT only, on A's rows and on B's own.
select throws_ok($$ update public.profile set birth_year = 1950
  where user_id = '11111111-1111-1111-1111-111111111111' $$, '42501', null, 'cannot update another user''s profile');
select throws_ok($$ update public.checkins set mood = 1
  where user_id = '11111111-1111-1111-1111-111111111111' $$, '42501', null, 'cannot update another user''s check-in');
select throws_ok($$ update public.health_numbers set in_target_range = 'no'
  where user_id = '11111111-1111-1111-1111-111111111111' $$, '42501', null, 'cannot update another user''s health number');
select throws_ok($$ update public.score_snapshots set score = 100
  where user_id = '11111111-1111-1111-1111-111111111111' $$, '42501', null, 'cannot update another user''s score');
select throws_ok($$ delete from public.food_days
  where user_id = '11111111-1111-1111-1111-111111111111' $$, '42501', null, 'cannot delete another user''s food day');
select throws_ok($$ delete from public.health_daily
  where user_id = '11111111-1111-1111-1111-111111111111' $$, '42501', null, 'cannot delete another user''s daily totals');
select throws_ok($$ insert into public.checkins (user_id, day)
  values ('11111111-1111-1111-1111-111111111111', '2026-11-28') $$,
  '42501', null, 'cannot insert a row for another user');
select throws_ok($$ update public.weekly_answers set user_id = '11111111-1111-1111-1111-111111111111' $$,
  '42501', null, 'cannot hand an own row over to another user');
select throws_ok($$ update public.user_settings set consent_market = 'eu'
  where user_id = '11111111-1111-1111-1111-111111111111' $$, '42501', null, 'cannot update another user''s settings');
select throws_ok($$ delete from public.focus_days
  where user_id = '11111111-1111-1111-1111-111111111111' $$, '42501', null, 'cannot delete another user''s focus day');
select throws_ok($$ update public.health_number_settings set blood_sugar_left_out = true,
  blood_sugar_left_out_on = '2026-11-27' where user_id = '11111111-1111-1111-1111-111111111111' $$,
  '42501', null, 'cannot update another user''s health number settings');
select throws_ok($$ update public.setup_answers set answer = 'stress'
  where user_id = '11111111-1111-1111-1111-111111111111' $$, '42501', null, 'cannot update another user''s setup answer');
select throws_ok($$ delete from public.review_days
  where user_id = '11111111-1111-1111-1111-111111111111' $$, '42501', null, 'cannot delete another user''s review day');
select throws_ok($$ update public.people_time set kind = 'call'
  where user_id = '11111111-1111-1111-1111-111111111111' $$, '42501', null, 'cannot update another user''s time with people');

-- Through sync_push: a change to A's row matches nothing, and a user_id in the record is ignored.
insert into pushes values ('foreign', public.sync_push('checkins', jsonb_build_array(jsonb_build_object(
  'op', 'update', 'record', jsonb_build_object('id', (select id from a_rows), 'mood', 1)))));
select is((select result -> 'dropped' from pushes where name = 'foreign'),
  jsonb_build_array((select id from a_rows)::text), 'sync_push cannot change another user''s check-in');
insert into pushes values ('own_insert', public.sync_push('checkins', $$[{"op": "insert", "record": {
  "id": "c2000000-0000-0000-0000-000000000001", "user_id": "11111111-1111-1111-1111-111111111111",
  "day": "2026-11-28", "mood": 3}}]$$));
select is(jsonb_array_length((select result -> 'accepted' from pushes where name = 'own_insert')), 1,
  'can insert own check-in through sync_push');
select results_eq($$ select user_id from public.checkins where id = 'c2000000-0000-0000-0000-000000000001' $$,
  $$ values (auth.uid()) $$, 'the pushed row belongs to the caller, whatever user_id the record carried');
insert into pushes values ('own_update', public.sync_push('checkins', $$[{"op": "update", "record": {
  "id": "c2000000-0000-0000-0000-000000000001", "mood": 5}}]$$));
select is((select result -> 'accepted' -> 0 ->> 'mood' from pushes where name = 'own_update'), '5',
  'can update own check-in through sync_push');
-- user_settings syncs without the health grant, so this push reaches the owner check itself.
insert into pushes values ('foreign_settings', public.sync_push('user_settings', jsonb_build_array(jsonb_build_object(
  'op', 'update', 'record', jsonb_build_object('id', (select id from a_settings), 'consent_market', 'eu')))));
select is((select result -> 'dropped' from pushes where name = 'foreign_settings'),
  jsonb_build_array((select id from a_settings)::text), 'sync_push cannot change another user''s settings');

-- Consents are append-only.
select throws_ok($$ update public.consents set granted = false $$, '42501', null, 'consents cannot be edited');
select throws_ok($$ delete from public.consents $$, '42501', null, 'consents cannot be deleted');
insert into pushes values ('consent_update', public.sync_push('consents', jsonb_build_array(jsonb_build_object(
  'op', 'update', 'record', jsonb_build_object(
    'id', (select id from public.consents where purpose = 'health_processing'), 'granted', false)))));
select is((select result -> 'rejected' -> 0 ->> 'reason' from pushes where name = 'consent_update'), 'forbidden',
  'consents cannot be edited through sync_push either');
insert into pushes values ('marketing', public.sync_push('consents', $$[{"op": "insert", "record": {
  "id": "c2000000-0000-0000-0000-000000000011", "purpose": "marketing", "consent_version": "v1",
  "granted": false, "decided_at": "2026-11-27T10:00:00Z"}}]$$));
select is(jsonb_array_length((select result -> 'accepted' from pushes where name = 'marketing')), 1,
  'a new consent decision is a new row');

-- Events need the product_improvement consent, and stop again when it is withdrawn.
insert into pushes values ('event_no_consent', public.sync_push('events', jsonb_build_array(jsonb_build_object(
  'op', 'insert', 'record', jsonb_build_object(
    'id', 'c2000000-0000-0000-0000-000000000021', 'name', 'sync_change_parked', 'occurred_at', now())))));
select is((select result -> 'rejected' -> 0 ->> 'reason' from pushes where name = 'event_no_consent'), 'forbidden',
  'no events without product_improvement consent');
insert into pushes values ('pi_grant', public.sync_push('consents', jsonb_build_array(jsonb_build_object(
  'op', 'insert', 'record', jsonb_build_object(
    'id', 'c2000000-0000-0000-0000-000000000012', 'purpose', 'product_improvement', 'consent_version', 'v1',
    'granted', true, 'decided_at', now() - interval '1 minute')))));
insert into pushes values ('event_with_consent', public.sync_push('events', jsonb_build_array(jsonb_build_object(
  'op', 'insert', 'record', jsonb_build_object(
    'id', 'c2000000-0000-0000-0000-000000000022', 'name', 'sync_change_parked', 'occurred_at', now())))));
select is(jsonb_array_length((select result -> 'accepted' from pushes where name = 'event_with_consent')), 1,
  'events accepted after consent');
-- Even with consent, a name that is not a lower-case code is rejected by the check constraint.
insert into pushes values ('event_bad_name', public.sync_push('events', jsonb_build_array(jsonb_build_object(
  'op', 'insert', 'record', jsonb_build_object(
    'id', 'c2000000-0000-0000-0000-000000000023', 'name', 'Drinks Logged!', 'occurred_at', now())))));
select is((select result -> 'rejected' -> 0 ->> 'reason' from pushes where name = 'event_bad_name'), 'invalid',
  'event names must be lower-case codes');
insert into pushes values ('pi_withdraw', public.sync_push('consents', jsonb_build_array(jsonb_build_object(
  'op', 'insert', 'record', jsonb_build_object(
    'id', 'c2000000-0000-0000-0000-000000000013', 'purpose', 'product_improvement', 'consent_version', 'v1',
    'granted', false, 'decided_at', now())))));
insert into pushes values ('event_after_withdrawal', public.sync_push('events', jsonb_build_array(jsonb_build_object(
  'op', 'insert', 'record', jsonb_build_object(
    'id', 'c2000000-0000-0000-0000-000000000024', 'name', 'sync_change_parked', 'occurred_at', now())))));
select is((select result -> 'rejected' -> 0 ->> 'reason' from pushes where name = 'event_after_withdrawal'),
  'forbidden', 'events refused again after withdrawal');

-- updated_at is set by the server trigger, whatever is sent. Checked as postgres: only sync_push writes, and it
-- drops a client updated_at before the trigger sees it.
reset role;
select results_eq(
  $$ with ins as (
       insert into public.extras (user_id, day, extra_type, updated_at)
       values ('22222222-2222-2222-2222-222222222222', '2026-11-28', 'cold_swim', '2000-01-01') returning updated_at)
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

-- Anonymous callers get nothing at all.
set local role anon;
select throws_ok($$ select * from public.checkins $$, '42501', null, 'anon cannot read synced tables');

select * from finish();
rollback;
