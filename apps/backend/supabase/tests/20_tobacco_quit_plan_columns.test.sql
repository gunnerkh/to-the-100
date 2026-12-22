-- Quit plan storage on the tobacco record (architecture 6.3 item 1): tobacco.answered_on and tobacco.stopped_ago sync
-- through sync_push and sync_pull, behind the health-data consent like the rest of tobacco, are exported for a live
-- row and left out with the tombstone, keep nothing on a tombstone, and go with both deletes.
-- A = 1111... (consent, pushes, erases), B = 2222... (consent, account deleted), C = 3333... (no health consent).
begin;
create extension if not exists pgtap with schema extensions;
select plan(25);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@example.test'),
  ('22222222-2222-2222-2222-222222222222', 'b@example.test'),
  ('33333333-3333-3333-3333-333333333333', 'c@example.test');

-- A health-data grant that counts (architecture 13.4) for A and B, as in 11_weekly_review_sync. C has the market only.
insert into public.user_settings (user_id, consent_market)
  select u.id, 'eu' from auth.users u where u.id in ('11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-222222222222', '33333333-3333-3333-3333-333333333333');
insert into public.consents (user_id, purpose, consent_version, language, granted, decided_at)
  select u.id, 'health_processing', '1.0-eu', 'en', true, now() - interval '1 day'
  from auth.users u where u.id in ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222');

create temporary table pushes (name text primary key, result jsonb) on commit drop;
grant select, insert on pushes to authenticated;

-- Schema ---------------------------------------------------------------------------------------------------------------

select col_type_is('public', 'tobacco', 'answered_on', 'date', 'answered_on is a date (a check-in day)');
select col_type_is('public', 'tobacco', 'stopped_ago', 'text', 'stopped_ago is text (the onboarding bucket)');
select ok(
  (select bool_and(is_nullable = 'YES' and column_default is null) from information_schema.columns
   where table_schema = 'public' and table_name = 'tobacco' and column_name in ('answered_on', 'stopped_ago')),
  'both are nullable with no default: a row from before, a smoker who never stopped and a tombstone hold null');
select throws_ok(
  $$ insert into public.tobacco (user_id, status, stopped_ago) values
       ('22222222-2222-2222-2222-222222222222', 'former', 'lastWeek') $$,
  '23514', null, 'stopped_ago takes only under1, 1to5, 5to15 or over15');
select ok(
  private.tombstone_content_columns('tobacco') @> '{"answered_on": null, "stopped_ago": null}'::jsonb,
  'both are tombstone content (architecture 5.3.5)');

-- Push ----------------------------------------------------------------------------------------------------------------

select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
set local role authenticated;

-- The one-time copy of the onboarding answer: a former smoker, answered at onboarding on 20 Nov.
insert into pushes values ('copy', public.sync_push('tobacco', $$[{"op": "insert", "record": {
  "id": "c2000000-0000-0000-0000-000000000001", "status": "former", "quit_date": null, "products": ["cigarettes"],
  "smoking_at_home": false, "answered_on": "2026-11-20", "stopped_ago": "1to5", "deleted": false,
  "device_id": "phone-a"}}]$$));
select is(
  (select jsonb_build_object('answered_on', r -> 'answered_on', 'stopped_ago', r -> 'stopped_ago')
   from (select result -> 'accepted' -> 0 as r from pushes where name = 'copy') x),
  '{"answered_on": "2026-11-20", "stopped_ago": "1to5"}'::jsonb,
  'an inserted tobacco row stores its answer date and "when did you stop"');

-- A change in Me: now a smoker, answered on 1 Dec ("when did you stop" no longer applies).
insert into pushes values ('me', public.sync_push('tobacco', $$[{"op": "update", "record": {
  "id": "c2000000-0000-0000-0000-000000000001", "status": "current", "quit_date": null, "products": ["cigarettes"],
  "smoking_at_home": false, "answered_on": "2026-12-01", "stopped_ago": null, "deleted": false,
  "device_id": "phone-a"}}]$$));
select is(
  (select jsonb_build_object('status', r -> 'status', 'answered_on', r -> 'answered_on', 'stopped_ago', r -> 'stopped_ago')
   from (select result -> 'accepted' -> 0 as r from pushes where name = 'me') x),
  '{"status": "current", "answered_on": "2026-12-01", "stopped_ago": null}'::jsonb,
  'an update moves answered_on and clears stopped_ago (last write wins)');

