-- Rollback of 20261231100000_health_numbers_saved_at_live.sql: drops the live-row check on health_numbers.saved_at.
-- No data changes: the save times the migration filled in from updated_at stay (they are the best value there is).
-- After this a live reading may again be stored without a save time, so the export's "date saved" can be blank (RF-72).

alter table public.health_numbers drop constraint if exists health_numbers_saved_at_live_check;

delete from supabase_migrations.schema_migrations where version = '20261231100000';
