-- RF-129: a health erase deletes only once. erase_my_health_data(p_request_id) runs an id once; a repeat deletes nothing,
-- changes neither the epoch nor the erase time, and gets the epoch that request made, also after another phone's erase.
-- The ids are the user's own, in a table no app role reads, and they go with the account. Two sessions at once:
-- scripts/test-health-erase-locks.sh. The phone half: platform-sync twoPhoneHealthErase.test.ts.
begin;
create extension if not exists pgtap with schema extensions;
select plan(25);

insert into auth.users (id, email) values
  ('12900000-0000-4000-8000-00000000000a', 'rf129-a@example.test'),
  ('12900000-0000-4000-8000-00000000000b', 'rf129-b@example.test');

create function pg_temp.sign_in(p_user text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.add_check_in(p_user uuid, p_day date) returns void language sql as $$
  insert into public.checkins (id, user_id, day, mood) values (gen_random_uuid(), p_user, p_day, 4);
$$;
create function pg_temp.check_ins(p_user uuid) returns integer language sql as $$
  select count(*)::int from public.checkins where user_id = p_user;
$$;

-- Privileges -------------------------------------------------------------------------------------------------------------

select hasnt_function('public', 'erase_my_health_data', array[]::text[], 'the function without a request id is gone');
select ok(not has_function_privilege('anon', 'public.erase_my_health_data(uuid)', 'execute')
  and has_function_privilege('authenticated', 'public.erase_my_health_data(uuid)', 'execute'),
  'signed-in users only');
select ok((select c.relrowsecurity from pg_class c where c.oid = 'private.health_erase_requests'::regclass),
  'row-level security is on for the request ids');
select ok(not has_table_privilege('authenticated', 'private.health_erase_requests', 'select, insert, update, delete')
  and not has_table_privilege('anon', 'private.health_erase_requests', 'select, insert, update, delete'),
  'app roles have no access to the request ids');
select results_eq(
  $$ select include_in_export, erase_with_health from private.user_data_tables where table_name = 'health_erase_requests' $$,
  $$ values (false, false) $$, 'registered: not exported, and not removed by the erase itself');

-- One request, sent twice ------------------------------------------------------------------------------------------------

insert into public.consents (user_id, purpose, consent_version, language, granted, decided_at)
values ('12900000-0000-4000-8000-00000000000a', 'health_processing', '1.0-eu', 'en', true, now() - interval '1 day');
select pg_temp.add_check_in('12900000-0000-4000-8000-00000000000a', '2026-12-01');
select pg_temp.add_check_in('12900000-0000-4000-8000-00000000000b', '2026-12-01');

select pg_temp.sign_in('12900000-0000-4000-8000-00000000000a');
set local role authenticated;
select throws_ok($$ select public.erase_my_health_data(null) $$, '22023', null, 'a request without an id is refused');
reset role;
select is(pg_temp.check_ins('12900000-0000-4000-8000-00000000000a'), 1, 'and deletes nothing');

set local role authenticated;
select is(public.erase_my_health_data('12900000-0000-4000-8000-0000000000a1'), 1, 'A''s first request makes epoch 1');
reset role;
select is(pg_temp.check_ins('12900000-0000-4000-8000-00000000000a'), 0, 'and deletes A''s health data');

-- The answer was lost. Since then A's other phone added a day. (now() stands still in a transaction, so the erase time is
-- moved back to see whether a repeat writes it.)
select pg_temp.add_check_in('12900000-0000-4000-8000-00000000000a', '2026-12-02');
update private.health_epochs set erased_at = '2026-12-01 10:00+00' where user_id = '12900000-0000-4000-8000-00000000000a';
set local role authenticated;
select is(public.erase_my_health_data('12900000-0000-4000-8000-0000000000a1'), 1, 'the repeat gets the same epoch');
reset role;
select is(pg_temp.check_ins('12900000-0000-4000-8000-00000000000a'), 1, 'and deletes nothing');
select results_eq(
  $$ select epoch, erased_at from private.health_epochs where user_id = '12900000-0000-4000-8000-00000000000a' $$,
  $$ values (1, '2026-12-01 10:00+00'::timestamptz) $$, 'the epoch and the erase time stay');

-- The other phone's own erase, then the first request once more ------------------------------------------------------------

set local role authenticated;
select is(public.erase_my_health_data('12900000-0000-4000-8000-0000000000a2'), 2, 'another request makes epoch 2');
reset role;
select is(pg_temp.check_ins('12900000-0000-4000-8000-00000000000a'), 0, 'and deletes the newer day too');
select pg_temp.add_check_in('12900000-0000-4000-8000-00000000000a', '2026-12-03');
set local role authenticated;
select is(public.erase_my_health_data('12900000-0000-4000-8000-0000000000a1'), 1,
  'the first request still gets epoch 1, not 2: its phone must follow the later erase');
select is(public.erase_my_health_data('12900000-0000-4000-8000-0000000000a2'), 2, 'and the second one gets 2');
reset role;
select is(pg_temp.check_ins('12900000-0000-4000-8000-00000000000a'), 1, 'neither repeat deletes');
select is((select epoch from private.health_epochs where user_id = '12900000-0000-4000-8000-00000000000a'), 2,
  'the current epoch stays 2');
select is((select count(*)::int from public.consents where user_id = '12900000-0000-4000-8000-00000000000a' and granted), 1,
  'the health consent is as it was');

-- Another user, the same id ------------------------------------------------------------------------------------------------

select is(pg_temp.check_ins('12900000-0000-4000-8000-00000000000b'), 1, 'A''s erases left B alone');
select pg_temp.sign_in('12900000-0000-4000-8000-00000000000b');
set local role authenticated;
select is(public.erase_my_health_data('12900000-0000-4000-8000-0000000000a1'), 1, 'an id counts per user: B''s erase runs');
reset role;
select is(pg_temp.check_ins('12900000-0000-4000-8000-00000000000b'), 0, 'and deletes B''s health data');

-- Export and account deletion -----------------------------------------------------------------------------------------------

set local role service_role;
select ok(public.export_data_document('12900000-0000-4000-8000-00000000000a')::text not like '%12900000-0000-4000-8000-0000000000a1%',
  'the export holds no request id');
select lives_ok($$ select public.delete_user_data('12900000-0000-4000-8000-00000000000a') $$, 'A''s account data is deleted');
reset role;
select results_eq(
  $$ select user_id::text, count(*)::int from private.health_erase_requests
     where user_id in ('12900000-0000-4000-8000-00000000000a', '12900000-0000-4000-8000-00000000000b') group by user_id $$,
  $$ values ('12900000-0000-4000-8000-00000000000b', 1) $$, 'A''s request ids went with it, B''s stay');

select * from finish();
rollback;
