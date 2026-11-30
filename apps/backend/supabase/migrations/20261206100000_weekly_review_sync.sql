-- Weekly review sync: what the phone's weekly review tables (platform-storage migration 6) can hold
-- must be accepted by the server, or sync_push rejects it as `invalid` and the change is parked.
-- Hirao's weekly review data decisions (architecture 5.3.4):
--   4 (H4) typed weight is a periodic answer: answer_type 'weight', in kg, 20-400.
--   8 (H8) a focus week is 4-10 days long after a review-day change: progress_days goes to 10,
--          and a buddy sees the owner's latest live focus that started on or before the day, at
--          most public.focus_week_max_days() back (one row per day, never two).
-- Sync modes and natural keys are unchanged (weekly_answers and focus: edit, {week_start};
-- periodic_answers: edit, no natural key). No new table, so export and deletion are unchanged.
-- Rollback: supabase/rollbacks/20261206100000_weekly_review_sync.down.sql

-- 4 (H4). Typed weight.
alter table public.periodic_answers drop constraint periodic_answers_answer_type_check;
alter table public.periodic_answers add constraint periodic_answers_answer_type_check
  check (answer_type in ('who5', 'purpose', 'close_people', 'groups', 'waist', 'weight'));
alter table public.periodic_answers add constraint periodic_answers_weight_range_check
  check (answer_type <> 'weight' or value between 20 and 400);
comment on column public.periodic_answers.value is
  'WHO-5 raw 0-25, purpose 1-4, close people 0/1/3/6, groups 0/1, waist cm, weight kg (20-400). Units converted on the phone, in code.';

-- 8 (H8). Focus weeks of up to 10 days.
create function public.focus_week_max_days()
returns integer
language sql
immutable
security invoker
set search_path = ''
as $$
  select 10;
$$;
revoke all on function public.focus_week_max_days() from public, anon;
grant execute on function public.focus_week_max_days() to authenticated;
comment on function public.focus_week_max_days() is
  'The longest focus week in days (a review-day change makes one 4-10 days long; weekly review section 2).';

alter table public.focus drop constraint focus_progress_days_check;
alter table public.focus add constraint focus_progress_days_check
  check (progress_days between 0 and 10);

-- Same signature, so the shared_status view keeps working. Only the focus join changes: the
-- latest live focus row with week_start on or before the day and less than
-- focus_week_max_days() before it. This is also Home's "this week's focus".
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
    case when l.checkin_on then c.id is not null end,
    case when l.focus_on then f.progress_days end
  from links l
  cross join days d
  left join public.score_snapshots s
    on s.user_id = l.owner_id and s.day = d.day and not s.deleted
  left join public.health_daily h
    on h.user_id = l.owner_id and h.day = d.day and not h.deleted
  left join public.checkins c
    on c.user_id = l.owner_id and c.day = d.day and not c.deleted
  left join lateral (
    select f.progress_days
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
