-- RF-17: a buddy sees "check-in done" only after the owner taps Done (checkins.done_at), never from a saved answer.
-- A = owner (1111...), B = buddy (2222...). Setup runs as postgres; the checks run as B through shared_status.
begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@example.test'),
  ('22222222-2222-2222-2222-222222222222', 'b@example.test');

-- A health-data grant that counts (architecture 13.4), as in 03.
insert into public.user_settings (user_id, consent_market)
  select u.id, 'eu' from auth.users u
  where u.id in ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222');
insert into public.consents (user_id, purpose, consent_version, language, granted, decided_at)
  select u.id, 'health_processing', '1.0-eu', 'en', true, now() - interval '1 day' from auth.users u
  where u.id in ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222');

-- A shares check-ins (switch on, consent granted).
insert into public.consents (user_id, purpose, item, consent_version, granted, decided_at)
  values ('11111111-1111-1111-1111-111111111111', 'buddy_sharing', 'checkin', 'v1', true, now() - interval '1 hour');
insert into public.buddies (user_id, buddy_user_id, share_checkin)
  values ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', true);

-- Today: answers saved, Done not tapped. Yesterday: Done. Two days ago: Done, then the check-in was deleted.
insert into public.checkins (user_id, day, mood, drinks, done_at, deleted) values
  ('11111111-1111-1111-1111-111111111111', current_date, 4, 1, null, false),
  ('11111111-1111-1111-1111-111111111111', current_date - 1, 3, 0, now() - interval '1 day', false),
  ('11111111-1111-1111-1111-111111111111', current_date - 2, null, null, null, true);

select set_config('request.jwt.claims',
  '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
set local role authenticated;

select is((select checkin_done from public.shared_status where day = current_date), false,
  'answers saved without Done: the buddy sees "not done" (RF-17)');
select is((select checkin_done from public.shared_status where day = current_date - 1), true,
  'after Done: the buddy sees "done"');
select is((select checkin_done from public.shared_status where day = current_date - 2), false,
  'a deleted check-in is not done');
select is((select checkin_done from public.shared_status where day = current_date - 3), false,
  'a day without a check-in is not done');

-- The owner taps Done today (as the phone does, through sync_push); the buddy then sees it.
reset role;
update public.checkins set done_at = now()
  where user_id = '11111111-1111-1111-1111-111111111111' and day = current_date;
set local role authenticated;
select is((select checkin_done from public.shared_status where day = current_date), true,
  'once Done is tapped, today shows as done');

-- Done undone (done_at back to null): not done again.
reset role;
update public.checkins set done_at = null
  where user_id = '11111111-1111-1111-1111-111111111111' and day = current_date;
set local role authenticated;
select is((select checkin_done from public.shared_status where day = current_date), false,
  'Done undone: today shows as not done again');

select * from finish();
rollback;
