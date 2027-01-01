-- RF-295: after a skipped weekly review the focus starts again by itself, once. The phone works the new week out and
-- doesn't save it, so its counted days have a week_start without a focus row. The server must take them like any other
-- focus day: stored, pulled by the other phone, undone, exported, and deleted with the account. No migration: nothing
-- ties focus_days to a focus row.
-- E = 6700...01, "phone A" and "phone B" are the same session with different device ids. The saved focus starts on
-- Monday 7 December; the review on Sunday the 13th is skipped, and the new week starts on the 14th.
-- Server time doesn't move inside one transaction, so rows are moved back in time as in 22_focus_days_two_phone_undo.
begin;
create extension if not exists pgtap with schema extensions;
select plan(13);

insert into auth.users (id, email) values ('67000000-0000-4000-8000-000000000001', 'e@example.test');
insert into public.user_settings (user_id, consent_market) values ('67000000-0000-4000-8000-000000000001', 'eu');
insert into public.consents (user_id, purpose, consent_version, language, granted, decided_at) values
  ('67000000-0000-4000-8000-000000000001', 'health_processing', '1.0-eu', 'en', true, now() - interval '1 day');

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

-- A later foreign key to focus would refuse these rows.
select results_eq(
  $$ select c.confrelid from pg_constraint c where c.conrelid = 'public.focus_days'::regclass and c.contype = 'f' $$,
  $$ values ('auth.users'::regclass::oid) $$,
  'focus_days points at the account only, not at a focus row');

-- Push ----------------------------------------------------------------------------------------------------------------

select set_config('request.jwt.claims',
  '{"sub":"67000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;

insert into pushes values ('focus', public.sync_push('focus', $$[{"op": "insert", "record": {
  "id": "f6700000-0000-0000-0000-000000000001", "week_start": "2026-12-07", "pillar": "activity",
  "action": "activity.steps", "dismissed_pillars": [], "counts_from": null,
  "deleted": false, "device_id": "phone-a"}}]$$));

-- The first day of the new week, the next one counted from the steps, and the last day a week can have.
insert into pushes values ('days', public.sync_push('focus_days', $$[
  {"op": "insert", "record": {"id": "f6700000-0000-0000-0000-0000000000a1", "week_start": "2026-12-14",
   "day": "2026-12-14", "action": "activity.steps", "source": "tap", "marked_on": "2026-12-15",
   "deleted": false, "device_id": "phone-a"}},
  {"op": "insert", "record": {"id": "f6700000-0000-0000-0000-0000000000a2", "week_start": "2026-12-14",
   "day": "2026-12-15", "action": "activity.steps", "source": "automatic", "marked_on": "2026-12-15",
   "deleted": false, "device_id": "phone-a"}},
  {"op": "insert", "record": {"id": "f6700000-0000-0000-0000-0000000000a3", "week_start": "2026-12-14",
   "day": "2026-12-23", "action": "activity.steps", "source": "tap", "marked_on": "2026-12-23",
   "deleted": false, "device_id": "phone-a"}}]$$));
insert into pushes values ('day_eleven', public.sync_push('focus_days', $$[{"op": "insert", "record": {
  "id": "f6700000-0000-0000-0000-0000000000a4", "week_start": "2026-12-14", "day": "2026-12-24",
  "action": "activity.steps", "source": "tap", "marked_on": "2026-12-24", "deleted": false,
  "device_id": "phone-a"}}]$$));
reset role;

select results_eq(
  $$ select week_start from public.focus where user_id = '67000000-0000-4000-8000-000000000001' $$,
  $$ values ('2026-12-07'::date) $$,
  'the only focus row is the one of 7 December: the week of 14 December has none');
select is(
  (select jsonb_build_object('accepted', jsonb_array_length(result -> 'accepted'), 'rejected', result -> 'rejected',
                             'dropped', result -> 'dropped', 'rekeyed', result -> 'rekeyed')
   from pushes where name = 'days'),
  '{"accepted": 3, "rejected": [], "dropped": [], "rekeyed": []}'::jsonb,
  'sync_push accepts the days of a week without a focus row');
select results_eq(
  $$ select week_start, day, action, source, marked_on from public.focus_days
     where user_id = '67000000-0000-4000-8000-000000000001' and not deleted order by day $$,
  $$ values ('2026-12-14'::date, '2026-12-14'::date, 'activity.steps'::text, 'tap'::text, '2026-12-15'::date),
            ('2026-12-14'::date, '2026-12-15'::date, 'activity.steps'::text, 'automatic'::text, '2026-12-15'::date),
            ('2026-12-14'::date, '2026-12-23'::date, 'activity.steps'::text, 'tap'::text, '2026-12-23'::date) $$,
  'they are stored as sent');
select is(
  (select result -> 'rejected' from pushes where name = 'day_eleven'),
  '[{"id": "f6700000-0000-0000-0000-0000000000a4", "reason": "invalid"}]'::jsonb,
  'the eleventh day is refused, as for a saved focus');

-- Phone B pulls ---------------------------------------------------------------------------------------------------------

select pg_temp.happened(interval '3 hours');
set local role authenticated;
insert into pulls values ('b_first', public.sync_pull('focus_days', null, 100));
select is(
  (select jsonb_agg(jsonb_build_object('week_start', r -> 'week_start', 'day', r -> 'day', 'deleted', r -> 'deleted')
                    order by r ->> 'day')
   from pulls, jsonb_array_elements(result -> 'records') as r where name = 'b_first'),
  '[{"week_start": "2026-12-14", "day": "2026-12-14", "deleted": false},
    {"week_start": "2026-12-14", "day": "2026-12-15", "deleted": false},
    {"week_start": "2026-12-14", "day": "2026-12-23", "deleted": false}]'::jsonb,
  'the other phone pulls them, with their week_start');
