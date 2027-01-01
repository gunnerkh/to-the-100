-- Rollback of 20261224100000_writes_through_sync_only.sql (RF-15): gives `authenticated` back its direct write grants,
-- makes public.sync_push security invoker again (owned by postgres), restores secure_user_table (20261128100000) and
-- drops the sync_writer role. No data changes. REOPENS the Data API write path that RF-15 closed: run it only to unblock
-- sync if the migration misbehaves, and re-apply a fix before any hosted build.

-- The grants `authenticated` had before, table by table: the ones sync_writer holds now, plus DELETE where the table's
-- owner_delete policy exists (secure_user_table granted DELETE exactly when it created that policy).
do $$
declare
  v_table text;
  v_privilege text;
begin
  for v_table in
    select distinct r.table_name from private.user_data_tables r where r.table_schema = 'public' order by 1
  loop
    foreach v_privilege in array array['INSERT', 'UPDATE'] loop
      if has_table_privilege('sync_writer', format('public.%I', v_table), v_privilege) then
        execute format('grant %s on public.%I to authenticated', v_privilege, v_table);
      end if;
    end loop;
    if exists (select 1 from pg_catalog.pg_policies p
               where p.schemaname = 'public' and p.tablename = v_table and p.policyname = 'owner_delete') then
      execute format('grant delete on public.%I to authenticated', v_table);
    end if;
    execute format('revoke all on public.%I from sync_writer', v_table);
  end loop;
end;
$$;

-- postgres joined sync_writer with INHERIT FALSE, so it cannot alter a function sync_writer owns; inherit first.
grant sync_writer to postgres with inherit true;
alter function public.sync_push(text, jsonb, integer) owner to postgres;
alter function public.sync_push(text, jsonb, integer) security invoker;
revoke all on function public.sync_push(text, jsonb, integer) from public, anon;
grant execute on function public.sync_push(text, jsonb, integer) to authenticated;
comment on function public.sync_push(text, jsonb, integer) is null;

create or replace function private.secure_user_table(
  p_table text,
  p_allow_update boolean default true,
  p_allow_delete boolean default true
)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_table text := format('public.%I', p_table);
begin
  execute format(
    'create trigger set_updated_at before insert or update on %s
       for each row execute function private.set_updated_at()', v_table);
  execute format(
    'create index %I on %s (user_id, updated_at)', p_table || '_user_updated_idx', v_table);

  execute format('alter table %s enable row level security', v_table);
  execute format('revoke all on %s from public, anon', v_table);
  execute format('revoke all on %s from authenticated', v_table);
  execute format('grant select, insert on %s to authenticated', v_table);

  execute format(
    'create policy owner_select on %s for select to authenticated
       using (user_id = (select auth.uid()))', v_table);
  execute format(
    'create policy owner_insert on %s for insert to authenticated
       with check (user_id = (select auth.uid()))', v_table);

  if p_allow_update then
    execute format('grant update on %s to authenticated', v_table);
    execute format(
      'create policy owner_update on %s for update to authenticated
         using (user_id = (select auth.uid()))
         with check (user_id = (select auth.uid()))', v_table);
  end if;

  if p_allow_delete then
    execute format('grant delete on %s to authenticated', v_table);
    execute format(
      'create policy owner_delete on %s for delete to authenticated
         using (user_id = (select auth.uid()))', v_table);
  end if;

  insert into private.user_data_tables (table_name, user_column, include_in_export)
  values (p_table, 'user_id', true);
end;
$$;
revoke all on function private.secure_user_table(text, boolean, boolean) from public;

revoke sync_writer from postgres;
revoke authenticated from sync_writer;
drop role sync_writer;

delete from supabase_migrations.schema_migrations where version = '20261224100000';
