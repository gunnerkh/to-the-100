-- Setup answers and the review day (RF-210 part A; docs/architecture/rf210-answers-sync.md; migration 20270106100000):
-- fixed choices only, one live row per question and per from_day with the last change winning across two phones, the
-- health agreement, no stale answers after "Delete my health information" (which keeps the review day), the export and
-- the account deletion. Own rows only: 02. The registry, tombstone and natural key guards: 14, 19 and 34.
-- A = 1111... (consent, two phones, erases), B = 2222... (consent), C = 3333... (no health consent).
begin;
create extension if not exists pgtap with schema extensions;
select plan(39);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@example.test'),
  ('22222222-2222-2222-2222-222222222222', 'b@example.test'),
  ('33333333-3333-3333-3333-333333333333', 'c@example.test');
insert into public.user_settings (user_id, consent_market)
  select u.id, 'eu' from auth.users u where u.email like '%@example.test';
insert into public.consents (user_id, purpose, consent_version, language, granted, decided_at)
  select u.id, 'health_processing', '1.0-eu', 'en', true, now() - interval '1 day'
  from auth.users u where u.id in ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222');
insert into public.setup_answers (user_id, question, answer) values
  ('22222222-2222-2222-2222-222222222222', 'alcohol', 'noOrRarely');
insert into public.review_days (user_id, from_day, day) values
  ('22222222-2222-2222-2222-222222222222', '2026-12-27', 'sat');

create temporary table pushes (name text primary key, result jsonb) on commit drop;
grant select, insert on pushes to authenticated;

-- Schema --------------------------------------------------------------------------------------------------------------

select is(public.sync_table_mode('setup_answers'), 'edit', 'setup_answers syncs in edit mode');
select is(public.sync_table_mode('review_days'), 'edit', 'review_days syncs in edit mode');
select is(public.sync_natural_key('setup_answers'), '{question}'::text[], 'one live answer per question');
select is(public.sync_natural_key('review_days'), '{from_day}'::text[], 'one live review day per from_day');
select results_eq(
  $$ select table_name::text collate "default", erase_with_health, include_in_export from private.user_data_tables
     where table_name in ('setup_answers', 'review_days') order by 1 $$,
  $$ values ('review_days', false, true), ('setup_answers', true, true) $$,
  'both are exported; the health delete takes the setup answers and keeps the review day');
select ok(public.sync_table_needs_health_consent('setup_answers') and public.sync_table_needs_health_consent('review_days'),
  'both need the health agreement to sync');

-- Exact choices -------------------------------------------------------------------------------------------------------

select lives_ok(
  $$ do $do$
     declare v text;
     begin
       foreach v in array array['noOrRarely', 'yes'] loop
         insert into public.setup_answers (user_id, question, answer) values ('33333333-3333-3333-3333-333333333333', 'alcohol', v);
         delete from public.setup_answers where user_id = '33333333-3333-3333-3333-333333333333';
       end loop;
       foreach v in array array['energy', 'sleep', 'stress', 'fitness', 'eating', 'quitSmoking', 'drinkLess', 'notSure'] loop
         insert into public.setup_answers (user_id, question, answer) values ('33333333-3333-3333-3333-333333333333', 'main_focus', v);
         delete from public.setup_answers where user_id = '33333333-3333-3333-3333-333333333333';
       end loop;
       foreach v in array array['sat', 'sun', 'mon'] loop
         insert into public.review_days (user_id, from_day, day) values ('33333333-3333-3333-3333-333333333333', '2026-12-27', v);
         delete from public.review_days where user_id = '33333333-3333-3333-3333-333333333333';
       end loop;
     end $do$ $$,
  'every choice the app offers is accepted');

select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
set local role authenticated;

insert into pushes values ('bad_answers', public.sync_push('setup_answers', $$[
  {"op": "insert", "record": {"id": "f4000000-0000-0000-0000-000000000001", "question": "alcohol", "answer": "sleep", "deleted": false}},
  {"op": "insert", "record": {"id": "f4000000-0000-0000-0000-000000000002", "question": "main_focus", "answer": "my back hurts", "deleted": false}},
  {"op": "insert", "record": {"id": "f4000000-0000-0000-0000-000000000003", "question": "why", "answer": "yes", "deleted": false}},
  {"op": "insert", "record": {"id": "f4000000-0000-0000-0000-000000000004", "question": "why", "answer": null, "deleted": true}},
  {"op": "insert", "record": {"id": "f4000000-0000-0000-0000-000000000005", "question": "alcohol", "answer": null, "deleted": false}},
  {"op": "insert", "record": {"id": "f4000000-0000-0000-0000-000000000006", "question": null, "answer": "yes", "deleted": false}}]$$));
