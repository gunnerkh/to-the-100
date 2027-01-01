-- Rollback of 20270104100100_buddy_consent_per_link.sql: restores buddy_shared_status() and its view with seven days per
-- link (20270101100000), the consent check per item (20261128100400) and set_consent_floor for health only.
-- REOPENS G1, G7 and G8: a "yes" for one buddy counts for every buddy whose switch is on, a Mood, Body or Health numbers
-- focus shows its days, and sharing starts again by itself when health information is turned back on.
-- SHARING STOPS: all four switches go off for everyone, first, because the old check would treat a "yes" for one buddy as
-- a "yes" for all (Dr. Fatima, 22 Dec 2026). People turn them on again themselves. Tested by scripts/test-buddy-rollback.sh.
-- Run the whole file in one transaction (psql --single-transaction), so the old check never meets a switch that is on.
-- DATA LOST: consents.buddy_link_id, which shows that each sharing decision was about one separate link. Export those
-- rows first if anyone has shared something. The exported rows are personal data: keep them encrypted and in the same
-- region, and delete them once the link ids are restored or no longer needed.
-- The decisions stay, and so does the floor's history.

update public.buddies
   set share_score = false, share_steps = false, share_checkin = false, share_focus = false
 where status = 'active' and not deleted
   and (share_score or share_steps or share_checkin or share_focus);
-- Ended and deleted links too, without a new updated_at: it is when the link ended, and the 30 days count from it.
alter table public.buddies disable trigger set_updated_at;
update public.buddies
   set share_score = false, share_steps = false, share_checkin = false, share_focus = false
 where share_score or share_steps or share_checkin or share_focus;
alter table public.buddies enable trigger set_updated_at;

drop trigger if exists stop_sharing_on_health_no on public.consents;
drop function if exists private.stop_sharing_on_health_no();

drop view if exists public.shared_status;
drop function if exists public.buddy_shared_status();
drop function if exists private.shareable_focus_areas();
drop function if exists private.buddy_item_consented(uuid, uuid, text);

