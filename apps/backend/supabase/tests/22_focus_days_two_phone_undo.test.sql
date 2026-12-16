-- Focus days, two phones and Undo (Malik's focus-days test plan FD4 / FD-S3; architecture 5.3.6 "Two phones and Undo";
-- Halimat 13.2). One user D = 5555..., "phone A" and "phone B" are the same session with different device ids.
--   1. A taps 8 Dec and pushes. B pulls and now holds A's tap row.
--   2. A undoes: a tombstone of that row.
--   3. B has not pulled since, and pushes its old copy of A's row (an edit, and an insert retry): delete wins, so the
--      undone day does not come back, and the answer B gets is the tombstone.
--   4. B's own tap of the same day, made offline and pushed after the Undo, is a different row and stays counted.
--   5. B's next pull carries the tombstone and B's own live tap; A's next pull carries B's tap.
-- Server time inside one transaction does not move, so each step's rows are moved back in time (triggers off) to
-- stand for the order of events and to get past the 10-second settle window of sync_pull.
begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

insert into auth.users (id, email) values ('55555555-5555-5555-5555-555555555555', 'd@example.test');
insert into public.user_settings (user_id, consent_market) values ('55555555-5555-5555-5555-555555555555', 'eu');
insert into public.consents (user_id, purpose, consent_version, language, granted, decided_at) values
  ('55555555-5555-5555-5555-555555555555', 'health_processing', '1.0-eu', 'en', true, now() - interval '1 day');

create temporary table pushes (name text primary key, result jsonb) on commit drop;
grant select, insert on pushes to authenticated;
create temporary table pulls (name text primary key, result jsonb) on commit drop;
grant select, insert on pulls to authenticated;

-- Moves the rows written in the current step (updated_at = now()) back by p_age, without the triggers.
create function pg_temp.happened(p_age interval) returns void
language plpgsql as $$
begin
  alter table public.focus_days disable trigger user;
  update public.focus_days set updated_at = now() - p_age where updated_at = now();
  alter table public.focus_days enable trigger user;
end;
$$;

select set_config('request.jwt.claims',
  '{"sub":"55555555-5555-5555-5555-555555555555","role":"authenticated"}', true);
set local role authenticated;

-- progress_days is kept on purpose: an older phone still sends it, and since 20261229100000 (column dropped, RF-23)
-- sync_push ignores the key and stores the row.
insert into pushes values ('focus', public.sync_push('focus', $$[{"op": "insert", "record": {
  "id": "f2200000-0000-0000-0000-000000000001", "week_start": "2026-12-07", "pillar": "activity",
  "action": "activity.walkAfterDinner", "progress_days": 0, "dismissed_pillars": [], "counts_from": null,
  "deleted": false, "device_id": "phone-a"}}]$$));
select is((select result -> 'rejected' from pushes where name = 'focus'), '[]'::jsonb, 'the focus row is stored');

-- 1. Phone A taps 8 December (three hours ago); phone B pulls --------------------------------------------------------

insert into pushes values ('a_tap', public.sync_push('focus_days', $$[{"op": "insert", "record": {
  "id": "f2200000-0000-0000-0000-0000000000a1", "week_start": "2026-12-07", "day": "2026-12-08",
  "action": "activity.walkAfterDinner", "source": "tap", "marked_on": "2026-12-08", "deleted": false,
  "device_id": "phone-a"}}]$$));
select is(jsonb_array_length((select result -> 'accepted' from pushes where name = 'a_tap')), 1,
  'A''s tap is stored');
reset role;
select pg_temp.happened(interval '3 hours');
set local role authenticated;

insert into pulls values ('b_first', public.sync_pull('focus_days', null, 100));
select is(
  (select jsonb_agg(r ->> 'id') from pulls, jsonb_array_elements(result -> 'records') as r where name = 'b_first'),
  '["f2200000-0000-0000-0000-0000000000a1"]'::jsonb,
  'B''s pull brings A''s tap');
select is(
  (select result -> 'records' -> 0 -> 'deleted' from pulls where name = 'b_first'), 'false'::jsonb,
  'B now holds A''s tap as a live row');

-- 2. Phone A undoes (two hours ago) -----------------------------------------------------------------------------------

insert into pushes values ('a_undo', public.sync_push('focus_days', $$[{"op": "update", "record": {
  "id": "f2200000-0000-0000-0000-0000000000a1", "week_start": "2026-12-07", "day": "2026-12-08",
  "action": "activity.walkAfterDinner", "source": "tap", "marked_on": "2026-12-08", "deleted": true,
  "device_id": "phone-a"}}]$$));
select is((select result -> 'accepted' -> 0 -> 'deleted' from pushes where name = 'a_undo'), 'true'::jsonb,
  'A''s Undo is stored as a tombstone');
reset role;
select pg_temp.happened(interval '2 hours');
select is(
  (select count(distinct day)::int from public.focus_days
   where user_id = '55555555-5555-5555-5555-555555555555' and not deleted and week_start = '2026-12-07'), 0,
  'after A''s Undo no day counts');
