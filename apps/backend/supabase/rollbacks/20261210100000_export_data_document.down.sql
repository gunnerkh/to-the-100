-- Rollback of 20261210100000_export_data_document.sql. Drops the wrapper only; export_user_data is untouched.
-- The export-data edge function answers 503 without it, so undeploy that function first.
drop function if exists public.export_data_document(uuid);

delete from supabase_migrations.schema_migrations where version = '20261210100000';
