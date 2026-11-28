-- Rollback of 20261128100500_events.sql. DESTROYS all product events.
drop table if exists public.events;
delete from private.user_data_tables where table_name = 'events';
delete from supabase_migrations.schema_migrations where version = '20261128100500';
