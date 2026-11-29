-- Scheduled purge (architecture 8, compliance data table): hard-deletes sync tombstones older than
-- private.tombstone_retention() (30 days) from every synced table, and private.ai_log_attempts
-- older than 35 days (snap-confirm 6, team decision 29 Nov). Live rows are never touched.
--
-- Runs daily at 03:15 UTC through pg_cron when the extension is available (local Supabase and
-- hosted projects ship it). Without pg_cron the migration still installs the procedure and says so;
-- schedule `call private.purge_expired_rows();` once a day by other means (README, "Scheduled
-- jobs").
--
-- PR checklist L: each batch is one delete statement in its own transaction (the procedure
-- commits after every batch). A delete does not write updated_at, so pull cursors and the settle
-- window are not affected either way.
-- No new tables, so export and deletion are unchanged.
-- Rollback: supabase/rollbacks/20261203100000_purge_job.down.sql

-- One batch of tombstones of one synced table. Returns the number of rows deleted.
create function private.purge_tombstones_batch(p_table text, p_batch_size integer default 1000)
returns integer
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_count integer;
begin
  if public.sync_table_mode(p_table) is null then
    raise exception 'table % is not synced', p_table using errcode = '22023';
  end if;
  if p_batch_size is null or p_batch_size < 1 or p_batch_size > 10000 then
    raise exception 'batch size must be between 1 and 10000' using errcode = '22023';
  end if;
  execute format(
    'delete from public.%1$I
     where id in (
       select t.id from public.%1$I as t
       where t.deleted and t.updated_at < now() - private.tombstone_retention()
       limit $1)',
    p_table)
  using p_batch_size;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- How long AI read attempts are kept. Only today and the last 24 hours are needed for the limits.
create function private.ai_log_attempts_retention()
returns interval
language sql
immutable
set search_path = ''
as $$
  select interval '35 days';
$$;

-- One batch of AI read attempts older than the retention. Returns the number of rows deleted.
create function private.purge_ai_log_attempts_batch(p_batch_size integer default 1000)
returns integer
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_count integer;
begin
  if p_batch_size is null or p_batch_size < 1 or p_batch_size > 10000 then
    raise exception 'batch size must be between 1 and 10000' using errcode = '22023';
  end if;
  delete from private.ai_log_attempts
  where id in (
    select a.id from private.ai_log_attempts as a
    where a.created_at < now() - private.ai_log_attempts_retention()
    limit p_batch_size);
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- The whole job: every synced table, then the AI read attempts, one committed batch at a time.
-- No SET clause: a procedure with one cannot commit, so every name is schema-qualified instead.
-- Call it at top level (`call private.purge_expired_rows();`), not inside a transaction block.
create procedure private.purge_expired_rows(p_batch_size integer default 1000)
language plpgsql
as $$
declare
  v_table text;
  v_count integer;
begin
  for v_table in
    select c.relname::text
    from pg_catalog.pg_class as c
    join pg_catalog.pg_namespace as n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' and public.sync_table_mode(c.relname::text) is not null
    order by c.relname
  loop
    loop
      v_count := private.purge_tombstones_batch(v_table, p_batch_size);
      commit;
      exit when v_count < p_batch_size;
    end loop;
  end loop;
  loop
    v_count := private.purge_ai_log_attempts_batch(p_batch_size);
    commit;
    exit when v_count < p_batch_size;
  end loop;
end;
$$;

revoke all on function private.purge_tombstones_batch(text, integer) from public, anon, authenticated;
revoke all on function private.ai_log_attempts_retention() from public, anon, authenticated;
revoke all on function private.purge_ai_log_attempts_batch(integer) from public, anon, authenticated;
revoke all on procedure private.purge_expired_rows(integer) from public, anon, authenticated;

-- The schedule. pg_cron keeps its jobs in the cron schema; the job runs as the migration's role
-- (postgres), which owns the tables, so row-level security does not apply to it.
do $$
begin
  if exists (select 1 from pg_catalog.pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('purge-expired-rows', '15 3 * * *', 'call private.purge_expired_rows()');
  else
    raise notice 'pg_cron is not available: schedule "call private.purge_expired_rows();" daily by other means';
  end if;
end;
$$;
