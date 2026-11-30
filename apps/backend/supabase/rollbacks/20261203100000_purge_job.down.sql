-- Rollback of 20261203100000_purge_job.sql. No data loss: only the schedule and functions go.
-- Tombstones and AI read attempts are then kept until the job is back. The pg_cron extension
-- itself stays installed (dropping it would remove any other scheduled job).
do $$
begin
  if exists (select 1 from pg_catalog.pg_extension where extname = 'pg_cron')
     and exists (select 1 from cron.job where jobname = 'purge-expired-rows') then
    perform cron.unschedule('purge-expired-rows');
  end if;
end;
$$;

drop procedure if exists private.purge_expired_rows(integer);
drop function if exists private.purge_ai_log_attempts_batch(integer);
drop function if exists private.ai_log_attempts_retention();
drop function if exists private.purge_tombstones_batch(text, integer);

delete from supabase_migrations.schema_migrations where version = '20261203100000';
