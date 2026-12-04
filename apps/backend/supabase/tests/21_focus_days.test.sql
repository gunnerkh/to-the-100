-- Focus days (weekly review H9, team decision K6; architecture 5.3.6; migration 20261216100000): the counted dates
-- sync as rows, two phones keep both rows, Undo is a tombstone that keeps nothing and wins, values are checked, the
-- table is behind the health consent and goes with "Delete my health information" (account deletion is covered by the
-- registry guards in 01 and 14), and buddies see distinct counted days of the live focus from counts_from on.
-- A = 1111... (consent, pushes, erases), B = 2222... (A's buddy), C = 3333... (no health consent).
begin;
create extension if not exists pgtap with schema extensions;
select plan(24);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@example.test'),
  ('22222222-2222-2222-2222-222222222222', 'b@example.test'),
  ('33333333-3333-3333-3333-333333333333', 'c@example.test');

insert into public.user_settings (user_id, consent_market)
  select u.id, 'eu' from auth.users u;
insert into public.consents (user_id, purpose, consent_version, language, granted, decided_at)
  select u.id, 'health_processing', '1.0-eu', 'en', true, now() - interval '1 day'
  from auth.users u where u.id in ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222');

create temporary table pushes (name text primary key, result jsonb) on commit drop;
grant select, insert on pushes to authenticated;

-- Schema --------------------------------------------------------------------------------------------------------------

select is(public.sync_table_mode('focus_days'), 'edit', 'focus_days syncs in edit mode');
select is(public.sync_natural_key('focus_days'), null::text[],'focus_days has no natural key: two phones keep both rows');
select ok(
  (select erase_with_health and include_in_export from private.user_data_tables
   where table_schema = 'public' and table_name = 'focus_days' and user_column = 'user_id'),
  'focus_days is a health table in the registry: exported, erased with the health data');
select col_type_is('public', 'focus', 'counts_from', 'date', 'focus.counts_from is a date (mid-week change, K2)');

-- Push ----------------------------------------------------------------------------------------------------------------

select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
set local role authenticated;

insert into pushes values ('focus', public.sync_push('focus', $$[{"op": "insert", "record": {
  "id": "f2100000-0000-0000-0000-000000000001", "week_start": "2026-12-01", "pillar": "activity",
  "action": "activity.walkAfterDinner", "progress_days": 0, "dismissed_pillars": [], "counts_from": null,
  "deleted": false}}]$$));
select is((select result -> 'rejected' from pushes where name = 'focus'), '[]'::jsonb, 'the focus row is stored');

-- Phone A taps 2 December; phone B taps the same day; the steps count 3 December.
insert into pushes values ('days', public.sync_push('focus_days', $$[
  {"op": "insert", "record": {"id": "f2100000-0000-0000-0000-000000000011", "week_start": "2026-12-01",
   "day": "2026-12-02", "action": "activity.walkAfterDinner", "source": "tap", "marked_on": "2026-12-02",
   "deleted": false, "device_id": "phone-a"}},
  {"op": "insert", "record": {"id": "f2100000-0000-0000-0000-000000000012", "week_start": "2026-12-01",
   "day": "2026-12-02", "action": "activity.walkAfterDinner", "source": "tap", "marked_on": "2026-12-03",
   "deleted": false, "device_id": "phone-b"}},
  {"op": "insert", "record": {"id": "f2100000-0000-0000-0000-000000000013", "week_start": "2026-12-01",
   "day": "2026-12-03", "action": "activity.walkAfterDinner", "source": "automatic", "marked_on": "2026-12-03",
   "deleted": false, "device_id": "phone-a"}}]$$));
select is(jsonb_array_length((select result -> 'accepted' from pushes where name = 'days')), 3,
  'two taps of the same day from two phones and an automatic day are all stored (no rekey, no conflict)');
select is(
  (select (result -> 'accepted' -> 0) - '{updated_at}'::text[] from pushes where name = 'days'),
  '{"id": "f2100000-0000-0000-0000-000000000011", "week_start": "2026-12-01", "day": "2026-12-02",
    "action": "activity.walkAfterDinner", "source": "tap", "marked_on": "2026-12-02", "deleted": false,
    "device_id": "phone-a"}'::jsonb,
  'the wire record: week_start, day, action, source, marked_on and the sync fields, no user_id');
