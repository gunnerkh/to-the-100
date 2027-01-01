-- Rollback of 20270108100000_consent_future_dates.sql: decision times are stored as the phone sends them again. Times
-- already corrected stay. No phone version depends on the trigger.
drop trigger limit_decided_at on public.consents;
drop function private.limit_decided_at();

delete from supabase_migrations.schema_migrations where version = '20270108100000';
