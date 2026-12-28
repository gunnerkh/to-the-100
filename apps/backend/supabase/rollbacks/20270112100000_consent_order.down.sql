-- Rollback of 20270112100000_consent_order.sql: the order by clock (20270108100000) and a health "no" that always writes
-- sharing decisions (20270104100100) come back.
-- ONCE A SERVER HOLDS REAL ACCOUNTS, KEEP THE COLUMNS: write a new migration with only the two functions below (Dr. Fatima,
-- 27 Dec 2026). The columns are part of the record of people's consent. This file is for servers without real accounts.
-- REOPENS RF-226: a "yes" from a phone whose clock is ahead can again count over another phone's later "no". Decisions already
-- placed keep their place, so no stored "no" stops counting, and sharing that was switched off stays off.
-- DATA LOST: consents.phone_decided_at, made_after, order_unknown_with and sharing_stopped, on the server. The last is the only
-- record of the sharing that an uncertain "no" switched off. Export the rows that have any of them first. The exported rows
-- are personal data: keep them encrypted and in the same region, and delete them once they are no longer needed.
-- Phones don't have to be undone first: sync_push ignores columns the table doesn't have.

-- As in 20270108100000_consent_future_dates.
create or replace function private.limit_decided_at()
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

-- As in 20270104100100_buddy_consent_per_link.
create or replace function private.stop_sharing_on_health_no()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_decided_at timestamptz;
begin
  perform private.lock_people(new.user_id);
  -- After the lock: now() is the start of the transaction, which can be before a decision we waited for.
  v_decided_at := clock_timestamp();

  insert into public.consents
    (user_id, purpose, item, buddy_link_id, consent_version, language, granted, decided_at)
  select b.user_id, 'buddy_sharing', i.item, b.id, latest.consent_version,
         private.buddy_consent_language(latest.consent_version), false, v_decided_at
  from public.buddies b
  cross join lateral (values
    ('score', b.share_score), ('steps', b.share_steps), ('checkin', b.share_checkin), ('focus', b.share_focus)
  ) as i (item, is_on)
  cross join lateral (
    select c.consent_version
    from public.consents c
    where c.user_id = b.user_id
      and c.buddy_link_id = b.id
      and c.purpose = 'buddy_sharing'
      and c.item = i.item
      and not c.deleted
    order by c.decided_at desc, c.updated_at desc
    limit 1
  ) as latest
  where b.user_id = new.user_id and b.status = 'active' and not b.deleted and i.is_on;

  -- Active links only: an ended link shares nothing, and a change would restart its 30 days (G4).
  update public.buddies b
     set share_score = false, share_steps = false, share_checkin = false, share_focus = false
   where b.user_id = new.user_id
     and b.status = 'active'
     and not b.deleted
     and (b.share_score or b.share_steps or b.share_checkin or b.share_focus);
  return null;
end;
$$;

alter table public.consents
  drop column sharing_stopped,
  drop column order_unknown_with,
  drop column made_after,
  drop column phone_decided_at;
drop function private.readable_time(text);
comment on column public.consents.decided_at is null;

delete from supabase_migrations.schema_migrations where version = '20270112100000';