select is(
  (select count(distinct day)::int from public.focus_days where not deleted),
  2, 'counting distinct days gives 2: the day tapped on both phones counts once');

-- Invalid values.
insert into pushes values ('bad_source', public.sync_push('focus_days', $$[{"op": "insert", "record": {
  "id": "f2100000-0000-0000-0000-000000000021", "week_start": "2026-12-01", "day": "2026-12-04",
  "action": "activity.walkAfterDinner", "source": "voice", "marked_on": "2026-12-04", "deleted": false}}]$$));
select is((select result -> 'rejected' -> 0 ->> 'reason' from pushes where name = 'bad_source'), 'invalid',
  'a source other than tap or automatic is rejected');
insert into pushes values ('outside', public.sync_push('focus_days', $$[{"op": "insert", "record": {
  "id": "f2100000-0000-0000-0000-000000000022", "week_start": "2026-12-01", "day": "2026-11-30",
  "action": "activity.walkAfterDinner", "source": "tap", "marked_on": "2026-11-30", "deleted": false}}]$$));
select is((select result -> 'rejected' -> 0 ->> 'reason' from pushes where name = 'outside'), 'invalid',
  'a day before the focus week is rejected');
insert into pushes values ('too_late', public.sync_push('focus_days', $$[{"op": "insert", "record": {
  "id": "f2100000-0000-0000-0000-000000000023", "week_start": "2026-12-01", "day": "2026-12-02",
  "action": "activity.walkAfterDinner", "source": "tap", "marked_on": "2026-12-04", "deleted": false}}]$$));
select is((select result -> 'rejected' -> 0 ->> 'reason' from pushes where name = 'too_late'), 'invalid',
  'a tap marked two days later is rejected (only today, or yesterday until 12:00)');
insert into pushes values ('auto_late', public.sync_push('focus_days', $$[{"op": "insert", "record": {
  "id": "f2100000-0000-0000-0000-000000000024", "week_start": "2026-12-01", "day": "2026-12-02",
  "action": "activity.walkAfterDinner", "source": "automatic", "marked_on": "2026-12-03", "deleted": false}}]$$));
select is((select result -> 'rejected' -> 0 ->> 'reason' from pushes where name = 'auto_late'), 'invalid',
  'an automatic row is marked on its own day');
insert into pushes values ('no_day', public.sync_push('focus_days', $$[{"op": "insert", "record": {
  "id": "f2100000-0000-0000-0000-000000000025", "week_start": "2026-12-01", "day": null,
  "action": "activity.walkAfterDinner", "source": "tap", "marked_on": "2026-12-02", "deleted": false}}]$$));
select is((select result -> 'rejected' -> 0 ->> 'reason' from pushes where name = 'no_day'), 'invalid',
  'a live row needs its day');
insert into pushes values ('bad_from', public.sync_push('focus', $$[{"op": "update", "record": {
  "id": "f2100000-0000-0000-0000-000000000001", "week_start": "2026-12-01", "pillar": "activity",
  "action": "activity.walkAfterDinner", "progress_days": 0, "dismissed_pillars": [], "counts_from": "2026-11-30",
  "deleted": false}}]$$));
select is((select result -> 'rejected' -> 0 ->> 'reason' from pushes where name = 'bad_from'), 'invalid',
  'focus.counts_from before the week start is rejected');

-- Undo on phone A: a tombstone of both tap rows of 2 December. It keeps nothing, and a late edit cannot bring it back.
insert into pushes values ('undo', public.sync_push('focus_days', $$[
  {"op": "update", "record": {"id": "f2100000-0000-0000-0000-000000000011", "week_start": "2026-12-01",
   "day": "2026-12-02", "action": "activity.walkAfterDinner", "source": "tap", "marked_on": "2026-12-02",
   "deleted": true, "device_id": "phone-a"}},
  {"op": "update", "record": {"id": "f2100000-0000-0000-0000-000000000012", "week_start": "2026-12-01",
   "day": "2026-12-02", "action": "activity.walkAfterDinner", "source": "tap", "marked_on": "2026-12-03",
   "deleted": true, "device_id": "phone-a"}}]$$));
select is(
  (select (result -> 'accepted' -> 0) - '{updated_at}'::text[] from pushes where name = 'undo'),
  '{"id": "f2100000-0000-0000-0000-000000000011", "week_start": null, "day": null, "action": null, "source": null,
    "marked_on": null, "deleted": true, "device_id": "phone-a"}'::jsonb,
  'an undone day is a tombstone with no content (architecture 5.3.5)');
