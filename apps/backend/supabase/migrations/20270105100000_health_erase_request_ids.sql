-- RF-129: a health erase deletes only once (Dr. Fatima's ruling and Hirao's points, 22 Dec 2026).
--
-- The phone sends "Delete my health information" again when the first answer is lost. Each call deleted everything again,
-- also what the person's other phone had added in between, and raised the epoch, so that phone erased its copy too.
--
--   1. private.health_erase_requests remembers every request id a user's erase ran with, and the epoch it made. No
--      health data. Not in the export (the latest erase time already is, export_data_document), not removed by the
--      health erase, removed with the account (registry and cascade).
--   2. erase_my_health_data(p_request_id) replaces erase_my_health_data(). A known id deletes nothing, leaves the epoch
--      and erased_at alone, and returns the epoch that request made: not the current one, or a phone would skip another
--      phone's later erase. The deletes themselves are those of 20261220100000_events_allow_list.
--
-- An app version without request ids gets PGRST202 and keeps its erase pending until it is updated. No build has left the
-- team.
-- pgTAP: 39_health_erase_request_ids. Two sessions: scripts/test-health-erase-locks.sh.
-- Rollback: rollbacks/20270105100000_health_erase_request_ids.down.sql.

-- 1. The requests that ran ------------------------------------------------------------------------------------------------

create table private.health_erase_requests (
  user_id uuid not null references auth.users (id) on delete cascade,
  request_id uuid not null,
  epoch integer not null check (epoch > 0),
  erased_at timestamptz not null default now(),
  primary key (user_id, request_id)
);
comment on table private.health_erase_requests is
  'Every "Delete my health information" request that ran, by the id the phone gave it, and the health epoch it made (RF-129). No health data. Written only by erase_my_health_data().';
alter table private.health_erase_requests enable row level security;
revoke all on private.health_erase_requests from public, anon, authenticated, service_role;
grant select, delete on private.health_erase_requests to service_role;

insert into private.user_data_tables (table_schema, table_name, user_column, include_in_export) values
  ('private', 'health_erase_requests', 'user_id', false);

-- 2. The erase, once per request ------------------------------------------------------------------------------------------

drop function public.erase_my_health_data();
create function public.erase_my_health_data(p_request_id uuid)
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

  if p_request_id is null then
    raise exception 'erase_my_health_data needs a request id' using errcode = '22023';
  end if;

  -- The lock first, then the look-up: a second try of the same request waits here and then finds the first one's row.
  -- It also lets a running push finish before the deletes, and a later push sees the new epoch.
  insert into private.health_epochs (user_id) values (v_user) on conflict (user_id) do nothing;
  perform 1 from private.health_epochs e where e.user_id = v_user for update;

  select r.epoch into v_epoch
  from private.health_erase_requests r
  where r.user_id = v_user and r.request_id = p_request_id;
  if found then
    return v_epoch;
  end if;

  update private.health_epochs as e set epoch = e.epoch + 1, erased_at = now()
  where e.user_id = v_user
  returning e.epoch into v_epoch;
  insert into private.health_erase_requests (user_id, request_id, epoch, erased_at)
  values (v_user, p_request_id, v_epoch, now());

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
revoke all on function public.erase_my_health_data(uuid) from public, anon;
grant execute on function public.erase_my_health_data(uuid) to authenticated;
