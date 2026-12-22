-- F10 Family tab, PR 1 part B (docs/architecture/f10-family-plan.md, 4.2 and 4.3): gaps G1, G7 and G8, and the new
-- buddy_shared_status().
--
--   1. A sharing decision names one link (G1): consents.buddy_link_id. No foreign key: the record of the decision must
--      outlive the link. After the link is purged, the id shows only that each decision was about one separate link, not
--      who the buddy was. Old rows have none and never count; `not valid` leaves them stored.
--   2. Sharing versions end in a language ("1.0-en"), so they get their own parser, and a required major version in
--      private.consent_floors (purpose 'buddy_sharing', market 'all'), changed through private.set_consent_floor like
--      the health floors. It starts at 1; supabase/seed.sql lowers it to 0 on local machines only.
--   3. private.buddy_item_consented() reads the owner's own latest decision for that link and item, and ignores a grant
--      below the required version. No floor means not shared.
--   4. A health-data "no" turns every item off and records it (G8). Before, sharing started again by itself when health
--      information was turned back on.
--   5. buddy_shared_status() sends only what is shown: one row per link instead of seven days, and focus progress only
--      for an allow-list of areas (G7).
--
-- consents and buddies are already in the export and both deletes; the new column is in the export (a whole-row copy).
-- pgTAP: 38_buddy_consent_per_link. Two sessions: scripts/test-buddy-locks.sh.
-- Rollback: rollbacks/20270104100100_buddy_consent_per_link.down.sql.

-- 1. The link a decision is about -----------------------------------------------------------------------------------------

alter table public.consents add column buddy_link_id uuid;
comment on column public.consents.buddy_link_id is
  'buddy_sharing only: the owner''s own buddies.id the decision is about. No foreign key: the decision outlives the link, and then no longer shows who the buddy was.';
alter table public.consents add constraint consents_buddy_link_check
  check ((purpose = 'buddy_sharing') = (buddy_link_id is not null)) not valid;

-- 2. Sharing versions and their floor -------------------------------------------------------------------------------------

-- "1.0-az" -> 'az'; null for anything else. consent_major() can't be used: it reads the ending as a market.
create function private.buddy_consent_language(p_version text)
returns text
language sql
immutable
set search_path = ''
as $$
  select substring(p_version from '^[0-9]{1,4}\.[0-9]{1,4}-(en|az|ja)$');
$$;
revoke all on function private.buddy_consent_language(text) from public, anon, authenticated;

create function private.buddy_consent_major(p_version text)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case when private.buddy_consent_language(p_version) is not null
    then split_part(p_version, '.', 1)::integer end;
$$;
revoke all on function private.buddy_consent_major(text) from public, anon, authenticated;

alter table private.consent_floors
  drop constraint consent_floors_purpose_check,
  drop constraint consent_floors_market_check,
  add constraint consent_floors_purpose_market_check check (
    (purpose = 'health_processing' and market = any (public.consent_markets()))
    or (purpose = 'buddy_sharing' and market = 'all'));
comment on table private.consent_floors is
  'Lowest consent major that counts: health data per market (C2), buddy sharing for all. Changed only by private.set_consent_floor (C6).';

-- As in 20261208100000_health_consent_versions, plus the pair ('buddy_sharing', 'all').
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
  if p_purpose is null or p_purpose not in ('health_processing', 'buddy_sharing') then
    raise exception 'consent floor: only health_processing and buddy_sharing have floors' using errcode = '22023';
  end if;
  if p_market is null
     or (p_purpose = 'health_processing' and not (p_market = any (public.consent_markets())))
     or (p_purpose = 'buddy_sharing' and p_market <> 'all') then
    raise exception 'consent floor: unknown market %', p_market using errcode = '22023';
  end if;
  if p_required_major is null or p_required_major < 0 then
    raise exception 'consent floor: the floor must be 0 or more' using errcode = '22023';
  end if;
  if p_purpose = 'health_processing'
     and (public.consent_major(p_text_version) is distinct from p_required_major
          or public.consent_market(p_text_version) is distinct from p_market) then
    raise exception 'consent floor: text_version must be %.x-%', p_required_major, p_market using errcode = '22023';
  end if;
  if p_purpose = 'buddy_sharing'
     and private.buddy_consent_major(p_text_version) is distinct from p_required_major then
    raise exception 'consent floor: text_version must be %.x-en, -az or -ja', p_required_major using errcode = '22023';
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

select private.set_consent_floor('buddy_sharing', 'all', 1, '1.0-en',
  'First floor: the first real sharing text is 1.0. Major-0 test grants never count.',
  'migration 20270104100100');

-- 3. Consent per buddy -----------------------------------------------------------------------------------------------------

