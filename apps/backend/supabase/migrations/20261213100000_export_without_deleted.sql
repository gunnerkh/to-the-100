-- Export my data leaves deleted items out (Dr. Fatima, Export privacy check R2, 2 Dec 2026).
--
-- A tombstone stays on the server for up to 30 days so other phones learn about the delete (delete wins). Until now
-- export_user_data included tombstones as stored, so something the person deleted, with its content, came back in
-- their export. From now on a row with `deleted = true` is never exported. Tables without a `deleted` column (the
-- server-only AI log attempts and entitlements) are exported as before. Everything else is unchanged (same arguments,
-- same document shape, same callers: export_data_document and the export-data edge function).
--
-- Rollback: supabase/rollbacks/20261213100000_export_without_deleted.down.sql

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
  v_live text;
  v_tables jsonb := '{}'::jsonb;
begin
  for v_entry in
    select r.table_schema, r.table_name, r.user_column
    from private.user_data_tables r
    where r.include_in_export
    order by r.table_name
  loop
    v_live := case
      when exists (
        select 1 from information_schema.columns c
        where c.table_schema = v_entry.table_schema and c.table_name = v_entry.table_name and c.column_name = 'deleted')
      then ' and not t.deleted'
      else ''
    end;
    execute format(
      'select coalesce(jsonb_agg(to_jsonb(t) order by t.updated_at, t.id), ''[]''::jsonb)
         from %I.%I t where t.%I = $1%s',
      v_entry.table_schema, v_entry.table_name, v_entry.user_column, v_live)
    into v_rows
    using p_user_id;
    v_tables := v_tables || jsonb_build_object(v_entry.table_name, v_rows);
  end loop;

  return jsonb_build_object('user_id', p_user_id, 'exported_at', now(), 'tables', v_tables);
end;
$$;
