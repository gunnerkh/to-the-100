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
--   * public.register_account_deletion(p_hash bytea) returns boolean: the signed-in user only; the same hash again adds
--     nothing; a new hash above 20 per user answers false and is counted in private.account_deletion_refusals (a
--     number per day, no user id). A live account's rows are never deleted by a cap, and never purged by age.
--   * public.cancel_account_deletion(p_hash bytea) returns boolean: "Keep my account", the signed-in user removes
--     their own registration by hash.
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

-- Refusals at the 20-row limit, as a number per day and nothing else (no user id, no hash): so the team sees if it
-- ever happens (Dr. Fatima, section 5). Read by the service role only.
create table private.account_deletion_refusals (
  day date primary key,
  refusals integer not null default 0 check (refusals >= 0)
);
comment on table private.account_deletion_refusals is
  'register_account_deletion refusals at the 20-row limit, per day. A count only: no user id, no hash.';
alter table private.account_deletion_refusals enable row level security;
revoke all on private.account_deletion_refusals from public, anon, authenticated, service_role;
grant select on private.account_deletion_refusals to service_role;

-- true: registered (or already registered: the same hash again adds no row). false: refused, a new hash above 20 for
-- this user; nothing is stored for the user, and the refusal is counted. A refusal is an answer, not an exception, so
-- the count survives (an exception would roll it back); the phone treats false like a failed registration (`server`:
-- nothing is sent).
create function public.register_account_deletion(p_hash bytea)
returns boolean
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

  -- The same hash again (a phone's retry): idempotent, no new row.
  if exists (select 1 from private.account_deletion_requests r where r.receipt_hash = p_hash and r.user_id = v_user) then
    return true;
  end if;

  -- A live account's registration is never deleted here (Hirao's re-review: dropping an old row could turn another
  -- phone's `pending` into `not_found` and make it wipe while the account exists). Rows go only with the account's
  -- data, or by "Keep my account" on the phone that made them. A new hash above 20 per user is refused instead; one
  -- receipt per phone, kept across its retries, makes 20 practically unreachable. Serialised per user so two
  -- registrations can't both pass the count.
  perform pg_advisory_xact_lock(hashtextextended('account_deletion_requests:' || v_user::text, 0));
  if (select count(*) from private.account_deletion_requests r where r.user_id = v_user) >= 20 then
    insert into private.account_deletion_refusals as f (day, refusals) values (current_date, 1)
    on conflict (day) do update set refusals = f.refusals + 1;
    return false;
  end if;

  insert into private.account_deletion_requests (receipt_hash, user_id) values (p_hash, v_user)
  on conflict (receipt_hash) do nothing;
  return true;
end;
$$;
revoke all on function public.register_account_deletion(bytea) from public, anon;
grant execute on function public.register_account_deletion(bytea) to authenticated;

-- "Keep my account" (Dr. Fatima, section 5): the signed-in user withdraws one of their own registrations by hash.
-- Removes nothing of another user's. Returns whether a row was removed.
create function public.cancel_account_deletion(p_hash bytea)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_count integer;
begin
  if v_user is null then
    raise exception 'cancel_account_deletion needs a signed-in user' using errcode = '42501';
  end if;
  delete from private.account_deletion_requests r where r.receipt_hash = p_hash and r.user_id = v_user;
  get diagnostics v_count = row_count;
  return v_count > 0;
end;
$$;
revoke all on function public.cancel_account_deletion(bytea) from public, anon;
grant execute on function public.cancel_account_deletion(bytea) to authenticated;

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
