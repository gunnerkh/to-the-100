-- Rollback of 20261227100000_account_deletion_retry_secret.sql. No data changes. It puts back the RF-19 call that sends
-- the service-role key, which then sits in net.http_request_queue (readable by every database role) until pg_net sends
-- it: Hirao's decision on #248 is that this must not run in production. Before rolling back, either turn the job off
-- (select cron.unschedule('retry-account-deletions');) or accept that risk in writing. The old call reads the Vault
-- secret account_deletion_retry_key (the service-role key); until it is stored again each run is a warning and sends
-- nothing. The new Vault secrets and ACCOUNT_DELETION_RETRY_SECRET can stay; remove them by hand if not coming back.

create or replace function private.call_account_deletion_retry()
returns bigint
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_url text;
  v_key text;
  v_request bigint;
begin
  if to_regclass('vault.decrypted_secrets') is null or to_regprocedure('net.http_post(text, jsonb, jsonb, jsonb, integer)') is null then
    raise warning 'account_deletion_retry_not_configured: pg_net or Vault is missing';
    return null;
  end if;
  execute $q$ select decrypted_secret from vault.decrypted_secrets where name = 'account_deletion_retry_url' $q$
    into v_url;
  execute $q$ select decrypted_secret from vault.decrypted_secrets where name = 'account_deletion_retry_key' $q$
    into v_key;
  if coalesce(v_url, '') = '' or coalesce(v_key, '') = '' then
    raise warning 'account_deletion_retry_not_configured: Vault secrets are missing';
    return null;
  end if;
  if v_url !~ '^https?://[^/?#[:space:]]+$' then
    raise warning 'account_deletion_retry_not_configured: the URL secret must be the project URL with no path';
    return null;
  end if;

  execute $q$
    select net.http_post(
      url := $1 || '/functions/v1/delete-account',
      body := '{"retryPending": true}'::jsonb,
      headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || $2),
      timeout_milliseconds := 60000)
  $q$
  into v_request
  using v_url, v_key;
  return v_request;
end;
$$;
revoke all on function private.call_account_deletion_retry() from public, anon, authenticated, service_role;

delete from supabase_migrations.schema_migrations where version = '20261227100000';
