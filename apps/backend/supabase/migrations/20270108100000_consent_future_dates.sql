-- A consent decision can't be dated in the future (RF-225).
--
-- The latest decision for a purpose counts, by decided_at, which comes from the phone's clock. One "yes" from a phone whose
-- clock was ahead stayed the latest, so every later "no" was ignored. Now a time after the server's own becomes the
-- moment the decision is stored. The row is still stored: refusing it would lose the decision.
-- A corrected time is a whole millisecond, at least one after every decision of this person that is stored: phones keep
-- milliseconds, and two decisions with the same one would tie there. Rows are inserted in the order the phone recorded
-- them, so the order stays. sync_push returns the stored row, and the phone takes its time over (platform-storage
-- consents.ts).
-- A trigger, so every way in is covered. No stored rows are changed: no server is live.
-- pgTAP: 42_consent_future_dates. Rollback: supabase/rollbacks/20270108100000_consent_future_dates.down.sql

create function private.limit_decided_at()
returns trigger
language plpgsql
-- lock_people is not for users to call.
security definer
set search_path = ''
as $$
declare
  v_latest timestamptz;
begin
  -- Two phones at once: the second waits here, and then sees the first one's row. The same lock as for buddy links, which a
  -- health "no" takes as well (stop_sharing_on_health_no): with a second one, two sessions could wait for each other.
  perform private.lock_people(new.user_id);
  -- An if, not least(): least() would turn a missing time into now instead of leaving it to be refused.
  if new.decided_at > clock_timestamp() then
    select max(c.decided_at) into v_latest from public.consents c where c.user_id = new.user_id;
    -- clock_timestamp(), not now(), which is the start of the push. greatest() skips a null.
    new.decided_at := date_trunc('milliseconds', greatest(clock_timestamp(), v_latest + interval '1 millisecond'));
  end if;
  -- A "yes" and a "no" to the same question at the same time come from two phones, and nobody knows which was first: the
  -- "no" counts, so a "yes" goes just before it and a "no" just after. By a microsecond, so that it never passes a decision a
  -- millisecond away. Phones keep milliseconds, see a tie, and do the same (consents.ts, latestDecisionFirst).
  while isfinite(new.decided_at) and exists (
    select 1 from public.consents c
    where c.user_id = new.user_id and c.purpose = new.purpose and c.item is not distinct from new.item
      and c.buddy_link_id is not distinct from new.buddy_link_id
      and c.decided_at = new.decided_at and c.granted <> new.granted and c.id <> new.id
  ) loop
    new.decided_at := new.decided_at + case when new.granted then interval '-1 microsecond' else interval '1 microsecond' end;
  end loop;
  return new;
end;
$$;
revoke all on function private.limit_decided_at() from public, anon, authenticated;

create trigger limit_decided_at
  before insert on public.consents
  for each row
  execute function private.limit_decided_at();
