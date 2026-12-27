-- A consent decision can't be dated in the future (RF-225).
--
-- The latest decision for a purpose counts, by decided_at, which comes from the phone's clock. One "yes" from a phone whose
-- clock was ahead stayed the latest, so every later "no" was ignored. Now a time after the server's own becomes the
-- moment the decision is stored. The row is still stored: refusing it would lose the decision.
-- clock_timestamp(), not now(): now() is the same for a whole push, and a "yes" and a "no" sent together would tie. Rows
-- are inserted in the order the phone recorded them, so the order stays. sync_push returns the stored row, and the phone
-- takes its time over (platform-storage consents.ts).
-- A trigger, so every way in is covered. No stored rows are changed: no server is live.
-- pgTAP: 42_consent_future_dates. Rollback: supabase/rollbacks/20270108100000_consent_future_dates.down.sql

create function private.limit_decided_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- An if, not least(): least() would turn a missing time into now instead of leaving it to be refused.
  if new.decided_at > clock_timestamp() then
    new.decided_at := clock_timestamp();
  end if;
  return new;
end;
$$;
revoke all on function private.limit_decided_at() from public, anon, authenticated;

create trigger limit_decided_at
  before insert on public.consents
  for each row
  execute function private.limit_decided_at();
