-- Weekly review sync (architecture 5.3.4): the three weekly tables round-trip through sync_push
-- and sync_pull in the wire format the phone sends; typed weight (decision 4) and focus weeks of
-- up to 10 days (decision 8) are accepted; an all-null week with completed_at is stored and a
-- second phone's insert for the same week is rekeyed onto it (decision 6); a buddy sees exactly
-- one focus per day, from the latest focus that started at most 10 days before.
-- A = 1111... (owner, 4-day focus week), C = 3333... (owner, 10-day focus week), B = 2222... (buddy).
begin;
create extension if not exists pgtap with schema extensions;
select plan(21);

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

create temporary table pushes (name text primary key, result jsonb) on commit drop;
grant select, insert on pushes to authenticated;

-- Schema.
select is(public.focus_week_max_days(), 10, 'decision 8: the longest focus week is 10 days');
select ok(has_function_privilege('authenticated', 'public.focus_week_max_days()', 'execute')
  and not has_function_privilege('anon', 'public.focus_week_max_days()', 'execute'),
  'focus_week_max_days is for signed-in users only');
select is(public.sync_table_mode('periodic_answers'), 'edit', 'periodic answers are pushed in edit mode');
select is(public.sync_natural_key('periodic_answers'), null, 'periodic answers have no natural key (a new answer is a new row)');

-- As A: one push per table, in the wire format the phone sends (snake_case after the transport).
select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
set local role authenticated;

insert into pushes values ('week', public.sync_push('weekly_answers', $$[{"op": "insert", "record": {
  "id": "b0000000-0000-0000-0000-000000000001", "week_start": "2026-11-23", "social_days": 0,
  "call_share": null, "strength_days": 2, "sitting_hours": 6.5, "tv_hours": 2, "cigarettes": 0,
  "completed_at": null, "deleted": false, "device_id": "phone-a"}}]$$));
insert into pushes values ('periodic', public.sync_push('periodic_answers', $$[
  {"op": "insert", "record": {"id": "b0000000-0000-0000-0000-000000000011", "answer_type": "who5",
    "answered_on": "2026-11-29", "value": 17, "item_answers": [4, 3, 3, 4, 3], "deleted": false, "device_id": "phone-a"}},
  {"op": "insert", "record": {"id": "b0000000-0000-0000-0000-000000000012", "answer_type": "weight",
    "answered_on": "2026-11-29", "value": 72.4, "item_answers": null, "deleted": false, "device_id": "phone-a"}},
  {"op": "insert", "record": {"id": "b0000000-0000-0000-0000-000000000013", "answer_type": "weight",
    "answered_on": "2026-11-29", "value": 19.9, "item_answers": null, "deleted": false, "device_id": "phone-a"}},
  {"op": "insert", "record": {"id": "b0000000-0000-0000-0000-000000000014", "answer_type": "weight",
    "answered_on": "2026-11-29", "value": 400.1, "item_answers": null, "deleted": false, "device_id": "phone-a"}},
  {"op": "insert", "record": {"id": "b0000000-0000-0000-0000-000000000015", "answer_type": "mood",
    "answered_on": "2026-11-29", "value": 3, "item_answers": null, "deleted": false, "device_id": "phone-a"}}
]$$));
-- focus.progress_days was dropped in 20261229100000 (RF-23): a focus week's length is checked through counts_from and
-- the focus_days rows (20261216100000), and progress is counted from focus_days.
insert into pushes values ('focus', public.sync_push('focus', $$[
  {"op": "insert", "record": {"id": "b0000000-0000-0000-0000-000000000021", "week_start": "2026-11-30",
    "pillar": "activity", "action": "walk_after_lunch",
    "dismissed_pillars": ["sleep", "food"], "deleted": false, "device_id": "phone-a"}}
]$$));

