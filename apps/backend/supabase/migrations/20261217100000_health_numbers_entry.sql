-- Health numbers entry (F7; Dr. Fatima's ruling of 5 Dec 2026; founder decision 67; architecture 5.3.7).
--
-- public.health_numbers has existed since 20261128100300 with RLS (owner only, via private.secure_user_table), sync in
-- edit mode with no natural key, tombstones that keep nothing (5.3.5), the export, the account deletion and "Delete my
-- health information" (erase_with_health). No phone wrote it until now, so it holds no rows anywhere. This migration
-- fits it to the ruling and adds one small table:
--   1. health_numbers.source is 'manual' or 'lab_photo' only (decision 67). Keyboard dictation is 'manual' (ruling 1).
--      There is no photo, file or extraction column: the lab photo is never stored or synced (decision 67).
--   2. The unit must belong to the type (ruling 1): mmHg for blood pressure, % or mmol/mol for HbA1c, mmol/L or mg/dL
--      for fasting glucose, LDL and non-HDL. Values stay as entered, in that unit; nothing is converted here.
--   3. The diastolic value is below the systolic one, and the date is not in the future (ruling 2, "Also blocked").
--      The block and confirm bands are NOT here: they live in one place, @tothe100/core-health-numbers
--      (consts/healthNumberRules.ts), so a physician's change touches one file. The server only refuses structure.
--   4. A live reading needs the target answer (ruling 5: asked with every new reading; Yes, No or Not sure).
--   5. saved_at: when the person saved the reading (ruling 6, export "date saved"). updated_at can't serve: it moves on
--      every edit. Set by the phone; the default covers a direct insert. Content, so a tombstone keeps none of it.
--   6. public.health_number_settings: one live row per user with the "Leave blood sugar out of my score" flag and its
--      date (ruling 9, HN8; no reason column, by design) and the remembered unit per number (ruling 1). Health data:
--      behind the health consent and epoch, erased by "Delete my health information", exported live only, deleted with
--      the account. Natural key '{}' (one live row, like tobacco), so a second phone's first row is rekeyed onto it.
-- sync_push, sync_pull, export_user_data and both deletes are generic over the registry and the columns, so the new
-- table only has to be registered.
-- Rollback: supabase/rollbacks/20261217100000_health_numbers_entry.down.sql

-- 1-5. health_numbers -------------------------------------------------------------------------------------------------

-- No rows exist (no phone held the table), but map the old values anyway so a dev database can't block the migration.
update public.health_numbers set source = 'manual' where source = 'voice';
update public.health_numbers set source = 'lab_photo' where source = 'lab_import';

alter table public.health_numbers
  drop constraint health_numbers_source_check,
  add constraint health_numbers_source_check check (source in ('manual', 'lab_photo')),
  add constraint health_numbers_unit_for_type_check check (
    number_type is null or unit is null or case number_type
      when 'blood_pressure' then unit = 'mmHg'
      when 'hba1c' then unit in ('percent', 'mmol/mol')
      else unit in ('mmol/L', 'mg/dL')
    end),
  add constraint health_numbers_bp_order_check check (value_secondary is null or value_secondary < value),
  -- current_date + 1: a phone ahead of UTC (Japan, Azerbaijan) may save its own "today" before the server's.
  add constraint health_numbers_measured_on_check check (measured_on <= current_date + 1),
  add constraint health_numbers_in_target_range_live_check check (deleted or in_target_range is not null),
  add column saved_at timestamptz default now();

comment on column public.health_numbers.source is
  'manual (number pad or keyboard dictation) or lab_photo (values read from a photo that is never kept; decision 67).';
comment on column public.health_numbers.saved_at is
  'When the person saved the reading (export "date saved", ruling 6). Not updated by later edits.';

-- 6. health_number_settings -------------------------------------------------------------------------------------------

-- Every content column is nullable because a tombstone keeps none of it (5.3.5); a live row needs the flag.
create table public.health_number_settings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- HN8. Only the flag and its date: no reason is ever asked or stored (ruling 9).
  blood_sugar_left_out boolean
    constraint health_number_settings_blood_sugar_left_out_live_check check (deleted or blood_sugar_left_out is not null),
  blood_sugar_left_out_on date,
  -- The unit the entry screen opens on, per number, once the person has switched (ruling 1). Null = market default.
  glucose_unit text constraint health_number_settings_glucose_unit_check check (glucose_unit in ('mmol/L', 'mg/dL')),
  hba1c_unit text constraint health_number_settings_hba1c_unit_check check (hba1c_unit in ('percent', 'mmol/mol')),
  cholesterol_unit text
    constraint health_number_settings_cholesterol_unit_check check (cholesterol_unit in ('mmol/L', 'mg/dL')),
  updated_at timestamptz not null default now(),
  deleted boolean not null default false,
  device_id text check (char_length(device_id) <= 64),
  constraint health_number_settings_left_out_on_check
    check (deleted or blood_sugar_left_out = (blood_sugar_left_out_on is not null))
);
comment on table public.health_number_settings is
  'Health number choices (F7): leave blood sugar out of the score (HN8, no reason) and the remembered units. Health data.';
select private.secure_user_table('health_number_settings');
create unique index health_number_settings_user_live_key on public.health_number_settings (user_id) where not deleted;

create trigger tombstone_wins before update on public.health_number_settings
  for each row execute function private.keep_tombstone();
create trigger tombstone_clear before insert or update on public.health_number_settings
  for each row execute function private.clear_tombstone_content();

update private.user_data_tables
set erase_with_health = true
where table_schema = 'public' and table_name = 'health_number_settings' and user_column = 'user_id';

-- Sync mode: as in 20261216100000 plus health_number_settings -------------------------------------------------------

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
    when 'health_number_settings' then 'edit'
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

-- Natural keys: as in 20261208100000 plus health_number_settings (one live row) ---------------------------------------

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
    when 'health_number_settings' then '{}'::text[]
  end;
$$;

-- Tombstone content: as in 20261216100000 plus health_numbers.saved_at and health_number_settings ------------------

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
