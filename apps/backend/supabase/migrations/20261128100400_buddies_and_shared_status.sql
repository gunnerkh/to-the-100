-- Buddy links, per-item sharing settings and the buddy shared view (F10, architecture 5.3).
-- Nothing is shared by default; each item is shared only while the owner's switch is on AND the
-- owner's latest buddy_sharing consent for that item is a grant.
-- Rollback: supabase/rollbacks/20261128100400_buddies_and_shared_status.down.sql

-- One row per direction: user_id (the owner) shares chosen items with buddy_user_id.
-- Rows are created by the `invite` edge function (service role) once both people have agreed,
-- so authenticated users have no insert policy. The owner changes the switches or ends the
-- link; the buddy can see that the link exists but cannot change it.
create table public.buddies (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  buddy_user_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'active' check (status in ('active', 'ended')),
  share_score boolean not null default false,
  share_steps boolean not null default false,
  share_checkin boolean not null default false,
  share_focus boolean not null default false,
  updated_at timestamptz not null default now(),
  deleted boolean not null default false,
  device_id text check (char_length(device_id) <= 64),
  unique (user_id, buddy_user_id),
  check (user_id <> buddy_user_id)
);
comment on table public.buddies is
  'Directional buddy link with per-item sharing switches. Created by the invite edge function.';

create trigger set_updated_at before insert or update on public.buddies
  for each row execute function private.set_updated_at();
create index buddies_user_updated_idx on public.buddies (user_id, updated_at);
create index buddies_buddy_user_idx on public.buddies (buddy_user_id);

-- The two people on a link can never be swapped or changed after creation.
create function private.keep_buddy_parties()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.user_id <> old.user_id or new.buddy_user_id <> old.buddy_user_id then
    raise exception 'buddy link parties cannot change' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger keep_buddy_parties before update on public.buddies
  for each row execute function private.keep_buddy_parties();

alter table public.buddies enable row level security;
revoke all on public.buddies from public, anon, authenticated;
grant select, update on public.buddies to authenticated;

create policy owner_or_buddy_select on public.buddies for select to authenticated
  using (user_id = (select auth.uid()) or buddy_user_id = (select auth.uid()));
create policy owner_update on public.buddies for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Owner side is exported; both sides are deleted when either account is deleted.
insert into private.user_data_tables (table_name, user_column, include_in_export) values
  ('buddies', 'user_id', true),
  ('buddies', 'buddy_user_id', false);

-- Latest buddy_sharing consent decision of an owner for one item. Only called from the
-- security-definer function below; not reachable by API roles.
create function private.buddy_item_consented(p_owner uuid, p_item text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce(
    (
      select c.granted
      from public.consents c
      where c.user_id = p_owner
        and c.purpose = 'buddy_sharing'
        and c.item = p_item
        and not c.deleted
      order by c.decided_at desc, c.updated_at desc
      limit 1
    ),
    false
  );
$$;
revoke all on function private.buddy_item_consented(uuid, text) from public;

-- The narrow gate a buddy reads through: last 7 days for each owner who shares at least one
-- item with the caller, with every item the owner did not share returned as null. It runs as
-- the function owner so it can read the owner's rows, and it filters on auth.uid() itself, so
-- a caller only ever gets rows from links where they are the buddy.
create function public.buddy_shared_status()
returns table (
  owner_id uuid,
  day date,
  score smallint,
  steps integer,
  checkin_done boolean,
  focus_progress_days smallint
)
language sql
stable
security definer
set search_path = ''
as $$
  with links as (
    select
      b.user_id as owner_id,
      b.share_score and private.buddy_item_consented(b.user_id, 'score') as score_on,
      b.share_steps and private.buddy_item_consented(b.user_id, 'steps') as steps_on,
      b.share_checkin and private.buddy_item_consented(b.user_id, 'checkin') as checkin_on,
      b.share_focus and private.buddy_item_consented(b.user_id, 'focus') as focus_on
    from public.buddies b
    where b.buddy_user_id = (select auth.uid())
      and b.status = 'active'
      and not b.deleted
  ),
  days as (
    select g::date as day
    from generate_series(current_date - 6, current_date, interval '1 day') as g
  )
  select
    l.owner_id,
    d.day,
    case when l.score_on then s.score end,
    case when l.steps_on then h.steps end,
    case when l.checkin_on then c.id is not null end,
    case when l.focus_on then f.progress_days end
  from links l
  cross join days d
  left join public.score_snapshots s
    on s.user_id = l.owner_id and s.day = d.day and not s.deleted
  left join public.health_daily h
    on h.user_id = l.owner_id and h.day = d.day and not h.deleted
  left join public.checkins c
    on c.user_id = l.owner_id and c.day = d.day and not c.deleted
  left join public.focus f
    on f.user_id = l.owner_id and f.week_start > d.day - 7 and f.week_start <= d.day
       and not f.deleted
  where l.score_on or l.steps_on or l.checkin_on or l.focus_on;
$$;
revoke all on function public.buddy_shared_status() from public, anon;
grant execute on function public.buddy_shared_status() to authenticated;

-- The view buddies query. security_invoker means the view adds no privileges of its own; the
-- only path to another user's data is the function above.
create view public.shared_status
with (security_invoker = true)
as select * from public.buddy_shared_status();
comment on view public.shared_status is
  'What buddies see: score, steps, check-in done and focus progress, only for items shared.';
revoke all on public.shared_status from public, anon, authenticated;
grant select on public.shared_status to authenticated;
