-- Daily records: check-ins, food days, activities, daily health totals and extras.
-- Only daily totals and the user's own answers are stored. Raw Health samples, photos, audio,
-- OCR text and transcripts never reach the server, so there are no columns for them.
-- Rollback: supabase/rollbacks/20261128100200_daily_records.down.sql

create table public.checkins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day date not null,
  -- Mood only ever comes from the user's own tap on one of 5 faces; it is never inferred.
  mood smallint check (mood between 1 and 5),
  mood_tags text[] check (cardinality(mood_tags) <= 10),
  -- 0, 1, 2, or 3 meaning "3 or more" (F3).
  drinks smallint check (drinks between 0 and 3),
  smoke_free boolean,
  rested smallint check (rested between 1 and 5),
  updated_at timestamptz not null default now(),
  deleted boolean not null default false,
  device_id text check (char_length(device_id) <= 64),
  unique (user_id, day)
);
select private.secure_user_table('checkins');

create table public.food_days (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day date not null,
  good_groups text[] not null default '{}' check (cardinality(good_groups) <= 20),
  limit_groups text[] not null default '{}' check (cardinality(limit_groups) <= 20),
  -- Only the confirmed result is stored, whatever the source.
  source text not null check (source in ('tap', 'photo', 'voice')),
  updated_at timestamptz not null default now(),
  deleted boolean not null default false,
  device_id text check (char_length(device_id) <= 64),
  unique (user_id, day)
);
select private.secure_user_table('food_days');

create table public.activities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day date not null,
  activity_type text not null check (char_length(activity_type) between 1 and 48),
  met numeric(4, 1) not null check (met > 0 and met <= 25),
  minutes smallint not null check (minutes between 1 and 1440),
  source text not null check (source in ('tap', 'voice', 'health')),
  updated_at timestamptz not null default now(),
  deleted boolean not null default false,
  device_id text check (char_length(device_id) <= 64)
);
select private.secure_user_table('activities');

-- Daily totals the scoring engine needs, never individual samples.
create table public.health_daily (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day date not null,
  steps integer check (steps between 0 and 200000),
  active_minutes smallint check (active_minutes between 0 and 1440),
  sleep_start timestamptz,
  sleep_end timestamptz,
  weight_kg numeric(5, 1) check (weight_kg between 20 and 400),
  vo2_max numeric(4, 1) check (vo2_max between 5 and 100),
  mindful_minutes smallint check (mindful_minutes between 0 and 1440),
  stand_hours smallint check (stand_hours between 0 and 24),
  updated_at timestamptz not null default now(),
  deleted boolean not null default false,
  device_id text check (char_length(device_id) <= 64),
  unique (user_id, day),
  check (sleep_end is null or sleep_start is null or sleep_end > sleep_start)
);
select private.secure_user_table('health_daily');

create table public.extras (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day date not null,
  extra_type text not null check (char_length(extra_type) between 1 and 48),
  updated_at timestamptz not null default now(),
  deleted boolean not null default false,
  device_id text check (char_length(device_id) <= 64),
  unique (user_id, day, extra_type)
);
select private.secure_user_table('extras');
