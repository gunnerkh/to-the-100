-- Rollback of 20261128100600_export_and_deletion.sql. No data loss: only functions and an index.
drop function if exists public.delete_user_data(uuid);
drop function if exists public.export_user_data(uuid);
drop index if exists private.user_data_tables_one_export_per_table;
delete from supabase_migrations.schema_migrations where version = '20261128100600';
