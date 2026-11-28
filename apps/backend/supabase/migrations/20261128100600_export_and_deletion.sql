-- Export and deletion driven by the table registry (architecture 5.4, compliance 3.5).
-- Called by the export-data and delete-account edge functions with the service role only.
-- Rollback: supabase/rollbacks/20261128100600_export_and_deletion.down.sql

-- Export output is keyed by table name, so a table may have at most one exported user column.
create unique index user_data_tables_one_export_per_table
  on private.user_data_tables (table_name) where include_in_export;

-- All server-side rows of one user as JSON: {"user_id", "exported_at", "tables": {name: [rows]}}.
-- Soft-deleted rows are included (they are still stored until the 30-day purge).
create function public.export_user_data(p_user_id uuid)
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

-- Deletes every row that points at the user, in every registered table and column, and
-- reports how many rows went from each. The edge function then deletes the auth user (which
-- would also cascade) and the RevenueCat subscriber link.
create function public.delete_user_data(p_user_id uuid)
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

revoke all on function public.export_user_data(uuid) from public, anon, authenticated;
revoke all on function public.delete_user_data(uuid) from public, anon, authenticated;
grant execute on function public.export_user_data(uuid) to service_role;
grant execute on function public.delete_user_data(uuid) to service_role;
