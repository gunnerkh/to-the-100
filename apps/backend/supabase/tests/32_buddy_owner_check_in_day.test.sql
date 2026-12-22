-- RF-104 (migration 20270101100000): the buddy's 7 days end on the owner's check-in day, not the server's UTC date.
-- "Today" below is the server's date (current_date). B = 2222... is the buddy of every owner:
--   A = 1111... in Tokyo (UTC+9), checked in at 05:00 local on the next day while UTC is still today, so the phone
--       wrote check-in day current_date + 1. Fails on 20261228100000: that day was not in B's view at all.
--   C = 3333... in Los Angeles (UTC-8), latest rows today: the window stays on the server's date (no regression).
--   D = 4444... shares the score only; an unshared check-in on current_date + 1 must not move the window. Steps are
--       switched on and consented, with a row on current_date + 1: Part 2, so not returned and no move either.
--   E = 5555... a check-in on current_date + 2 (wrong phone clock) and a deleted one on current_date + 1: no move.
--   F = 6666... shares focus; a Smoke-free focus day on current_date + 1 (never shown, RF-82) must not move it.
begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@example.test'),
  ('22222222-2222-2222-2222-222222222222', 'b@example.test'),
  ('33333333-3333-3333-3333-333333333333', 'c@example.test'),
  ('44444444-4444-4444-4444-444444444444', 'd@example.test'),
  ('55555555-5555-5555-5555-555555555555', 'e@example.test'),
  ('66666666-6666-6666-6666-666666666666', 'f@example.test');

-- A health-data grant that counts (architecture 13.4), as in 03.
insert into public.user_settings (user_id, consent_market)
  select u.id, 'eu' from auth.users u;
insert into public.consents (user_id, purpose, consent_version, language, granted, decided_at)
  select u.id, 'health_processing', '1.0-eu', 'en', true, now() - interval '1 day' from auth.users u;

-- Both directions of every link. The owner's row is e0..., B's own row (what B gets back as link_id) is b0...
insert into public.buddies (id, user_id, buddy_user_id, share_score, share_steps, share_checkin, share_focus)
  select ('e0000000-0000-4000-8000-00000000000' || o.n)::uuid, (repeat(o.n, 32))::uuid,
    '22222222-2222-2222-2222-222222222222', o.score, o.steps, o.checkin, o.focus
  from (values ('1', true, false, true, false), ('3', true, false, true, false), ('4', true, true, false, false),
               ('5', true, false, true, false), ('6', false, false, false, true)) as o (n, score, steps, checkin, focus);
insert into public.buddies (id, user_id, buddy_user_id)
  select replace(b.id::text, 'e0000000', 'b0000000')::uuid, b.buddy_user_id, b.user_id from public.buddies b;
