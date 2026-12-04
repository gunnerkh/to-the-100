-- Focus days: the counted dates, not a count (weekly review H9, team decision K6, story WR11; architecture 5.3.6).
--
-- focus.progress_days is a number, so two phones' ticks overwrite each other (whole-record last write wins) and nobody
-- can tell which days counted or undo one. From now on every counted day is its own row:
--   * public.focus_days: one row per counted check-in day of a focus action, with its source (tap or automatic) and
--     the check-in day it was marked on (Undo is allowed only that day). No natural key (like periodic_answers): two
--     phones that count the same day keep both rows and every count uses distinct days, so nothing merges in SQL.
--     Undo is a tombstone, and delete wins, so an undo on one phone reaches the other.
--   * focus.counts_from: the first day the current action counts after a mid-week change (K2). Null = week_start.
--   * buddy_shared_status(): focus progress is now the number of distinct counted days of the owner's live focus up to
--     that day, from focus_days. focus.progress_days is no longer read by anything (kept for older phones; dropped later).
-- focus_days is a health table like focus: behind the health-data consent, erased by "Delete my health information",
-- exported live only, deleted with the account. sync_push, sync_pull, export and both deletes are generic over the
-- registry and the table's columns, so the table only has to be registered.
-- Rollback: supabase/rollbacks/20261216100000_focus_days.down.sql

-- 1. focus.counts_from ------------------------------------------------------------------------------------------------

alter table public.focus
  add column counts_from date,
  add constraint focus_counts_from_check
    check (counts_from is null or (counts_from >= week_start
                                   and counts_from < week_start + public.focus_week_max_days()));
comment on column public.focus.counts_from is
  'First check-in day the current action counts after a mid-week change (K2). Null = from week_start.';
comment on column public.focus.progress_days is
  'Deprecated (H9, 20261216100000): the count comes from focus_days. Not read by the server; drop after round 26.';

-- 2. focus_days -------------------------------------------------------------------------------------------------------

-- Every content column is nullable because a tombstone keeps none of it (architecture 5.3.5); a live row needs all of
-- them (the *_live_check constraints, as in 20261214100000).
create table public.focus_days (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- The focus row's week, so a kept action does not count last week's days again.
  week_start date constraint focus_days_week_start_live_check check (deleted or week_start is not null),
  -- The counted check-in day (04:00 to 03:59 local).
  day date constraint focus_days_day_live_check check (deleted or day is not null),
  -- The focus library id, as in focus.action (never the translated text).
  action text constraint focus_days_action_live_check check (deleted or action is not null),
  source text constraint focus_days_source_live_check check (deleted or source is not null),
  -- The check-in day of the tap (the day itself for automatic rows): Undo only on that day.
  marked_on date constraint focus_days_marked_on_live_check check (deleted or marked_on is not null),
  updated_at timestamptz not null default now(),
  deleted boolean not null default false,
  device_id text check (char_length(device_id) <= 64),
  constraint focus_days_action_check check (char_length(action) between 1 and 64),
  constraint focus_days_source_check check (source in ('tap', 'automatic')),
  constraint focus_days_day_in_week_check
    check (day >= week_start and day < week_start + public.focus_week_max_days()),
  -- A tap marks today or yesterday (until 12:00); an automatic row is marked on its own day.
  constraint focus_days_marked_on_check
    check (marked_on >= day and marked_on <= day + 1 and (source <> 'automatic' or marked_on = day))
);
comment on table public.focus_days is
  'One row per counted focus day (H9, K6). Count = distinct days of the live focus action; never changes the score.';
select private.secure_user_table('focus_days');
create index focus_days_user_week_idx on public.focus_days (user_id, week_start) where not deleted;

create trigger tombstone_wins before update on public.focus_days
  for each row execute function private.keep_tombstone();
create trigger tombstone_clear before insert or update on public.focus_days
  for each row execute function private.clear_tombstone_content();