select is(
  (select jsonb_build_object(
     'accepted', jsonb_array_length(result -> 'accepted'),
     'strength', result -> 'accepted' -> 0 -> 'strength_days',
     'sitting', (result -> 'accepted' -> 0 ->> 'sitting_hours')::numeric)
   from pushes where name = 'week'),
  '{"accepted": 1, "strength": 2, "sitting": 6.5}'::jsonb,
  'a weekly answers row is stored as sent');
select is(
  (select jsonb_agg(r ->> 'id' order by r ->> 'id') from pushes, jsonb_array_elements(result -> 'accepted') r where name = 'periodic'),
  '["b0000000-0000-0000-0000-000000000011", "b0000000-0000-0000-0000-000000000012"]'::jsonb,
  'decision 4: WHO-5 and a typed weight of 72.4 kg are accepted');
select is(
  (select jsonb_agg(r order by r ->> 'id') from pushes, jsonb_array_elements(result -> 'rejected') r where name = 'periodic'),
  '[{"id": "b0000000-0000-0000-0000-000000000013", "reason": "invalid"},
    {"id": "b0000000-0000-0000-0000-000000000014", "reason": "invalid"},
    {"id": "b0000000-0000-0000-0000-000000000015", "reason": "invalid"}]'::jsonb,
  'decision 4: a weight below 20 or above 400 kg, and an unknown answer type, are invalid');
select is(
  (select result -> 'accepted' -> 0 -> 'item_answers' from pushes where name = 'periodic'),
  '[4, 3, 3, 4, 3]'::jsonb,
  'WHO-5 item answers are stored as sent (smallint[] from a JSON array)');
select is(
  (select jsonb_build_object('has_progress_days', (result -> 'accepted' -> 0) ? 'progress_days',
     'dismissed', result -> 'accepted' -> 0 -> 'dismissed_pillars', 'rejected', result -> 'rejected')
   from pushes where name = 'focus'),
  '{"has_progress_days": false, "dismissed": ["sleep", "food"], "rejected": []}'::jsonb,
  'a focus is stored as sent, and the stored record has no progress_days (dropped in 20261229100000)');

-- Decision 6: an all-null week saved empty, then the same week from a second phone.
insert into pushes values ('empty', public.sync_push('weekly_answers', $$[{"op": "insert", "record": {
  "id": "b0000000-0000-0000-0000-000000000031", "week_start": "2026-11-30", "completed_at": "2026-12-06T18:00:00Z",
  "deleted": false, "device_id": "phone-a"}}]$$));
insert into pushes values ('second', public.sync_push('weekly_answers', $$[{"op": "insert", "record": {
  "id": "b0000000-0000-0000-0000-000000000032", "week_start": "2026-11-30", "social_days": 4,
  "call_share": null, "strength_days": null, "sitting_hours": null, "tv_hours": null, "cigarettes": null,
  "completed_at": "2026-12-06T18:00:00Z", "deleted": false, "device_id": "phone-b"}}]$$));

select is(
  (select jsonb_build_object('accepted', jsonb_array_length(result -> 'accepted'),
     'social', result -> 'accepted' -> 0 -> 'social_days',
     'completed', (result -> 'accepted' -> 0 ->> 'completed_at')::timestamptz = '2026-12-06 18:00:00+00')
   from pushes where name = 'empty'),
  '{"accepted": 1, "social": null, "completed": true}'::jsonb,
  'decision 6: a week saved with nothing answered is stored with only completed_at');
select is(
  (select jsonb_build_object('from', result -> 'rekeyed' -> 0 ->> 'from_id',
     'to', result -> 'rekeyed' -> 0 -> 'record' ->> 'id',
     'social', result -> 'rekeyed' -> 0 -> 'record' -> 'social_days')
   from pushes where name = 'second'),
  '{"from": "b0000000-0000-0000-0000-000000000032", "to": "b0000000-0000-0000-0000-000000000031", "social": 4}'::jsonb,
  'decision 6: the second phone''s insert for the same week is rekeyed onto the stored row');
select is((select count(*)::int from public.weekly_answers where week_start = '2026-11-30'), 1,
  'decision 6: still one row for the week');

