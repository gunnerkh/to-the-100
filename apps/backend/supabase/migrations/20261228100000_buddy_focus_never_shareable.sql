-- RF-82 (Dr. Fatima, #218 review): a buddy never sees progress on a Smoke-free or Alcohol focus. buddy_shared_status
-- took the latest focus whatever its area, so with "Focus progress" shared a buddy saw a day count for those areas too
-- (focus-detail.md line 20, the "never shareable" rule). Now focus_progress_days is null when the latest focus is
-- smokeFree or alcohol: the buddy sees no number, the same as no focus that week. The area itself was never sent and
-- still isn't. Otherwise as in 20261219100000_buddy_checkin_done. Rollback: rollbacks/20261228100000_*.down.sql.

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
  days as (
    select g::date as day
    from generate_series(current_date - 6, current_date, interval '1 day') as g
  )
  select
    l.owner_id,
    d.day,
    case when l.score_on then s.score end,
    case when l.steps_on then h.steps end,
    case when l.checkin_on then c.done_at is not null end,
    case when l.focus_on and f.week_start is not null and f.pillar not in ('smokeFree', 'alcohol') then f.counted_days end
  from links l
  cross join days d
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
