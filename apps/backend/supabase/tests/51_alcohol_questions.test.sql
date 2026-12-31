-- The three alcohol questions (2f; migration 20270117100000; docs/compliance/alcohol-questions-2026-12-27.md, section 5):
-- the app's own choices only, taken without an alcohol "yes" (a phone that was offline), a deleted answer that keeps
-- nothing, own rows only, the health agreement, the export and both deletions. The rest of setup_answers: 40.
-- A = 1111... (consent, two phones, erases), B = 2222... (consent), C = 3333... (no health consent).
begin;
create extension if not exists pgtap with schema extensions;
select plan(24);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@example.test'),
  ('22222222-2222-2222-2222-222222222222', 'b@example.test'),
  ('33333333-3333-3333-3333-333333333333', 'c@example.test');
insert into public.user_settings (user_id, consent_market)
  select u.id, 'eu' from auth.users u where u.email like '%@example.test';
insert into public.consents (user_id, purpose, consent_version, language, granted, decided_at)
  select u.id, 'health_processing', '1.0-eu', 'en', true, now() - interval '1 day'
  from auth.users u where u.id in ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222');
insert into public.setup_answers (id, user_id, question, answer) values
  ('f4800000-0000-0000-0000-0000000000b1', '22222222-2222-2222-2222-222222222222', 'alcohol_days', '3'),
  ('f4800000-0000-0000-0000-0000000000b2', '22222222-2222-2222-2222-222222222222', 'alcohol_usual', '2'),
  ('f4800000-0000-0000-0000-0000000000b3', '22222222-2222-2222-2222-222222222222', 'alcohol_most', '4to5');

create temporary table pushes (name text primary key, result jsonb) on commit drop;
grant select, insert on pushes to authenticated;
create function pg_temp.reason(p_id text) returns text
language sql as $$
  select r ->> 'reason' from pushes, jsonb_array_elements(result -> 'rejected') as r where name = 'bad' and r ->> 'id' = p_id;
$$;

-- Exact choices -------------------------------------------------------------------------------------------------------

-- Every choice the app offers, one test per question.
create function pg_temp.store_each(p_question text, p_answers text[]) returns integer
language plpgsql as $$
declare
  v_answer text;
  v_stored integer := 0;
begin
  foreach v_answer in array p_answers loop
    insert into public.setup_answers (user_id, question, answer)
      values ('33333333-3333-3333-3333-333333333333', p_question, v_answer);
    delete from public.setup_answers where user_id = '33333333-3333-3333-3333-333333333333';
    v_stored := v_stored + 1;
  end loop;
  return v_stored;
end;
$$;
select is(pg_temp.store_each('alcohol_days', array['lessThan1', '1', '2', '3', '4', '5', '6', '7', 'notSure']), 9,
  'alcohol_days: all nine choices are accepted');
select is(pg_temp.store_each('alcohol_usual', array['upTo1', '2', '3', '4to5', '6plus', 'notSure']), 6,
  'alcohol_usual: all six choices are accepted');
select is(pg_temp.store_each('alcohol_most', array['none', 'upTo1', '2', '3', '4to5', '6plus', 'notSure']), 7,
  'alcohol_most: all seven choices are accepted');
select is(
  pg_temp.store_each('alcohol', array['noOrRarely', 'yes'])
    + pg_temp.store_each('main_focus', array['energy', 'sleep', 'stress', 'fitness', 'eating', 'quitSmoking', 'drinkLess', 'notSure']),
  10, 'the two older questions keep their choices');

select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
set local role authenticated;

