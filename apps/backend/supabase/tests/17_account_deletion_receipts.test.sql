-- Account-delete receipts (architecture 5.4.1): account_deletion_start records the SHA-256 of the phone's receipt in the
-- same transaction as delete_user_data; account_deletion_receipt_found answers yes or no for the
-- account-deletion-status edge function. E = 5555... deletes with a receipt; F = 6666... deletes from two phones;
-- G = 7777... has a deletion that fails. Hashes are written as decode(hex) here; PostgREST sends '\x<hex>'.
begin;
create extension if not exists pgtap with schema extensions;
select plan(21);

insert into auth.users (id, email) values
  ('55555555-5555-5555-5555-555555555555', 'e@example.test'),
  ('66666666-6666-6666-6666-666666666666', 'f@example.test'),
  ('77777777-7777-7777-7777-777777777777', 'g@example.test');
insert into public.focus (user_id, week_start, pillar, action) values
  ('55555555-5555-5555-5555-555555555555', current_date - 1, 'activity', 'walk'),
  ('77777777-7777-7777-7777-777777777777', current_date - 1, 'sleep', 'bed');

-- Schema ----------------------------------------------------------------------------------------------------------------

select results_eq(
  $$ select a.attname::text from pg_catalog.pg_attribute a
     where a.attrelid = 'private.account_deletion_receipts'::regclass and a.attnum > 0 and not a.attisdropped
     order by a.attnum $$,
  $$ values ('receipt_hash'::text), ('created_at') $$,
  'column allow-list: only receipt_hash and created_at (a user id can''t be added quietly)');
select ok(
  not exists (select 1 from private.user_data_tables where table_name = 'account_deletion_receipts'),
  'not in the export and deletion registry (no user column, no content)');
select ok(
  not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
              where n.nspname = 'public' and p.proname = 'account_deletion_start' and p.pronargs <> 3),
  'one account_deletion_start (uuid, boolean, bytea) for PostgREST');
select ok(
  not has_table_privilege('anon', 'private.account_deletion_receipts', 'select')
    and not has_table_privilege('authenticated', 'private.account_deletion_receipts', 'select')
    and not has_function_privilege('anon', 'public.account_deletion_receipt_found(bytea)', 'execute')
    and not has_function_privilege('authenticated', 'public.account_deletion_receipt_found(bytea)', 'execute')
    and not has_function_privilege('authenticated', 'public.account_deletion_start(uuid, boolean, bytea)', 'execute'),
  'anon and authenticated can''t read the receipts, ask receipt_found or start a deletion');
select ok(has_function_privilege('service_role', 'public.account_deletion_receipt_found(bytea)', 'execute'),
  'the service role can ask receipt_found');

set local role service_role;

-- A deletion with a receipt ----------------------------------------------------------------------------------------------

select is(public.account_deletion_start('55555555-5555-5555-5555-555555555555', false,
            decode(repeat('a1', 32), 'hex')) ->> 'user_id',
  '55555555-5555-5555-5555-555555555555', 'a start with a receipt hash deletes and returns the deletion row');
select is((select count(*)::int from private.account_deletion_receipts), 1, 'one receipt row');
reset role;
select is((select count(*)::int from public.focus where user_id = '55555555-5555-5555-5555-555555555555'), 0,
  'the data is gone in the same call');
set local role service_role;
select is(public.account_deletion_receipt_found(decode(repeat('a1', 32), 'hex')), true, 'receipt_found: true for it');
select is(public.account_deletion_receipt_found(decode(repeat('b2', 32), 'hex')), false,
  'receipt_found: false for any other hash');
select lives_ok($$ select public.account_deletion_start('55555555-5555-5555-5555-555555555555', false,
                     decode(repeat('a1', 32), 'hex')) $$,
  'a repeat start with the same receipt (the phone''s retry) works');
select is((select count(*)::int from private.account_deletion_receipts), 1, 'and keeps one row');

-- Two phones of one user, and older phones without a receipt -------------------------------------------------------------

select lives_ok($$ select public.account_deletion_start('66666666-6666-6666-6666-666666666666', false,
                     decode(repeat('c3', 32), 'hex')) $$, 'phone 1 of F starts with its receipt');
select lives_ok($$ select public.account_deletion_start('66666666-6666-6666-6666-666666666666', false,
                     decode(repeat('d4', 32), 'hex')) $$, 'phone 2 of F starts with its own receipt');
select ok(public.account_deletion_receipt_found(decode(repeat('c3', 32), 'hex'))
            and public.account_deletion_receipt_found(decode(repeat('d4', 32), 'hex')),
  'both receipts of one user are kept');
select is((select attempts from private.account_deletions where user_id = '66666666-6666-6666-6666-666666666666'), 2,
  'the deletion row counts both starts');

select throws_ok($$ select public.account_deletion_start('66666666-6666-6666-6666-666666666666', false,
                      decode(repeat('e5', 31), 'hex')) $$,
  '23514', null, 'a 31-byte hash is refused (and the start with it rolls back)');

-- Purge: receipts are kept 1 year -----------------------------------------------------------------------------------------

reset role;
insert into private.account_deletion_receipts (receipt_hash, created_at) values
  (decode(repeat('07', 32), 'hex'), now() - interval '13 months'),
  (decode(repeat('08', 32), 'hex'), now() - interval '11 months');
select is(private.purge_account_deletions(), 1, 'the daily purge removes the receipt older than 1 year');
select results_eq(
  $$ select encode(receipt_hash, 'hex') from private.account_deletion_receipts
     where created_at < now() - interval '1 day' $$,
  $$ values (repeat('08', 32)) $$,
  'and keeps the 11-month-old one');
set local role service_role;

-- A deletion that fails leaves no receipt ---------------------------------------------------------------------------------

reset role;
create or replace function public.delete_user_data(p_user_id uuid)
returns table (table_name text, user_column text, rows_deleted bigint)
language plpgsql volatile set search_path = '' as $$
begin
  raise exception 'pgTAP 17: delete_user_data fails' using errcode = 'P0001';
end;
$$;
set local role service_role;
select throws_ok($$ select public.account_deletion_start('77777777-7777-7777-7777-777777777777', false,
                      decode(repeat('f6', 32), 'hex')) $$,
  'P0001', null, 'when delete_user_data fails, the start fails');
reset role;
select ok(
  not exists (select 1 from private.account_deletion_receipts where receipt_hash = decode(repeat('f6', 32), 'hex'))
    and not exists (select 1 from private.account_deletions where user_id = '77777777-7777-7777-7777-777777777777')
    and exists (select 1 from public.focus where user_id = '77777777-7777-7777-7777-777777777777'),
  'no receipt, no deletion row, the data still there: rolled back together (so "deleted" is never claimed)');

select * from finish();
rollback;
