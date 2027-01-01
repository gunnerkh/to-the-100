-- Rollback of 20261217100000_health_numbers_entry.sql: drops public.health_number_settings and health_numbers.saved_at,
-- restores the old health_numbers checks, and restores sync_table_mode and tombstone_content_columns (20261216100000)
-- and sync_natural_key (20261208100000).
-- DESTROYS every "leave blood sugar out" flag and remembered unit on the server, and every saved_at. Phones keep their
-- own copies and push them again once the migration is re-applied; until then sync_push and sync_pull refuse
-- health_number_settings (no sync mode). lab_photo readings become lab_import, the old name.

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

create or replace function public.sync_natural_key(p_table text)
returns text[]
language sql
immutable
security invoker
set search_path = ''
as $$
  select case p_table
    when 'checkins' then '{day}'::text[]
    when 'food_days' then '{day}'::text[]
    when 'health_daily' then '{day}'::text[]
    when 'score_snapshots' then '{day}'::text[]
    when 'extras' then '{day,extra_type}'::text[]
    when 'weekly_answers' then '{week_start}'::text[]
    when 'focus' then '{week_start}'::text[]
    when 'profile' then '{}'::text[]
    when 'tobacco' then '{}'::text[]
    when 'user_settings' then '{}'::text[]
  end;
$$;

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
    when 'focus' then '{"pillar": null, "action": null, "progress_days": 0, "dismissed_pillars": [],
                        "counts_from": null}'::jsonb
    when 'focus_days' then '{"week_start": null, "day": null, "action": null, "source": null,
                             "marked_on": null}'::jsonb
    when 'score_snapshots' then '{"score": null, "measured_count": null, "config_version": null,
                                  "pillar_fractions": {}}'::jsonb
    when 'tobacco' then '{"status": null, "quit_date": null, "products": [], "smoking_at_home": null,
                          "answered_on": null, "stopped_ago": null}'::jsonb
  end;
$$;
revoke all on function private.tombstone_content_columns(text) from public;

delete from private.user_data_tables where table_schema = 'public' and table_name = 'health_number_settings';
drop table public.health_number_settings;

alter table public.health_numbers
  drop constraint health_numbers_source_check,
  drop constraint health_numbers_unit_for_type_check,
  drop constraint health_numbers_bp_order_check,
  drop constraint health_numbers_measured_on_check,
  drop constraint health_numbers_in_target_range_live_check,
  drop column saved_at;
update public.health_numbers set source = 'lab_import' where source = 'lab_photo';
alter table public.health_numbers
  add constraint health_numbers_source_check check (source in ('manual', 'voice', 'lab_import', 'health'));
comment on column public.health_numbers.source is null;

delete from supabase_migrations.schema_migrations where version = '20261217100000';
