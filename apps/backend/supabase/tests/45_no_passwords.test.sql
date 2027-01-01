-- SEC-001 (architecture 8.1): no write to auth.users leaves a password, and an email change is
-- refused. The same against the real auth server, in every
-- order of events: scripts/test-sign-in-takeover.sh. A later type change of the columns, which only the table's owner may
-- do: scripts/test-launch-sign-in-check.sh.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(16);

-- tgtype 23: before, for each row, insert and update.
select is(
  (select tgenabled::text || ' ' || tgtype from pg_trigger
    where tgrelid = 'auth.users'::regclass and tgname = 'keep_no_password' and tgfoid = 'private.keep_no_password()'::regprocedure),
  'O 23', 'keep_no_password is on auth.users and switched on, for every insert and update');
select is(
  (select tgenabled::text || ' ' || tgtype from pg_trigger
    where tgrelid = 'auth.users'::regclass and tgname = 'refuse_email_change' and tgfoid = 'private.refuse_email_change()'::regprocedure),
  'O 23', 'refuse_email_change too');
-- A column named in a trigger's definition can't change its type any more, so an upgrade of Auth could fail on it.
select is(
  (select count(*) from pg_trigger
    where tgrelid = 'auth.users'::regclass and tgfoid in (select oid from pg_proc where pronamespace = 'private'::regnamespace)
      and (tgqual is not null or tgattr::text <> '')),
  0::bigint, 'no trigger of ours names a column in its definition');

insert into auth.users (id, email, encrypted_password) values
  ('45000000-0000-4000-8000-000000000001', 'no-password-1@example.test', 'not-a-real-hash');
select is(
  (select encrypted_password from auth.users where id = '45000000-0000-4000-8000-000000000001'),
  null, 'a new account with a password is stored without it');

update auth.users set encrypted_password = 'not-a-real-hash' where id = '45000000-0000-4000-8000-000000000001';
select is(
  (select encrypted_password from auth.users where id = '45000000-0000-4000-8000-000000000001'),
  null, 'a password set later is not stored');

update auth.users set encrypted_password = 'not-a-real-hash', email_confirmed_at = now()
  where id = '45000000-0000-4000-8000-000000000001';
select ok(
  (select encrypted_password is null and email_confirmed_at is not null
    from auth.users where id = '45000000-0000-4000-8000-000000000001'),
  'the rest of the same write is kept');

select is((select count(*) from auth.users where coalesce(encrypted_password, '') <> ''), 0::bigint, 'no account has a password');

select ok(
  not has_function_privilege('anon', 'private.keep_no_password()', 'execute')
    and not has_function_privilege('authenticated', 'private.keep_no_password()', 'execute')
    and not has_function_privilege('anon', 'private.refuse_email_change()', 'execute')
    and not has_function_privilege('authenticated', 'private.refuse_email_change()', 'execute'),
  'app users cannot call the functions');

-- Email changes.
select throws_ok(
  $$update auth.users set email_change = 'other@example.test' where id = '45000000-0000-4000-8000-000000000001'$$,
  'P0001', 'email_change_refused', 'an email change is refused');
select throws_ok(
  $$insert into auth.users (id, email, email_change) values
    ('45000000-0000-4000-8000-000000000002', 'no-password-2@example.test', 'other@example.test')$$,
  'P0001', 'email_change_refused', 'also on a new account');
select lives_ok(
  $$update auth.users set email = 'corrected@example.test' where id = '45000000-0000-4000-8000-000000000001'$$,
  'a new address with no waiting change is accepted: an operator''s correction, or the copy after a restore');

-- A waiting change that a backup brought back. The replica role stands for a load without triggers.
set local session_replication_role = replica;
insert into auth.users (id, email, email_change, email_change_token_new) values
  ('45000000-0000-4000-8000-000000000003', 'no-password-3@example.test', 'other@example.test', 'not-a-real-token');
set local session_replication_role = origin;
select throws_ok(
  $$update auth.users set email = 'other@example.test', email_change = '' where id = '45000000-0000-4000-8000-000000000003'$$,
  'P0001', 'email_change_refused', 'a waiting change is not completed');
select lives_ok(
  $$update auth.users set last_sign_in_at = now(), email_change_token_new = '' where id = '45000000-0000-4000-8000-000000000003'$$,
  'its owner can still sign in');
select lives_ok(
  $$update auth.users set email = 'corrected-3@example.test' where id = '45000000-0000-4000-8000-000000000003'$$,
  'an operator can still correct the address');
select lives_ok(
  $$update auth.users set email_change = '' where id = '45000000-0000-4000-8000-000000000003'$$,
  'the waiting change can be removed');
select lives_ok(
  $$delete from auth.users where id = '45000000-0000-4000-8000-000000000003'$$,
  'the account can be deleted');

select * from finish();
rollback;