-- One refused choice per question ('none' belongs to alcohol_most only), then what is refused for every question.
insert into pushes values ('bad', public.sync_push('setup_answers', $$[
  {"op": "insert", "record": {"id": "f4800000-0000-0000-0000-000000000001", "question": "alcohol_days", "answer": "8", "deleted": false}},
  {"op": "insert", "record": {"id": "f4800000-0000-0000-0000-000000000002", "question": "alcohol_usual", "answer": "none", "deleted": false}},
  {"op": "insert", "record": {"id": "f4800000-0000-0000-0000-000000000003", "question": "alcohol_most", "answer": "two bottles", "deleted": false}},
  {"op": "insert", "record": {"id": "f4800000-0000-0000-0000-000000000004", "question": "alcohol_days", "answer": null, "deleted": false}},
  {"op": "insert", "record": {"id": "f4800000-0000-0000-0000-000000000005", "question": "alcohol_heavy_day", "answer": "yes", "deleted": false}}]$$));
select is(pg_temp.reason('f4800000-0000-0000-0000-000000000001'), 'invalid', 'alcohol_days: 8 is refused');
select is(pg_temp.reason('f4800000-0000-0000-0000-000000000002'), 'invalid', 'alcohol_usual: "none" is refused');
select is(pg_temp.reason('f4800000-0000-0000-0000-000000000003'), 'invalid', 'alcohol_most: free text is refused');
select is(pg_temp.reason('f4800000-0000-0000-0000-000000000004'), 'invalid', 'a live row without an answer is refused');
select is(pg_temp.reason('f4800000-0000-0000-0000-000000000005'), 'invalid', 'a conclusion can''t be stored as a question');

-- Without an alcohol "yes" --------------------------------------------------------------------------------------------

-- Phone A saved "No or rarely"; phone B was offline and sends its three answers now.
insert into pushes values ('phone_a', public.sync_push('setup_answers', $$[
  {"op": "insert", "record": {"id": "f4800000-0000-0000-0000-0000000000a0", "question": "alcohol", "answer": "noOrRarely",
   "deleted": false, "device_id": "phone-a"}}]$$));
insert into pushes values ('phone_b', public.sync_push('setup_answers', $$[
  {"op": "insert", "record": {"id": "f4800000-0000-0000-0000-0000000000a1", "question": "alcohol_days", "answer": "6",
   "deleted": false, "device_id": "phone-b"}},
  {"op": "insert", "record": {"id": "f4800000-0000-0000-0000-0000000000a2", "question": "alcohol_usual", "answer": "6plus",
   "deleted": false, "device_id": "phone-b"}},
  {"op": "insert", "record": {"id": "f4800000-0000-0000-0000-0000000000a3", "question": "alcohol_most", "answer": "notSure",
   "deleted": false, "device_id": "phone-b"}}]$$));
select results_eq(
  $$ select jsonb_array_length(result -> 'accepted'), jsonb_array_length(result -> 'rejected') from pushes where name = 'phone_b' $$,
  $$ values (3, 0) $$,
  'the three answers are taken although the alcohol answer is "No or rarely": the app deletes them later');
select is((select (result -> 'accepted' -> 0) - 'updated_at' from pushes where name = 'phone_b'),
  '{"id": "f4800000-0000-0000-0000-0000000000a1", "question": "alcohol_days", "answer": "6", "deleted": false,
    "device_id": "phone-b"}'::jsonb,
  'the wire record: the question, the chosen answer and the sync fields, nothing else');

-- Deleting ------------------------------------------------------------------------------------------------------------

-- The app sends the answer as null; an answer sent with the delete isn't kept either.
insert into pushes values ('delete', public.sync_push('setup_answers', $$[
  {"op": "update", "record": {"id": "f4800000-0000-0000-0000-0000000000a1", "question": "alcohol_days", "answer": null, "deleted": true}},
  {"op": "update", "record": {"id": "f4800000-0000-0000-0000-0000000000a2", "question": "alcohol_usual", "answer": "6plus", "deleted": true}}]$$));
select results_eq(
  $$ select question, answer, deleted from public.setup_answers where question like 'alcohol\_%' order by question $$,
  $$ values ('alcohol_days', null, true), ('alcohol_most', 'notSure', false), ('alcohol_usual', null, true) $$,
  'a deleted answer keeps the question and no answer');
