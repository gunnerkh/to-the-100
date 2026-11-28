-- Rollback of 20261128100300_answers_and_scores.sql. DESTROYS the server copies of these tables.
-- The phone keeps its own copy and pushes again after the migration is re-applied.
-- Requires 20261128100400 to be rolled back first (shared_status reads these tables).
drop table if exists public.score_snapshots;
drop table if exists public.focus;
drop table if exists public.tobacco;
drop table if exists public.periodic_answers;
drop table if exists public.weekly_answers;
drop table if exists public.health_numbers;
delete from private.user_data_tables where table_name in (
  'score_snapshots', 'focus', 'tobacco', 'periodic_answers', 'weekly_answers', 'health_numbers'
);
delete from supabase_migrations.schema_migrations where version = '20261128100300';
