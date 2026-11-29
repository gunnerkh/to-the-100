-- Rollback of 20261130100100_ai_log_quota.sql. DESTROYS private.entitlements and
-- private.ai_log_attempts.
-- * Entitlements: re-run the RevenueCat sync (and the family group sync) after re-applying, or
--   paying users are treated as Free until their next webhook. Dump the table first.
-- * AI log attempts: only today's rows matter for the limit; losing them gives free users
--   today's 3 logs again. Nothing else depends on them.
-- Export and deletion go back to public tables only.

drop function if exists public.set_entitlement(uuid, text, timestamptz);
drop function if exists public.ai_log_quota(uuid, text);
drop function if exists public.ai_log_finish(uuid, uuid, boolean, text);
drop function if exists public.ai_log_reserve(uuid, text, text);
drop function if exists private.ai_free_usage(uuid, date);
drop function if exists private.effective_plan(uuid);
drop function if exists private.ai_local_day(text, timestamptz);

drop table if exists private.ai_log_attempts;
drop table if exists private.entitlements;

delete from private.user_data_tables where table_schema = 'private';
alter table private.user_data_tables drop constraint user_data_tables_pkey;
alter table private.user_data_tables add primary key (table_name, user_column);
alter table private.user_data_tables drop column table_schema;

-- The definitions from 20261128100600_export_and_deletion.sql.
create or replace function public.export_user_data(p_user_id uuid)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_entry record;
  v_rows jsonb;
  v_tables jsonb := '{}'::jsonb;
begin
  for v_entry in
    select r.table_name, r.user_column
    from private.user_data_tables r
    where r.include_in_export
    order by r.table_name
  loop
    execute format(
      'select coalesce(jsonb_agg(to_jsonb(t) order by t.updated_at, t.id), ''[]''::jsonb)
         from public.%I t where t.%I = $1',
      v_entry.table_name, v_entry.user_column)
    into v_rows
    using p_user_id;
    v_tables := v_tables || jsonb_build_object(v_entry.table_name, v_rows);
  end loop;

  return jsonb_build_object('user_id', p_user_id, 'exported_at', now(), 'tables', v_tables);
end;
$$;

create or replace function public.delete_user_data(p_user_id uuid)
returns table (table_name text, user_column text, rows_deleted bigint)
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  v_entry record;
  v_count bigint;
begin
  for v_entry in
    select r.table_name, r.user_column
    from private.user_data_tables r
    order by r.table_name, r.user_column
  loop
    execute format('delete from public.%I where %I = $1', v_entry.table_name, v_entry.user_column)
    using p_user_id;
    get diagnostics v_count = row_count;
    table_name := v_entry.table_name;
    user_column := v_entry.user_column;
    rows_deleted := v_count;
    return next;
  end loop;
end;
$$;

delete from supabase_migrations.schema_migrations where version = '20261130100100';