reset role;

-- Export ----------------------------------------------------------------------------------------------------------------

set local role service_role;
select is(
  (select jsonb_agg(r -> 'day' order by r ->> 'day')
   from jsonb_array_elements(
     public.export_data_document('67000000-0000-4000-8000-000000000001') -> 'tables' -> 'focus_days') as r
   where r ->> 'week_start' = '2026-12-14'),
  '["2026-12-14", "2026-12-15", "2026-12-23"]'::jsonb,
  'the export has them');
reset role;

-- Undo ------------------------------------------------------------------------------------------------------------------

set local role authenticated;
insert into pushes values ('undo', public.sync_push('focus_days', $$[{"op": "update", "record": {
  "id": "f6700000-0000-0000-0000-0000000000a1", "week_start": "2026-12-14", "day": "2026-12-14",
  "action": "activity.steps", "source": "tap", "marked_on": "2026-12-15", "deleted": true,
  "device_id": "phone-a"}}]$$));
select is(
  (select (result -> 'accepted' -> 0) - '{updated_at}'::text[] from pushes where name = 'undo'),
  '{"id": "f6700000-0000-0000-0000-0000000000a1", "week_start": null, "day": null, "action": null, "source": null,
    "marked_on": null, "deleted": true, "device_id": "phone-a"}'::jsonb,
  'such a day can be undone: a tombstone with no content');
reset role;
select pg_temp.happened(interval '2 hours');

set local role authenticated;
insert into pulls values ('b_next', public.sync_pull('focus_days',
  (select result ->> 'next_cursor' from pulls where name = 'b_first'), 100));
select is(
  (select jsonb_agg(jsonb_build_object('id', r -> 'id', 'deleted', r -> 'deleted'))
   from pulls, jsonb_array_elements(result -> 'records') as r where name = 'b_next'),
  '[{"id": "f6700000-0000-0000-0000-0000000000a1", "deleted": true}]'::jsonb,
  'the other phone''s next pull brings the Undo, and only that');
reset role;

set local role service_role;
select is(
  (select jsonb_agg(r -> 'day' order by r ->> 'day')
   from jsonb_array_elements(
     public.export_data_document('67000000-0000-4000-8000-000000000001') -> 'tables' -> 'focus_days') as r),
  '["2026-12-15", "2026-12-23"]'::jsonb,
  'the export no longer has the undone day');
reset role;

-- The account is deleted ------------------------------------------------------------------------------------------------

select is(
  (select count(*)::int from public.focus_days where user_id = '67000000-0000-4000-8000-000000000001'), 3,
  'before the deletion: two counted days and the undone one');
select lives_ok(
  $$ delete from auth.users where id = '67000000-0000-4000-8000-000000000001' $$,
  'the account is deleted');
select is_empty(
  $$ select 1 from public.focus_days where user_id = '67000000-0000-4000-8000-000000000001' $$,
  'and every focus day with it');

select * from finish();
rollback;