-- A health table (decision 51): erased by "Delete my health information" and behind the epoch in sync.
update private.user_data_tables
set erase_with_health = true
where table_schema = 'public' and table_name = 'focus_days' and user_column = 'user_id';

-- 3. Sync mode: as in 20261208100000 plus focus_days (edit, no natural key) ------------------------------------------

create or replace function public.sync_table_mode(p_table text)
returns text
language sql
immutable
security invoker
set search_path = ''
as $$
  select case p_table
    when 'profile' then 'edit'
    when 'checkins' then 'edit'
    when 'food_days' then 'edit'
    when 'activities' then 'edit'
    when 'health_daily' then 'edit'
    when 'extras' then 'edit'
    when 'health_numbers' then 'edit'
    when 'weekly_answers' then 'edit'
    when 'periodic_answers' then 'edit'
    when 'tobacco' then 'edit'
    when 'focus' then 'edit'
    when 'focus_days' then 'edit'
    when 'score_snapshots' then 'edit'
    when 'consents' then 'append'
    when 'events' then 'append'
    when 'buddies' then 'update'
    when 'user_settings' then 'edit'
  end;
$$;

-- 4. Tombstone content: as in 20261215100000 plus focus.counts_from and focus_days ----------------------------------

create or replace function private.tombstone_content_columns(p_table text)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select case p_table
    when 'checkins' then '{"mood": null, "mood_tags": null, "drinks": null, "smoke_free": null, "rested": null,
                           "good_groups": null, "limit_answer": null, "limit_groups": null, "extras": null,
                           "done_at": null}'::jsonb
    when 'food_days' then '{"good_groups": [], "limit_groups": [], "source": null}'::jsonb
    -- No natural key, so the day is content too.
    when 'activities' then '{"day": null, "activity_type": null, "met": null, "minutes": null, "source": null}'::jsonb
    when 'health_daily' then '{"steps": null, "active_minutes": null, "sleep_start": null, "sleep_end": null,
                               "weight_kg": null, "vo2_max": null, "mindful_minutes": null, "stand_hours": null}'::jsonb
    when 'health_numbers' then '{"number_type": null, "value": null, "value_secondary": null, "unit": null,
                                 "measured_on": null, "in_target_range": null, "source": null}'::jsonb
    when 'weekly_answers' then '{"social_days": null, "call_share": null, "strength_days": null, "sitting_hours": null,
                                 "tv_hours": null, "cigarettes": null, "completed_at": null}'::jsonb
    -- No natural key, so the date is content too.
    when 'periodic_answers' then '{"answer_type": null, "answered_on": null, "value": null, "item_answers": null}'::jsonb
    -- day and extra_type are the natural key: nothing else to empty.
    when 'extras' then '{}'::jsonb
    when 'focus' then '{"pillar": null, "action": null, "progress_days": 0, "dismissed_pillars": [],
                        "counts_from": null}'::jsonb
    -- No natural key, so the week and the day are content too.
    when 'focus_days' then '{"week_start": null, "day": null, "action": null, "source": null,
                             "marked_on": null}'::jsonb
    when 'score_snapshots' then '{"score": null, "measured_count": null, "config_version": null,
                                  "pillar_fractions": {}}'::jsonb
    when 'tobacco' then '{"status": null, "quit_date": null, "products": [], "smoking_at_home": null,
                          "answered_on": null, "stopped_ago": null}'::jsonb
  end;
$$;
revoke all on function private.tombstone_content_columns(text) from public;

-- 5. Buddy focus progress from the counted days -----------------------------------------------------------------------

-- As in 20261208100000 (H8, H15, C2), except focus_progress_days: the distinct counted days of the owner's latest live
-- focus that started on or before the day (same action, from counts_from, up to that day). Never above the week length.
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
    case when l.checkin_on then c.id is not null end,
    case when l.focus_on and f.week_start is not null then f.counted_days end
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
