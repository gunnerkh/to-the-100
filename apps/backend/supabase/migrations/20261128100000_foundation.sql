-- Foundation: private schema, server-set updated_at, the user-data table registry,
-- and one helper that applies the same owner-only row-level security to every synced table.
-- Rollback: supabase/rollbacks/20261128100000_foundation.down.sql

-- The private schema is not exposed through the Data API (only `public` is in config.toml).
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to service_role;

-- Server-set updated_at. The client value is always overwritten, so the server clock is the
-- single source for sync pull cursors.
create function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Every table that holds a user's data is listed here, once per column that points at the
-- user. Export and deletion read this registry, and a pgTAP test fails if a table with a
-- user column is missing from it, so a new table cannot be forgotten.
create table private.user_data_tables (
  table_name text not null,
  user_column text not null,
  include_in_export boolean not null,
  primary key (table_name, user_column)
);
comment on table private.user_data_tables is
  'Registry of public tables holding user data. Used by export_user_data and delete_user_data.';
alter table private.user_data_tables enable row level security;
revoke all on private.user_data_tables from public, anon, authenticated;
grant select on private.user_data_tables to service_role;

-- Applies the standard setup to a synced table that has user_id and updated_at columns:
-- updated_at trigger, pull-cursor index, row-level security locked to auth.uid(), no anon
-- access, and a registry entry. Writes can be turned off per table (for example consents
-- are append-only).
create function private.secure_user_table(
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
