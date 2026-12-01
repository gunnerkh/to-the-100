-- Rollback of 20261211100000_account_deletion_receipts.sql.
-- account_deletion_start goes back to two arguments: a delete-account that sends p_receipt_hash then fails (503,
-- nothing deleted), so roll back the edge function change and the phone's receipt flow too.
-- DESTROYS the receipt hashes: a phone that is still waiting on account-deletion-status after this gets `not_found`,
-- sends delete-account again and, with its session gone, stays in `unknown`. Run it only with no deletion in flight.

create or replace function private.purge_account_deletions()
returns integer
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_count integer;
begin
  delete from private.account_deletions d where d.auth_deleted_at < now() - interval '30 days';
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

drop function public.account_deletion_receipt_found(bytea);
drop function public.account_deletion_start(uuid, boolean, bytea);

-- As in 20261209100000_health_erase_and_account_deletion.
create function public.account_deletion_start(p_user_id uuid, p_apple_required boolean default false)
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

  return to_jsonb(v_row);
end;
$$;
revoke all on function public.account_deletion_start(uuid, boolean) from public, anon, authenticated;
grant execute on function public.account_deletion_start(uuid, boolean) to service_role;

drop table private.account_deletion_receipts;

delete from supabase_migrations.schema_migrations where version = '20261211100000';
