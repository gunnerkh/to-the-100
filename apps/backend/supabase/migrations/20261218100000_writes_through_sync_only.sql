-- RF-15 (review sprint 5 Dec 2026; team decision T-RS2): signed-in users write synced rows only through the sync RPCs.
--
-- Before: private.secure_user_table granted insert, update and delete on every synced table to `authenticated`, so a
-- signed-in user could write rows straight through the Data API (`.from(table).insert(...)`). That skipped the
-- health-consent gate (C2), the health erase epoch (F15), tombstones (delete wins, 5.3.5) and, for events, nothing
-- stopped an update. The app never calls `.from(table)`; every write goes through public.sync_push.
--
-- After:
--   1. `authenticated` keeps SELECT only on every public table in the export and deletion registry (RLS still limits
--      it to the caller's own rows). INSERT, UPDATE, DELETE and TRUNCATE are revoked.
--   2. A new role, `sync_writer` (no login, no BYPASSRLS), holds the INSERT and UPDATE grants `authenticated` had, table
--      by table (consents and events stay insert-only, buddies update-only). No role keeps DELETE: sync never
--      hard-deletes (tombstones), and the erase and account deletion run as their definer functions.
--   3. `sync_writer` is a member of `authenticated`, so every policy written `to authenticated` applies to it unchanged:
--      owner checks, decision 44 (an AI grant needs a counting health grant), the events consent check, and the
--      buddy parties trigger. Nothing is bypassed; the policies simply have one way in.
--   4. public.sync_push becomes SECURITY DEFINER, owned by `sync_writer`. It already writes only `user_id = auth.uid()`
--      rows (insert sets it, update filters on it); RLS checks the same again. auth.uid() still reads the caller's JWT.
--   5. private.secure_user_table grants the same way, so a table added later is closed from the start.
--
-- No one can become `sync_writer`: it has no login, and neither `authenticated`, `anon` nor `authenticator` is a member
-- of it. `postgres` gets SET on it (not INHERIT) only so it can own the function.
-- pgTAP: 24_writes_through_sync_only (a loop over the registry; the existing direct-write cases now go through sync_push).
-- Rollback: supabase/rollbacks/20261218100000_writes_through_sync_only.down.sql

create role sync_writer nologin inherit nobypassrls;
comment on role sync_writer is
  'Owner of public.sync_push (RF-15). Holds the write grants on synced tables; member of authenticated for its policies.';
grant authenticated to sync_writer;
grant sync_writer to postgres with inherit false, set true;

-- 1 and 2: move the write grants, table by table ------------------------------------------------------------------------

do $$
declare
  v_table text;
  v_privilege text;
  v_can_read boolean;
begin
  for v_table in
    select distinct r.table_name from private.user_data_tables r where r.table_schema = 'public' order by 1
  loop
    foreach v_privilege in array array['INSERT', 'UPDATE'] loop
      if has_table_privilege('authenticated', format('public.%I', v_table), v_privilege) then
        execute format('grant %s on public.%I to sync_writer', v_privilege, v_table);
      end if;
    end loop;
    -- Everything else goes too (Supabase's default privileges can leave REFERENCES and TRIGGER on a table that was
    -- not made by secure_user_table); SELECT comes back only where it was granted before.
    v_can_read := has_table_privilege('authenticated', format('public.%I', v_table), 'SELECT');
    execute format('revoke all on public.%I from authenticated', v_table);
    if v_can_read then
      execute format('grant select on public.%I to authenticated', v_table);
    end if;
  end loop;
end;
$$;

-- 4: sync_push runs as sync_writer ------------------------------------------------------------------------------------------

-- Everything that only the owner may change runs first, while postgres still owns the function: postgres is a member
-- of sync_writer with INHERIT FALSE, so after the hand-over it is no longer treated as the owner.
alter function public.sync_push(text, jsonb, integer) security definer;
revoke all on function public.sync_push(text, jsonb, integer) from public, anon;
grant execute on function public.sync_push(text, jsonb, integer) to authenticated;
comment on function public.sync_push(text, jsonb, integer) is
  'The only write path for synced tables (RF-15). Security definer as sync_writer; RLS policies still apply.';

-- Last: hand it over. A new owner needs CREATE on the function's schema at that moment; granted for this statement only.
-- FUTURE MIGRATIONS: any later `create or replace function public.sync_push` must run as sync_writer (set role) with
-- CREATE on public granted just for that statement, or it fails with "must be owner of function".
grant create on schema public to sync_writer;
alter function public.sync_push(text, jsonb, integer) owner to sync_writer;
revoke create on schema public from sync_writer;

-- 5: secure_user_table, as in 20261128100000 with the grants of RF-15 --------------------------------------------------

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
  -- RF-15: the Data API reads; only sync_push (as sync_writer) writes.
  execute format('grant select on %s to authenticated', v_table);
  execute format('grant insert on %s to sync_writer', v_table);

  execute format(
    'create policy owner_select on %s for select to authenticated
       using (user_id = (select auth.uid()))', v_table);
  execute format(
    'create policy owner_insert on %s for insert to authenticated
       with check (user_id = (select auth.uid()))', v_table);

  if p_allow_update then
    execute format('grant update on %s to sync_writer', v_table);
    execute format(
      'create policy owner_update on %s for update to authenticated
         using (user_id = (select auth.uid()))
         with check (user_id = (select auth.uid()))', v_table);
  end if;

  -- No role is granted DELETE (RF-15): a synced delete is a tombstone. The policy stays so a later grant is still
  -- limited to the caller's rows.
  if p_allow_delete then
    execute format(
      'create policy owner_delete on %s for delete to authenticated
         using (user_id = (select auth.uid()))', v_table);
  end if;

  insert into private.user_data_tables (table_name, user_column, include_in_export)
  values (p_table, 'user_id', true);
end;
$$;
revoke all on function private.secure_user_table(text, boolean, boolean) from public;
