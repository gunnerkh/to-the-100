-- Rollback of 20261128100000_foundation.sql. Run only after every later rollback; it fails if
-- any object still depends on the private schema.
drop function if exists private.secure_user_table(text, boolean, boolean);
drop table if exists private.user_data_tables;
drop function if exists private.set_updated_at();
drop schema if exists private;
delete from supabase_migrations.schema_migrations where version = '20261128100000';
