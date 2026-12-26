-- Setup answers and the review day reach the server (RF-210 part A; docs/architecture/rf210-answers-sync.md, section 2).
--
-- Until now they were only on the phone, so signing out or changing phones lost them. Two small tables:
--   1. public.setup_answers: one row per setup question ('alcohol', 'main_focus') with the chosen answer. One row per
--      question, because phones send whole rows: two phones can change different answers without losing one. A check
--      accepts only the app's own choices, so no free text can be stored. Health data: erased by "Delete my health
--      information", and a phone that hasn't seen that delete can't send the old answers back (health epoch).
--   2. public.review_days: one row per change of the weekly review day, with the day it counts from. Each review week
--      uses the latest from_day before it, so changing the day never moves a past week. A setting: it stays when health
--      information is deleted and goes with the account.
-- Both need a valid health agreement to sync: sync_table_needs_health_consent() names only the exceptions.
-- Both have a natural key, so the same question or from_day saved on a second phone is rekeyed onto the one live row and
-- the last change wins. Nothing goes to buddies. The weight and close people from setup use periodic_answers, unchanged.
-- sync_push, sync_pull, export_user_data, both deletes and the purge job are generic over the registry and the columns,
-- so the tables only have to be registered. Nothing here depends on a region.
-- No phone writes these tables yet: the server goes live before the phone part.
-- pgTAP: 40_setup_answers_and_review_days.
-- Rollback: supabase/rollbacks/20270106100000_setup_answers_and_review_days.down.sql

-- 1. setup_answers ----------------------------------------------------------------------------------------------------

-- `answer` is nullable because a tombstone keeps no content (architecture 5.3.5); a live row needs it.
create table public.setup_answers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  question text not null,
  answer text constraint setup_answers_answer_live_check check (deleted or answer is not null),
  updated_at timestamptz not null default now(),
  deleted boolean not null default false,
  device_id text check (char_length(device_id) <= 64),
  -- The same lists as `setupAnswerChoices` in platform-sync. An unknown question is refused, with or without an answer.
  constraint setup_answers_choice_check check (
    case question
      when 'alcohol' then answer in ('noOrRarely', 'yes')
      when 'main_focus' then answer in ('energy', 'sleep', 'stress', 'fitness', 'eating', 'quitSmoking', 'drinkLess', 'notSure')
      else false
    end)
);
comment on table public.setup_answers is
  'One row per setup question (RF-210): alcohol and main focus, fixed choices only. Health data. Never shared with buddies.';
select private.secure_user_table('setup_answers');
create unique index setup_answers_user_question_live_key on public.setup_answers (user_id, question) where not deleted;

create trigger tombstone_wins before update on public.setup_answers
  for each row execute function private.keep_tombstone();
create trigger tombstone_clear before insert or update on public.setup_answers
  for each row execute function private.clear_tombstone_content();

update private.user_data_tables
set erase_with_health = true
where table_schema = 'public' and table_name = 'setup_answers' and user_column = 'user_id';

-- 2. review_days ------------------------------------------------------------------------------------------------------

create table public.review_days (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- The check-in day this review day counts from: today or the next review week. 14 days leaves room for that and for
  -- phones ahead of UTC, and stops a phone with a wrong clock from saving a day that would win for years.
  from_day date not null
    constraint review_days_from_day_check check (deleted or from_day <= current_date + 14),
  day text constraint review_days_day_live_check check (deleted or day is not null),
  updated_at timestamptz not null default now(),
  deleted boolean not null default false,
  device_id text check (char_length(device_id) <= 64),
  -- The same list as `reviewDayChoices` in platform-sync.
  constraint review_days_day_check check (day in ('sat', 'sun', 'mon'))
);
comment on table public.review_days is
  'One row per change of the weekly review day, with the day it counts from (RF-210). A setting: kept by the health delete.';
select private.secure_user_table('review_days');
create unique index review_days_user_from_day_live_key on public.review_days (user_id, from_day) where not deleted;

create trigger tombstone_wins before update on public.review_days
  for each row execute function private.keep_tombstone();
create trigger tombstone_clear before insert or update on public.review_days
  for each row execute function private.clear_tombstone_content();

-- 3. Sync mode: as in 20270104100000 plus the two tables ----------------------------------------------------------------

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
    when 'setup_answers' then 'edit'
    when 'review_days' then 'edit'
    when 'consents' then 'append'
    when 'events' then 'append'
    when 'user_settings' then 'edit'
  end;
$$;

-- 4. Natural keys: as in 20261217100000 plus the two tables -------------------------------------------------------------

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
    when 'setup_answers' then '{question}'::text[]
    when 'review_days' then '{from_day}'::text[]
    when 'profile' then '{}'::text[]
    when 'tobacco' then '{}'::text[]
    when 'user_settings' then '{}'::text[]
    when 'health_number_settings' then '{}'::text[]
  end;
$$;

-- 5. Tombstone content: as in 20261229100000 plus the two tables --------------------------------------------------------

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
