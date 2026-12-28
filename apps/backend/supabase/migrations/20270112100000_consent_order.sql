-- Two phones of one person gave different consent answers: which one counts (RF-226, architecture 5.3.13; Dr. Fatima and
-- the founder, 27 Dec 2026).
--
-- A "yes" beats a "no" from another phone only if the phone that said "yes" had already received that "no". Otherwise the
-- "no" counts and the row stored second is marked. No clock decides between the two: the phone sends how far it had
-- downloaded (made_after, a server time), and that is compared with when the other decision arrived here (updated_at).
--
--   1. Four columns on consents. sync_push, sync_pull, the export and the copy after a restore take every column of the
--      table, so they don't change. Phones send made_after and phone_decided_at; the server alone sets the other two. The
--      two times are text: as timestamps, an unreadable one would refuse the whole row, and a "no" would be lost.
--   2. private.limit_decided_at places the decision. A decision without phone_decided_at (an older app, a sharing decision
--      written by the server) follows only the rules of RF-225, as before.
--   3. A health "no" whose order against a health "yes" is not known switches sharing off without writing sharing decisions;
--      sharing_stopped keeps what it switched off. Marked only because of an AI "yes", the health "no" itself is clear, and it
--      writes them as usual (Dr. Fatima, 27 Dec 2026).
--
-- A stored decision never changes, no "no" is ever written for the person, and nothing but product events is deleted.
-- pgTAP: 47_consent_order. Rollback: supabase/rollbacks/20270112100000_consent_order.down.sql

-- 1. Columns ------------------------------------------------------------------------------------------------------------

alter table public.consents
  add column phone_decided_at text,
  add column made_after text,
  -- No foreign key, like buddy_link_id: the note must not stop a restore or the removal of another row.
  add column order_unknown_with uuid,
  add column sharing_stopped jsonb;
comment on column public.consents.decided_at is 'The place in the order. Not a proven time.';
comment on column public.consents.phone_decided_at is
  'The time on the phone''s clock, moved if needed to stay after this phone''s earlier answers. It orders only the answers of that same phone. Null: not known.';
comment on column public.consents.made_after is
  'The phone had received every decision stored up to this time. Null: Not known, and treated as none received.';
comment on column public.consents.order_unknown_with is
  'The order against this other decision (its id) is not known, so the ''no'' counts. Set by the server.';
comment on column public.consents.sharing_stopped is
  'The sharing this ''no'' switched off, at the time it arrived (updated_at): [{"link_id", "item"}]. Only on a health ''no'' whose order_unknown_with is a health ''yes''; [] if nothing was on. Set by the server.';

-- A time as a phone sends it, or null for anything else. Postgres reads more than times ("now", "infinity", a date alone):
-- only a date and a time with its zone count. It never fails.
create function private.readable_time(p_time text)
returns timestamptz
language plpgsql
stable
set search_path = ''
as $$
begin
  if p_time ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}[T ][0-9]{2}:[0-9]{2}:[0-9]{2}(\.[0-9]{1,6})?(Z|[+-][0-9]{2}(:?[0-9]{2})?)$' then
    return p_time::timestamptz;
  end if;
  return null;
exception when data_exception then
  return null;
end;
$$;
revoke all on function private.readable_time(text) from public, anon, authenticated;

-- 2. The order ----------------------------------------------------------------------------------------------------------

-- As in 20270108100000_consent_future_dates, plus the part between "RF-226" and "RF-225 again".
create or replace function private.limit_decided_at()
returns trigger
language plpgsql
-- lock_people is not for users to call.
security definer
set search_path = ''
as $$
declare
  v_latest timestamptz;
  -- Whether, not when: a phone that sends an unreadable time still follows the new rule.
  v_has_phone_time boolean := new.phone_decided_at is not null;
  v_phone_time timestamptz := private.readable_time(new.phone_decided_at);
  v_made_after timestamptz := private.readable_time(new.made_after);
  v_received timestamptz;
  v_last_yes timestamptz;
  v_after timestamptz;
  v_before timestamptz;
