-- Rollback of 20270104100000_buddy_links_end_together.sql: puts buddies back in sync and restores the two policies, the
-- one-sided leave_buddy_link (20270102100000) and the purge job without the ended links step (20261220100000).
-- REOPENS G2, G3 and G4: leaving ends one direction only, a buddy can read the owner's whole row, and ended links are
-- kept without limit. No data changes: every link the migration ended stays ended (an ended link can't come back).

create or replace procedure private.purge_expired_rows(p_batch_size integer default 1000)
language plpgsql
as $$
declare
  v_table text;
  v_count integer;
begin
  for v_table in
    select c.relname::text
    from pg_catalog.pg_class as c
    join pg_catalog.pg_namespace as n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' and public.sync_table_mode(c.relname::text) is not null
    order by c.relname
  loop
    loop
      v_count := private.purge_tombstones_batch(v_table, p_batch_size);
      commit;
      exit when v_count < p_batch_size;
    end loop;
  end loop;
  loop
    v_count := private.purge_ai_log_attempts_batch(p_batch_size);
    commit;
    exit when v_count < p_batch_size;
  end loop;
  -- RF-18: product events older than 13 months (server insert time).
  loop
    v_count := private.purge_events_batch(p_batch_size);
    commit;
    exit when v_count < p_batch_size;
  end loop;
end;
$$;
revoke all on procedure private.purge_expired_rows(integer) from public, anon, authenticated;
drop index if exists public.buddies_ended_updated_idx;
drop function if exists private.purge_ended_buddy_links_batch(integer);

drop trigger if exists end_opposite_buddy_link on public.buddies;
drop function if exists private.end_opposite_buddy_link();

create or replace function public.leave_buddy_link(p_link_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
begin
  if v_user is null then
    raise exception 'leave_buddy_link needs a signed-in user' using errcode = '42501';
  end if;

  update public.buddies b
     set status = 'ended'
   where b.id = p_link_id
     and b.buddy_user_id = v_user
     and not b.deleted
     and b.status <> 'ended';
  if found then
    return;
  end if;

  -- Already ended by an earlier call (a retry): nothing to do.
  if exists (select 1 from public.buddies b
             where b.id = p_link_id and b.buddy_user_id = v_user and not b.deleted) then
    return;
  end if;

  raise exception 'no buddy link to leave' using errcode = '42501';
end;
$$;

drop function if exists private.lock_people(uuid[]);

drop policy if exists owner_select_active on public.buddies;
create policy owner_or_buddy_select on public.buddies for select to authenticated
  using (user_id = (select auth.uid()) or buddy_user_id = (select auth.uid()));
create policy owner_update on public.buddies for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
grant update on public.buddies to sync_writer;
comment on table public.buddies is
  'Directional buddy link with per-item sharing switches. Created by the invite edge function.';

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

delete from supabase_migrations.schema_migrations where version = '20270104100000';