-- p_owner is checked as well as the link: anyone can push a consent row of their own that names someone else's link.
create function private.buddy_item_consented(p_owner uuid, p_link_id uuid, p_item text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce(
    (
      select c.granted
        and private.buddy_consent_major(c.consent_version) >= (
          select f.required_major from private.consent_floors f
          where f.purpose = 'buddy_sharing' and f.market = 'all')
      from public.consents c
      where c.user_id = p_owner
        and c.buddy_link_id = p_link_id
        and c.purpose = 'buddy_sharing'
        and c.item = p_item
        and not c.deleted
      order by c.decided_at desc, c.updated_at desc
      limit 1
    ),
    false
  );
$$;
revoke all on function private.buddy_item_consented(uuid, uuid, text) from public, anon, authenticated;

-- 4. Health information off turns sharing off ------------------------------------------------------------------------------

-- Runs for every health "no" that is stored, whatever phone or path it came from and even when a later "yes" is already
-- there. It never checks a version and must never fail: an error here would make sync_push refuse the "no". An item
-- with no earlier decision for its link is turned off without a row (there is no version to copy).
create function private.stop_sharing_on_health_no()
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
revoke all on function private.stop_sharing_on_health_no() from public, anon, authenticated;

create trigger stop_sharing_on_health_no
  after insert on public.consents
  for each row
  when (new.purpose = 'health_processing' and new.item is null and not new.granted and not new.deleted)
  execute function private.stop_sharing_on_health_no();

-- 5. What a buddy gets -----------------------------------------------------------------------------------------------------

-- The focus areas whose progress a buddy may see (G7). An allow-list: a new area is hidden until it is added here.
create function private.shareable_focus_areas()
returns text[]
language sql
immutable
set search_path = ''
as $$
  select array['activity', 'food', 'fitness', 'sleep', 'familyFriends', 'purpose']::text[];
$$;
revoke all on function private.shareable_focus_areas() from public, anon, authenticated;

drop view public.shared_status;
drop function public.buddy_shared_status();
drop function private.buddy_item_consented(uuid, text);

-- One row per link that has something to show. link_id is the caller's own row (me to them); last_day is the last of the
-- 7 days, the owner's today (RF-104: one day after the server's date when the owner's phone already wrote a live row for
-- that day in an item this buddy is shown). score is the newest in those 7 days; checkin_done and focus_progress_days
-- are for last_day. checkin_done is true or null, never false, and no focus day counted is null: the buddy gets nothing
-- that says "shared, but not done". Steps are Part 2, so they are not returned and do not move the window.
create function public.buddy_shared_status()
returns table (
  link_id uuid,
  last_day date,
  score smallint,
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
      mine.id as link_id,
      b.user_id as owner_id,
      b.share_score and private.buddy_item_consented(b.user_id, b.id, 'score') as score_on,
      b.share_checkin and private.buddy_item_consented(b.user_id, b.id, 'checkin') as checkin_on,
      b.share_focus and private.buddy_item_consented(b.user_id, b.id, 'focus') as focus_on
    from public.buddies b
    join public.buddies mine
      on mine.user_id = b.buddy_user_id and mine.buddy_user_id = b.user_id
      and mine.status = 'active' and not mine.deleted
    where b.buddy_user_id = (select auth.uid())
      and b.status = 'active'
      and not b.deleted
      and private.health_consent_ok_for(b.user_id)
  ),
  anchored as (
    select
      l.*,
      case when
        (l.score_on and exists (select 1 from public.score_snapshots s
           where s.user_id = l.owner_id and s.day = current_date + 1 and not s.deleted))
        or (l.checkin_on and exists (select 1 from public.checkins c
           where c.user_id = l.owner_id and c.day = current_date + 1 and not c.deleted))
        or (l.focus_on and exists (select 1 from public.focus_days fd
           where fd.user_id = l.owner_id and fd.day = current_date + 1 and not fd.deleted
             and exists (select 1 from public.focus f
               where f.user_id = fd.user_id and f.week_start = fd.week_start and f.action = fd.action
                 and not f.deleted and f.pillar = any (private.shareable_focus_areas()))))
      then current_date + 1 else current_date end as last_day
    from links l
  ),
  shown as (
    select
      a.link_id,
      a.last_day,
      case when a.score_on then (
        select s.score from public.score_snapshots s
        where s.user_id = a.owner_id and s.day between a.last_day - 6 and a.last_day and not s.deleted
        order by s.day desc
        limit 1) end as score,
      case when a.checkin_on and exists (
        select 1 from public.checkins c
        where c.user_id = a.owner_id and c.day = a.last_day and not c.deleted and c.done_at is not null)
      then true end as checkin_done,
      -- The latest focus week that covers last_day, whatever its area: a hidden one never falls back to an older one.
      case when a.focus_on and f.pillar = any (private.shareable_focus_areas()) then (
        select nullif(count(distinct fd.day), 0)::smallint
        from public.focus_days fd
        where fd.user_id = a.owner_id
          and not fd.deleted
          and fd.week_start = f.week_start
          and fd.action = f.action
          and fd.day >= greatest(f.counts_from, f.week_start)
          and fd.day <= a.last_day) end as focus_progress_days
    from anchored a
    left join lateral (
      select f.week_start, f.pillar, f.action, f.counts_from
      from public.focus f
      where f.user_id = a.owner_id
        and not f.deleted
        and f.week_start <= a.last_day
        and f.week_start > a.last_day - public.focus_week_max_days()
      order by f.week_start desc
      limit 1
    ) f on true
  )
  select s.link_id, s.last_day, s.score, s.checkin_done, s.focus_progress_days
  from shown s
  where s.score is not null or s.checkin_done is not null or s.focus_progress_days is not null;
$$;
revoke all on function public.buddy_shared_status() from public, anon;
grant execute on function public.buddy_shared_status() to authenticated;

create view public.shared_status with (security_invoker = true) as
  select * from public.buddy_shared_status();
comment on view public.shared_status is
  'What buddies see: the newest score, today''s check-in and focus progress, only for items shared.';
revoke all on public.shared_status from public, anon, authenticated;
grant select on public.shared_status to authenticated;
