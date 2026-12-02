-- Receipt registration (Dr. Fatima's ruling 7.4 E): the phone registers its receipt hash with the live account before
-- the delete; the registration goes with the account's data, so account-deletion-status can tell "pending" (account
-- still there) from "not_found" (account gone, receipt purged). H = 8888... registers and deletes; I = 9999... registers
-- and keeps the account; J = aaaa... has a deletion that fails.
begin;
create extension if not exists pgtap with schema extensions;
select plan(35);

insert into auth.users (id, email) values
  ('88888888-8888-8888-8888-888888888888', 'h@example.test'),
  ('99999999-9999-9999-9999-999999999999', 'i@example.test'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'j@example.test');

-- Schema ----------------------------------------------------------------------------------------------------------------

select is(
  (select string_agg(a.attname::text, ',' order by a.attnum) from pg_catalog.pg_attribute a
   where a.attrelid = 'private.account_deletion_requests'::regclass and a.attnum > 0 and not a.attisdropped),
  'receipt_hash,user_id,created_at',
  'column allow-list: receipt_hash, user_id, created_at (no content)');
select ok(
  exists (select 1 from private.user_data_tables where table_schema = 'private' and table_name = 'account_deletion_requests'
          and user_column = 'user_id' and not include_in_export and not erase_with_health),
  'in the deletion registry (goes with the account), not exported, not health data');
select ok(
  not has_table_privilege('anon', 'private.account_deletion_requests', 'select')
    and not has_table_privilege('authenticated', 'private.account_deletion_requests', 'select')
    and not has_function_privilege('anon', 'public.register_account_deletion(bytea)', 'execute')
    and not has_function_privilege('anon', 'public.account_deletion_request_found(bytea)', 'execute')
    and not has_function_privilege('authenticated', 'public.account_deletion_request_found(bytea)', 'execute'),
  'nobody reads the table; anon can''t register; only the service role asks request_found');
select ok(has_function_privilege('authenticated', 'public.register_account_deletion(bytea)', 'execute'),
  'a signed-in user can register');

-- Register -------------------------------------------------------------------------------------------------------------

select set_config('request.jwt.claims', '{"sub":"88888888-8888-8888-8888-888888888888","role":"authenticated"}', true);
set local role authenticated;
select lives_ok($$ select public.register_account_deletion(decode(repeat('c1', 32), 'hex')) $$, 'H registers a receipt');
select lives_ok($$ select public.register_account_deletion(decode(repeat('c1', 32), 'hex')) $$, 'a repeat is fine');
select throws_ok($$ select public.register_account_deletion(decode(repeat('c1', 31), 'hex')) $$, '22023',
  null, 'a 31-byte hash is refused');

select set_config('request.jwt.claims', '{"sub":"99999999-9999-9999-9999-999999999999","role":"authenticated"}', true);
select lives_ok($$ select public.register_account_deletion(decode(repeat('d1', 32), 'hex')) $$, 'I registers a receipt');
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}', true);
select lives_ok($$ select public.register_account_deletion(decode(repeat('e1', 32), 'hex')) $$, 'J registers a receipt');

select set_config('request.jwt.claims', '{"role":"authenticated"}', true);
select throws_ok($$ select public.register_account_deletion(decode(repeat('f1', 32), 'hex')) $$, '42501',
  null, 'no signed-in user: refused');
reset role;

select results_eq(
  $$ select user_id::text, count(*)::int from private.account_deletion_requests group by 1 order by 1 $$,
  $$ values ('88888888-8888-8888-8888-888888888888'::text, 1), ('99999999-9999-9999-9999-999999999999', 1),
            ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 1) $$,
  'one row per registered receipt, bound to the caller');

set local role service_role;
select is(public.account_deletion_request_found(decode(repeat('c1', 32), 'hex')), true, 'request_found: H is pending');
select is(public.account_deletion_request_found(decode(repeat('b9', 32), 'hex')), false, 'request_found: false for any other hash');

-- H deletes with that receipt: the registration goes in the same transaction that records the receipt ---------------------

select lives_ok($$ select public.account_deletion_start('88888888-8888-8888-8888-888888888888', false,
                     decode(repeat('c1', 32), 'hex')) $$, 'H deletes with the registered receipt');
select is(public.account_deletion_request_found(decode(repeat('c1', 32), 'hex')), false, 'H''s registration is gone with the data');
select is(public.account_deletion_receipt_found(decode(repeat('c1', 32), 'hex')), true, 'and the receipt is recorded (deleted)');

-- A year later the receipt is purged: neither row, which account-deletion-status answers as not_found (account gone).
reset role;
update private.account_deletion_receipts set created_at = now() - interval '1 year 1 day';
-- I's registration is two years old: the daily purge must leave it (C3: no age-based purge while the account lives).
update private.account_deletion_requests set created_at = now() - interval '2 years'
where user_id = '99999999-9999-9999-9999-999999999999';
select private.purge_account_deletions();
set local role service_role;
select ok(
  not public.account_deletion_receipt_found(decode(repeat('c1', 32), 'hex'))
    and not public.account_deletion_request_found(decode(repeat('c1', 32), 'hex')),
  'after the purge: neither a receipt nor a registration (not_found: the account is gone)');

