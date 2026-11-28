-- Rollback of 20261128100200_daily_records.sql. DESTROYS the server copies of these tables.
-- The phone keeps its own copy and pushes again after the migration is re-applied.
-- Requires 20261128100400 to be rolled back first (shared_status reads these tables).
drop table if exists public.extras;
drop table if exists public.health_daily;
drop table if exists public.activities;
drop table if exists public.food_days;
drop table if exists public.checkins;
delete from private.user_data_tables where table_name in (
  'extras', 'health_daily', 'activities', 'food_days', 'checkins'
);
delete from supabase_migrations.schema_migrations where version = '20261128100200';
