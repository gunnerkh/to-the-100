-- Rollback of 20261128100400_buddies_and_shared_status.sql. DESTROYS all buddy links and
-- sharing switches. Owners' own data is untouched.
drop view if exists public.shared_status;
drop function if exists public.buddy_shared_status();
drop function if exists private.buddy_item_consented(uuid, text);
drop table if exists public.buddies;
drop function if exists private.keep_buddy_parties();
delete from private.user_data_tables where table_name = 'buddies';
delete from supabase_migrations.schema_migrations where version = '20261128100400';
