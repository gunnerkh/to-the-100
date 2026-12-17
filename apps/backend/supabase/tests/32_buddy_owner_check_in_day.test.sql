-- RF-104 (migration 20270101100000): the buddy's 7 days end on the owner's check-in day, not the server's UTC date.
-- "Today" below is the server's date (current_date). B = 2222... is the buddy of every owner:
--   A = 1111... in Tokyo (UTC+9), checked in at 05:00 local on the next day while UTC is still today, so the phone
--       wrote check-in day current_date + 1. Fails on 20261228100000: that day was not in B's view at all.
--   C = 3333... in Los Angeles (UTC-8), latest rows today: the window stays on the server's date (no regression).
--   D = 4444... shares steps only; an unshared check-in on current_date + 1 must not move the window.
--   E = 5555... a check-in on current_date + 2 (wrong phone clock) and a deleted one on current_date + 1: no move.
--   F = 6666... shares focus; a Smoke-free focus day on current_date + 1 (never shown, RF-82) must not move it.
begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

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

-- A, C and E share score and check-ins; D shares steps only (check-in consent granted, switch off).
insert into public.consents (user_id, purpose, item, consent_version, granted, decided_at)
  select o.id::uuid, 'buddy_sharing', i.item, 'v1', true, now() - interval '1 hour'
  from (values ('11111111-1111-1111-1111-111111111111'), ('33333333-3333-3333-3333-333333333333'),
               ('55555555-5555-5555-5555-555555555555')) as o (id)
  cross join (values ('score'), ('checkin')) as i (item);
insert into public.consents (user_id, purpose, item, consent_version, granted, decided_at) values
  ('44444444-4444-4444-4444-444444444444', 'buddy_sharing', 'steps', 'v1', true, now() - interval '1 hour'),
  ('44444444-4444-4444-4444-444444444444', 'buddy_sharing', 'checkin', 'v1', true, now() - interval '1 hour'),
  ('66666666-6666-6666-6666-666666666666', 'buddy_sharing', 'focus', 'v1', true, now() - interval '1 hour');
insert into public.buddies (user_id, buddy_user_id, share_score, share_steps, share_checkin) values
  ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', true, false, true),
  ('33333333-3333-3333-3333-333333333333', '22222222-2222-2222-2222-222222222222', true, false, true),
  ('44444444-4444-4444-4444-444444444444', '22222222-2222-2222-2222-222222222222', false, true, false),
  ('55555555-5555-5555-5555-555555555555', '22222222-2222-2222-2222-222222222222', true, false, true);
insert into public.buddies (user_id, buddy_user_id, share_focus) values
  ('66666666-6666-6666-6666-666666666666', '22222222-2222-2222-2222-222222222222', true);

-- A (Tokyo): yesterday's check-in day was today's server date; the new check-in day is current_date + 1, Done tapped.
insert into public.score_snapshots (user_id, day, score, measured_count, config_version) values
  ('11111111-1111-1111-1111-111111111111', current_date, 61, 8, 'v1'),
  ('11111111-1111-1111-1111-111111111111', current_date + 1, 64, 8, 'v1');
insert into public.checkins (user_id, day, mood, done_at) values
  ('11111111-1111-1111-1111-111111111111', current_date + 1, 4, now());
-- C (Los Angeles): latest check-in day is the server's date, oldest shown day has a score.
insert into public.score_snapshots (user_id, day, score, measured_count, config_version) values
  ('33333333-3333-3333-3333-333333333333', current_date - 6, 55, 8, 'v1'),
  ('33333333-3333-3333-3333-333333333333', current_date, 58, 8, 'v1');
insert into public.checkins (user_id, day, mood, done_at) values
  ('33333333-3333-3333-3333-333333333333', current_date, 3, now());
-- D: steps today; a check-in on current_date + 1 that B is not shown.
insert into public.health_daily (user_id, day, steps) values
  ('44444444-4444-4444-4444-444444444444', current_date, 6000);
insert into public.checkins (user_id, day, mood, done_at) values
  ('44444444-4444-4444-4444-444444444444', current_date + 1, 4, now());
-- E: a check-in two days ahead (no zone is), and a deleted one on current_date + 1.
insert into public.checkins (user_id, day, mood, done_at, deleted) values
  ('55555555-5555-5555-5555-555555555555', current_date + 2, 4, now(), false),
  ('55555555-5555-5555-5555-555555555555', current_date + 1, null, null, true);
-- F: a Smoke-free focus marked on current_date + 1.
insert into public.focus (user_id, week_start, pillar, action) values
  ('66666666-6666-6666-6666-666666666666', current_date, 'smokeFree', 'smokeFree.delayFirst');
insert into public.focus_days (user_id, week_start, day, action, source, marked_on) values
  ('66666666-6666-6666-6666-666666666666', current_date, current_date + 1, 'smokeFree.delayFirst', 'tap', current_date + 1);

select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
set local role authenticated;

select is((select max(day) from public.shared_status where owner_id = '11111111-1111-1111-1111-111111111111'),
  current_date + 1, 'Tokyo owner: B''s 7 days end on the owner''s new check-in day (current_date + 1)');
select is((select checkin_done from public.shared_status
           where owner_id = '11111111-1111-1111-1111-111111111111' and day = current_date + 1),
  true, 'Tokyo owner: B sees the check-in done on the new day');
select is((select score::int from public.shared_status
           where owner_id = '11111111-1111-1111-1111-111111111111' and day = current_date + 1),
  64, 'Tokyo owner: B sees the new day''s score');
select is((select min(day) from public.shared_status where owner_id = '11111111-1111-1111-1111-111111111111'),
  current_date - 5, 'Tokyo owner: still 7 days, from current_date - 5');
select is((select max(day) from public.shared_status where owner_id = '33333333-3333-3333-3333-333333333333'),
  current_date, 'Los Angeles owner with today''s rows: the window still ends on the server''s date');
select is((select score::int from public.shared_status
           where owner_id = '33333333-3333-3333-3333-333333333333' and day = current_date - 6),
  55, 'Los Angeles owner: the oldest of the 7 days is still shown');
select is((select max(day) from public.shared_status where owner_id = '44444444-4444-4444-4444-444444444444'),
  current_date, 'an unshared item on current_date + 1 does not move the window');
select is((select max(day) from public.shared_status where owner_id = '55555555-5555-5555-5555-555555555555'),
  current_date, 'a row two days ahead (wrong clock) or a deleted row on current_date + 1 does not move the window');
select is((select count(*)::int from public.shared_status), 35, 'every owner still has exactly 7 rows');
select is((select count(distinct day)::int from public.shared_status
           where owner_id = '11111111-1111-1111-1111-111111111111'), 7, 'Tokyo owner: 7 distinct days');

select is((select max(day) from public.shared_status where owner_id = '66666666-6666-6666-6666-666666666666'),
  current_date, 'a Smoke-free focus day on current_date + 1 does not move the window (RF-82)');

select * from finish();
rollback;
