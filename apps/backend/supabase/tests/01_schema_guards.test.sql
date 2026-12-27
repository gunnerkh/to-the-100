-- Schema-wide guards. These fail when a new table or function skips the project rules, so the
-- rules hold for tables added later too, not only the ones in this PR.
begin;
create extension if not exists pgtap with schema extensions;
select plan(19);

select is_empty(
  $$ select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname in ('public', 'private') and c.relkind = 'r' and not c.relrowsecurity $$,
  'every table in public and private has row-level security enabled'
);

select is_empty(
  $$ select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind = 'r'
       and c.relname::text not in (select table_name from private.user_data_tables) $$,
  'every public table is in the export and deletion registry'
);

select is_empty(
  $$ select cl.relname, a.attname
     from pg_constraint con
     join pg_class cl on cl.oid = con.conrelid
     join pg_namespace n on n.oid = cl.relnamespace
     join pg_attribute a on a.attrelid = con.conrelid and a.attnum = any (con.conkey)
     where con.contype = 'f' and con.confrelid = 'auth.users'::regclass
       and n.nspname in ('public', 'private')
       and (n.nspname::text, cl.relname::text, a.attname::text) not in
           (select table_schema, table_name, user_column from private.user_data_tables) $$,
  'every column that points at auth.users is registered for deletion'
);

select is_empty(
  $$ select r.table_name, r.user_column from private.user_data_tables r
     where not exists (
       select 1 from information_schema.columns c
       where c.table_schema = r.table_schema and c.table_name = r.table_name
         and c.column_name = r.user_column) $$,
  'every registry entry names an existing table and column'
);

select is_empty(
  $$ select c.table_name from information_schema.columns c
     join information_schema.tables t
       on t.table_schema = c.table_schema and t.table_name = c.table_name
     where c.table_schema = 'public' and c.column_name = 'updated_at'
       and t.table_type = 'BASE TABLE'
       and not exists (
         select 1 from pg_trigger tg
         where tg.tgrelid = format('public.%I', c.table_name)::regclass
           and tg.tgname = 'set_updated_at' and not tg.tgisinternal) $$,
  'every synced table has the server-set updated_at trigger'
);

select is_empty(
  $$ select c.table_name, col
     from information_schema.tables c
     cross join unnest(array['id', 'user_id', 'updated_at', 'deleted', 'device_id']) as col
     where c.table_schema = 'public' and c.table_type = 'BASE TABLE'
       and not exists (
         select 1 from information_schema.columns x
         where x.table_schema = 'public' and x.table_name = c.table_name and x.column_name = col) $$,
  'every synced table has the sync columns id, user_id, updated_at, deleted and device_id'
);

select is_empty(
  $$ select tablename, policyname from pg_policies
     where schemaname = 'public' and roles <> array['authenticated']::name[] $$,
  'every policy applies to signed-in users only'
);

select is_empty(
  $$ select table_name, privilege_type from information_schema.role_table_grants
     where table_schema in ('public', 'private') and grantee in ('anon', 'PUBLIC') $$,
  'anonymous callers have no table or view privileges'
);

-- Server-only tables (private: entitlements, AI log attempts) are reached only by the service
-- role, through functions. App users get no table, schema or function access there.
select is_empty(
  $$ select table_name, privilege_type from information_schema.role_table_grants
     where table_schema = 'private' and grantee = 'authenticated' $$,
  'signed-in users have no privileges on private tables');
select ok(
  not has_schema_privilege('authenticated', 'private', 'usage')
  and not has_schema_privilege('anon', 'private', 'usage'),
  'signed-in and anonymous users cannot use the private schema');

select ok(
  (select 'security_invoker=true' = any (c.reloptions)
   from pg_class c where c.oid = 'public.shared_status'::regclass),
  'shared_status is a security_invoker view'
);

select results_eq(
  $$ select p.proname::text collate "default" from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prosecdef order by 1 $$,
  $$ values ('buddy_shared_status'::text), ('cancel_account_deletion'), ('erase_my_health_data'), ('health_consent_floors'),
            ('health_consent_ok'), ('health_erase_conflict'), ('health_erase_status'), ('health_import_since'),
            ('leave_buddy_link'), ('register_account_deletion'), ('server_restore_conflict'), ('sync_push') $$,
  'the only security-definer functions in public: the buddy gate, the buddy''s leave (RF-67, links where the caller is the buddy only), the health-consent check and floors (13.4), the health erase (F15) and the deletion receipt registration and cancel (architecture 5.4.2, caller''s own rows only), the restore check (RF-231, no user data), and sync_push as sync_writer (RF-15, RLS still applies)'
);

