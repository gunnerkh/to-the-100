-- Rollback of 20261205100000_weekly_answers_completed_at.sql. DESTROYS the server copy of the
-- weekly review done times. The answers themselves are kept. Phones keep their own done state
-- and push it again after the migration is re-applied; until then a second phone shows the
-- review card again (weekly review H5).
alter table public.weekly_answers drop column completed_at;

delete from supabase_migrations.schema_migrations where version = '20261205100000';
