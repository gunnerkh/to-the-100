-- RF-129 and RF-132: a health erase deletes only once, and not after a later one. erase_my_health_data(p_request_id) runs an id once; a repeat deletes nothing,
-- changes neither the epoch nor the erase time, and gets the epoch that request made, also after another phone's erase.
-- The ids are the user's own, in a table no app role reads, and they go with the account. Two sessions at once:
-- scripts/test-health-erase-locks.sh. The phone half: platform-sync twoPhoneHealthErase.test.ts.
begin;
create extension if not exists pgtap with schema extensions;
select plan(45);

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
select ok(not has_function_privilege('anon', 'public.erase_my_health_data(uuid, integer, bigint)', 'execute')
  and has_function_privilege('authenticated', 'public.erase_my_health_data(uuid, integer, bigint)', 'execute'),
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

-- A request that waited while a later erase ran (RF-132) --------------------------------------------------------------------
-- A user's epoch is 1, erased 10 minutes ago; since then a day was added. Each case says what the phone sends and whether
-- that day is still there afterwards. The answer to a skip is the epoch the phone knew, so it follows the later erase.

create temporary table waits (name text, known integer, age_ms bigint, answer integer, keeps boolean) on commit drop;
insert into waits values
  ('tapped 1 hour ago, before the later erase: skipped', 0, 3600000, 0, true),
  ('tapped 5 minutes ago, after an erase this phone had not heard of', 0, 300000, 2, false),
  ('tapped 1 hour ago, but the phone knew the erase', 1, 3600000, 2, false),
  ('the clock was moved back while it waited', 0, -60000, 2, false),
  ('no known epoch', null, 3600000, 2, false),
  ('no age', 0, null, 2, false),
  ('a known epoch that cannot be', -1, 3600000, 2, false),
  ('an absurd age counts as before the erase, and does not fail', 0, 9223372036854775807, 0, true);
create function pg_temp.wait_case(w waits) returns text language plpgsql as $$
declare
  v_user uuid := gen_random_uuid();
  v_answer integer;
begin
  insert into auth.users (id, email) values (v_user, v_user || '@example.test');
  insert into private.health_epochs (user_id, epoch, erased_at) values (v_user, 1, now() - interval '10 minutes');
  perform pg_temp.add_check_in(v_user, '2026-12-05');
  perform pg_temp.sign_in(v_user::text);
  v_answer := public.erase_my_health_data(gen_random_uuid(), w.known, w.age_ms);
  return v_answer || ' ' || (pg_temp.check_ins(v_user) = 1);
end;
$$;
select is(pg_temp.wait_case(w), w.answer || ' ' || w.keeps, w.name) from waits w;

insert into auth.users (id, email) values ('12900000-0000-4000-8000-00000000000c', 'rf129-c@example.test');
insert into private.health_epochs (user_id, epoch, erased_at)
values ('12900000-0000-4000-8000-00000000000c', 3, now() - interval '10 minutes');
select pg_temp.add_check_in('12900000-0000-4000-8000-00000000000c', '2026-12-05');
select pg_temp.sign_in('12900000-0000-4000-8000-00000000000c');
set local role authenticated;
select is(public.erase_my_health_data('12900000-0000-4000-8000-0000000000c1', 2, 3600000), 2, 'skipped: the answer is the known epoch');
select is(public.erase_my_health_data('12900000-0000-4000-8000-0000000000c1', 2, 3600000), 2, 'the same id again: the same answer');
select is(public.erase_my_health_data('12900000-0000-4000-8000-0000000000c1', 3, 1), 2, 'and also when the phone sends other values');
select throws_ok($$ select public.sync_pull('checkins', null, 500, 2) $$, 'PT409', 'health_erased',
  'the next sync with that epoch tells the phone to follow the later erase');
select throws_ok($$ select public.sync_pull('checkins', null, 500, 3) $$, 'PT403', 'consent_required',
  'after following it gets past the erase check (this test user has no health consent)');
reset role;
select results_eq(
  $$ select epoch, erased_at from private.health_epochs where user_id = '12900000-0000-4000-8000-00000000000c' $$,
  $$ values (3, now() - interval '10 minutes') $$, 'a skip changes neither the epoch nor the erase time');
select is(pg_temp.check_ins('12900000-0000-4000-8000-00000000000c'), 1, 'and deletes nothing');
set local role authenticated;
select is(public.erase_my_health_data('12900000-0000-4000-8000-0000000000c2', 3, 0), 4, 'a new tap deletes as usual');
select is(public.erase_my_health_data('12900000-0000-4000-8000-0000000000c1', 2, 3600000), 2, 'and the skipped id still gets its answer');
select is(public.erase_my_health_data('12900000-0000-4000-8000-0000000000c2', 3, 7200000), 4, 'an id that ran keeps its own epoch');
reset role;
insert into auth.users (id, email) values ('12900000-0000-4000-8000-00000000000d', 'rf129-d@example.test');
select pg_temp.add_check_in('12900000-0000-4000-8000-00000000000d', '2026-12-05');
select pg_temp.sign_in('12900000-0000-4000-8000-00000000000d');
set local role authenticated;
select is(public.erase_my_health_data('12900000-0000-4000-8000-0000000000d1', 0, 3600000), 1, 'no erase on the server yet: it runs, however old');
reset role;
select is(pg_temp.check_ins('12900000-0000-4000-8000-00000000000d'), 0, 'and deletes');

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
