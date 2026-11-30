-- Rollback of 20261207100000_consent_order_and_checkin_done_at.sql.
-- Consents: puts back the plain owner insert policy, so the database no longer checks the
-- health-data consent before an ai_logging grant (the phone and ai-extract still do).
-- Check-ins: DESTROYS the server copy of the Done times. The answers are kept. Phones keep their
-- own done_at and push it again with the next edit after the migration is re-applied; until then
-- a second phone shows those days as answered but not done.
drop policy owner_insert_health_first on public.consents;
create policy owner_insert on public.consents for insert to authenticated
  with check (user_id = (select auth.uid()));

alter table public.checkins drop column done_at;

delete from supabase_migrations.schema_migrations where version = '20261207100000';
