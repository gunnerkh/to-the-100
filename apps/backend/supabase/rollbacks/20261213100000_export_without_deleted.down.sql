-- Rollback of 20261213100000_export_without_deleted.sql: export_user_data includes tombstones again (as in
-- 20261128100600_export_and_deletion / 20261130100100_ai_log_quota). Deleted items, with whatever content they still
-- hold, come back in Export my data; tell Dr. Fatima before running it.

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
    select r.table_schema, r.table_name, r.user_column
    from private.user_data_tables r
    where r.include_in_export
    order by r.table_name
  loop
    execute format(
      'select coalesce(jsonb_agg(to_jsonb(t) order by t.updated_at, t.id), ''[]''::jsonb)
         from %I.%I t where t.%I = $1',
      v_entry.table_schema, v_entry.table_name, v_entry.user_column)
    into v_rows
    using p_user_id;
    v_tables := v_tables || jsonb_build_object(v_entry.table_name, v_rows);
  end loop;

  return jsonb_build_object('user_id', p_user_id, 'exported_at', now(), 'tables', v_tables);
end;
$$;

delete from supabase_migrations.schema_migrations where version = '20261213100000';