-- I never deleted: still pending after the purge, however old (the registration has no purge).
select is(public.account_deletion_request_found(decode(repeat('d1', 32), 'hex')), true, 'I (account kept) stays pending');

-- The cap (Hirao's re-review): never delete a live registration; the same hash adds nothing; a new hash above 20 is
-- refused: the call answers false and the refusal is counted (a number per day, no user id).
reset role;
select set_config('request.jwt.claims', '{"sub":"99999999-9999-9999-9999-999999999999","role":"authenticated"}', true);
set local role authenticated;
select public.register_account_deletion(decode(repeat('d1', 32), 'hex'));
reset role;
select is((select count(*)::int from private.account_deletion_requests where user_id = '99999999-9999-9999-9999-999999999999'), 1,
  'the same hash again (a retry) adds no row');
set local role authenticated;
select lives_ok($$ select public.register_account_deletion(decode(lpad(to_hex(n), 64, '0'), 'hex')) from generate_series(1, 5) n $$,
  'five more receipts for I (six in all)');
set local role service_role;
select is(public.account_deletion_request_found(decode(repeat('d1', 32), 'hex')), true,
  'after 6 registrations the first still answers pending (nothing was dropped)');
reset role;
set local role authenticated;
select lives_ok($$ select public.register_account_deletion(decode(lpad(to_hex(n), 64, '0'), 'hex')) from generate_series(6, 19) n $$,
  'up to 20 registrations work');
select is(public.register_account_deletion(decode(lpad(to_hex(20), 64, '0'), 'hex')), false,
  'a 21st new hash is refused (false), never by dropping a row');
select lives_ok($$ select public.register_account_deletion(decode(repeat('d1', 32), 'hex')) $$,
  'at 20, the same hash again still works (idempotent, not refused)');
reset role;
set local role service_role;
select ok(
  (select count(*) from private.account_deletion_requests where user_id = '99999999-9999-9999-9999-999999999999') = 20
    and public.account_deletion_request_found(decode(repeat('d1', 32), 'hex')),
  '20 rows, and the oldest still pending');
reset role;
select is((select refusals from private.account_deletion_refusals where day = current_date), 1, 'the refusal is counted');
select is(
  (select string_agg(a.attname::text, ',' order by a.attnum) from pg_catalog.pg_attribute a
   where a.attrelid = 'private.account_deletion_refusals'::regclass and a.attnum > 0 and not a.attisdropped),
  'day,refusals', 'the refusal count holds a day and a number only (no user id, no hash)');
select ok(
  not has_table_privilege('authenticated', 'private.account_deletion_refusals', 'select')
    and not has_table_privilege('anon', 'private.account_deletion_refusals', 'select'),
  'app users can''t read the refusal count');

-- "Keep my account": the signed-in user withdraws their own registration by hash, and nobody else's.
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}', true);
set local role authenticated;
select is(public.cancel_account_deletion(decode(repeat('d1', 32), 'hex')), false, 'J can''t withdraw I''s registration');
select set_config('request.jwt.claims', '{"sub":"99999999-9999-9999-9999-999999999999","role":"authenticated"}', true);
select is(public.cancel_account_deletion(decode(repeat('d1', 32), 'hex')), true, 'I withdraws their own registration');
select is(public.cancel_account_deletion(decode(repeat('d1', 32), 'hex')), false, 'a second withdraw finds nothing');
select set_config('request.jwt.claims', '{"role":"authenticated"}', true);
select throws_ok($$ select public.cancel_account_deletion(decode(repeat('d1', 32), 'hex')) $$, '42501',
  null, 'no signed-in user: refused');
reset role;
set local role service_role;
select is(public.account_deletion_request_found(decode(repeat('d1', 32), 'hex')), false, 'after Keep my account: not registered');

-- J: the deletion fails inside delete_user_data, so the registration stays (rolled back together): still pending.
reset role;
create or replace function public.delete_user_data(p_user_id uuid)
returns table (table_name text, user_column text, rows_deleted bigint)
language plpgsql volatile set search_path = '' as $$
begin
  raise exception 'pgTAP 18: delete_user_data fails' using errcode = 'P0001';
end;
$$;
set local role service_role;
select throws_ok($$ select public.account_deletion_start('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', false,
                      decode(repeat('e1', 32), 'hex')) $$,
  'P0001', null, 'when delete_user_data fails, the start fails');
select is(public.account_deletion_request_found(decode(repeat('e1', 32), 'hex')), true,
  'and J''s registration is still there: pending, never not_found');

select * from finish();
rollback;
