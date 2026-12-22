-- Buddy sharing: a buddy sees only the items the owner switched on and consented to share,
-- only through shared_status, and nobody else sees anything.
-- Users never write the link: buddies is not synced (F10), so the switches change through server functions only.
-- A = owner (1111...), B = buddy (2222...), C = stranger (3333...).
begin;
create extension if not exists pgtap with schema extensions;
select plan(18);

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
insert into public.score_snapshots (user_id, day, score, measured_count, config_version)
  values ('11111111-1111-1111-1111-111111111111', current_date - 1, 70, 8, 'v1');
insert into public.health_daily (user_id, day, steps)
  values ('11111111-1111-1111-1111-111111111111', current_date, 8000);
insert into public.checkins (user_id, day, mood, done_at)
  values ('11111111-1111-1111-1111-111111111111', current_date, 2, now());
insert into public.focus (user_id, week_start, pillar, action)
  values ('11111111-1111-1111-1111-111111111111', current_date, 'activity', 'walk_after_lunch');
insert into public.focus_days (user_id, week_start, day, action, source, marked_on)
  values ('11111111-1111-1111-1111-111111111111', current_date, current_date, 'walk_after_lunch', 'tap', current_date);

-- A shares score (switch on, consent granted), not focus (consent granted, switch off), and check-ins only by switch
-- (no consent). B's own row, with every switch off, is what B gets back as link_id.
insert into public.consents (user_id, purpose, item, buddy_link_id, consent_version, granted, decided_at) values
  ('11111111-1111-1111-1111-111111111111', 'buddy_sharing', 'score', 'd0000000-0000-0000-0000-000000000001', '1.0-en', true, now() - interval '1 hour'),
  ('11111111-1111-1111-1111-111111111111', 'buddy_sharing', 'focus', 'd0000000-0000-0000-0000-000000000001', '1.0-en', true, now() - interval '1 hour');
insert into public.buddies (id, user_id, buddy_user_id, share_score, share_checkin) values
  ('d0000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', true, true),
  ('d0000000-0000-0000-0000-000000000002', '22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', false, false);

-- As B (the buddy).
select set_config('request.jwt.claims',
  '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
set local role authenticated;

select results_eq(
  $$ select link_id, last_day, score, checkin_done, focus_progress_days from public.shared_status $$,
  $$ values ('d0000000-0000-0000-0000-000000000002'::uuid, current_date, 72::smallint, null::boolean, null::smallint) $$,
  'buddy gets one row: their own link id, the last day, the newest score, and nothing that is off or not consented');
select is_empty($$ select 1 from public.score_snapshots $$, 'buddy cannot read the owner''s score table');
select is_empty($$ select 1 from public.health_daily $$, 'buddy cannot read the owner''s daily totals');
select is_empty($$ select 1 from public.checkins $$, 'buddy cannot read the owner''s check-ins (mood stays private)');
select results_eq($$ select id from public.buddies $$, $$ values ('d0000000-0000-0000-0000-000000000002'::uuid) $$,
  'buddy reads only their own row, never the owner''s switches (G3)');
select throws_ok($$ update public.buddies set share_steps = true $$, '42501', null,
  'buddy cannot write a link directly (RF-15)');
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
select is_empty($$ select 1 from public.shared_status $$, 'B shares nothing with the owner, so the owner sees nothing');

-- Focus switched on (by the server): the buddy sees it. The owner then withdraws the score consent: the score
-- disappears even though the switch is still on.
reset role;
select throws_ok($$ update public.buddies set buddy_user_id = '33333333-3333-3333-3333-333333333333'
                    where id = 'd0000000-0000-0000-0000-000000000001' $$,
  '42501', null, 'a link cannot be redirected to someone else, on any path');
update public.buddies set share_focus = true where id = 'd0000000-0000-0000-0000-000000000001';
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
select results_eq($$ select score::int, focus_progress_days::int from public.shared_status $$, $$ values (72, 1) $$,
  'buddy now sees focus progress too');
select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
select is(jsonb_array_length(public.sync_push('consents', jsonb_build_array(jsonb_build_object(
  'op', 'insert', 'record', jsonb_build_object(
    'id', 'e0000000-0000-0000-0000-000000000001', 'purpose', 'buddy_sharing', 'item', 'score',
    'buddy_link_id', 'd0000000-0000-0000-0000-000000000001',
    'consent_version', '1.0-en', 'granted', false, 'decided_at', now())))) -> 'accepted'), 1,
  'the owner''s "no" for the score is stored');
select set_config('request.jwt.claims',
  '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
select results_eq($$ select score::int, focus_progress_days::int from public.shared_status $$, $$ values (null::int, 1) $$,
  'withdrawn consent hides the score at once; the other shared item stays');

-- Soft-deleted owner rows are not shown, and a link with nothing to show gives no row.
reset role;
update public.focus_days set deleted = true where user_id = '11111111-1111-1111-1111-111111111111';
set local role authenticated;
select is_empty($$ select 1 from public.shared_status $$, 'soft-deleted rows are not shared; nothing to show gives no row');

-- Anonymous callers cannot reach the view or the function.
reset role;
set local role anon;
select throws_ok($$ select * from public.shared_status $$, '42501', null, 'anon cannot read shared_status');
select throws_ok($$ select * from public.buddy_shared_status() $$, '42501', null,
  'anon cannot call the gate function');

select * from finish();
rollback;
