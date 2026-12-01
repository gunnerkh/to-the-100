-- Buddy sharing: a buddy sees only the items the owner switched on and consented to share,
-- only through shared_status, and nobody else sees anything.
-- A = owner (1111...), B = buddy (2222...), C = stranger (3333...).
begin;
create extension if not exists pgtap with schema extensions;
select plan(22);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@example.test'),
  ('22222222-2222-2222-2222-222222222222', 'b@example.test'),
  ('33333333-3333-3333-3333-333333333333', 'c@example.test');

-- A health-data grant that counts (architecture 13.4): a market setting and a 1.0 grant with its language, which
-- passes whether the local floors are 0 (seed.sql) or 1. sync_push, sync_pull and buddy_shared_status need it.
insert into public.user_settings (user_id, consent_market)
  select u.id, 'eu' from auth.users u where u.id in ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', '33333333-3333-3333-3333-333333333333');
insert into public.consents (user_id, purpose, consent_version, language, granted, decided_at)
  select u.id, 'health_processing', '1.0-eu', 'en', true, now() - interval '1 day'
  from auth.users u where u.id in ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', '33333333-3333-3333-3333-333333333333');

-- A's data for today.
insert into public.score_snapshots (user_id, day, score, measured_count, config_version)
  values ('11111111-1111-1111-1111-111111111111', current_date, 72, 8, 'v1');
insert into public.health_daily (user_id, day, steps)
  values ('11111111-1111-1111-1111-111111111111', current_date, 8000);
insert into public.checkins (user_id, day, mood)
  values ('11111111-1111-1111-1111-111111111111', current_date, 2);
insert into public.focus (user_id, week_start, pillar, action, progress_days)
  values ('11111111-1111-1111-1111-111111111111', current_date, 'activity', 'walk_after_lunch', 3);

-- A shares score (switch on, consent granted), not steps (consent granted, switch off),
-- and check-ins (switch on, but no consent). Focus is neither.
insert into public.consents (user_id, purpose, item, consent_version, granted, decided_at) values
  ('11111111-1111-1111-1111-111111111111', 'buddy_sharing', 'score', 'v1', true, now() - interval '1 hour'),
  ('11111111-1111-1111-1111-111111111111', 'buddy_sharing', 'steps', 'v1', true, now() - interval '1 hour');
insert into public.buddies (user_id, buddy_user_id, share_score, share_steps, share_checkin)
  values ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', true, false, true);

-- As B (the buddy).
select set_config('request.jwt.claims',
  '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
set local role authenticated;

select results_eq(
  $$ select score, steps, checkin_done, focus_progress_days from public.shared_status
     where owner_id = '11111111-1111-1111-1111-111111111111' and day = current_date $$,
  $$ values (72::smallint, null::integer, null::boolean, null::smallint) $$,
  'buddy sees the shared score and nothing that is switched off or not consented');
select is((select count(*)::int from public.shared_status), 7, 'buddy gets the last 7 days for one owner');
select is((select count(*)::int from public.shared_status where score is not null), 1,
  'days without data stay empty');
select is_empty($$ select 1 from public.score_snapshots $$, 'buddy cannot read the owner''s score table');
select is_empty($$ select 1 from public.health_daily $$, 'buddy cannot read the owner''s daily totals');
select is_empty($$ select 1 from public.checkins $$, 'buddy cannot read the owner''s check-ins (mood stays private)');
select is((select count(*)::int from public.buddies), 1, 'buddy can see the link itself');
select is_empty($$ update public.buddies set share_steps = true returning id $$,
  'buddy cannot turn on sharing for the owner');
select throws_ok($$ insert into public.buddies (user_id, buddy_user_id, share_score)
  values ('33333333-3333-3333-3333-333333333333', '22222222-2222-2222-2222-222222222222', true) $$,
  '42501', null, 'users cannot create buddy links directly');

-- As C (not a buddy).
select set_config('request.jwt.claims',
  '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}', true);
select is_empty($$ select 1 from public.shared_status $$, 'a stranger sees nothing in shared_status');
select is_empty($$ select 1 from public.buddies $$, 'a stranger cannot see the buddy link');
select is_empty($$ select 1 from public.buddy_shared_status() $$, 'calling the gate function directly gives nothing either');

-- As A (the owner).
select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
select is_empty($$ select 1 from public.shared_status $$, 'the owner is nobody''s buddy, so sees nothing');
select throws_ok($$ update public.buddies set buddy_user_id = '33333333-3333-3333-3333-333333333333' $$,
  '42501', null, 'the owner cannot redirect a link to someone else');
select lives_ok($$ update public.buddies set share_steps = true $$, 'the owner can switch steps on');

select set_config('request.jwt.claims',
  '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
select is((select steps from public.shared_status where day = current_date), 8000,
  'buddy now sees steps');

-- Owner withdraws the score consent: the score disappears even though the switch is still on.
select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
insert into public.consents (purpose, item, consent_version, granted, decided_at)
  values ('buddy_sharing', 'score', 'v1', false, now());
select set_config('request.jwt.claims',
  '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
select is((select score from public.shared_status where day = current_date), null::smallint,
  'withdrawn consent hides the score at once');
select is((select steps from public.shared_status where day = current_date), 8000,
  'other shared items stay visible');

-- Soft-deleted owner rows are not shown.
reset role;
update public.health_daily set deleted = true where user_id = '11111111-1111-1111-1111-111111111111';
set local role authenticated;
select is((select steps from public.shared_status where day = current_date), null::integer,
  'soft-deleted daily totals are not shared');

-- Owner ends the link: nothing is shared any more.
select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
update public.buddies set status = 'ended';
select set_config('request.jwt.claims',
  '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
select is_empty($$ select 1 from public.shared_status $$, 'an ended link shares nothing');

-- Anonymous callers cannot reach the view or the function.
reset role;
set local role anon;
select throws_ok($$ select * from public.shared_status $$, '42501', null, 'anon cannot read shared_status');
select throws_ok($$ select * from public.buddy_shared_status() $$, '42501', null,
  'anon cannot call the gate function');

select * from finish();
rollback;
