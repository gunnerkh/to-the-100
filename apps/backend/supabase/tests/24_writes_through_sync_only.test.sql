-- RF-15: signed-in users write synced rows only through sync_push. For every public table in the export and
-- deletion registry: `authenticated` keeps SELECT and has no INSERT, UPDATE, DELETE or TRUNCATE, so a direct write
-- through the Data API fails with 42501 whatever the row; sync_writer holds the write grants; sync_push still works.
-- A = 1111.... Setup runs as postgres; the checks run as the authenticated role with A's JWT claims.
begin;
create extension if not exists pgtap with schema extensions;
select plan(13);

insert into auth.users (id, email) values ('11111111-1111-1111-1111-111111111111', 'a@example.test');
insert into public.user_settings (user_id, consent_market) values ('11111111-1111-1111-1111-111111111111', 'eu');
insert into public.consents (user_id, purpose, consent_version, language, granted, decided_at)
  values ('11111111-1111-1111-1111-111111111111', 'health_processing', '1.0-eu', 'en', true, now() - interval '1 day');

create temporary table registry on commit drop as
  select r.table_name::text as t, min(r.user_column)::text as user_column
  from private.user_data_tables r where r.table_schema = 'public' group by r.table_name;
create temporary table pushes (name text primary key, result jsonb) on commit drop;
grant select on registry to authenticated;
grant select, insert on pushes to authenticated;

-- The registry and the public tables agree, so the loops below cover every synced table.
select set_eq(
  $$ select t from registry $$,
  $$ select c.relname::text from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind = 'r' $$,
  'every public table is in the registry, and every public registry row is a table');

-- Grants ------------------------------------------------------------------------------------------------------------

select is_empty(
  $$ select t, p from registry, unnest(array['INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER']) as p
     where has_table_privilege('authenticated', format('public.%I', t), p) $$,
  'authenticated has no write privilege on any registry table (RF-15)');
select is_empty(
  $$ select t from registry where not has_table_privilege('authenticated', format('public.%I', t), 'SELECT') $$,
  'authenticated still reads every registry table (RLS limits it to own rows)');
select is_empty(
  $$ select t, p from registry, unnest(array['INSERT', 'UPDATE', 'DELETE', 'TRUNCATE']) as p
     where has_table_privilege('anon', format('public.%I', t), p) $$,
  'anon has no write privilege on any registry table');
select is_empty(
  $$ select t from registry
     where not has_table_privilege('sync_writer', format('public.%I', t), 'INSERT')
       and not has_table_privilege('sync_writer', format('public.%I', t), 'UPDATE')
       and t <> 'buddies' $$,
  'sync_writer can write every registry table (insert, update or both, by sync mode), except buddies (not synced, F10)');
select is_empty(
  $$ select t, p from registry, unnest(array['DELETE', 'TRUNCATE']) as p
     where has_table_privilege('sync_writer', format('public.%I', t), p) $$,
  'sync_writer cannot hard-delete or truncate: sync deletes are tombstones');

-- The role ----------------------------------------------------------------------------------------------------------

select ok(
  (select not r.rolcanlogin and not r.rolbypassrls and not r.rolsuper and not r.rolcreaterole and not r.rolcreatedb
   from pg_roles r where r.rolname = 'sync_writer'),
  'sync_writer cannot log in, bypass RLS, or create roles or databases');
select is_empty(
  $$ select pg_get_userbyid(m.member) from pg_auth_members m
     where m.roleid = 'sync_writer'::regrole and pg_get_userbyid(m.member) <> 'postgres' $$,
  'no role but postgres (which owns the migrations) is a member of sync_writer: no client can become it');
select ok(pg_has_role('sync_writer', 'authenticated', 'usage'),
  'sync_writer is a member of authenticated, so every policy written to authenticated applies to it');
select ok(
  (select p.prosecdef and pg_get_userbyid(p.proowner) = 'sync_writer'
     and array_to_string(p.proconfig, ',') like '%search_path=%'
   from pg_proc p where p.oid = 'public.sync_push(text, jsonb, integer, uuid)'::regprocedure),
  'sync_push is security definer as sync_writer, with a fixed search_path');

-- Behaviour, as A ---------------------------------------------------------------------------------------------------

select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
set local role authenticated;

-- One direct write per table and per kind; every one must fail with 42501. The loop records the tables where a
-- statement did anything else (succeeded, or failed for another reason).
create temporary table direct_failures (t text, kind text, state text) on commit drop;
do $$
declare
  v_table text;
  v_kind text;
  v_user_column text;
  v_sql text;
begin
  for v_table, v_user_column in select t, user_column from registry order by 1 loop
    foreach v_kind in array array['insert', 'update', 'delete'] loop
      v_sql := case v_kind
        when 'insert' then format('insert into public.%I default values', v_table)
        when 'update' then format('update public.%I set %I = %I', v_table, v_user_column, v_user_column)
        else format('delete from public.%I', v_table)
      end;
      begin
        execute v_sql;
        insert into direct_failures values (v_table, v_kind, 'succeeded');
      exception
        when insufficient_privilege then null;
        when others then insert into direct_failures values (v_table, v_kind, sqlstate);
      end;
    end loop;
  end loop;
end;
$$;
select is_empty($$ select * from direct_failures $$,
  'a direct insert, update or delete on every registry table fails with 42501');

-- sync_push still writes, as the caller.
insert into pushes values ('checkin', public.sync_push('checkins', $$[{"op": "insert", "record": {
  "id": "c2400000-0000-0000-0000-000000000001", "day": "2026-12-01", "mood": 4}}]$$));
select is(jsonb_array_length((select result -> 'accepted' from pushes where name = 'checkin')), 1,
  'sync_push still inserts a check-in');
select results_eq(
  $$ select user_id from public.checkins where id = 'c2400000-0000-0000-0000-000000000001' $$,
  $$ values ('11111111-1111-1111-1111-111111111111'::uuid) $$,
  'the row belongs to the caller (auth.uid() reads the caller''s JWT inside the definer function)');

select * from finish();
rollback;