insert into pushes values ('late', public.sync_push('setup_answers', $$[{"op": "update", "record": {
  "id": "f4800000-0000-0000-0000-0000000000a1", "question": "alcohol_days", "answer": "6", "deleted": false}}]$$));
select is((select result -> 'accepted' -> 0 -> 'deleted' from pushes where name = 'late'), 'true'::jsonb,
  'a late change of a deleted answer doesn''t bring it back');

-- Another person ------------------------------------------------------------------------------------------------------

select is_empty($$ select 1 from public.setup_answers where user_id = '22222222-2222-2222-2222-222222222222' $$,
  'A can''t read B''s answers');
insert into pushes values ('foreign', public.sync_push('setup_answers', $$[
  {"op": "update", "record": {"id": "f4800000-0000-0000-0000-0000000000b1", "answer": "7"}}]$$));
select is((select result -> 'dropped' from pushes where name = 'foreign'), '["f4800000-0000-0000-0000-0000000000b1"]'::jsonb,
  'sync_push can''t change B''s answer');
select throws_ok($$ insert into public.setup_answers (user_id, question, answer) values
    ('22222222-2222-2222-2222-222222222222', 'alcohol_days', '7') $$,
  '42501', null, 'A can''t write for B');

-- No agreement --------------------------------------------------------------------------------------------------------

select set_config('request.jwt.claims',
  '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}', true);
select throws_ok(
  $$ select public.sync_push('setup_answers', '[{"op": "insert", "record": {"id": "f4800000-0000-0000-0000-0000000000c1",
     "question": "alcohol_days", "answer": "2", "deleted": false}}]'::jsonb) $$,
  'PT403', 'consent_required', 'no health agreement: the answers are not taken');
reset role;

-- Export --------------------------------------------------------------------------------------------------------------

set local role service_role;
create temporary table exports on commit drop as
  select 'a' as person, public.export_user_data('11111111-1111-1111-1111-111111111111') -> 'tables' -> 'setup_answers' as rows
  union all select 'b', public.export_user_data('22222222-2222-2222-2222-222222222222') -> 'tables' -> 'setup_answers';
select set_eq(
  $$ select r ->> 'question' as question, r ->> 'answer' as answer from exports, jsonb_array_elements(rows) as r where person = 'b' $$,
  $$ values ('alcohol_days', '3'), ('alcohol_usual', '2'), ('alcohol_most', '4to5') $$,
  'the export has the three questions with the chosen answers');
select set_eq(
  $$ select r ->> 'question' as question, r ->> 'answer' as answer from exports, jsonb_array_elements(rows) as r where person = 'a' $$,
  $$ values ('alcohol', 'noOrRarely'), ('alcohol_most', 'notSure') $$,
  'and no deleted answer');
reset role;

-- Delete my health information, then the account -----------------------------------------------------------------------

select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
set local role authenticated;
select is(public.erase_my_health_data(gen_random_uuid()), 1, 'A deletes the health information');
select throws_ok(
  $$ select public.sync_push('setup_answers', '[{"op": "insert", "record": {"id": "f4800000-0000-0000-0000-0000000000e1",
     "question": "alcohol_days", "answer": "6", "deleted": false}}]'::jsonb, 0) $$,
  'PT409', 'health_erased', 'a phone that has not seen the delete can''t send the answers back');
reset role;
select is_empty($$ select 1 from public.setup_answers where user_id = '11111111-1111-1111-1111-111111111111' $$,
  'every answer is gone, the deleted rows too');
select is((select count(*)::int from public.setup_answers where user_id = '22222222-2222-2222-2222-222222222222'), 3,
  'B''s answers are untouched');

set local role service_role;
select public.delete_user_data('22222222-2222-2222-2222-222222222222');
reset role;
select is_empty($$ select 1 from public.setup_answers where user_id = '22222222-2222-2222-2222-222222222222' $$,
  'the account deletion removes them');

select * from finish();
rollback;
