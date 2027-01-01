-- Rollback of 20261215100000_tobacco_quit_plan_columns.sql: drops tobacco.answered_on and tobacco.stopped_ago and
-- restores the tombstone content list of 20261214100000.
-- The stored values are lost on the server. Phones keep their own copies; while the columns are gone, sync_push ignores
-- the two fields (it writes only keys that are table columns) and sync_pull no longer sends them, so a second phone
-- or a reinstall loses the re-check date and the "when did you stop" answer until the migration is applied again and
-- each phone pushes its row. Tell Hirao and Sulaman before running it (the 13-month re-check depends on answered_on).

alter table public.tobacco
  drop column answered_on,
  drop column stopped_ago;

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
    when 'activities' then '{"day": null, "activity_type": null, "met": null, "minutes": null, "source": null}'::jsonb
    when 'health_daily' then '{"steps": null, "active_minutes": null, "sleep_start": null, "sleep_end": null,
                               "weight_kg": null, "vo2_max": null, "mindful_minutes": null, "stand_hours": null}'::jsonb
    when 'health_numbers' then '{"number_type": null, "value": null, "value_secondary": null, "unit": null,
                                 "measured_on": null, "in_target_range": null, "source": null}'::jsonb
    when 'weekly_answers' then '{"social_days": null, "call_share": null, "strength_days": null, "sitting_hours": null,
                                 "tv_hours": null, "cigarettes": null, "completed_at": null}'::jsonb
    when 'periodic_answers' then '{"answer_type": null, "answered_on": null, "value": null, "item_answers": null}'::jsonb
    when 'extras' then '{}'::jsonb
    when 'focus' then '{"pillar": null, "action": null, "progress_days": 0, "dismissed_pillars": []}'::jsonb
    when 'score_snapshots' then '{"score": null, "measured_count": null, "config_version": null,
                                  "pillar_fractions": {}}'::jsonb
    when 'tobacco' then '{"status": null, "quit_date": null, "products": [], "smoking_at_home": null}'::jsonb
  end;
$$;
revoke all on function private.tombstone_content_columns(text) from public;

delete from supabase_migrations.schema_migrations where version = '20261215100000';