-- A plan starts: status and quit date change, answered_on is sent unchanged (setting a quit date answers nothing).
insert into pushes values ('plan', public.sync_push('tobacco', $$[{"op": "update", "record": {
  "id": "c2000000-0000-0000-0000-000000000001", "status": "quitting", "quit_date": "2026-12-02",
  "products": ["cigarettes"], "smoking_at_home": false, "answered_on": "2026-12-01", "stopped_ago": null,
  "deleted": false, "device_id": "phone-a"}}]$$));
select is(
  (select jsonb_build_object('status', r -> 'status', 'quit_date', r -> 'quit_date', 'answered_on', r -> 'answered_on')
   from (select result -> 'accepted' -> 0 as r from pushes where name = 'plan') x),
  '{"status": "quitting", "quit_date": "2026-12-02", "answered_on": "2026-12-01"}'::jsonb,
  'a plan is status quitting with its quit date; answered_on stays');

-- A phone on an older build that does not know the columns: the stored values stay.
insert into pushes values ('old_phone', public.sync_push('tobacco', $$[{"op": "update", "record": {
  "id": "c2000000-0000-0000-0000-000000000001", "status": "quitting", "quit_date": "2026-12-02",
  "products": ["cigarettes"], "smoking_at_home": true, "deleted": false, "device_id": "phone-b"}}]$$));
select is(
  (select jsonb_build_object('smoking_at_home', r -> 'smoking_at_home', 'answered_on', r -> 'answered_on')
   from (select result -> 'accepted' -> 0 as r from pushes where name = 'old_phone') x),
  '{"smoking_at_home": true, "answered_on": "2026-12-01"}'::jsonb,
  'an update without the two fields keeps them (an older phone cannot wipe the answer date)');

-- "Yes, keep my quit date" on 12 Dec: former, quit date kept, answered_on = the stop check-in day.
insert into pushes values ('yes', public.sync_push('tobacco', $$[{"op": "update", "record": {
  "id": "c2000000-0000-0000-0000-000000000001", "status": "former", "quit_date": "2026-12-02",
  "products": ["cigarettes"], "smoking_at_home": true, "answered_on": "2026-12-12", "stopped_ago": null,
  "deleted": false, "device_id": "phone-a"}}]$$));
select is(
  (select jsonb_build_object('status', r -> 'status', 'quit_date', r -> 'quit_date', 'answered_on', r -> 'answered_on')
   from (select result -> 'accepted' -> 0 as r from pushes where name = 'yes') x),
  '{"status": "former", "quit_date": "2026-12-02", "answered_on": "2026-12-12"}'::jsonb,
  'a finished plan is former with the quit date kept and the new answer date');

insert into pushes values ('bad_bucket', public.sync_push('tobacco', $$[{"op": "update", "record": {
  "id": "c2000000-0000-0000-0000-000000000001", "status": "former", "stopped_ago": "yesterday", "deleted": false}}]$$));
select is((select result -> 'rejected' -> 0 ->> 'reason' from pushes where name = 'bad_bucket'), 'invalid',
  'an unknown stopped_ago bucket is rejected as invalid');
insert into pushes values ('bad_date', public.sync_push('tobacco', $$[{"op": "update", "record": {
  "id": "c2000000-0000-0000-0000-000000000001", "status": "former", "answered_on": "2026-13-45", "deleted": false}}]$$));
select is((select result -> 'rejected' -> 0 ->> 'reason' from pushes where name = 'bad_date'), 'invalid',
  'an answered_on that is not a date is rejected as invalid');
reset role;
select results_eq(
  $$ select status, answered_on, stopped_ago from public.tobacco where id = 'c2000000-0000-0000-0000-000000000001' $$,
  $$ values ('former'::text, '2026-12-12'::date, null::text) $$,
  'the rejected pushes changed nothing');

-- Pull -----------------------------------------------------------------------------------------------------------------

-- Out of the settle window, so the pull returns it (user triggers off: set_updated_at would restamp it).
alter table public.tobacco disable trigger user;
update public.tobacco set updated_at = now() - interval '1 hour';
alter table public.tobacco enable trigger user;

set local role authenticated;
select is(
  (select r - 'updated_at' from jsonb_array_elements(public.sync_pull('tobacco', null, 100) -> 'records') r),
  '{"id": "c2000000-0000-0000-0000-000000000001", "status": "former", "quit_date": "2026-12-02",
    "products": ["cigarettes"], "smoking_at_home": true, "answered_on": "2026-12-12", "stopped_ago": null,
    "deleted": false, "device_id": "phone-a"}'::jsonb,
  'the tobacco row pulls in the wire format with answered_on and stopped_ago, without user_id');

