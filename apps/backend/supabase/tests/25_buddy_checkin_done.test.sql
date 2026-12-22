-- RF-17: a buddy sees "check-in done" only after the owner taps Done (checkins.done_at), never from a saved answer.
-- A = owner (1111...), B = buddy (2222...). Setup runs as postgres; the checks run as B through shared_status.
begin;
create extension if not exists pgtap with schema extensions;
select plan(4);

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
insert into public.consents (user_id, purpose, item, buddy_link_id, consent_version, granted, decided_at)
  values ('11111111-1111-1111-1111-111111111111', 'buddy_sharing', 'checkin', 'd0000000-0000-4000-8000-0000000000ab', '1.0-en', true, now() - interval '1 hour');
insert into public.buddies (id, user_id, buddy_user_id, share_checkin) values
  ('d0000000-0000-4000-8000-0000000000ab', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', true),
  ('d0000000-0000-4000-8000-0000000000ba', '22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', false);

-- Today: answers saved, Done not tapped. Yesterday: Done. Two days ago: Done, then the check-in was deleted.
insert into public.checkins (user_id, day, mood, drinks, done_at, deleted) values
  ('11111111-1111-1111-1111-111111111111', current_date, 4, 1, null, false),
  ('11111111-1111-1111-1111-111111111111', current_date - 1, 3, 0, now() - interval '1 day', false),
  ('11111111-1111-1111-1111-111111111111', current_date - 2, null, null, null, true);

select set_config('request.jwt.claims',
  '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
set local role authenticated;

select is_empty($$ select 1 from public.shared_status $$,
  'answers saved without Done: the buddy gets nothing, not "not done" (RF-17), and yesterday''s Done does not count');

-- The owner taps Done today (as the phone does, through sync_push); the buddy then sees it.
reset role;
update public.checkins set done_at = now()
  where user_id = '11111111-1111-1111-1111-111111111111' and day = current_date;
set local role authenticated;
select results_eq($$ select last_day, checkin_done from public.shared_status $$, $$ values (current_date, true) $$,
  'once Done is tapped, today shows as done');

-- Done undone (done_at back to null): nothing again.
reset role;
update public.checkins set done_at = null
  where user_id = '11111111-1111-1111-1111-111111111111' and day = current_date;
set local role authenticated;
select is_empty($$ select 1 from public.shared_status $$, 'Done undone: the buddy gets nothing again');

-- Done, then the check-in is deleted.
reset role;
update public.checkins set done_at = now() where user_id = '11111111-1111-1111-1111-111111111111' and day = current_date;
update public.checkins set deleted = true where user_id = '11111111-1111-1111-1111-111111111111' and day = current_date;
set local role authenticated;
select is_empty($$ select 1 from public.shared_status $$, 'a deleted check-in is not shown as done');

select * from finish();
rollback;
