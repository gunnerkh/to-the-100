-- RF-19 follow-up (Hirao's decision on #248, option 2): the hourly retry job stops sending the service-role key.
--
-- pg_net keeps each request, headers included, in net.http_request_queue until its worker sends it, and on Supabase
-- every role can read that table (pg_net grants it to PUBLIC and supabase_admin owns it, so a migration cannot revoke
-- it; pgTAP 28 asserts it as a KNOWN GAP). So the job now sends only things that are worthless if read there:
--   * Authorization: a public gateway key, the project's legacy anon JWT by default, or its publishable key
--     (sb_publishable_...) once a staging run has returned 200 with it (README step 5; RF-98). Both ship in the app.
--     It is there only because delete-account has verify_jwt = true.
--   * x-account-deletion-retry-secret: a retry-only secret. delete-account accepts it for the exact body
--     {"retryPending": true} and nothing else (any other body is 403), and that retry is what the job runs hourly
--     anyway.
--
-- Vault secrets (README "Account deletion retry"): account_deletion_retry_url (as before),
-- account_deletion_retry_anon_key (the gateway key; the name is kept) and account_deletion_retry_secret (new). The
-- old account_deletion_retry_key (the service-role key) is no longer read; the operator deletes it from Vault. The
-- same retry secret is set on the function as ACCOUNT_DELETION_RETRY_SECRET.
--
-- No table change, so export and deletion are unchanged.
-- pgTAP: 28_account_deletion_retry_schedule.
-- Rollback: supabase/rollbacks/20261227100000_account_deletion_retry_secret.down.sql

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