create function private.buddy_item_consented(p_owner uuid, p_item text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce(
    (
      select c.granted
      from public.consents c
      where c.user_id = p_owner
        and c.purpose = 'buddy_sharing'
        and c.item = p_item
        and not c.deleted
      order by c.decided_at desc, c.updated_at desc
      limit 1
    ),
    false
  );
$$;
revoke all on function private.buddy_item_consented(uuid, text) from public;

create function public.buddy_shared_status()
returns table (
  owner_id uuid,
  day date,
  score smallint,
  steps integer,
  checkin_done boolean,
  focus_progress_days smallint
)
language sql
stable
security definer
set search_path = ''
as $$
  with links as (
    select
      b.user_id as owner_id,
      b.share_score and private.buddy_item_consented(b.user_id, 'score') as score_on,
      b.share_steps and private.buddy_item_consented(b.user_id, 'steps') as steps_on,
      b.share_checkin and private.buddy_item_consented(b.user_id, 'checkin') as checkin_on,
      b.share_focus and private.buddy_item_consented(b.user_id, 'focus') as focus_on
    from public.buddies b
    where b.buddy_user_id = (select auth.uid())
      and b.status = 'active'
      and not b.deleted
      and private.health_consent_ok_for(b.user_id)
  ),
  -- The owner's today: one day after the server's UTC date when the owner's phone already wrote a live row for that
  -- day in an item this buddy is shown, otherwise the UTC date. Only shown items count, so an unshared item never
  -- moves the window.
  anchored as (
    select
      l.*,
      case when
        (l.score_on and exists (select 1 from public.score_snapshots s
           where s.user_id = l.owner_id and s.day = current_date + 1 and not s.deleted))
        or (l.steps_on and exists (select 1 from public.health_daily h
           where h.user_id = l.owner_id and h.day = current_date + 1 and not h.deleted))
        or (l.checkin_on and exists (select 1 from public.checkins c
           where c.user_id = l.owner_id and c.day = current_date + 1 and not c.deleted))
        -- A focus day counts only for a focus a buddy may see: the same area rule as the output column below (RF-82),
        -- so a Smoke-free or Alcohol day never moves the window.
        or (l.focus_on and exists (select 1 from public.focus_days fd
           where fd.user_id = l.owner_id and fd.day = current_date + 1 and not fd.deleted
             and exists (select 1 from public.focus f
               where f.user_id = fd.user_id and f.week_start = fd.week_start and f.action = fd.action
                 and not f.deleted and f.pillar not in ('smokeFree', 'alcohol'))))
      then current_date + 1 else current_date end as today
    from links l
  )
  select
    l.owner_id,
    d.day,
    case when l.score_on then s.score end,
    case when l.steps_on then h.steps end,
    case when l.checkin_on then c.done_at is not null end,
    case when l.focus_on and f.week_start is not null and f.pillar not in ('smokeFree', 'alcohol') then f.counted_days end
  from anchored l
  cross join lateral (
    select g::date as day
    from generate_series(l.today - 6, l.today, interval '1 day') as g
  ) d
  left join public.score_snapshots s
    on s.user_id = l.owner_id and s.day = d.day and not s.deleted
  left join public.health_daily h
    on h.user_id = l.owner_id and h.day = d.day and not h.deleted
  left join public.checkins c
    on c.user_id = l.owner_id and c.day = d.day and not c.deleted
  left join lateral (
    select
      f.week_start,
      f.pillar,
      (select count(distinct fd.day)::smallint
       from public.focus_days fd
       where fd.user_id = f.user_id
         and not fd.deleted
         and fd.week_start = f.week_start
         and fd.action = f.action
         and fd.day >= greatest(f.counts_from, f.week_start)
         and fd.day <= d.day) as counted_days
    from public.focus f
    where f.user_id = l.owner_id
      and not f.deleted
      and f.week_start <= d.day
      and f.week_start > d.day - public.focus_week_max_days()
    order by f.week_start desc
    limit 1
  ) f on true
  where l.score_on or l.steps_on or l.checkin_on or l.focus_on;
$$;
revoke all on function public.buddy_shared_status() from public, anon;
grant execute on function public.buddy_shared_status() to authenticated;

create view public.shared_status
with (security_invoker = true)
as select * from public.buddy_shared_status();
comment on view public.shared_status is
  'What buddies see: score, steps, check-in done and focus progress, only for items shared.';
revoke all on public.shared_status from public, anon, authenticated;
grant select on public.shared_status to authenticated;

create or replace function private.set_consent_floor(
  p_purpose text,
  p_market text,
  p_required_major integer,
  p_text_version text,
  p_reason text,
  p_changed_by text,
  p_approved_by text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old integer;
begin
  if p_purpose is distinct from 'health_processing' then
    raise exception 'consent floor: only health_processing has floors' using errcode = '22023';
  end if;
  if p_market is null or not (p_market = any (public.consent_markets())) then
    raise exception 'consent floor: unknown market %', p_market using errcode = '22023';
  end if;
  if p_required_major is null or p_required_major < 0 then
    raise exception 'consent floor: the floor must be 0 or more' using errcode = '22023';
  end if;
  if public.consent_major(p_text_version) is distinct from p_required_major
     or public.consent_market(p_text_version) is distinct from p_market then
    raise exception 'consent floor: text_version must be %.x-%', p_required_major, p_market using errcode = '22023';
  end if;

  select f.required_major into v_old
  from private.consent_floors f
  where f.purpose = p_purpose and f.market = p_market
  for update;

  if p_required_major = v_old then
    raise exception 'consent floor: % is already at %', p_market, v_old using errcode = '22023';
  end if;
  if p_required_major < v_old and nullif(btrim(p_approved_by), '') is null then
    raise exception 'consent floor: lowering fixes a mistake only and needs approved_by (Dr. Fatima)'
      using errcode = '22023';
  end if;

  perform set_config('tothe100.consent_floor_change', 'on', true);
  insert into private.consent_floors (purpose, market, required_major)
  values (p_purpose, p_market, p_required_major)
  on conflict (purpose, market) do update set required_major = excluded.required_major, updated_at = now();
  insert into private.consent_floor_changes
    (purpose, market, old_required_major, new_required_major, text_version, reason, changed_by, approved_by)
  values
    (p_purpose, p_market, v_old, p_required_major, p_text_version, p_reason, p_changed_by, nullif(btrim(p_approved_by), ''));
  perform set_config('tothe100.consent_floor_change', 'off', true);
end;
$$;

-- The guard refuses every delete of a floor (C6), so it is off for this one row, inside this transaction.
alter table private.consent_floors disable trigger guard_write;
delete from private.consent_floors where purpose = 'buddy_sharing';
alter table private.consent_floors enable trigger guard_write;
alter table private.consent_floors
  drop constraint consent_floors_purpose_market_check,
  add constraint consent_floors_purpose_check check (purpose = 'health_processing'),
  add constraint consent_floors_market_check check (market = any (public.consent_markets()));
comment on table private.consent_floors is
  'Lowest health-consent major that counts, per market (C2). Changed only by private.set_consent_floor (C6).';

drop function if exists private.buddy_consent_major(text);
drop function if exists private.buddy_consent_language(text);

alter table public.consents drop constraint if exists consents_buddy_link_check;
alter table public.consents drop column if exists buddy_link_id;

delete from supabase_migrations.schema_migrations where version = '20270104100100';
