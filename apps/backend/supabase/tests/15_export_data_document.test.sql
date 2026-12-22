-- F15 "Export my data": public.export_data_document (the export-data edge function's document). A = 1111... exports,
-- erases health data and exports again; B = 2222... is untouched. Setup runs as postgres; the export runs as
-- service_role (the edge function), the erase as A (authenticated, JWT claims set).
begin;
create extension if not exists pgtap with schema extensions;
select plan(21);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@example.test'),
  ('22222222-2222-2222-2222-222222222222', 'b@example.test');

insert into public.user_settings (user_id, consent_market) values
  ('11111111-1111-1111-1111-111111111111', 'eu'),
  ('22222222-2222-2222-2222-222222222222', 'jp');
insert into public.consents (user_id, purpose, item, consent_version, language, granted, decided_at) values
  ('11111111-1111-1111-1111-111111111111', 'health_processing', null, '1.0-eu', 'en', true, now() - interval '1 day'),
  ('22222222-2222-2222-2222-222222222222', 'health_processing', null, '1.0-jp', 'ja', true, now() - interval '1 day');
insert into public.profile (user_id, birth_year, sex, height_cm, wheelchair) values
  ('11111111-1111-1111-1111-111111111111', 1960, 'female', 165, true),
  ('22222222-2222-2222-2222-222222222222', 1970, 'male', 180, false);
insert into public.checkins (user_id, day, mood, deleted) values
  ('11111111-1111-1111-1111-111111111111', '2026-11-27', 4, false),
  ('11111111-1111-1111-1111-111111111111', '2026-11-26', 2, true),
  ('22222222-2222-2222-2222-222222222222', '2026-11-27', 5, false);
insert into public.tobacco (user_id, status, answered_on, stopped_ago) values
  ('11111111-1111-1111-1111-111111111111', 'former', '2026-11-20', '1to5');
insert into public.focus (user_id, week_start, pillar, action) values
  ('11111111-1111-1111-1111-111111111111', current_date - 1, 'activity', 'walk');

-- Who may call it ---------------------------------------------------------------------------------------------------------

select ok(
  not has_function_privilege('authenticated', 'public.export_data_document(uuid)', 'execute')
  and not has_function_privilege('anon', 'public.export_data_document(uuid)', 'execute'),
  'app users cannot call export_data_document (only the edge function, as the service role)');
select ok(
  has_function_privilege('service_role', 'public.export_data_document(uuid)', 'execute'),
  'the service role can call export_data_document');
select is(
  (select p.prosecdef from pg_proc p where p.oid = 'public.export_data_document(uuid)'::regprocedure),
  false, 'export_data_document is security invoker');

select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$ select public.export_data_document('11111111-1111-1111-1111-111111111111') $$,
  '42501', null, 'a signed-in user cannot call it, not even for themselves');
reset role;

-- The document before an erase ---------------------------------------------------------------------------------------------

set local role service_role;

select is(
  (select jsonb_build_object('format', d -> 'format', 'formatVersion', d -> 'formatVersion', 'userId', d -> 'userId',
                             'healthErase', d -> 'healthErase')
   from public.export_data_document('11111111-1111-1111-1111-111111111111') as d),
  '{"format": "tothe100-server-export", "formatVersion": 1, "userId": "11111111-1111-1111-1111-111111111111",
    "healthErase": {"erasedAt": null}}'::jsonb,
  'the header names the format, its version and the user; no erase yet');
select ok(
  (select (d ->> 'exportedAt')::timestamptz is not null
   from public.export_data_document('11111111-1111-1111-1111-111111111111') as d),
  'the document carries the export time');
select results_eq(
  $$ select k from jsonb_object_keys(public.export_data_document('11111111-1111-1111-1111-111111111111') -> 'tables') as k
     order by k $$,
  $$ select table_name::text from private.user_data_tables where include_in_export order by table_name $$,
  'one section per exported registry table (user_settings and consents included)');
select is(
  public.export_data_document('11111111-1111-1111-1111-111111111111') -> 'tables',
  public.export_user_data('11111111-1111-1111-1111-111111111111') -> 'tables',
  'the tables are exactly export_user_data''s');
