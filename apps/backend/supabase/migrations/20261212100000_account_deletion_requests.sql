-- Account-delete receipt: tell "account still there" from "account gone" (Dr. Fatima's ruling 7.4 E, 2 Dec 2026).
--
-- Receipts are purged after 1 year, so a phone left in "unknown" for longer after a delete that did run would read
-- `not_found` and could not tell it from "the delete never ran". Fix: before it sends delete-account, the phone
-- registers the receipt's SHA-256 with the signed-in account (register_account_deletion). The registration is the
-- account's own row and is deleted with the account's data (delete_user_data, through the registry), in the same
-- transaction that records the receipt. account-deletion-status then answers three ways:
--   * receipt row        -> `deleted`   (this request deleted the data);
--   * registration row   -> `pending`   (the account exists and its data was not deleted);
--   * neither            -> `not_found` (the account's data is gone: receipt purged, or deleted by another phone).
-- The phone only relies on a receipt it registered, so `not_found` can no longer mean "never ran".
--
--   * private.account_deletion_requests (receipt_hash, user_id, created_at): no content. In the export and deletion
--     registry (deleted with the account; not exported: a hash of a secret only the phone holds).
--   * public.register_account_deletion(p_hash bytea): the signed-in user only; at most 5 rows per user (oldest go).
--   * public.account_deletion_request_found(p_hash bytea): service role only, for account-deletion-status.
--
-- Rollback: supabase/rollbacks/20261212100000_account_deletion_requests.down.sql

create table private.account_deletion_requests (
  receipt_hash bytea primary key check (octet_length(receipt_hash) = 32),
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index account_deletion_requests_user_idx on private.account_deletion_requests (user_id, created_at);
comment on table private.account_deletion_requests is
  'Receipt hashes registered by the live account before a delete (ruling 7.4 E). Deleted with the account.';
alter table private.account_deletion_requests enable row level security;
revoke all on private.account_deletion_requests from public, anon, authenticated, service_role;
grant select, delete on private.account_deletion_requests to service_role;

-- Deleted with the account by delete_user_data; not exported (no content: a hash of the phone's secret).
insert into private.user_data_tables (table_schema, table_name, user_column, include_in_export) values
  ('private', 'account_deletion_requests', 'user_id', false);

create function public.register_account_deletion(p_hash bytea)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
begin
  if v_user is null then
    raise exception 'register_account_deletion needs a signed-in user' using errcode = '42501';
  end if;
  if p_hash is null or octet_length(p_hash) <> 32 then
    raise exception 'the hash must be 32 bytes' using errcode = '22023';
  end if;

  insert into private.account_deletion_requests (receipt_hash, user_id) values (p_hash, v_user)
  on conflict (receipt_hash) do nothing;

  -- Each phone keeps one receipt; a few phones per account at most. Keep the newest 5 so a loop can't grow the table.
  delete from private.account_deletion_requests r
  where r.user_id = v_user
    and r.receipt_hash not in (
      select k.receipt_hash from private.account_deletion_requests k
      where k.user_id = v_user order by k.created_at desc, k.receipt_hash limit 5);
end;
$$;
revoke all on function public.register_account_deletion(bytea) from public, anon;
grant execute on function public.register_account_deletion(bytea) to authenticated;

-- Yes or no for one receipt hash: registered by an account whose data still exists. Names no user.
create function public.account_deletion_request_found(p_hash bytea)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select exists (select 1 from private.account_deletion_requests r where r.receipt_hash = p_hash);
$$;
revoke all on function public.account_deletion_request_found(bytea) from public, anon, authenticated;
grant execute on function public.account_deletion_request_found(bytea) to service_role;
