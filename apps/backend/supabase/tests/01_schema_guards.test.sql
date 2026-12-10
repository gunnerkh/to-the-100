-- Schema-wide guards. These fail when a new table or function skips the project rules, so the
-- rules hold for tables added later too, not only the ones in this PR.
begin;
create extension if not exists pgtap with schema extensions;
select plan(15);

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
            ('register_account_deletion'), ('sync_push') $$,
  'the only security-definer functions in public: the buddy gate, the health-consent check and floors (13.4), the health erase (F15) and the deletion receipt registration and cancel (architecture 5.4.2, caller''s own rows only), and sync_push as sync_writer (RF-15, RLS still applies)'
);

select ok(
  not has_function_privilege('authenticated', 'public.export_user_data(uuid)', 'execute')
  and not has_function_privilege('authenticated', 'public.delete_user_data(uuid)', 'execute')
  and not has_function_privilege('anon', 'public.export_user_data(uuid)', 'execute')
  and not has_function_privilege('anon', 'public.delete_user_data(uuid)', 'execute'),
  'export and deletion functions are not callable by app users'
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
