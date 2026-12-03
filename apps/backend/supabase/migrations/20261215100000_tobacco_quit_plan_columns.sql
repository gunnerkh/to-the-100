-- Quit plan storage on the tobacco record (architecture 6.3 item 1; quit-plan 6.2, 6.3 and 11): two new columns.
--   * answered_on date: the check-in day of the person's latest real tobacco answer. It starts the 13-month re-check
--     (scoring spec 5). Only a real answer moves it: "Yes, keep my quit date", the anniversary end that counts as a
--     "Yes", or a change in Me. Setting or changing a quit date, Stop, "No, not right now" and the anniversary end with
--     3 or more slips leave it as it is (ruling 7.4 B). The app decides this; the server only stores the date.
--   * stopped_ago text: the onboarding "when did you stop" bucket (core-scoring QuitAgoAnswer), so a former answer
--     without a plan lives in the same row and scores through yearsSinceQuitFor.
-- Both nullable: a row from before this migration, a smoker who never stopped, and every tombstone hold null.
--
-- No new mechanism (architecture 6.3 "Why tobacco"): sync_push, sync_pull and export_user_data are generic over the
-- table's columns, so the two columns sync and export as soon as they exist, behind the same health-consent and
-- health-epoch gates as the rest of tobacco. "Delete my health information" and account deletion delete whole rows.
-- What does change: the tombstone content list (5.3.5), so a deleted tobacco row keeps neither column.
-- Rollback: supabase/rollbacks/20261215100000_tobacco_quit_plan_columns.down.sql

alter table public.tobacco
  add column answered_on date,
  add column stopped_ago text constraint tobacco_stopped_ago_check
    check (stopped_ago in ('under1', '1to5', '5to15', 'over15'));

comment on column public.tobacco.answered_on is
  'Check-in day of the latest real tobacco answer; the 13-month re-check runs from it (architecture 6.3). Health data.';
comment on column public.tobacco.stopped_ago is
  'Onboarding "when did you stop" bucket: under1, 1to5, 5to15 or over15 (core-scoring QuitAgoAnswer). Health data.';

-- The tombstone content list of 20261214100000 with tobacco's two new columns. Unchanged for every other table.
-- Tobacco tombstones stored before this migration already hold null in both (the columns are new), so no clean-up.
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
    when 'focus' then '{"pillar": null, "action": null, "progress_days": 0, "dismissed_pillars": []}'::jsonb
    when 'score_snapshots' then '{"score": null, "measured_count": null, "config_version": null,
                                  "pillar_fractions": {}}'::jsonb
    when 'tobacco' then '{"status": null, "quit_date": null, "products": [], "smoking_at_home": null,
                          "answered_on": null, "stopped_ago": null}'::jsonb
  end;
$$;
revoke all on function private.tombstone_content_columns(text) from public;
