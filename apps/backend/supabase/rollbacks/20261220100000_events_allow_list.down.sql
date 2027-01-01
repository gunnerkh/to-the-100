-- Rollback of 20261220100000_events_allow_list.sql: drops the allow-list, the 13-month purge step and its index, the
-- withdrawal trigger, the old-epoch event check and the health-erase step, and restores purge_expired_rows
-- (20261203100000), erase_my_health_data and health_erase_conflict (20261209100000) and the table comment. No data
-- changes, but it REOPENS RF-18: events are then kept without limit, any neutral-looking name is accepted, neither a
-- withdrawal nor a health erase removes them, and a phone with an old epoch can push a health-revealing event back.
-- Re-apply a fix before the app sends any RF-22 event.

drop trigger if exists delete_events_on_withdrawal on public.consents;
drop function if exists private.delete_events_on_withdrawal();

drop trigger if exists refuse_stale_health_event on public.events;
drop function if exists private.refuse_stale_health_event();

create or replace function public.health_erase_conflict(p_table text, p_health_epoch integer, p_for_write boolean default false)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_epoch integer;
begin
  if v_user is null then
    return null;
  end if;
  if not exists (
    select 1 from private.user_data_tables r
    where r.table_schema = 'public' and r.table_name = p_table and r.erase_with_health
  ) then
    return null;
  end if;

  if p_for_write then
    insert into private.health_epochs (user_id) values (v_user) on conflict (user_id) do nothing;
    select e.epoch into v_epoch from private.health_epochs e where e.user_id = v_user for share;
  else
    select e.epoch into v_epoch from private.health_epochs e where e.user_id = v_user;
  end if;

  if coalesce(v_epoch, 0) > coalesce(p_health_epoch, 0) then
    return v_epoch;
  end if;
  return null;
end;
$$;
revoke all on function public.health_erase_conflict(text, integer, boolean) from public, anon;
grant execute on function public.health_erase_conflict(text, integer, boolean) to authenticated;

drop index if exists public.events_updated_at_idx;

create or replace function public.erase_my_health_data()
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_epoch integer;
  v_entry record;
begin
  if v_user is null then
    raise exception 'erase_my_health_data needs a signed-in user' using errcode = '42501';
  end if;

  -- First, so a running push finishes before the deletes and a later push sees the new epoch.
  insert into private.health_epochs as e (user_id, epoch, erased_at)
  values (v_user, 1, now())
  on conflict (user_id) do update set epoch = e.epoch + 1, erased_at = now()
  returning e.epoch into v_epoch;

  for v_entry in
    select r.table_name, r.user_column
    from private.user_data_tables r
    where r.table_schema = 'public' and r.erase_with_health
    order by r.table_name
  loop
    execute format('delete from public.%I where %I = $1', v_entry.table_name, v_entry.user_column)
    using v_user;
  end loop;

  -- Wheelchair use goes back to unanswered (null), never "No", so Activity asks again before it scores steps.
  update public.profile set wheelchair = null
  where user_id = v_user and wheelchair is not null and not deleted;

  return v_epoch;
end;
$$;
revoke all on function public.erase_my_health_data() from public, anon;
grant execute on function public.erase_my_health_data() to authenticated;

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
end;
$$;

revoke all on procedure private.purge_expired_rows(integer) from public, anon, authenticated;

drop function if exists private.purge_events_batch(integer);
drop function if exists private.events_retention();

alter table public.events drop constraint if exists events_name_allowed;
drop table if exists private.event_names;

comment on table public.events is
  'Pseudonymised product events with neutral names; written only with product_improvement consent.';

delete from supabase_migrations.schema_migrations where version = '20261220100000';