select is(
  (select array_agg(r ->> 'reason') from pushes, jsonb_array_elements(result -> 'rejected') as r where name = 'bad_answers'),
  array_fill('invalid'::text, array[6]),
  'refused: another question''s answer, free text, an unknown question (also deleted), no answer, no question');
insert into pushes values ('bad_days', public.sync_push('review_days', $$[
  {"op": "insert", "record": {"id": "f4000000-0000-0000-0000-000000000011", "from_day": "2026-12-27", "day": "wed", "deleted": false}},
  {"op": "insert", "record": {"id": "f4000000-0000-0000-0000-000000000012", "from_day": "2026-12-27", "day": null, "deleted": false}},
  {"op": "insert", "record": {"id": "f4000000-0000-0000-0000-000000000013", "from_day": null, "day": "mon", "deleted": false}},
  {"op": "insert", "record": {"id": "f4000000-0000-0000-0000-000000000014", "from_day": "2026-02-30", "day": "mon", "deleted": false}}]$$));
select is(
  (select array_agg(r ->> 'reason') from pushes, jsonb_array_elements(result -> 'rejected') as r where name = 'bad_days'),
  array_fill('invalid'::text, array[4]),
  'refused: a day the app does not offer, no day, no date, a date that does not exist');

-- `from_day` is at most 14 days ahead (a phone with a wrong clock).
insert into pushes values ('too_far', public.sync_push('review_days', jsonb_build_array(jsonb_build_object('op', 'insert',
  'record', jsonb_build_object('id', 'f4000000-0000-0000-0000-000000000015', 'from_day', current_date + 15, 'day', 'mon',
                               'deleted', false)))));
select is((select result -> 'rejected' from pushes where name = 'too_far'),
  '[{"id": "f4000000-0000-0000-0000-000000000015", "reason": "invalid"}]'::jsonb,
  'refused: a review day that counts from 15 days ahead');
reset role;
select lives_ok(
  $$ do $do$
     begin
       insert into public.review_days (user_id, from_day, day) values ('33333333-3333-3333-3333-333333333333', current_date + 14, 'mon');
       delete from public.review_days where user_id = '33333333-3333-3333-3333-333333333333';
     end $do$ $$,
  'accepted: 14 days ahead');
set local role authenticated;

-- Two phones ----------------------------------------------------------------------------------------------------------

insert into pushes values ('phone_a', public.sync_push('setup_answers', $$[
  {"op": "insert", "record": {"id": "f4000000-0000-0000-0000-0000000000a1", "question": "alcohol", "answer": "yes",
   "deleted": false, "device_id": "phone-a"}},
  {"op": "insert", "record": {"id": "f4000000-0000-0000-0000-0000000000a2", "question": "main_focus", "answer": "sleep",
   "deleted": false, "device_id": "phone-a"}}]$$));
select is(
  (select (result -> 'accepted' -> 0) - 'updated_at' from pushes where name = 'phone_a'),
  '{"id": "f4000000-0000-0000-0000-0000000000a1", "question": "alcohol", "answer": "yes", "deleted": false,
    "device_id": "phone-a"}'::jsonb,
  'the wire record: question, answer and the sync fields, no user_id');
insert into pushes values ('phone_b', public.sync_push('setup_answers', $$[
  {"op": "insert", "record": {"id": "f4000000-0000-0000-0000-0000000000b2", "question": "main_focus", "answer": "stress",
   "deleted": false, "device_id": "phone-b"}}]$$));
select is(
  (select jsonb_build_object('from', result -> 'rekeyed' -> 0 -> 'from_id', 'id', result -> 'rekeyed' -> 0 -> 'record' -> 'id',
                             'answer', result -> 'rekeyed' -> 0 -> 'record' -> 'answer') from pushes where name = 'phone_b'),
  '{"from": "f4000000-0000-0000-0000-0000000000b2", "id": "f4000000-0000-0000-0000-0000000000a2", "answer": "stress"}'::jsonb,
  'the same question from a second phone lands on the one live row');
select results_eq(
  $$ select question, answer from public.setup_answers order by question $$,
  $$ values ('alcohol', 'yes'), ('main_focus', 'stress') $$,
  'the last change wins, and the other phone''s other answer stays');

