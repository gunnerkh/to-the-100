-- Rollback of 20270110100000_no_passwords.sql: Auth stores passwords and accepts email changes again. THIS REOPENS SEC-001
-- (architecture 8.1): on a project with users, first make sure that both are refused in another way.
-- The emptied passwords, the ended sessions and the waiting email changes don't come back. The app needs none of them.

-- The triggers go with their functions: only the owner of auth.users (Auth itself) may drop a trigger there by name.
drop function private.keep_no_password() cascade;
drop function private.refuse_email_change() cascade;

delete from supabase_migrations.schema_migrations where version = '20270110100000';
