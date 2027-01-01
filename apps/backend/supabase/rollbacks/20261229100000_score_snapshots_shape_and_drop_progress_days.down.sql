-- Rollback of 20261229100000_score_snapshots_shape_and_drop_progress_days.sql (RF-23 PR A).
-- Puts back focus.progress_days (smallint, not null, default 0, 0-10, with its deprecation comment) and the
-- 20261217100000 tombstone content list, the object-only pillar_fractions check and the written-out focus.pillar check,
-- and drops the two functions and the comments. Nothing is lost: every progress_days value written since #284 is 0, and
-- the column comes back as 0 for every row (tombstones held 0 too).

-- 3. focus.progress_days ---------------------------------------------------------------------------------------------

alter table public.focus
  add column progress_days smallint not null default 0
    constraint focus_progress_days_check check (progress_days between 0 and 10);
comment on column public.focus.progress_days is
  'Deprecated (H9, 20261216100000): the count comes from focus_days. Not read by the server; drop after round 26.';

-- The 20261217100000 definition.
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
                                 "measured_on": null, "in_target_range": null, "source": null,
                                 "saved_at": null}'::jsonb
    when 'health_number_settings' then '{"blood_sugar_left_out": null, "blood_sugar_left_out_on": null,
                                         "glucose_unit": null, "hba1c_unit": null, "cholesterol_unit": null}'::jsonb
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

-- 2. The pillar_fractions shape --------------------------------------------------------------------------------------

comment on column public.score_snapshots.pillar_fractions is null;
comment on table public.score_snapshots is null;
alter table public.score_snapshots drop constraint score_snapshots_pillar_fractions_check;
alter table public.score_snapshots add constraint score_snapshots_pillar_fractions_check
  check (jsonb_typeof(pillar_fractions) = 'object');
drop function private.valid_pillar_fractions(jsonb);

-- 1. The pillar ids (the 20261128100300 list) ------------------------------------------------------------------------

alter table public.focus drop constraint focus_pillar_check;
alter table public.focus add constraint focus_pillar_check check (pillar in (
  'activity', 'food', 'smokeFree', 'fitness', 'healthNumbers', 'sleep',
  'familyFriends', 'alcohol', 'body', 'mood', 'purpose'
));
drop function private.pillar_ids();

delete from supabase_migrations.schema_migrations where version = '20261229100000';