insert into pushes values ('days_a', public.sync_push('review_days', $$[
  {"op": "insert", "record": {"id": "f4000000-0000-0000-0000-0000000000c1", "from_day": "2026-11-20", "day": "sun",
   "deleted": false, "device_id": "phone-a"}},
  {"op": "insert", "record": {"id": "f4000000-0000-0000-0000-0000000000c2", "from_day": "2027-01-04", "day": "mon",
   "deleted": false, "device_id": "phone-a"}}]$$));
select is(
  (select (result -> 'accepted' -> 1) - 'updated_at' from pushes where name = 'days_a'),
  '{"id": "f4000000-0000-0000-0000-0000000000c2", "from_day": "2027-01-04", "day": "mon", "deleted": false,
    "device_id": "phone-a"}'::jsonb,
  'the wire record: from_day, day and the sync fields; a day ahead is fine');
insert into pushes values ('days_b', public.sync_push('review_days', $$[
  {"op": "insert", "record": {"id": "f4000000-0000-0000-0000-0000000000d2", "from_day": "2027-01-04", "day": "sat",
   "deleted": false, "device_id": "phone-b"}}]$$));
select is((select result -> 'rekeyed' -> 0 -> 'record' ->> 'id' from pushes where name = 'days_b'),
  'f4000000-0000-0000-0000-0000000000c2', 'the same from_day from a second phone lands on the one live row');
select results_eq(
  $$ select from_day, day from public.review_days order by from_day $$,
  $$ values ('2026-11-20'::date, 'sun'), ('2027-01-04'::date, 'sat') $$,
  'each change keeps its own row, so earlier weeks keep their day');

-- A deleted row keeps its key and nothing the person chose, and can be answered again.
insert into pushes values ('delete', public.sync_push('setup_answers', $$[{"op": "update", "record": {
  "id": "f4000000-0000-0000-0000-0000000000a1", "question": "alcohol", "answer": "yes", "deleted": true}}]$$));
select is((select (result -> 'accepted' -> 0) - '{updated_at,device_id}'::text[] from pushes where name = 'delete'),
  '{"id": "f4000000-0000-0000-0000-0000000000a1", "question": "alcohol", "answer": null, "deleted": true}'::jsonb,
  'a deleted setup answer keeps no answer');
insert into pushes values ('again', public.sync_push('setup_answers', $$[{"op": "insert", "record": {
  "id": "f4000000-0000-0000-0000-0000000000a3", "question": "alcohol", "answer": "noOrRarely", "deleted": false}}]$$));
select is(jsonb_array_length((select result -> 'accepted' from pushes where name = 'again')), 1,
  'the question can be answered again after that');
insert into pushes values ('delete_day', public.sync_push('review_days', $$[{"op": "update", "record": {
  "id": "f4000000-0000-0000-0000-0000000000c1", "from_day": "2026-11-20", "day": "sun", "deleted": true}}]$$));
select is((select result -> 'accepted' -> 0 -> 'day' from pushes where name = 'delete_day'), 'null'::jsonb,
  'a deleted review day keeps no day');

-- Another person's rows.
reset role;
create temporary table b_rows on commit drop as
  select (select id from public.setup_answers where user_id = '22222222-2222-2222-2222-222222222222') as answer_id,
         (select id from public.review_days where user_id = '22222222-2222-2222-2222-222222222222') as day_id;
grant select on b_rows to authenticated;
set local role authenticated;
insert into pushes values ('foreign_answer', public.sync_push('setup_answers', jsonb_build_array(jsonb_build_object(
  'op', 'update', 'record', jsonb_build_object('id', (select answer_id from b_rows), 'answer', 'yes')))));
insert into pushes values ('foreign_day', public.sync_push('review_days', jsonb_build_array(jsonb_build_object(
  'op', 'update', 'record', jsonb_build_object('id', (select day_id from b_rows), 'day', 'mon')))));
select is((select result -> 'dropped' from pushes where name = 'foreign_answer'),
  jsonb_build_array((select answer_id::text from b_rows)), 'sync_push cannot change another person''s setup answer');
select is((select result -> 'dropped' from pushes where name = 'foreign_day'),
  jsonb_build_array((select day_id::text from b_rows)), 'sync_push cannot change another person''s review day');

-- Pull ------------------------------------------------------------------------------------------------------------------

