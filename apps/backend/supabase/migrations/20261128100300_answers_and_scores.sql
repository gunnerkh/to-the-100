-- Health numbers, weekly and periodic answers, tobacco status, weekly focus and score snapshots.
-- Rollback: supabase/rollbacks/20261128100300_answers_and_scores.down.sql

-- Values are stored exactly as the user confirmed them, with their unit. Unit conversion is done
-- in app code, never by a model or here. There is no range or interpretation column: the only
-- judgement stored is the user's own answer about their doctor's target range (F7).
create table public.health_numbers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  number_type text not null check (number_type in (
    'blood_pressure',
    'hba1c',
    'fasting_glucose',
    'ldl_cholesterol',
    'non_hdl_cholesterol'
  )),
  value numeric(6, 2) not null check (value > 0),
  -- Diastolic value for blood pressure; empty for every other type.
  value_secondary numeric(6, 2) check (value_secondary > 0),
  unit text not null check (unit in ('mmHg', 'percent', 'mmol/mol', 'mmol/L', 'mg/dL')),
  measured_on date not null,
  in_target_range text check (in_target_range in ('yes', 'no', 'not_sure')),
  source text not null check (source in ('manual', 'voice', 'lab_import', 'health')),
  updated_at timestamptz not null default now(),
  deleted boolean not null default false,
  device_id text check (char_length(device_id) <= 64),
  check ((number_type = 'blood_pressure') = (value_secondary is not null))
);
select private.secure_user_table('health_numbers');

create table public.weekly_answers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  week_start date not null,
  social_days smallint check (social_days between 0 and 7),
  call_share numeric(3, 2) check (call_share between 0 and 1),
  strength_days smallint check (strength_days between 0 and 7),
  sitting_hours numeric(3, 1) check (sitting_hours between 0 and 24),
  tv_hours numeric(3, 1) check (tv_hours between 0 and 24),
  cigarettes smallint check (cigarettes between 0 and 1000),
  updated_at timestamptz not null default now(),
  deleted boolean not null default false,
  device_id text check (char_length(device_id) <= 64),
  unique (user_id, week_start)
);
select private.secure_user_table('weekly_answers');

-- WHO-5 is stored as raw item answers plus the total, with no cut-off or label (compliance 2.2).
create table public.periodic_answers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  answer_type text not null check (answer_type in (
    'who5',
    'purpose',
    'close_people',
    'groups',
    'waist'
  )),
  answered_on date not null,
  value numeric(6, 1) not null check (value >= 0),
  item_answers smallint[] check (cardinality(item_answers) <= 10),
  updated_at timestamptz not null default now(),
  deleted boolean not null default false,
  device_id text check (char_length(device_id) <= 64)
);
select private.secure_user_table('periodic_answers');

create table public.tobacco (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  status text not null check (status in ('never', 'former', 'current', 'quitting')),
  quit_date date,
  products text[] not null default '{}' check (cardinality(products) <= 10),
  smoking_at_home boolean,
  updated_at timestamptz not null default now(),
  deleted boolean not null default false,
  device_id text check (char_length(device_id) <= 64),
  unique (user_id)
);
select private.secure_user_table('tobacco');

create table public.focus (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  week_start date not null,
  pillar text not null check (pillar in (
    'activity', 'food', 'smokeFree', 'fitness', 'healthNumbers', 'sleep',
    'familyFriends', 'alcohol', 'body', 'mood', 'purpose'
  )),
  action text not null check (char_length(action) between 1 and 64),
  progress_days smallint not null default 0 check (progress_days between 0 and 7),
  dismissed_pillars text[] not null default '{}' check (cardinality(dismissed_pillars) <= 11),
  updated_at timestamptz not null default now(),
  deleted boolean not null default false,
  device_id text check (char_length(device_id) <= 64),
  unique (user_id, week_start)
);
select private.secure_user_table('focus');

-- The score is calculated on the phone; the server keeps the daily snapshot only.
create table public.score_snapshots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day date not null,
  score smallint not null check (score between 0 and 100),
  measured_count smallint not null check (measured_count between 0 and 11),
  config_version text not null check (char_length(config_version) between 1 and 16),
  -- Pillar id -> fraction between 0 and 1. Shape is checked by the app before sync.
  pillar_fractions jsonb not null default '{}' check (jsonb_typeof(pillar_fractions) = 'object'),
  updated_at timestamptz not null default now(),
  deleted boolean not null default false,
  device_id text check (char_length(device_id) <= 64),
  unique (user_id, day)
);
select private.secure_user_table('score_snapshots');