select ok(
  not has_function_privilege('authenticated', 'public.export_user_data(uuid)', 'execute')
  and not has_function_privilege('authenticated', 'public.delete_user_data(uuid)', 'execute')
  and not has_function_privilege('anon', 'public.export_user_data(uuid)', 'execute')
  and not has_function_privilege('anon', 'public.delete_user_data(uuid)', 'execute'),
  'export and deletion functions are not callable by app users'
);

-- RF-68 (G-10 a): schema-wide, not one function at a time. Supabase's default privileges grant EXECUTE on new public
-- functions to anon, so a function added without `revoke ... from public, anon` shows up here. Functions that belong
-- to an extension are left out (none live in public today; pgtap is in extensions).
select is_empty(
  $$ select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
       and has_function_privilege('anon', p.oid, 'execute')
       and not exists (select 1 from pg_depend d
                       where d.classid = 'pg_proc'::regclass and d.objid = p.oid and d.deptype = 'e') $$,
  'anonymous callers can execute no function in public (RF-68)'
);

-- RF-68 (G-10 b, M-10 c): every policy on a public table limits rows with user_id = auth.uid(). Postgres prints
-- `user_id = (select auth.uid())` as `user_id = ( SELECT auth.uid() AS uid)`; the bare `auth.uid()` form is accepted
-- too. A policy with no predicate at all, or one that drops the owner check (`using (true)`), is listed.
select is_empty(
  $$ select tablename, policyname, cmd from pg_policies
     where schemaname = 'public'
       and (   (qual is null and with_check is null)
            or (qual is not null and qual !~ '\muser_id = (\(\s*SELECT )?auth\.uid\(\)')
            or (with_check is not null and with_check !~ '\muser_id = (\(\s*SELECT )?auth\.uid\(\)')) $$,
  'every policy on a public table checks user_id = auth.uid() in each predicate (RF-68)'
);

-- The generated policies (private.secure_user_table) are the bare owner check and nothing else, on the command their
-- name says. Anything added to a generated policy belongs in a new, named policy listed below.
select is_empty(
  $$ select tablename, policyname, cmd from pg_policies
     where schemaname = 'public'
       and policyname in ('owner_select', 'owner_insert', 'owner_update', 'owner_delete')
       and (   policyname <> 'owner_' || lower(cmd)
            or roles <> array['authenticated']::name[]
            or permissive <> 'PERMISSIVE'
            or coalesce(qual, with_check) is null
            or (qual is not null and qual !~ '^\(user_id = \(\s*SELECT auth\.uid\(\) AS uid\)\)$')
            or (with_check is not null and with_check !~ '^\(user_id = \(\s*SELECT auth\.uid\(\) AS uid\)\)$')) $$,
  'every generated owner_* policy is exactly user_id = (select auth.uid()) on its own command (RF-68)'
);

-- The only hand-written policies, each reviewed: a person reads only their own active links (37), events need the
-- product_improvement consent, and an ai_logging grant needs a counting health grant (decision 44). A new one fails
-- here until it is reviewed and added.
select results_eq(
  $$ select tablename::text collate "default", policyname::text collate "default" from pg_policies
     where schemaname = 'public'
       and policyname not in ('owner_select', 'owner_insert', 'owner_update', 'owner_delete')
     order by 1, 2 $$,
  $$ values ('buddies'::text, 'owner_select_active'::text), ('consents', 'owner_insert_health_first'),
            ('events', 'owner_insert_with_consent') $$,
  'the only public policies besides the generated owner_* ones are the three reviewed ones (RF-68)'
);

select is_empty(
  $$ select table_name, column_name from information_schema.columns
     where table_schema = 'public'
       and column_name ~ '(photo|image|audio|voice_clip|transcript|ocr|raw_|sample)' $$,
  'no column stores photos, audio, transcripts, OCR text or raw Health samples'
);

-- Delete wins keeps tombstones for 30 days, so a natural key may only be unique among live rows
-- (architecture 5.3.2, decision 2). Unique constraints are table-wide, so none may exist.
select is_empty(
  $$ select c.relname, i.indexrelid::regclass::text
     from pg_index i
     join pg_class c on c.oid = i.indrelid
     join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind = 'r'
       and i.indisunique and not i.indisprimary
       and coalesce(pg_get_expr(i.indpred, i.indrelid), '') <> '(NOT deleted)' $$,
  'every unique key on a public table other than the primary key is live-only (where not deleted)'
);

select * from finish();
rollback;
