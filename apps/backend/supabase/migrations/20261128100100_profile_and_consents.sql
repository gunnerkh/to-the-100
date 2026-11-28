-- Profile and consent records (architecture 5.1 and 5.2, compliance 3.3).
-- Every synced record carries id, user_id, updated_at, deleted and device_id (architecture 5.3).
-- Rollback: supabase/rollbacks/20261128100100_profile_and_consents.down.sql

create table public.profile (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  birth_year smallint check (birth_year between 1900 and 2100),
  sex text check (sex in ('female', 'male', 'unspecified')),
  height_cm numeric(4, 1) check (height_cm between 50 and 260),
  wheelchair boolean,
  typical_day text check (char_length(typical_day) <= 32),
  region text check (char_length(region) <= 16),
  language text check (language in ('en', 'az', 'ja')),
  hide_weight boolean not null default false,
  updated_at timestamptz not null default now(),
  deleted boolean not null default false,
  device_id text check (char_length(device_id) <= 64),
  unique (user_id)
);
comment on table public.profile is 'One row per user. Synced; no free-text fields.';
select private.secure_user_table('profile');

-- Consent records are append-only: a new decision is a new row, so the history is kept with
-- its version and timestamp. Users can read and add their own rows but never change or
-- delete them; rows go only with account deletion.
create table public.consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  purpose text not null check (purpose in (
    'account',
    'health_processing',
    'health_read',
    'ai_logging',
    'buddy_sharing',
    'product_improvement',
    'marketing'
  )),
  -- For buddy_sharing, the data item the decision covers (consent is per item).
  item text check (item in ('score', 'steps', 'checkin', 'focus')),
  consent_version text not null check (char_length(consent_version) between 1 and 32),
  granted boolean not null,
  decided_at timestamptz not null,
  updated_at timestamptz not null default now(),
  deleted boolean not null default false,
  device_id text check (char_length(device_id) <= 64),
  check ((purpose = 'buddy_sharing') = (item is not null))
);
comment on table public.consents is 'Append-only consent history (compliance 3.3).';
select private.secure_user_table('consents', p_allow_update => false, p_allow_delete => false);

-- True when the caller's latest decision for the purpose is a grant. Runs as the caller, so it
-- can only ever see the caller's own consent rows.
create function public.has_consent(p_purpose text)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(
    (
      select c.granted
      from public.consents c
      where c.user_id = (select auth.uid())
        and c.purpose = p_purpose
        and c.item is null
        and not c.deleted
      order by c.decided_at desc, c.updated_at desc
      limit 1
    ),
    false
  );
$$;
revoke all on function public.has_consent(text) from public, anon;
grant execute on function public.has_consent(text) to authenticated;
