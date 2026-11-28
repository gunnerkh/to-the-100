-- Own product events table (architecture 4, compliance 3.6). No third-party analytics SDK.
-- Events are only accepted while the user's product_improvement consent is granted (off by
-- default). Names are neutral codes and there is no free-form properties column, so no health
-- value can be attached to an event. Retention target: 13 months (scheduled job, not yet built).
-- Rollback: supabase/rollbacks/20261128100500_events.down.sql

create table public.events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (name ~ '^[a-z][a-z0-9_]{1,47}$'),
  occurred_at timestamptz not null,
  app_version text check (char_length(app_version) <= 16),
  updated_at timestamptz not null default now(),
  deleted boolean not null default false,
  device_id text check (char_length(device_id) <= 64)
);
comment on table public.events is
  'Pseudonymised product events with neutral names; written only with product_improvement consent.';

-- Events are write-once from the app: no update or delete by users.
select private.secure_user_table('events', p_allow_update => false, p_allow_delete => false);

-- Replace the standard insert policy with one that also requires consent.
drop policy owner_insert on public.events;
create policy owner_insert_with_consent on public.events for insert to authenticated
  with check (user_id = (select auth.uid()) and public.has_consent('product_improvement'));
