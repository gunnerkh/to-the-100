-- Rollback of 20261230100000_account_deletion_retry_no_gateway_key.sql. No data changes. It puts back the call that
-- sends a public gateway key in Authorization (the 20261227100000 version). That only works while delete-account has
-- verify_jwt = true and the project still has its legacy anon JWT: set verify_jwt back to true in config.toml and
-- redeploy delete-account, and store the gateway key in Vault again as account_deletion_retry_anon_key (README
-- "Account deletion retry", step 3). Until that secret exists each run is a warning and sends nothing.

create or replace function private.call_account_deletion_retry()
returns bigint
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_url text;
  v_anon_key text;
  v_secret text;
  v_request bigint;
begin
  if to_regclass('vault.decrypted_secrets') is null or to_regprocedure('net.http_post(text, jsonb, jsonb, jsonb, integer)') is null then
    raise warning 'account_deletion_retry_not_configured: pg_net or Vault is missing';
    return null;
  end if;
  execute $q$ select decrypted_secret from vault.decrypted_secrets where name = 'account_deletion_retry_url' $q$
    into v_url;
  execute $q$ select decrypted_secret from vault.decrypted_secrets where name = 'account_deletion_retry_anon_key' $q$
    into v_anon_key;
  execute $q$ select decrypted_secret from vault.decrypted_secrets where name = 'account_deletion_retry_secret' $q$
    into v_secret;
  if coalesce(v_url, '') = '' or coalesce(v_anon_key, '') = '' or coalesce(v_secret, '') = '' then
    raise warning 'account_deletion_retry_not_configured: Vault secrets are missing';
    return null;
  end if;
  if v_url !~ '^https?://[^/?#[:space:]]+$' then
    raise warning 'account_deletion_retry_not_configured: the URL secret must be the project URL with no path';
    return null;
  end if;
  -- The function never matches a secret under 32 characters, so say so here instead of failing silently every hour.
  if length(v_secret) < 32 then
    raise warning 'account_deletion_retry_not_configured: the retry secret must be at least 32 characters';
    return null;
  end if;

  execute $q$
    select net.http_post(
      url := $1 || '/functions/v1/delete-account',
      body := '{"retryPending": true}'::jsonb,
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || $2,
        'x-account-deletion-retry-secret', $3),
      timeout_milliseconds := 60000)
  $q$
  into v_request
  using v_url, v_anon_key, v_secret;
  return v_request;
end;
$$;
revoke all on function private.call_account_deletion_retry() from public, anon, authenticated, service_role;

delete from supabase_migrations.schema_migrations where version = '20261230100000';