select is_empty(
  $$ select 1 from jsonb_each(public.export_data_document('11111111-1111-1111-1111-111111111111') -> 'tables') as t,
       jsonb_array_elements(t.value) as r
     where r ->> 'user_id' <> '11111111-1111-1111-1111-111111111111' $$,
  'only the user''s own rows');
select is(
  jsonb_array_length(public.export_data_document('11111111-1111-1111-1111-111111111111') -> 'tables' -> 'checkins'),
  1, 'before the erase: the live check-in only; the deleted one is not exported (Dr. Fatima R2)');
select is_empty(
  $$ select t.key from jsonb_each(public.export_data_document('11111111-1111-1111-1111-111111111111') -> 'tables') as t,
       jsonb_array_elements(t.value) as r
     where (r ->> 'deleted')::boolean $$,
  'no exported row is a deleted item, in any table');
select is(
  (select jsonb_build_object('status', r -> 'status', 'answered_on', r -> 'answered_on', 'stopped_ago', r -> 'stopped_ago')
   from jsonb_array_elements(public.export_data_document('11111111-1111-1111-1111-111111111111') -> 'tables' -> 'tobacco') as r),
  '{"status": "former", "answered_on": "2026-11-20", "stopped_ago": "1to5"}'::jsonb,
  'the tobacco answer is exported with its answer date and "when did you stop" (architecture 6.3)');
select is(
  (select r -> 'consent_market'
   from jsonb_array_elements(public.export_data_document('11111111-1111-1111-1111-111111111111') -> 'tables' -> 'user_settings') as r),
  '"eu"'::jsonb, 'the consent market is exported');
select ok(public.export_data_document(null) is null, 'no user, no document');
reset role;

-- After "Delete my health information" ----------------------------------------------------------------------------------------

select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
set local role authenticated;
select is(public.erase_my_health_data(gen_random_uuid()), 1, 'A erases the health data');
reset role;

set local role service_role;

select is_empty(
  $$ select r.table_name
     from private.user_data_tables r
     where r.erase_with_health and r.include_in_export
       and jsonb_array_length(
             public.export_data_document('11111111-1111-1111-1111-111111111111') -> 'tables' -> r.table_name) > 0 $$,
  'no erased health row appears, live or tombstone, in any health table');
select is(
  (public.export_data_document('11111111-1111-1111-1111-111111111111') -> 'healthErase' ->> 'erasedAt')::timestamptz,
  (select e.erased_at from private.health_epochs e where e.user_id = '11111111-1111-1111-1111-111111111111'),
  'the document says when the health data was deleted');
select is(
  (select jsonb_build_object('consents', jsonb_array_length(t -> 'consents'),
                             'user_settings', jsonb_array_length(t -> 'user_settings'),
                             'wheelchair', t -> 'profile' -> 0 -> 'wheelchair',
                             'birth_year', t -> 'profile' -> 0 -> 'birth_year')
   from (select public.export_data_document('11111111-1111-1111-1111-111111111111') -> 'tables' as t) as x),
  '{"consents": 1, "user_settings": 1, "wheelchair": null, "birth_year": 1960}'::jsonb,
  'what the erase keeps is still exported: consents, the market, the profile with wheelchair unanswered');
select is(
  jsonb_array_length(public.export_data_document('22222222-2222-2222-2222-222222222222') -> 'tables' -> 'checkins'),
  1, 'the other user''s export is untouched');
reset role;

-- A day saved after the erase is the user's data again.
insert into public.checkins (user_id, day, mood) values ('11111111-1111-1111-1111-111111111111', current_date, 3);
set local role service_role;
select is(
  (select jsonb_agg(r -> 'day')
   from jsonb_array_elements(public.export_data_document('11111111-1111-1111-1111-111111111111') -> 'tables' -> 'checkins') as r),
  jsonb_build_array(to_jsonb(current_date)),
  'a check-in written after the erase is exported (nothing is filtered by date)');
reset role;

select ok(
  (select count(*) = 0 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = 'export_data_document' and p.prosecdef),
  'no security-definer overload was added');

select * from finish();
rollback;
