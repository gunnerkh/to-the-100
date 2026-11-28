-- Export and deletion through the table registry. Only the service role (edge functions) may
-- call them. Deleting A removes every row that points at A and leaves B untouched.
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@example.test'),
  ('22222222-2222-2222-2222-222222222222', 'b@example.test');

insert into public.profile (user_id, birth_year) values
  ('11111111-1111-1111-1111-111111111111', 1960),
  ('22222222-2222-2222-2222-222222222222', 1970);
insert into public.checkins (user_id, day, mood) values
  ('11111111-1111-1111-1111-111111111111', '2026-11-27', 4),
  ('11111111-1111-1111-1111-111111111111', '2026-11-28', 3),
  ('22222222-2222-2222-2222-222222222222', '2026-11-28', 5);
insert into public.consents (user_id, purpose, consent_version, granted, decided_at) values
  ('11111111-1111-1111-1111-111111111111', 'health_processing', 'v1', true, now()),
  ('22222222-2222-2222-2222-222222222222', 'health_processing', 'v1', true, now());
-- Links in both directions, so deletion must clear A as owner and as buddy.
insert into public.buddies (user_id, buddy_user_id, share_score) values
  ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', true),
  ('22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', true);

-- App users cannot call either function, not even for themselves.
select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$ select public.export_user_data('11111111-1111-1111-1111-111111111111') $$,
  '42501', null, 'authenticated users cannot call export_user_data');
select throws_ok($$ select * from public.delete_user_data('11111111-1111-1111-1111-111111111111') $$,
  '42501', null, 'authenticated users cannot call delete_user_data');

reset role;
set local role service_role;

create temporary table export_a on commit drop as
  select public.export_user_data('11111111-1111-1111-1111-111111111111') as doc;

select results_eq(
  $$ select k from export_a, jsonb_object_keys(doc -> 'tables') as k order by k $$,
  $$ select table_name from private.user_data_tables where include_in_export order by table_name $$,
  'export has one section per registered table');
select is_empty(
  $$ select 1 from export_a, jsonb_each(doc -> 'tables') as t, jsonb_array_elements(t.value) as r
     where r ->> 'user_id' <> '11111111-1111-1111-1111-111111111111' $$,
  'export contains only the user''s own rows');
select is((select jsonb_array_length(doc -> 'tables' -> 'checkins') from export_a), 2,
  'export includes every check-in of the user');
select is((select jsonb_array_length(doc -> 'tables' -> 'buddies') from export_a), 1,
  'export includes the links the user owns, not the other person''s settings');

select is(
  (select sum(rows_deleted)::int from public.delete_user_data('11111111-1111-1111-1111-111111111111')),
  6, 'deletion removes profile, 2 check-ins, consent and both buddy links');
select is_empty(
  $$ select 1 from jsonb_each(
       public.export_user_data('11111111-1111-1111-1111-111111111111') -> 'tables') as t
     where jsonb_array_length(t.value) > 0 $$,
  'nothing is left for the deleted user');
select is_empty(
  $$ select 1 from public.buddies where buddy_user_id = '11111111-1111-1111-1111-111111111111' $$,
  'links where the deleted user was the buddy are gone too');
select results_eq(
  $$ select (select count(*) from public.profile), (select count(*) from public.checkins),
            (select count(*) from public.consents) $$,
  $$ values (1::bigint, 1::bigint, 1::bigint) $$,
  'the other user''s rows are untouched');

select * from finish();
rollback;