reset role;
alter table public.setup_answers disable trigger user;
alter table public.review_days disable trigger user;
update public.setup_answers set updated_at = now() - interval '1 hour';
update public.review_days set updated_at = now() - interval '1 hour';
alter table public.setup_answers enable trigger user;
alter table public.review_days enable trigger user;
set local role authenticated;
select set_eq(
  $$ select r ->> 'question' as question, r ->> 'answer' as answer from jsonb_array_elements(public.sync_pull('setup_answers', null, 100) -> 'records') as r $$,
  $$ values ('alcohol', null), ('alcohol', 'noOrRarely'), ('main_focus', 'stress') $$,
  'a new phone gets A''s answers and the deleted row, nothing of B');
select set_eq(
  $$ select r ->> 'from_day' as from_day, r ->> 'day' as day from jsonb_array_elements(public.sync_pull('review_days', null, 100) -> 'records') as r $$,
  $$ values ('2026-11-20', null), ('2027-01-04', 'sat') $$,
  'a new phone gets A''s review days, nothing of B');

-- No agreement --------------------------------------------------------------------------------------------------------------

select set_config('request.jwt.claims',
  '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}', true);
select throws_ok($$ select public.sync_push('setup_answers', '[]'::jsonb) $$, 'PT403', 'consent_required',
  'no health agreement: setup answers are not taken');
select throws_ok($$ select public.sync_pull('setup_answers', null, 10) $$, 'PT403', 'consent_required',
  'no health agreement: setup answers are not sent');
select throws_ok($$ select public.sync_push('review_days', '[]'::jsonb) $$, 'PT403', 'consent_required',
  'no health agreement: the review day is not taken');
select throws_ok($$ select public.sync_pull('review_days', null, 10) $$, 'PT403', 'consent_required',
  'no health agreement: the review day is not sent');
reset role;

-- Export ----------------------------------------------------------------------------------------------------------------

set local role service_role;
create temporary table export_a on commit drop as
  select public.export_user_data('11111111-1111-1111-1111-111111111111') -> 'tables' as tables;
select set_eq(
  $$ select r ->> 'question' as question, r ->> 'answer' as answer from export_a, jsonb_array_elements(tables -> 'setup_answers') as r $$,
  $$ values ('alcohol', 'noOrRarely'), ('main_focus', 'stress') $$,
  'the export has A''s live setup answers only');
select set_eq(
  $$ select r ->> 'from_day' as from_day, r ->> 'day' as day from export_a, jsonb_array_elements(tables -> 'review_days') as r $$,
  $$ values ('2027-01-04', 'sat') $$,
  'the export has A''s live review days only');
reset role;

-- Delete my health information ------------------------------------------------------------------------------------------

select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
set local role authenticated;
select is(public.erase_my_health_data(gen_random_uuid()), 1, 'A deletes the health information');
select is_empty($$ select 1 from public.setup_answers $$, 'every setup answer is gone, the deleted row too');
select results_eq($$ select day from public.review_days where not deleted $$, $$ values ('sat') $$, 'the review day stays');
select throws_ok(
  $$ select public.sync_push('setup_answers', '[{"op": "insert", "record": {"id": "f4000000-0000-0000-0000-0000000000e1", "question": "main_focus", "answer": "sleep", "deleted": false}}]'::jsonb, 0) $$,
  'PT409', 'health_erased', 'a phone that has not seen the delete cannot send old answers back');
select throws_ok($$ select public.sync_pull('setup_answers', null, 10, 0) $$, 'PT409', 'health_erased',
  'and it learns of the delete when it asks for them');
select lives_ok($$ select public.sync_push('review_days', '[]'::jsonb, 0) $$,
  'the review day is a setting: that phone can still send it');
reset role;
select is((select count(*)::int from public.setup_answers where user_id = '22222222-2222-2222-2222-222222222222'), 1,
  'B''s setup answer is untouched');

-- Delete the account ------------------------------------------------------------------------------------------------------

set local role service_role;
select public.delete_user_data('22222222-2222-2222-2222-222222222222');
reset role;
select is_empty(
  $$ select 1 from public.setup_answers where user_id = '22222222-2222-2222-2222-222222222222'
     union all select 1 from public.review_days where user_id = '22222222-2222-2222-2222-222222222222' $$,
  'account deletion removes both');
select is((select count(*)::int from public.review_days where user_id = '11111111-1111-1111-1111-111111111111'), 2,
  'and leaves A''s rows alone');

select * from finish();
rollback;