begin
  -- Two phones at once: the second waits here, and then sees the first one's row. The same lock as for buddy links, which a
  -- health "no" takes as well (stop_sharing_on_health_no): with a second one, two sessions could wait for each other.
  perform private.lock_people(new.user_id);
  -- Only the server sets these two, whatever was sent.
  new.order_unknown_with := null;
  new.sharing_stopped := null;
  -- Stored in one form, the one of the sync cursor; null if unreadable.
  new.phone_decided_at := to_char(v_phone_time at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"');
  new.made_after := to_char(v_made_after at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"');

  -- An if, not least(): least() would turn a missing time into now instead of leaving it to be refused.
  if new.decided_at > clock_timestamp() then
    select max(c.decided_at) into v_latest from public.consents c where c.user_id = new.user_id;
    -- clock_timestamp(), not now(), which is the start of the push. greatest() skips a null.
    new.decided_at := date_trunc('milliseconds', greatest(clock_timestamp(), v_latest + interval '1 millisecond'));
  end if;

  -- RF-226. A missing decided_at is left alone, so that it is refused.
  if v_has_phone_time and new.decided_at is not null and not new.deleted then
    -- How far the phone had downloaded. Nobody has received anything from the future: such a value counts as none.
    v_received := case when v_made_after <= clock_timestamp() then v_made_after else '-infinity' end;

    if not new.granted then
      -- A "no" goes after every opposite "yes": the same question, and for a health "no" AI reading too.
      select max(c.decided_at) into v_after
      from public.consents c
      where c.user_id = new.user_id and c.granted and not c.deleted
        and ((c.purpose = new.purpose and c.item is not distinct from new.item and c.buddy_link_id is not distinct from new.buddy_link_id)
          or (new.purpose = 'health_processing' and c.purpose = 'ai_logging'));

      -- Marked if it replaces a "yes" of another phone that this phone had not received. The same question first.
      select y.id into new.order_unknown_with
      from (
        (select c.* from public.consents c
         where c.user_id = new.user_id and c.purpose = new.purpose and c.item is not distinct from new.item
           and c.buddy_link_id is not distinct from new.buddy_link_id and not c.deleted
         order by c.decided_at desc, c.updated_at desc
         limit 1)
        union all
        (select c.* from public.consents c
         where new.purpose = 'health_processing' and c.user_id = new.user_id and c.purpose = 'ai_logging' and not c.deleted
         order by c.decided_at desc, c.updated_at desc
         limit 1)
      ) as y
      where y.granted
        and y.updated_at > v_received
        and (y.device_id = new.device_id) is not true
        -- An AI "yes" that a health "no" already ended is not in force (RF-164).
        and (y.purpose <> 'ai_logging' or not exists (
          select 1 from public.consents h
          where h.user_id = new.user_id and h.purpose = 'health_processing' and not h.granted and not h.deleted
            and h.decided_at >= y.decided_at))
      order by (y.purpose = new.purpose) desc
      limit 1;
    else
      -- A "yes" must have received every "no" since the last "yes" that counted (a marked "yes" never did). For AI reading a
      -- health "no" is one of them, also when a later health "yes" replaced it.
      select max(c.decided_at) into v_last_yes
      from public.consents c
      where c.user_id = new.user_id and c.granted and not c.deleted and c.order_unknown_with is null
        and c.purpose = new.purpose and c.item is not distinct from new.item and c.buddy_link_id is not distinct from new.buddy_link_id;

      -- Not received: v_before is the earliest, the mark names the latest, the same question first.
      select max(n.decided_at), min(n.decided_at) filter (where not n.received),
             (array_agg(n.id order by (n.purpose = new.purpose) desc, n.decided_at desc, n.updated_at desc)
               filter (where not n.received))[1]
      into v_after, v_before, new.order_unknown_with
      from (
        select c.id, c.purpose, c.decided_at, c.updated_at,
          -- From the same phone, its own clock orders them. Not decided_at: the server may have moved the "no".
          c.updated_at <= v_received
            or (c.device_id = new.device_id and v_phone_time > private.readable_time(c.phone_decided_at)) is true as received
        from public.consents c
        where c.user_id = new.user_id and not c.granted and not c.deleted
          and c.decided_at >= coalesce(v_last_yes, '-infinity')
          and ((c.purpose = new.purpose and c.item is not distinct from new.item and c.buddy_link_id is not distinct from new.buddy_link_id)
            or (new.purpose = 'ai_logging' and c.purpose = 'health_processing'))
      ) as n;
    end if;

    if new.granted and new.order_unknown_with is not null then
      new.decided_at := least(new.decided_at, v_before - interval '1 microsecond');
    else
      -- At least 1 ms later, and a whole millisecond, which phones can store. greatest() skips a null: nothing to follow.
      new.decided_at := greatest(new.decided_at, date_trunc('milliseconds', v_after + interval '1.999 milliseconds'));
    end if;

    -- What stop_sharing_on_health_no is about to switch off, if nobody knows whether this health "no" came after a health
    -- "yes". Here, because a stored decision is never updated.
    if new.purpose = 'health_processing' and new.item is null and not new.granted and exists (
      select 1 from public.consents c where c.id = new.order_unknown_with and c.purpose = 'health_processing') then
      select coalesce(jsonb_agg(jsonb_build_object('link_id', b.id, 'item', i.item) order by b.id, i.item), '[]'::jsonb)
      into new.sharing_stopped
      from public.buddies b
      cross join lateral (values
        ('score', b.share_score), ('steps', b.share_steps), ('checkin', b.share_checkin), ('focus', b.share_focus)
      ) as i (item, is_on)
      where b.user_id = new.user_id and b.status = 'active' and not b.deleted and i.is_on;
    end if;
  end if;

  -- RF-225 again. A "yes" and a "no" to the same question at the same time come from two phones, and nobody knows which was
  -- first: the "no" counts, so a "yes" goes just before it and a "no" just after. By a microsecond, so that it never passes a
  -- decision a millisecond away. Phones keep milliseconds, see a tie, and do the same (consents.ts, latestDecisionFirst).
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

-- 3. Sharing after a "no" whose order is not known --------------------------------------------------------------------------

-- As in 20270104100100_buddy_consent_per_link, except that a "no" with a sharing_stopped list writes no sharing decisions:
-- nobody knows that the person's last answer about health was "no", so none is recorded for them. The switches go off either way.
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
  where b.user_id = new.user_id and b.status = 'active' and not b.deleted and i.is_on
    and new.sharing_stopped is null;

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