-- Delete wins: a tombstone stays a tombstone, and the week can be answered again under a new id.
insert into pushes values ('delete', public.sync_push('weekly_answers', $$[{"op": "update", "record": {
  "id": "b0000000-0000-0000-0000-000000000031", "week_start": "2026-11-30", "deleted": true}}]$$));
insert into pushes values ('revive', public.sync_push('weekly_answers', $$[{"op": "update", "record": {
  "id": "b0000000-0000-0000-0000-000000000031", "week_start": "2026-11-30", "social_days": 5, "deleted": false}}]$$));
insert into pushes values ('again', public.sync_push('weekly_answers', $$[{"op": "insert", "record": {
  "id": "b0000000-0000-0000-0000-000000000033", "week_start": "2026-11-30", "social_days": 1, "deleted": false}}]$$));
select is(
  (select jsonb_build_object('deleted', result -> 'accepted' -> 0 -> 'deleted', 'social', result -> 'accepted' -> 0 -> 'social_days')
   from pushes where name = 'revive'),
  '{"deleted": true, "social": null}'::jsonb,
  'delete wins: an update of a deleted week returns the unchanged tombstone (emptied when it was deleted, 5.3.5)');
select is(
  (select jsonb_build_object('id', result -> 'accepted' -> 0 ->> 'id', 'rekeyed', jsonb_array_length(result -> 'rekeyed'))
   from pushes where name = 'again'),
  '{"id": "b0000000-0000-0000-0000-000000000033", "rekeyed": 0}'::jsonb,
  'live-only unique key: a deleted week can be answered again under a new id');

-- Pull: rows written in this transaction are inside the settle window, so age them first (with
-- the user triggers off: set_updated_at would restamp them, keep_tombstone keeps a tombstone as is).
reset role;
alter table public.weekly_answers disable trigger user;
alter table public.periodic_answers disable trigger user;
alter table public.focus disable trigger user;
update public.weekly_answers set updated_at = now() - interval '1 hour';
update public.periodic_answers set updated_at = now() - interval '1 hour';
update public.focus set updated_at = now() - interval '1 hour';
alter table public.weekly_answers enable trigger user;
alter table public.periodic_answers enable trigger user;
alter table public.focus enable trigger user;
set local role authenticated;

select is(
  (select jsonb_agg(r - 'updated_at' order by r ->> 'id')
   from jsonb_array_elements(public.sync_pull('periodic_answers', null, 100) -> 'records') r),
  '[{"id": "b0000000-0000-0000-0000-000000000011", "answer_type": "who5", "answered_on": "2026-11-29", "value": 17.0,
     "item_answers": [4, 3, 3, 4, 3], "date_was_wrong": null, "deleted": false, "device_id": "phone-a"},
    {"id": "b0000000-0000-0000-0000-000000000012", "answer_type": "weight", "answered_on": "2026-11-29", "value": 72.4,
     "item_answers": null, "date_was_wrong": null, "deleted": false, "device_id": "phone-a"}]'::jsonb,
  'periodic answers pull in the wire format, without user_id');
select is(
  (select jsonb_agg(r ->> 'id' order by r ->> 'id')
   from jsonb_array_elements(public.sync_pull('weekly_answers', null, 100) -> 'records') r),
  '["b0000000-0000-0000-0000-000000000001", "b0000000-0000-0000-0000-000000000031", "b0000000-0000-0000-0000-000000000033"]'::jsonb,
  'weekly answers pull every row, the tombstone included');
select is(
  (select r - 'updated_at'
   from jsonb_array_elements(public.sync_pull('focus', null, 100) -> 'records') r),
  '{"id": "b0000000-0000-0000-0000-000000000021", "week_start": "2026-11-30", "counts_from": null, "pillar": "activity",
    "action": "walk_after_lunch", "dismissed_pillars": ["sleep", "food"],
    "deleted": false, "device_id": "phone-a"}'::jsonb,
  'a focus pulls in the wire format');