-- Every item is consented for every link (also D's check-in, whose switch is off).
insert into public.consents (user_id, purpose, item, buddy_link_id, consent_version, granted, decided_at)
  select b.user_id, 'buddy_sharing', i.item, b.id, '1.0-en', true, now() - interval '1 hour'
  from public.buddies b cross join (values ('score'), ('steps'), ('checkin'), ('focus')) as i (item)
  where b.id::text like 'e0000000%';

-- A (Tokyo): yesterday's check-in day was today's server date; the new check-in day is current_date + 1, Done tapped.
insert into public.score_snapshots (user_id, day, score, measured_count, config_version) values
  ('11111111-1111-1111-1111-111111111111', current_date, 61, 8, 'v1'),
  ('11111111-1111-1111-1111-111111111111', current_date + 1, 64, 8, 'v1');
insert into public.checkins (user_id, day, mood, done_at) values
  ('11111111-1111-1111-1111-111111111111', current_date + 1, 4, now());
-- C (Los Angeles): latest check-in day is the server's date; the only scores are on the oldest shown day and before it.
insert into public.score_snapshots (user_id, day, score, measured_count, config_version) values
  ('33333333-3333-3333-3333-333333333333', current_date - 7, 54, 8, 'v1'),
  ('33333333-3333-3333-3333-333333333333', current_date - 6, 55, 8, 'v1');
insert into public.checkins (user_id, day, mood, done_at) values
  ('33333333-3333-3333-3333-333333333333', current_date, 3, now());
-- D: a score today; a check-in and steps on current_date + 1 that B is not shown.
insert into public.score_snapshots (user_id, day, score, measured_count, config_version) values
  ('44444444-4444-4444-4444-444444444444', current_date, 40, 8, 'v1');
insert into public.health_daily (user_id, day, steps) values
  ('44444444-4444-4444-4444-444444444444', current_date + 1, 6000);
insert into public.checkins (user_id, day, mood, done_at) values
  ('44444444-4444-4444-4444-444444444444', current_date + 1, 4, now());
-- E: a score today, a check-in two days ahead (no zone is), and a deleted one on current_date + 1.
insert into public.score_snapshots (user_id, day, score, measured_count, config_version) values
  ('55555555-5555-5555-5555-555555555555', current_date, 50, 8, 'v1');
insert into public.checkins (user_id, day, mood, done_at, deleted) values
  ('55555555-5555-5555-5555-555555555555', current_date + 2, 4, now(), false),
  ('55555555-5555-5555-5555-555555555555', current_date + 1, null, null, true);
-- F: a Smoke-free focus marked on current_date + 1. Nothing to show, so no row (test 30 checks the window itself).
insert into public.focus (user_id, week_start, pillar, action) values
  ('66666666-6666-6666-6666-666666666666', current_date, 'smokeFree', 'smokeFree.delayFirst');
insert into public.focus_days (user_id, week_start, day, action, source, marked_on) values
  ('66666666-6666-6666-6666-666666666666', current_date, current_date + 1, 'smokeFree.delayFirst', 'tap', current_date + 1);

select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
set local role authenticated;

select results_eq(
  $$ select link_id::text, last_day, score::int, checkin_done from public.shared_status order by link_id $$,
  $$ values
       ('b0000000-0000-4000-8000-000000000001', current_date + 1, 64, true),
       ('b0000000-0000-4000-8000-000000000003', current_date, 55, true),
       ('b0000000-0000-4000-8000-000000000004', current_date, 40, null),
       ('b0000000-0000-4000-8000-000000000005', current_date, 50, null) $$,
  'one row per link with something to show, each with B''s own link id and the owner''s last day');
select is((select last_day from public.shared_status where link_id = 'b0000000-0000-4000-8000-000000000001'),
  current_date + 1, 'Tokyo owner: the 7 days end on the owner''s new check-in day, with its score and check-in');
select is((select score::int from public.shared_status where link_id = 'b0000000-0000-4000-8000-000000000003'),
  55, 'Los Angeles owner: the window stays on the server''s date and its oldest day still counts');
select is((select last_day from public.shared_status where link_id = 'b0000000-0000-4000-8000-000000000004'),
  current_date, 'an unshared check-in, or steps (Part 2), on current_date + 1 does not move the window');
select is((select last_day from public.shared_status where link_id = 'b0000000-0000-4000-8000-000000000005'),
  current_date, 'a row two days ahead (wrong clock) or a deleted row on current_date + 1 does not move the window');
select is_empty($$ select 1 from public.shared_status where link_id = 'b0000000-0000-4000-8000-000000000006' $$,
  'a Smoke-free focus gives no row (RF-82)');

-- When the new day starts, the window's oldest day moves too.
reset role;
insert into public.checkins (user_id, day, mood) values ('33333333-3333-3333-3333-333333333333', current_date + 1, 3);
set local role authenticated;
select is_empty($$ select 1 from public.shared_status where link_id = 'b0000000-0000-4000-8000-000000000003' $$,
  'still 7 days: with the new day open and nothing on it, a score from current_date - 6 is outside');

select * from finish();
rollback;
