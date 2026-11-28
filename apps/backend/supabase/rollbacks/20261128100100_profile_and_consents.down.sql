-- Rollback of 20261128100100_profile_and_consents.sql. DESTROYS profiles and the consent
-- history. Consent records are evidence of consent: dump the consents table and keep the dump
-- before running this on any environment with real users.
-- Requires 20261128100400 and 20261128100500 to be rolled back first (they use consents).
drop function if exists public.has_consent(text);
drop table if exists public.consents;
drop table if exists public.profile;
delete from private.user_data_tables where table_name in ('consents', 'profile');
delete from supabase_migrations.schema_migrations where version = '20261128100100';
