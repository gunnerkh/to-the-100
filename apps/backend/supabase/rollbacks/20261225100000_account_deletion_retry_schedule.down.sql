-- Rollback of 20261225100000_account_deletion_retry_schedule.sql. It drops private.account_deletions.apple_handled_at
-- (only the record that a person closed a failed Apple revoke is lost; no user data). It REOPENS RF-19: a deletion
-- whose RevenueCat or auth step failed stays unfinished (the email stays in auth.users) until someone calls
-- delete-account with {"retryPending": true} by hand, and nothing alerts on it. The pg_cron and pg_net extensions and
-- the Vault secrets stay (other jobs may use them; remove the secrets by hand if the job is not coming back).

do $$
begin
  if exists (select 1 from pg_catalog.pg_extension where extname = 'pg_cron') then
    if exists (select 1 from cron.job where jobname = 'retry-account-deletions') then
      perform cron.unschedule('retry-account-deletions');
    end if;
    if exists (select 1 from cron.job where jobname = 'check-overdue-account-deletions') then
      perform cron.unschedule('check-overdue-account-deletions');
    end if;
  end if;
end;
$$;

drop function if exists private.check_overdue_account_deletions();
drop function if exists private.account_deletion_apple_handled(uuid);
alter table private.account_deletions drop column if exists apple_handled_at;
drop function if exists private.overdue_account_deletions();
drop function if exists private.call_account_deletion_retry();

delete from supabase_migrations.schema_migrations where version = '20261225100000';