-- Health-consent gate: C has no health grant that counts.
select set_config('request.jwt.claims',
  '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}', true);
select throws_ok(
  $$ select public.sync_push('tobacco', '[{"op": "insert", "record": {"id": "c2000000-0000-0000-0000-000000000003",
       "status": "former", "answered_on": "2026-12-01", "stopped_ago": "under1", "deleted": false}}]') $$,
  'PT403', 'consent_required', 'without the health consent, tobacco (and so the two columns) is not pushed');
select throws_ok(
  $$ select public.sync_pull('tobacco', null, 10) $$,
  'PT403', 'consent_required', 'without the health consent, tobacco is not pulled');
reset role;
select is_empty($$ select 1 from public.tobacco where user_id = '33333333-3333-3333-3333-333333333333' $$,
  'nothing was stored for C');

-- Export ---------------------------------------------------------------------------------------------------------------

set local role service_role;
select is(
  (select jsonb_build_object('answered_on', r -> 'answered_on', 'stopped_ago', r -> 'stopped_ago', 'quit_date', r -> 'quit_date')
   from jsonb_array_elements(public.export_user_data('11111111-1111-1111-1111-111111111111') -> 'tables' -> 'tobacco') r),
  '{"answered_on": "2026-12-12", "stopped_ago": null, "quit_date": "2026-12-02"}'::jsonb,
  'export_user_data has the live tobacco row with both columns');
reset role;

-- Tombstone ------------------------------------------------------------------------------------------------------------

select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
set local role authenticated;
insert into pushes values ('delete', public.sync_push('tobacco', $$[{"op": "update", "record": {
  "id": "c2000000-0000-0000-0000-000000000001", "status": "former", "quit_date": "2026-12-02",
  "products": ["cigarettes"], "smoking_at_home": true, "answered_on": "2026-12-12", "stopped_ago": "under1",
  "deleted": true, "device_id": "phone-a"}}]$$));
select is(
  (select (result -> 'accepted' -> 0) - '{updated_at}'::text[] from pushes where name = 'delete'),
  '{"id": "c2000000-0000-0000-0000-000000000001", "status": null, "quit_date": null, "products": [],
    "smoking_at_home": null, "answered_on": null, "stopped_ago": null, "deleted": true, "device_id": "phone-a"}'::jsonb,
  'a deleted tobacco row keeps no answer date and no "when did you stop"');
reset role;

set local role service_role;
select is(
  jsonb_array_length(public.export_user_data('11111111-1111-1111-1111-111111111111') -> 'tables' -> 'tobacco'), 0,
  'the tombstone is not exported');
reset role;

-- Delete my health information ---------------------------------------------------------------------------------------

-- A answers again after the delete (a new live row next to the tombstone), then erases the health data.
set local role authenticated;
insert into pushes values ('again', public.sync_push('tobacco', $$[{"op": "insert", "record": {
  "id": "c2000000-0000-0000-0000-000000000002", "status": "former", "products": ["vape"],
  "answered_on": "2026-12-13", "stopped_ago": "under1", "deleted": false}}]$$));
select is((select result -> 'rejected' from pushes where name = 'again'), '[]'::jsonb,
  'a new answer after the delete is stored');
select is(public.erase_my_health_data(gen_random_uuid()), 1, 'A deletes the health information');
reset role;
select is_empty($$ select 1 from public.tobacco where user_id = '11111111-1111-1111-1111-111111111111' $$,
  'Delete my health information removes the tobacco rows, answer date and bucket included');

-- Account deletion ----------------------------------------------------------------------------------------------------

insert into public.tobacco (user_id, status, answered_on, stopped_ago) values
  ('22222222-2222-2222-2222-222222222222', 'former', '2026-11-25', 'over15');
set local role service_role;
select ok(
  (select sum(rows_deleted) > 0 from public.delete_user_data('22222222-2222-2222-2222-222222222222')
   where table_name = 'tobacco'),
  'account deletion removes the tobacco row');
reset role;
select is_empty($$ select 1 from public.tobacco where user_id = '22222222-2222-2222-2222-222222222222' $$,
  'nothing of B is left in tobacco');

select * from finish();
rollback;
