-- Rollback of 20261129100100_sync_push_pull.sql. No data loss: only functions. Phones cannot
-- sync until the migration is applied again; their outboxes keep the changes meanwhile.
drop function if exists public.sync_pull(text, text, integer);
drop function if exists public.sync_push(text, jsonb);
drop function if exists public.sync_table_mode(text);
delete from supabase_migrations.schema_migrations where version = '20261129100100';
