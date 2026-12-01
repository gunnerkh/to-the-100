-- Account-delete retry after the token expires (architecture 5.4.1, Hirao, 1 Dec 2026; founder approved the round).
--
-- Before it sends delete-account the phone stores a random receipt (32 bytes, base64url) in secure storage and sends
-- only its SHA-256 (`receiptHash`). account_deletion_start records the hash here AFTER delete_user_data and in the same
-- transaction, so a receipt row exists if and only if that user's data was deleted. The read-only, JWT-free
-- account-deletion-status edge function hashes a receipt and asks account_deletion_receipt_found: "Try again" and the
-- app start then work after the access token expired and the auth user is gone.
--
--   * private.account_deletion_receipts (receipt_hash, created_at): no user id, nothing for anon or authenticated.
--     Not in the export and deletion registry (no user column, no content), like account_deletions.
--   * account_deletion_start(p_user_id, p_apple_required, p_receipt_hash bytea default null): replaces the two-argument
--     version (one overload for PostgREST). Without a hash it behaves as before (older phones).
--   * public.account_deletion_receipt_found(p_hash bytea): service role only.
--   * private.purge_account_deletions() also removes receipts older than 1 year (Dr. Fatima to confirm the period),
--     in the existing daily pg_cron job.
--
-- Rollback: supabase/rollbacks/20261211100000_account_deletion_receipts.down.sql

create table private.account_deletion_receipts (
  receipt_hash bytea primary key check (octet_length(receipt_hash) = 32),
  created_at timestamptz not null default now()
);
comment on table private.account_deletion_receipts is
  'SHA-256 of the deletion receipts phones hold (architecture 5.4.1). No user id. Purged after 1 year.';
alter table private.account_deletion_receipts enable row level security;
revoke all on private.account_deletion_receipts from public, anon, authenticated, service_role;
grant select, insert, delete on private.account_deletion_receipts to service_role;

drop function public.account_deletion_start(uuid, boolean);

-- As in 20261209100000_health_erase_and_account_deletion, plus the receipt hash, inserted after the data is deleted.
create function public.account_deletion_start(
  p_user_id uuid, p_apple_required boolean default false, p_receipt_hash bytea default null
)
returns jsonb
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  v_row private.account_deletions;
begin
  if p_user_id is null then
    raise exception 'user id is required' using errcode = '22023';
  end if;

  insert into private.account_deletions as d (user_id, apple_required, attempts)
  values (p_user_id, coalesce(p_apple_required, false), 1)
  on conflict (user_id) do update
    set attempts = d.attempts + 1,
        apple_required = d.apple_required or excluded.apple_required
  returning * into v_row;

  if v_row.data_deleted_at is null then
    perform public.delete_user_data(p_user_id);
    update private.account_deletions set data_deleted_at = now()
    where user_id = p_user_id
    returning * into v_row;
  end if;

  -- Only here, after the data is gone: a receipt row means "this user's data was deleted". A repeat (another phone,
  -- or a retry with the same receipt) is fine; the data is deleted either way.
  if p_receipt_hash is not null then
    insert into private.account_deletion_receipts (receipt_hash) values (p_receipt_hash)
    on conflict (receipt_hash) do nothing;
  end if;

  return to_jsonb(v_row);
end;
$$;
revoke all on function public.account_deletion_start(uuid, boolean, bytea) from public, anon, authenticated;
grant execute on function public.account_deletion_start(uuid, boolean, bytea) to service_role;

-- Yes or no for one receipt hash. Names no user. For the account-deletion-status edge function (service role).
create function public.account_deletion_receipt_found(p_hash bytea)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select exists (select 1 from private.account_deletion_receipts r where r.receipt_hash = p_hash);
$$;
revoke all on function public.account_deletion_receipt_found(bytea) from public, anon, authenticated;
grant execute on function public.account_deletion_receipt_found(bytea) to service_role;

-- The daily purge (job 'purge-account-deletions', unchanged): deletion rows 30 days after the auth user is gone, as
-- before, and now receipts older than 1 year. Returns the number of rows removed from both tables.
create or replace function private.purge_account_deletions()
returns integer
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_deletions integer;
  v_receipts integer;
begin
  delete from private.account_deletions d where d.auth_deleted_at < now() - interval '30 days';
  get diagnostics v_deletions = row_count;
  delete from private.account_deletion_receipts r where r.created_at < now() - interval '1 year';
  get diagnostics v_receipts = row_count;
  return v_deletions + v_receipts;
end;
$$;