set local role authenticated;

-- 3. Phone B, which has not pulled since, pushes its old copy of A's row -------------------------------------------

insert into pushes values ('b_old_edit', public.sync_push('focus_days', $$[{"op": "update", "record": {
  "id": "f2200000-0000-0000-0000-0000000000a1", "week_start": "2026-12-07", "day": "2026-12-08",
  "action": "activity.walkAfterDinner", "source": "tap", "marked_on": "2026-12-08", "deleted": false,
  "device_id": "phone-b"}}]$$));
select is(
  (select (result -> 'accepted' -> 0) - '{updated_at}'::text[] from pushes where name = 'b_old_edit'),
  '{"id": "f2200000-0000-0000-0000-0000000000a1", "week_start": null, "day": null, "action": null, "source": null,
    "marked_on": null, "deleted": true, "device_id": "phone-a"}'::jsonb,
  'B''s old copy as an edit: the answer is A''s tombstone, unchanged, so B learns about the Undo from its own push');

insert into pushes values ('b_old_insert', public.sync_push('focus_days', $$[{"op": "insert", "record": {
  "id": "f2200000-0000-0000-0000-0000000000a1", "week_start": "2026-12-07", "day": "2026-12-08",
  "action": "activity.walkAfterDinner", "source": "tap", "marked_on": "2026-12-08", "deleted": false,
  "device_id": "phone-b"}}]$$));
select is((select result -> 'accepted' -> 0 -> 'deleted' from pushes where name = 'b_old_insert'), 'true'::jsonb,
  'B''s old copy as an insert retry: still the tombstone, not a new live row');
select is((select result -> 'rejected' from pushes where name = 'b_old_insert'), '[]'::jsonb,
  'the old copy is not rejected (B''s outbox empties; nothing to retry forever)');

reset role;
select is(
  (select count(*)::int from public.focus_days where user_id = '55555555-5555-5555-5555-555555555555'), 1,
  'still one row: the old copy made no new row');
select is(
  (select count(distinct day)::int from public.focus_days
   where user_id = '55555555-5555-5555-5555-555555555555' and not deleted and week_start = '2026-12-07'), 0,
  'the undone day does not come back');

-- 4. Phone B's own tap of 8 December, made offline before it saw the Undo, pushed now (one hour ago) --------------

set local role authenticated;
insert into pushes values ('b_tap', public.sync_push('focus_days', $$[{"op": "insert", "record": {
  "id": "f2200000-0000-0000-0000-0000000000b1", "week_start": "2026-12-07", "day": "2026-12-08",
  "action": "activity.walkAfterDinner", "source": "tap", "marked_on": "2026-12-08", "deleted": false,
  "device_id": "phone-b"}}]$$));
select is((select result -> 'accepted' -> 0 -> 'deleted' from pushes where name = 'b_tap'), 'false'::jsonb,
  'B''s own unsynced tap is a different row and is stored live');
reset role;
select pg_temp.happened(interval '1 hour');
select results_eq(
  $$ select day, device_id from public.focus_days
   where user_id = '55555555-5555-5555-5555-555555555555' and not deleted and week_start = '2026-12-07' $$,
  $$ values ('2026-12-08'::date, 'phone-b'::text) $$,
  'B''s tap counts: 8 December is counted once, from B''s row');

-- 5. Next pulls ------------------------------------------------------------------------------------------------------

set local role authenticated;
insert into pulls values ('b_next', public.sync_pull('focus_days',
  (select result ->> 'next_cursor' from pulls where name = 'b_first'), 100));
select is(
  (select jsonb_agg(jsonb_build_object('id', r ->> 'id', 'deleted', r -> 'deleted') order by r ->> 'id')
   from pulls, jsonb_array_elements(result -> 'records') as r where name = 'b_next'),
  '[{"id": "f2200000-0000-0000-0000-0000000000a1", "deleted": true},
    {"id": "f2200000-0000-0000-0000-0000000000b1", "deleted": false}]'::jsonb,
  'B''s next pull: A''s tombstone and B''s own live tap');
select is(
  (select count(distinct r ->> 'day')::int from pulls, jsonb_array_elements(result -> 'records') as r
   where name = 'b_next' and not (r ->> 'deleted')::boolean),
  1, 'on B, one live day after the pull: B''s own tap');

-- A last pulled right after its tap (cursor = A's tap): it now gets its own tombstone back and B's tap.
insert into pulls values ('a_next', public.sync_pull('focus_days',
  (select result ->> 'next_cursor' from pulls where name = 'b_first'), 100));
select ok(
  (select bool_or(r ->> 'id' = 'f2200000-0000-0000-0000-0000000000b1' and not (r ->> 'deleted')::boolean)
   from pulls, jsonb_array_elements(result -> 'records') as r where name = 'a_next'),
  'A learns about B''s tap, so both phones show 8 December counted once');
reset role;

select * from finish();
rollback;
