-- weekly_answers.completed_at (weekly review H5): nullable, round-trips through sync_push and
-- sync_pull in the wire format, a bad value is rejected as `invalid`, only the owner sees it, and
-- export includes it. A = 1111..., B = 2222.... Setup runs as postgres.
begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@example.test'),
  ('22222222-2222-2222-2222-222222222222', 'b@example.test');

-- A health-data grant that counts (architecture 13.4): a market setting and a 1.0 grant with its language, which
-- passes whether the local floors are 0 (seed.sql) or 1. sync_push, sync_pull and buddy_shared_status need it.
insert into public.user_settings (user_id, consent_market)
  select u.id, 'eu' from auth.users u where u.id in ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222');
insert into public.consents (user_id, purpose, consent_version, language, granted, decided_at)
  select u.id, 'health_processing', '1.0-eu', 'en', true, now() - interval '1 day'
  from auth.users u where u.id in ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222');

-- A saved week, old enough to pass the pull's 10-second settle window.
alter table public.weekly_answers disable trigger set_updated_at;
insert into public.weekly_answers (id, user_id, week_start, social_days, completed_at, updated_at) values
  ('a0000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', '2026-11-16', 3,
   '2026-11-22 18:30:00+00', now() - interval '1 hour');
alter table public.weekly_answers enable trigger set_updated_at;

create temporary table pushes (name text primary key, result jsonb) on commit drop;
grant select, insert on pushes to authenticated;

select col_type_is('public', 'weekly_answers', 'completed_at', 'timestamp with time zone', 'completed_at is a timestamptz');
select col_is_null('public', 'weekly_answers', 'completed_at', 'completed_at is nullable');
select col_hasnt_default('public', 'weekly_answers', 'completed_at', 'completed_at has no default: not saved is null');
select is(public.sync_table_mode('weekly_answers'), 'edit', 'weekly answers are still pushed in edit mode');

select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
set local role authenticated;

insert into pushes values ('saved', public.sync_push('weekly_answers', $$[{"op": "insert", "record": {
  "id": "a0000000-0000-0000-0000-000000000002", "week_start": "2026-11-23", "social_days": 2,
  "call_share": 0.5, "strength_days": null, "sitting_hours": 7.5, "tv_hours": null,
  "cigarettes": null, "completed_at": "2026-11-29T19:04:12.000Z", "deleted": false,
  "device_id": "phone-a"}}]$$));
insert into pushes values ('bad', public.sync_push('weekly_answers', $$[{"op": "insert", "record": {
  "id": "a0000000-0000-0000-0000-000000000003", "week_start": "2026-11-30",
  "completed_at": "1999-01-01T00:00:00Z", "deleted": false}}]$$));

select is(
  (select (result -> 'accepted' -> 0 ->> 'completed_at')::timestamptz from pushes where name = 'saved'),
  timestamptz '2026-11-29 19:04:12+00',
  'a pushed done time is stored as sent');
select is(
  (select result -> 'rejected' -> 0 ->> 'reason' from pushes where name = 'bad'),
  'invalid',
  'a done time before 2026 is rejected as invalid');
select is(
  (select r ->> 'completed_at'
   from jsonb_array_elements(public.sync_pull('weekly_answers', null, 100) -> 'records') as r
   where r ->> 'id' = 'a0000000-0000-0000-0000-000000000001')::timestamptz,
  timestamptz '2026-11-22 18:30:00+00',
  'a pulled week carries completed_at in the wire format');

select set_config('request.jwt.claims',
  '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
select is_empty(
  $$ select 1 from public.weekly_answers where completed_at is not null $$,
  'another user sees no done times');

reset role;
select is(
  (select public.export_user_data('11111111-1111-1111-1111-111111111111')
     -> 'tables' -> 'weekly_answers' -> 0 ->> 'completed_at')::timestamptz,
  timestamptz '2026-11-22 18:30:00+00',
  'export includes completed_at');

select * from finish();
rollback;
