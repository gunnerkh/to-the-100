-- RF-104 (Hirao, RF-23 plan Q5): buddy_shared_status() picked its 7 days by the server's UTC date, while every row's
-- `day` is the owner's check-in day (checkInDayFor, 04:00 boundary, packages/core-scoring/src/checkInDay.ts). For an
-- owner east of UTC the check-in day starts before the UTC date does: in Tokyo (UTC+9) a check-in at 05:00 on 11 March
-- is day 11 March while the server's date is still 10 March (20:00 UTC), so until the UTC date caught up (up to 10
-- hours, at UTC+14) the buddy did not see the owner's newest day at all.
--
-- The server stores no time zone for the owner, and this adds none. It uses the day values the owner's phone already
-- wrote: if the owner has a live row for the day after the server's date in one of the items this buddy is shown
-- (score_snapshots, health_daily, checkins, focus_days; each only when that item's switch and consent are on, and focus
-- days only for a focus area a buddy may see, RF-82), the 7
-- days end on that day; otherwise they end on the server's date, as before. No zone (UTC-12 to UTC+14, minus the 04:00
-- boundary) has a check-in day more than one day after the UTC date, so a row further ahead (a phone with a wrong
-- clock) never moves the window (the same + 1 as health_numbers.measured_on, 20261217100000). health_daily.day is the
-- Health calendar date, which runs ahead of the check-in day between 00:00 and 04:00; the buddy then sees the new
-- date's steps a few hours early, under the owner's own date.
--
-- Known limit, not changed: an owner west of UTC late in the evening (Los Angeles, 23:00 on 10 March = 07:00 UTC on
-- 11 March) still gets a window ending 11 March, with that last day empty. Nothing of the owner's is hidden (10 March
-- is inside the window). Without a stored time zone it cannot be told apart from an owner in London who has not opened
-- the app yet on 11 March, whose empty "today" is correct.
--
-- Otherwise as in 20261228100000_buddy_focus_never_shareable (RF-82 rule kept). Same signature, no new function, no
-- table or column, so the export and both deletes are unchanged. pgTAP: 32_buddy_owner_check_in_day.
-- Rollback: rollbacks/20270101100000_buddy_owner_check_in_day.down.sql.

create or replace function public.buddy_shared_status()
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
