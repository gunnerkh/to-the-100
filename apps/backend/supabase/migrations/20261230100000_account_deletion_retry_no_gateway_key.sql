-- RF-98 (moving off the legacy JWT API keys): the hourly retry job stops sending a gateway key.
--
-- Until now the job sent `Authorization: Bearer <legacy anon JWT>` only because delete-account had verify_jwt = true.
-- Supabase deprecates the legacy keys, and the gateway's verify_jwt check does not accept the new publishable key
-- (`sb_publishable_...` cannot go in a Bearer header; Supabase's "Migrating to publishable and secret API keys",
-- Known limitations). So delete-account now has verify_jwt = false (config.toml) and authorizes every call in code, as
-- it already did: a user session checked with Supabase Auth, the retry-only secret, or the secret key. The job sends
-- only `x-account-deletion-retry-secret`, the one header whose copy in net.http_request_queue is worth nothing more
-- than the retry it starts.
--
-- Vault: account_deletion_retry_url and account_deletion_retry_secret as before. account_deletion_retry_anon_key is no
-- longer read; the operator deletes it (README "Account deletion retry").
--
-- Deploy order on a hosted project: deploy delete-account with verify_jwt = false first, then this migration. In the
-- other order the gateway answers 401 to each hourly run until the function is deployed (the next run catches up).
--
-- No table change, so export and deletion are unchanged.
-- pgTAP: 28_account_deletion_retry_schedule.
-- Rollback: supabase/rollbacks/20261230100000_account_deletion_retry_no_gateway_key.down.sql

create or replace function private.call_account_deletion_retry()
returns bigint
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_url text;
  v_secret text;
  v_request bigint;
begin
  if to_regclass('vault.decrypted_secrets') is null or to_regprocedure('net.http_post(text, jsonb, jsonb, jsonb, integer)') is null then
    raise warning 'account_deletion_retry_not_configured: pg_net or Vault is missing';
    return null;
  end if;
  execute $q$ select decrypted_secret from vault.decrypted_secrets where name = 'account_deletion_retry_url' $q$
    into v_url;
  execute $q$ select decrypted_secret from vault.decrypted_secrets where name = 'account_deletion_retry_secret' $q$
    into v_secret;
  if coalesce(v_url, '') = '' or coalesce(v_secret, '') = '' then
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
        'x-account-deletion-retry-secret', $2),
      timeout_milliseconds := 60000)
  $q$
  into v_request
  using v_url, v_secret;
  return v_request;
end;
$$;
revoke all on function private.call_account_deletion_retry() from public, anon, authenticated, service_role;
