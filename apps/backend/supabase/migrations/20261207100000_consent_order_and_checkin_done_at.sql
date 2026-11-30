-- Two sync gaps closed (founder approval 30 Nov 2026):
--
-- 1. Founder decision 44 and Dr. Fatima's consent ruling (30 Nov 2026, section 3): AI logging
--    needs the health-data consent first. An `ai_logging` grant is refused unless the caller's
--    latest `health_processing` decision is a grant when the row is written. Declines and
--    withdrawals (granted = false) are always accepted. Through sync_push the refusal comes back
--    as `forbidden` (row-level security, 42501). `ai-extract` checks both rows again before every
--    read. The phone enforces the same rule before saving (platform-storage recordConsent).
--
-- 2. Architecture 5.3.4 decision 9 (Hirao): `checkins.done_at` syncs. It is when the user tapped
--    Done on the day's check-in (null = not done, or saved by an app version without the column).
--    It is the user's own action time, not a health value. Sync mode stays 'edit' with natural key
--    {day}; sync_push and sync_pull pick the column up from the table. No new table, so export
--    (to_jsonb of the row) and deletion are unchanged.
--
-- Rollback: supabase/rollbacks/20261207100000_consent_order_and_checkin_done_at.down.sql

-- 1. Consent order.
drop policy owner_insert on public.consents;
create policy owner_insert_health_first on public.consents for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (purpose <> 'ai_logging' or not granted or public.has_consent('health_processing'))
  );
comment on policy owner_insert_health_first on public.consents is
  'Decision 44: an ai_logging grant needs the caller''s latest health_processing decision to be a grant.';

-- 2. Check-in done time.
alter table public.checkins
  add column done_at timestamptz
    check (done_at is null or done_at >= timestamptz '2026-01-01 00:00:00+00');

comment on column public.checkins.done_at is
  'When Done was tapped on the day''s check-in, from the phone. Null = not done.';
