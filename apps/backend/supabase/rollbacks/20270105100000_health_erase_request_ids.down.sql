-- Rolls back 20270105100000_health_erase_request_ids: erase_my_health_data() without an id again (as in
-- 20261220100000_events_allow_list), and the table of request ids goes.
--
-- For the time before real users only: afterwards this is fixed forward, not rolled back (Hirao, 22 Dec 2026).
--
-- No health data is lost, but the ids are: a phone that sends an erase again after this deletes again. An app that sends an
-- id gets PGRST202 from the old function and keeps its erase pending (nothing else syncs on that phone) until the
-- migration is back or the app is updated.

drop function public.erase_my_health_data(uuid, integer, bigint);

create function public.erase_my_health_data()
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

  -- RF-18 (Dr. Fatima 2026-12-06, 4.2 condition 2): events that show the person stored health data go too. The
  -- other events stay (they are not health data); account deletion removes all of them.
  delete from public.events ev
  where ev.user_id = v_user
    and ev.name in (select n.name from private.event_names n where n.reveals_health);

  -- Wheelchair use goes back to unanswered (null), never "No", so Activity asks again before it scores steps.
  update public.profile set wheelchair = null
  where user_id = v_user and wheelchair is not null and not deleted;

  return v_epoch;
end;
$$;
revoke all on function public.erase_my_health_data() from public, anon;
grant execute on function public.erase_my_health_data() to authenticated;

delete from private.user_data_tables where table_schema = 'private' and table_name = 'health_erase_requests';
drop table private.health_erase_requests;

delete from supabase_migrations.schema_migrations where version = '20270105100000';
