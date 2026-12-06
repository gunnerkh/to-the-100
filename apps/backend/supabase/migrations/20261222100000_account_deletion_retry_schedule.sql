-- RF-19 (review sprint 5 Dec 2026, P1; team decision T-RS10): the hourly retry of unfinished account deletions is
-- scheduled inside each regional project with pg_cron and pg_net, and a second hourly job fails loudly when a deletion
-- is still unfinished 24 hours after it was requested.
--
--   1. private.call_account_deletion_retry(): POSTs {"retryPending": true} to this project's own delete-account
--      function with the service-role key (pg_net, asynchronous). The URL and key are read from Supabase Vault
--      (secrets `account_deletion_retry_url` and `account_deletion_retry_key`), set once per project by the operator
--      (README "Scheduled jobs"); they are never in a migration, in code or in a log. Without them, or without pg_net
--      or Vault, it raises a WARNING and does nothing, so a project that is not set up yet shows it in the cron run.
--      Each regional project calls only itself: no data or key crosses regions.
--   2. private.overdue_account_deletions(): the number of deletions requested more than 24 hours ago that are still
--      unfinished (data, RevenueCat or auth step, or an Apple revoke that is left for a person). A count only.
--      private.check_overdue_account_deletions() raises an error when it is above zero, so the cron run is marked
--      failed (Supabase dashboard, cron.job_run_details, log alert on "account_deletions_overdue"). No user id is
--      in the message.
--   3. pg_cron jobs: `retry-account-deletions` at minute 7 of every hour, `check-overdue-account-deletions` at
--      minute 37. As in 20261203100000, without pg_cron the migration only installs the functions and says so.
--
-- No new table, so export and deletion are unchanged.
-- pgTAP: 28_account_deletion_retry_schedule. Rollback: supabase/rollbacks/20261222100000_account_deletion_retry_schedule.down.sql

do $$
begin
  if exists (select 1 from pg_catalog.pg_available_extensions where name = 'pg_net') then
    create extension if not exists pg_net;
  else
    raise notice 'pg_net is not available: call delete-account with {"retryPending": true} hourly by other means';
  end if;
end;
$$;

-- 1. The retry call ---------------------------------------------------------------------------------------------------

create function private.call_account_deletion_retry()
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

-- 2. The 24-hour alert -------------------------------------------------------------------------------------------------

create function private.overdue_account_deletions()
returns integer
language sql
stable
set search_path = ''
as $$
  select count(*)::integer
  from private.account_deletions d
  where d.requested_at < now() - interval '24 hours'
    and (d.data_deleted_at is null
         or d.revenuecat_deleted_at is null
         or d.auth_deleted_at is null
         or (d.apple_required and d.apple_revoked_at is null));
$$;

create function private.check_overdue_account_deletions()
returns integer
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_count integer := private.overdue_account_deletions();
begin
  if v_count > 0 then
    raise exception 'account_deletions_overdue: % unfinished after 24 hours', v_count
      using hint = 'See private.account_deletions (last_error_code); README "Account deletion retry".';
  end if;
  return v_count;
end;
$$;
revoke all on function private.overdue_account_deletions() from public, anon, authenticated;
revoke all on function private.check_overdue_account_deletions() from public, anon, authenticated;

-- 3. The schedule ------------------------------------------------------------------------------------------------------

do $$
begin
  if exists (select 1 from pg_catalog.pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('retry-account-deletions', '7 * * * *', 'select private.call_account_deletion_retry()');
    perform cron.schedule('check-overdue-account-deletions', '37 * * * *',
      'select private.check_overdue_account_deletions()');
  else
    raise notice 'pg_cron is not available: schedule the retry and the overdue check hourly by other means';
  end if;
end;
$$;
