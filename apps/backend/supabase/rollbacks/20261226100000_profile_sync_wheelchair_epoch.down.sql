-- Rollback of 20261226100000_profile_sync_wheelchair_epoch.sql. No data changes, but a phone that has not seen the
-- latest health erase can then push its old wheelchair answer back. Keep profile sync off on the phone until a fix is
-- re-applied.

drop trigger if exists keep_erased_wheelchair on public.profile;
drop function if exists private.keep_erased_wheelchair();

delete from supabase_migrations.schema_migrations where version = '20261226100000';