insert into pushes values ('revive', public.sync_push('focus_days', $$[{"op": "update", "record": {
  "id": "f2100000-0000-0000-0000-000000000012", "week_start": "2026-12-01", "day": "2026-12-02",
  "action": "activity.walkAfterDinner", "source": "tap", "marked_on": "2026-12-03", "deleted": false,
  "device_id": "phone-b"}}]$$));
select is((select result -> 'accepted' -> 0 -> 'deleted' from pushes where name = 'revive'), 'true'::jsonb,
  'phone B''s older copy of the tap cannot bring the undone day back (delete wins)');
reset role;
select is(
  (select count(distinct day)::int from public.focus_days where not deleted), 1,
  'after Undo only the automatic day counts');

-- Pull ----------------------------------------------------------------------------------------------------------------

alter table public.focus_days disable trigger user;
update public.focus_days set updated_at = now() - interval '1 hour';
alter table public.focus_days enable trigger user;
set local role authenticated;
select is(
  (select count(*)::int from jsonb_array_elements(public.sync_pull('focus_days', null, 100) -> 'records')), 3,
  'pull returns the live day and both tombstones, so the other phone learns about the Undo');

-- Consent gate and isolation.
select set_config('request.jwt.claims',
  '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}', true);
select throws_ok(
  $$ select public.sync_pull('focus_days', null, 10) $$,
  'PT403', 'consent_required', 'without the health consent, focus days are not pulled');
select is_empty($$ select 1 from public.focus_days $$, 'another user reads none of A''s focus days');
reset role;

-- Buddy: B sees distinct counted days of A's live focus, from counts_from on --------------------------------------------

delete from public.focus where user_id = '11111111-1111-1111-1111-111111111111';
delete from public.focus_days where user_id = '11111111-1111-1111-1111-111111111111';
-- Mid-week change 2 days ago: the new action counts from then. The old action's day and a day before counts_from of the
-- new action do not count.
insert into public.focus (user_id, week_start, pillar, action, counts_from) values
  ('11111111-1111-1111-1111-111111111111', current_date - 4, 'sleep', 'sleep.sameBedtime', current_date - 2);
insert into public.focus_days (user_id, week_start, day, action, source, marked_on) values
  ('11111111-1111-1111-1111-111111111111', current_date - 4, current_date - 4, 'activity.walkAfterDinner', 'tap', current_date - 4),
  ('11111111-1111-1111-1111-111111111111', current_date - 4, current_date - 3, 'sleep.sameBedtime', 'tap', current_date - 3),
  ('11111111-1111-1111-1111-111111111111', current_date - 4, current_date - 2, 'sleep.sameBedtime', 'tap', current_date - 2),
  ('11111111-1111-1111-1111-111111111111', current_date - 4, current_date - 2, 'sleep.sameBedtime', 'automatic', current_date - 2),
  ('11111111-1111-1111-1111-111111111111', current_date - 4, current_date, 'sleep.sameBedtime', 'tap', current_date);
insert into public.consents (user_id, purpose, item, consent_version, granted, decided_at) values
  ('11111111-1111-1111-1111-111111111111', 'buddy_sharing', 'focus', 'v1', true, now() - interval '1 hour');
insert into public.buddies (user_id, buddy_user_id, share_focus) values
  ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', true);

select set_config('request.jwt.claims',
  '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
set local role authenticated;
select results_eq(
  $$ select focus_progress_days::int from public.shared_status
     where owner_id = '11111111-1111-1111-1111-111111111111' and day >= current_date - 2 order by day $$,
  $$ values (1), (1), (2) $$,
  'buddy progress: distinct days of the live action from counts_from, up to each day');
select is(
  (select focus_progress_days from public.shared_status
   where owner_id = '11111111-1111-1111-1111-111111111111' and day = current_date - 6),
  null::smallint,
  'no focus on a day before the week: no progress');
reset role;

-- Delete my health information --------------------------------------------------------------------------------------

select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
set local role authenticated;
select is(public.erase_my_health_data(), 1, 'A deletes the health information');
reset role;
select is_empty($$ select 1 from public.focus_days where user_id = '11111111-1111-1111-1111-111111111111' $$,
  'Delete my health information removes every focus day');

select * from finish();
rollback;