select set_config('request.jwt.claims',
  '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
select is((select jsonb_array_length(public.sync_pull('periodic_answers', null, 100) -> 'records')), 0,
  'another user pulls none of the owner''s periodic answers');
select is_empty($$ select 1 from public.focus union all select 1 from public.weekly_answers $$,
  'another user reads none of the owner''s weekly rows');

-- Decision 8 for buddies. A: the old focus started 10 days ago (5 days done), a new one 3 days
-- ago after a review-day change (a 4-day week before it). C: one 10-day focus week started 9 days ago.
reset role;
delete from public.focus;
-- Since 20261216100000 (H9) progress comes from the counted days in focus_days, up to each day (focus.progress_days
-- was dropped in 20261229100000).
insert into public.focus (user_id, week_start, pillar, action) values
  ('11111111-1111-1111-1111-111111111111', current_date - 10, 'activity', 'walk_after_lunch'),
  ('11111111-1111-1111-1111-111111111111', current_date - 3, 'sleep', 'same_bedtime'),
  ('33333333-3333-3333-3333-333333333333', current_date - 9, 'food', 'extra_vegetables'),
  ('33333333-3333-3333-3333-333333333333', current_date - 30, 'food', 'old_focus');
-- A: 5 days of the old focus (10 to 6 days ago), 1 day of the new one (3 days ago). C: 9 days, 9 to 1 days ago.
insert into public.focus_days (user_id, week_start, day, action, source, marked_on)
  select '11111111-1111-1111-1111-111111111111'::uuid, current_date - 10, g::date, 'walk_after_lunch', 'tap', g::date
  from generate_series(current_date - 10, current_date - 6, interval '1 day') as g;
insert into public.focus_days (user_id, week_start, day, action, source, marked_on) values
  ('11111111-1111-1111-1111-111111111111', current_date - 3, current_date - 3, 'same_bedtime', 'tap', current_date - 3);
insert into public.focus_days (user_id, week_start, day, action, source, marked_on)
  select '33333333-3333-3333-3333-333333333333'::uuid, current_date - 9, g::date, 'extra_vegetables', 'automatic', g::date
  from generate_series(current_date - 9, current_date - 1, interval '1 day') as g;
insert into public.consents (user_id, purpose, item, buddy_link_id, consent_version, granted, decided_at) values
  ('11111111-1111-1111-1111-111111111111', 'buddy_sharing', 'focus', 'd0000000-0000-4000-8000-0000000000ab', '1.0-en', true, now() - interval '1 hour'),
  ('33333333-3333-3333-3333-333333333333', 'buddy_sharing', 'focus', 'd0000000-0000-4000-8000-0000000000cb', '1.0-en', true, now() - interval '1 hour');
insert into public.buddies (id, user_id, buddy_user_id, share_focus) values
  ('d0000000-0000-4000-8000-0000000000ab', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', true),
  ('d0000000-0000-4000-8000-0000000000ba', '22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', false),
  ('d0000000-0000-4000-8000-0000000000cb', '33333333-3333-3333-3333-333333333333', '22222222-2222-2222-2222-222222222222', true),
  ('d0000000-0000-4000-8000-0000000000bc', '22222222-2222-2222-2222-222222222222', '33333333-3333-3333-3333-333333333333', false);

select set_config('request.jwt.claims',
  '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
set local role authenticated;

select results_eq(
  $$ select focus_progress_days::int from public.shared_status where link_id = 'd0000000-0000-4000-8000-0000000000ba' $$,
  $$ values (1) $$,
  'decision 8: one row, with the latest focus that started on or before the last day (not the older one''s 5 days)');
select results_eq(
  $$ select focus_progress_days::int from public.shared_status where link_id = 'd0000000-0000-4000-8000-0000000000bc' $$,
  $$ values (9) $$,
  'decision 8: a 10-day focus week is still shown on its last day, with every day counted (H9)');

select * from finish();
rollback;
