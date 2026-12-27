-- Rollback of 20270107100000_checkin_sleep_times.sql: drops checkins.sleep_start and sleep_end and restores the tombstone
-- content list (20270106100000).
-- DESTROYS every confirmed sleep time on the server. Phones keep the times they have: a check-in from a server without the
-- columns names no times, and the phone then leaves its own as they are. Phones don't have to be undone first: sync_push
-- ignores columns the table doesn't have.
-- Check-ins with times get a new updated_at first, so every phone downloads them once more, without the times. That is how
-- a phone learns that its copy is the only one: it then warns before a sign-out deletes it.
-- Tested by scripts/test-sleep-rollback.sh.
-- Known: a night cleared just before the rollback can come back from a phone that had not received the clear.
-- With live users, prefer a new migration that fixes the problem over this rollback.
-- To bring the columns back, first ship a phone migration that sets sleep_sync = 2 on every live check-in with times and
-- clears the download position of the check-ins. Only then add the columns, and refuse older app versions: a phone still
-- at sleep_sync = 0 would take the empty times as cleared. The position must be cleared again once the columns are back.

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
    when 'focus' then '{"pillar": null, "action": null, "dismissed_pillars": [], "counts_from": null}'::jsonb
    -- No natural key, so the week and the day are content too.
    when 'focus_days' then '{"week_start": null, "day": null, "action": null, "source": null,
                             "marked_on": null}'::jsonb
    when 'score_snapshots' then '{"score": null, "measured_count": null, "config_version": null,
                                  "pillar_fractions": {}}'::jsonb
    when 'tobacco' then '{"status": null, "quit_date": null, "products": [], "smoking_at_home": null,
                          "answered_on": null, "stopped_ago": null}'::jsonb
    -- question and from_day are the natural keys and stay; what the person chose goes.
    when 'setup_answers' then '{"answer": null}'::jsonb
    when 'review_days' then '{"day": null}'::jsonb
  end;
$$;
revoke all on function private.tombstone_content_columns(text) from public;

-- No push may land between the new updated_at and the drop: its night would be lost without a warning.
lock table public.checkins in access exclusive mode;
-- The trigger sets updated_at.
update public.checkins set day = day where sleep_end is not null and not deleted;
alter table public.checkins drop column sleep_end, drop column sleep_start;
