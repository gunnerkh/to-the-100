-- RF-231 (audit MOB-001): after a restore from a backup, no newer row is lost and nothing deleted or withdrawn comes back
-- (architecture 5.3.12).
--
-- A phone reads "the server does not have this row" as "it was deleted". After a restore the server lost it. So:
--   1. private.server_restores: every restore has a random id. sync_push and sync_pull take the id the phone knows
--      (p_restore_id) and refuse any other with PT410 `server_restored`, before they look at a row. The phone then sends
--      its rows from after the backup again.
--   2. private.restored_row_stamps: a row sent again gets a new updated_at, so other phones download it, and its original
--      one is kept here. sync_push compares the original stamps, so the newest version wins whichever phone comes first.
--      A check-in that loses still fills a night the stored one has nothing about (private.fill_night), one that wins
--      without a word about the night leaves the stored night alone, and a phone can
--      say that a night was cleared (`sleep_cleared`), because the server may have lost the night it knew.
--   3. A phone whose health epoch is higher than the server's is refused with PT412 `health_epoch_ahead`; nothing is
--      deleted. Before, such a push was accepted.
--   4. The purge keeps the delete markers of emptied tables while a restore is recorded.
--   5. private.prepare_restored_server(restored_to): run by the operator before the server opens. It repeats erases and
--      account deletions, copies accounts, consents, sharing and every synced row stamped after `since` from the old
--      database (schema restore_old), and ends every sign-in.
--      private.check_restored_server() counts what is still wrong. Runbook: README, "Restoring a backup".
--
-- A server that was never restored behaves as before; an app that sends no p_restore_id works until the first restore.
-- Export: restored_row_stamps is registered, not exported (ids and times only), and deleted with the account and by "Delete
-- my health information", except those of rows that it keeps (the profile, settings, review days). server_restores holds nothing about a person.
-- pgTAP: 44_server_restore. Rollback: rollbacks/20270109100000_server_restore.down.sql, only for a server that was never restored.

-- 1. Restores ----------------------------------------------------------------------------------------------------------------

create table private.server_restores (
  id uuid primary key default gen_random_uuid(),
  -- The backup's moment, entered by the operator.
  restored_to timestamptz not null,
  -- Phones send again every row stamped after this: restored_to less 24 hours.
  since timestamptz not null check (since < restored_to),
  -- The wall clock, not now(): the latest one is the current one.
  restored_at timestamptz not null default clock_timestamp(),
  -- Until when delete markers may be kept because of this restore. Nothing happens by itself on this date: before it
  -- passes, phones that come back later must be stopped from bringing deleted rows back (architecture 5.3.12).
  markers_end_at timestamptz not null,
  -- Synced tables of the old database that could not be read, so their newer rows were not copied.
  left_out text[] not null default '{}',
  check (markers_end_at > restored_at and markers_end_at <= restored_at + interval '12 months')
);
comment on table private.server_restores is
  'One row per restore from a backup (RF-231). Nothing about a person. Written only by private.prepare_restored_server.';
alter table private.server_restores enable row level security;
revoke all on private.server_restores from public, anon, authenticated, service_role;
grant select on private.server_restores to service_role;

-- Null when the caller knows the current restore (or there is none and it names none); otherwise what it must follow:
-- the current id and every restore. An id this server does not know is refused even without a restore here: then the
-- server was restored and opened without preparing it.
create function public.server_restore_conflict(p_restore_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_current uuid := (select r.id from private.server_restores r order by r.restored_at desc limit 1);
begin
  if p_restore_id is not distinct from v_current then
    return null;
  end if;
  return jsonb_build_object('current', v_current, 'restores', coalesce(
    (select jsonb_agg(jsonb_build_object('id', r.id, 'since', r.since) order by r.restored_at)
     from private.server_restores r), '[]'::jsonb));
end;
$$;
revoke all on function public.server_restore_conflict(uuid) from public, anon;
grant execute on function public.server_restore_conflict(uuid) to authenticated;

-- 2. Original stamps ---------------------------------------------------------------------------------------------------------

create table private.restored_row_stamps (
  user_id uuid not null references auth.users (id) on delete cascade,
  table_name text not null,
  record_id uuid not null,
  -- The updated_at the row had before the restore.
  original_stamp timestamptz not null,
  -- The updated_at it got when it was stored again. Once the row has another one, this entry no longer counts.
  stored_at timestamptz not null,
  primary key (user_id, table_name, record_id)
);
comment on table private.restored_row_stamps is
  'The original updated_at of rows stored again after a restore (RF-231). Ids and times only.';
alter table private.restored_row_stamps enable row level security;
revoke all on private.restored_row_stamps from public, anon, authenticated, service_role;
grant select, delete on private.restored_row_stamps to service_role;
insert into private.user_data_tables (table_schema, table_name, user_column, include_in_export) values
  ('private', 'restored_row_stamps', 'user_id', false);

-- sync_push runs as sync_writer: only the caller's own stamps.
grant usage on schema private to sync_writer;
grant select, insert, update on private.restored_row_stamps to sync_writer;
create policy own_stamps on private.restored_row_stamps for all to sync_writer
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- The version of a stored row (to_jsonb of it): its original stamp if it has not changed since, else its updated_at.
create function private.restored_row_version(p_table text, p_user_id uuid, p_row jsonb)
returns timestamptz
language sql
stable
set search_path = ''
as $$
  select coalesce(
    (select s.original_stamp from private.restored_row_stamps s
     where s.user_id = p_user_id and s.table_name = p_table and s.record_id = (p_row ->> 'id')::uuid
       and s.stored_at = (p_row ->> 'updated_at')::timestamptz),
    (p_row ->> 'updated_at')::timestamptz);
$$;

create function private.save_restored_stamp(p_table text, p_user_id uuid, p_row jsonb, p_original_stamp timestamptz)
returns void
language sql
volatile
set search_path = ''
as $$
  insert into private.restored_row_stamps (user_id, table_name, record_id, original_stamp, stored_at)
  values (p_user_id, p_table, (p_row ->> 'id')::uuid, p_original_stamp, (p_row ->> 'updated_at')::timestamptz)
  on conflict (user_id, table_name, record_id) do update
    set original_stamp = excluded.original_stamp, stored_at = excluded.stored_at;
$$;
revoke all on function private.restored_row_version(text, uuid, jsonb) from public, anon, authenticated;
revoke all on function private.save_restored_stamp(text, uuid, jsonb, timestamptz) from public, anon, authenticated;
grant execute on function private.restored_row_version(text, uuid, jsonb) to sync_writer;
grant execute on function private.save_restored_stamp(text, uuid, jsonb, timestamptz) to sync_writer;

-- A check-in sent again is one row, but its night is an answer of its own: another phone may have answered the mood later
-- without ever having seen the night, and then the whole older row loses. So the night, or that the person cleared it, goes
-- into the stored row if that has neither. The row gets a new updated_at, so phones download it, and keeps its version, so a
-- correction that comes later still wins. Returns the row as it is then. Hirao's rule (27 Dec 2026): a deleted check-in is
-- never filled, and an older night never replaces a stored one. The same day too, because an id alone doesn't name a night.
create function private.fill_night(p_user_id uuid, p_stored jsonb, p_older jsonb)
returns jsonb
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_version timestamptz := private.restored_row_version('checkins', p_user_id, p_stored);
  v_row jsonb;
begin
  update public.checkins as t
  set sleep_start = r.sleep_start, sleep_end = r.sleep_end, sleep_cleared = r.sleep_cleared
  from jsonb_populate_record(null::public.checkins, p_older) as r
  where t.id = (p_stored ->> 'id')::uuid and t.user_id = p_user_id and t.day = r.day and not t.deleted
    and t.sleep_end is null and t.sleep_cleared is not true
    and (r.sleep_end is not null or r.sleep_cleared)
  returning to_jsonb(t) into v_row;
  if v_row is null then
    return p_stored;
  end if;
  perform private.save_restored_stamp('checkins', p_user_id, v_row, v_version);
  return v_row;
end;
$$;
revoke all on function private.fill_night(uuid, jsonb, jsonb) from public, anon, authenticated;
grant execute on function private.fill_night(uuid, jsonb, jsonb) to sync_writer;

-- As in 20270108200000_checkin_sleep_times, except that a phone can also say that a night was cleared. Until now only a
-- night the server had itself could be marked. It still can't take the mark away: only new times do.
create or replace function private.keep_saved_sleep_times()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_is_cleared boolean := coalesce(new.sleep_cleared, false);
begin
  if tg_op = 'UPDATE' then
    if new.sleep_only_if_empty and (old.sleep_end is not null or old.sleep_cleared) then
      new.sleep_start := old.sleep_start;
      new.sleep_end := old.sleep_end;
    end if;
    v_is_cleared := v_is_cleared or old.sleep_end is not null or coalesce(old.sleep_cleared, false);
  end if;
  new.sleep_cleared := case when new.sleep_end is null and v_is_cleared then true end;
  new.sleep_only_if_empty := null;
  return new;
end;
$$;
comment on column public.checkins.sleep_cleared is
  'True = there were sleep times for this night and the person removed them; otherwise null. Kept by a trigger; a phone can set it, not remove it.';

-- 3. A health epoch that is too high -------------------------------------------------------------------------------------

-- As in 20261220100000_events_allow_list, plus the last check.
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
  if p_for_write then
    perform set_config('tothe100.push_health_epoch', coalesce(p_health_epoch, 0)::text, true);
  end if;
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
  -- RF-231: the phone knows an erase this server does not. Refused; nothing is deleted. The log line stays, the write to
  -- a table would not. Support needs both numbers (README, "Restoring a backup").
  if coalesce(p_health_epoch, 0) > coalesce(v_epoch, 0) then
    raise log 'health_epoch_ahead user=% phone=% server=%', v_user, p_health_epoch, coalesce(v_epoch, 0);
    raise exception 'health_epoch_ahead' using errcode = 'PT412', detail = coalesce(v_epoch, 0)::text;
  end if;
  return null;
end;
$$;

-- 4. Push and pull -----------------------------------------------------------------------------------------------------------

-- postgres may set sync_writer but does not inherit it, so it can only drop the function while it does.
grant sync_writer to postgres with inherit true;
drop function public.sync_push(text, jsonb, integer);
grant sync_writer to postgres with inherit false, set true;
drop function public.sync_pull(text, text, integer, integer);

-- As in 20261209100000_health_erase_and_account_deletion and 20261224100000_writes_through_sync_only, plus the restore
-- check, and rows sent again: {"op": "insert", "record": {...}, "original_stamp": "..."}.
create function public.sync_push(p_table text, p_records jsonb, p_health_epoch integer default null, p_restore_id uuid default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_mode text := public.sync_table_mode(p_table);
  v_table_columns text[];
  v_columns text[];
  v_change jsonb;
  v_op text;
  v_record jsonb;
  v_id text;
  v_row jsonb;
  v_reason text;
  v_was_insert boolean;
  v_insert_list text;
  v_select_list text;
  v_update_list text;
  v_accepted jsonb := '[]'::jsonb;
  v_rejected jsonb := '[]'::jsonb;
  v_dropped jsonb := '[]'::jsonb;
  v_rekeyed jsonb := '[]'::jsonb;
  v_natural_key text[] := public.sync_natural_key(p_table);
  v_key_match text;
  v_inserting boolean;
  v_health_epoch integer;
  v_restore jsonb;
  v_stamp timestamptz;
  v_stored jsonb;
begin
  if v_user is null then
    raise exception 'sync_push needs a signed-in user' using errcode = '42501';
  end if;
  -- RF-231: the server was restored and this phone has not followed it yet (PT410). Before any row is looked at.
  v_restore := public.server_restore_conflict(p_restore_id);
  if v_restore is not null then
    raise exception 'server_restored' using errcode = 'PT410', detail = v_restore::text;
  end if;
  if v_mode is null then
    raise exception 'table % is not synced', p_table using errcode = '22023';
  end if;
  -- F15: a phone that has not seen the latest health erase must erase its own copy first (PT409, detail = epoch).
  v_health_epoch := public.health_erase_conflict(p_table, p_health_epoch, true);
  if v_health_epoch is not null then
    raise exception 'health_erased' using errcode = 'PT409', detail = v_health_epoch::text;
  end if;
  if public.sync_table_needs_health_consent(p_table) and not public.health_consent_ok() then
    raise exception 'consent_required' using errcode = 'PT403';
  end if;
  if jsonb_typeof(p_records) is distinct from 'array' then
    raise exception 'changes must be a JSON array' using errcode = '22023';
  end if;
  if jsonb_array_length(p_records) > 500 then
    raise exception 'at most 500 changes per push' using errcode = '22023';
  end if;

  select array_agg(a.attname::text order by a.attnum)
  into v_table_columns
  from pg_catalog.pg_attribute a
  where a.attrelid = format('public.%I', p_table)::regclass
    and a.attnum > 0
    and not a.attisdropped
    and a.attname not in ('user_id', 'updated_at');

  for v_change in select e.value from jsonb_array_elements(p_records) as e loop
    v_row := null;
    v_reason := null;
    v_op := null;
    v_record := null;
    v_id := null;
    v_stamp := null;
    v_stored := null;
    if jsonb_typeof(v_change) = 'object' and jsonb_typeof(v_change -> 'record') = 'object' then
      v_op := v_change ->> 'op';
      v_record := v_change -> 'record';
      v_id := left(v_record ->> 'id', 64);
    end if;

    -- A row sent again after a restore is always an insert: an update would win without the comparison below.
    if v_id is null or v_op is null or v_op not in ('insert', 'update')
       or (v_op = 'update' and v_change ->> 'original_stamp' is not null) then
      v_rejected := v_rejected || jsonb_build_array(jsonb_build_object('id', v_id, 'reason', 'invalid'));
      continue;
    end if;

    -- The server sets these two; the client's values are never parsed.
    v_record := v_record - '{user_id,updated_at}'::text[];
    -- A check-in sent again without times and without the "cleared" mark says nothing about its night (as in
    -- private.fill_night). So these fields are left out, and if the row wins, a stored night stays.
    if p_table = 'checkins' and v_change ->> 'original_stamp' is not null and v_record ->> 'sleep_start' is null
       and v_record ->> 'sleep_end' is null and coalesce(v_record ->> 'sleep_cleared', '') <> 'true' then
      v_record := v_record - '{sleep_start,sleep_end,sleep_cleared}'::text[];
    end if;
    v_columns := array(select c from unnest(v_table_columns) as c where v_record ? c);
    v_insert_list := (select string_agg(format('%I', c), ', ') from unnest(v_columns) as c);
    v_select_list := (select string_agg(format('r.%I', c), ', ') from unnest(v_columns) as c);
    v_update_list := coalesce(
      (select string_agg(format('%1$I = r.%1$I', c), ', ') from unnest(v_columns) as c where c <> 'id'),
      'id = t.id');
    v_was_insert := v_op = 'insert';
    v_inserting := false;

    begin
      if v_mode = 'edit' and v_change ->> 'original_stamp' is not null then
        -- The updated_at this server gave the row before the restore; never later than now.
        v_stamp := least((v_change ->> 'original_stamp')::timestamptz, now());
      end if;

      if v_op = 'insert' then
        v_inserting := true;
        execute format(
          'insert into public.%1$I as t (user_id, %2$s)
             select $2, %3$s from jsonb_populate_record(null::public.%1$I, $1) as r
           on conflict (id) do nothing
           returning to_jsonb(t) - ''user_id''',
          p_table, v_insert_list, v_select_list)
        into v_row
        using v_record, v_user;
        v_inserting := false;

        if v_row is null and v_mode = 'append' then
          -- Already stored: a retry. Append-only rows never change, so return the stored row.
          execute format(
            'select to_jsonb(t) - ''user_id'' from public.%I as t where t.id = $1 and t.user_id = $2',
            p_table)
          into v_row
          using v_id::uuid, v_user;
          if v_row is null then
            v_reason := 'conflict';
          end if;
        elsif v_row is null then
          -- The id exists: a retry, or a second push of a record edited while its insert was in
          -- flight. Apply it as an update of the caller's own row.
          v_op := 'update';
          if v_stamp is not null then
            -- Sent again after a restore: written only if it is newer than the stored row, or a delete of a live one.
            execute format(
              'select to_jsonb(t) from public.%I as t where t.id = $1 and t.user_id = $2 for update', p_table)
            into v_stored
            using v_id::uuid, v_user;
            if (v_stored ->> 'deleted')::boolean
               or (not coalesce((v_record ->> 'deleted')::boolean, false)
                   and v_stamp <= private.restored_row_version(p_table, v_user, v_stored)) then
              if p_table = 'checkins' then
                v_stored := private.fill_night(v_user, v_stored, v_record);
              end if;
              v_op := null;
              v_stamp := null;
              v_row := v_stored - 'user_id';
            end if;
          end if;
        end if;
      end if;

      if v_op = 'update' then
        execute format(
          'update public.%1$I as t set %2$s
             from jsonb_populate_record(null::public.%1$I, $1) as r
           where t.id = r.id and t.user_id = $2
           returning to_jsonb(t) - ''user_id''',
          p_table, v_update_list)
        into v_row
        using v_record, v_user;
        if v_row is null and v_was_insert then
          -- An insert whose id another user has.
          v_reason := 'conflict';
        end if;
      end if;
    exception
      when unique_violation then
        v_reason := 'conflict';
        if v_inserting and v_mode = 'edit' and v_natural_key is not null then
          -- The same day (week, extra type, or the one profile) was created on another phone.
          -- One statement, and only a live row: if it was deleted meanwhile this stays a
          -- conflict, and the next push inserts.
          v_key_match := coalesce(
            (select string_agg(format('t.%1$I = r.%1$I', c), ' and ') from unnest(v_natural_key) as c),
            'true');
          begin
            if v_stamp is not null then
              execute format(
                'select to_jsonb(t) from public.%1$I as t, jsonb_populate_record(null::public.%1$I, $1) as r
                 where t.user_id = $2 and not t.deleted and %2$s
                 for update of t',
                p_table, v_key_match)
              into v_stored
              using v_record, v_user;
              if v_stamp <= private.restored_row_version(p_table, v_user, v_stored) then
                if p_table = 'checkins' then
                  v_stored := private.fill_night(v_user, v_stored, v_record);
                end if;
                v_rekeyed := v_rekeyed
                  || jsonb_build_array(jsonb_build_object('from_id', v_id, 'record', v_stored - 'user_id'));
                continue;
              end if;
            end if;
            execute format(
              'update public.%1$I as t set %2$s
                 from jsonb_populate_record(null::public.%1$I, $1) as r
               where t.user_id = $2 and not t.deleted and %3$s
               returning to_jsonb(t) - ''user_id''',
              p_table, v_update_list, v_key_match)
            into v_row
            using v_record, v_user;
            if v_row is not null then
              v_reason := null;
              if v_stamp is not null then
                perform private.save_restored_stamp(p_table, v_user, v_row, v_stamp);
              end if;
              v_rekeyed := v_rekeyed || jsonb_build_array(jsonb_build_object('from_id', v_id, 'record', v_row));
              continue;
            end if;
          exception
            when unique_violation then
              v_reason := 'conflict';
            when integrity_constraint_violation or data_exception then
              v_reason := 'invalid';
            when insufficient_privilege then
              v_reason := 'forbidden';
          end;
        end if;
      when integrity_constraint_violation or data_exception then
        v_reason := 'invalid';
      when insufficient_privilege then
        v_reason := 'forbidden';
    end;

    if v_reason is not null then
      v_rejected := v_rejected || jsonb_build_array(jsonb_build_object('id', v_id, 'reason', v_reason));
    elsif v_row is null then
      v_dropped := v_dropped || jsonb_build_array(to_jsonb(v_id));
    else
      if v_stamp is not null then
        perform private.save_restored_stamp(p_table, v_user, v_row, v_stamp);
      end if;
      v_accepted := v_accepted || jsonb_build_array(v_row);
    end if;
  end loop;

  return jsonb_build_object(
    'accepted', v_accepted, 'rejected', v_rejected, 'dropped', v_dropped, 'rekeyed', v_rekeyed);
end;
$$;
revoke all on function public.sync_push(text, jsonb, integer, uuid) from public, anon;
grant execute on function public.sync_push(text, jsonb, integer, uuid) to authenticated;
comment on function public.sync_push(text, jsonb, integer, uuid) is
  'The only write path for synced tables (RF-15). Security definer as sync_writer; RLS policies still apply.';
grant create on schema public to sync_writer;
alter function public.sync_push(text, jsonb, integer, uuid) owner to sync_writer;
revoke create on schema public from sync_writer;

-- As in 20270103100000_sync_pull_held_back, plus the restore check.
create function public.sync_pull(
  p_table text, p_cursor text default null, p_limit integer default 500, p_health_epoch integer default null,
  p_restore_id uuid default null
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_after_at timestamptz := '-infinity';
  v_after_id uuid := '00000000-0000-0000-0000-000000000000';
  v_settled_before timestamptz := now() - public.sync_settle_window();
  v_records jsonb;
  v_has_more boolean;
  v_last jsonb;
  v_next_cursor text := p_cursor;
  v_health_epoch integer;
  v_held_back boolean;
  v_restore jsonb;
begin
  if v_user is null then
    raise exception 'sync_pull needs a signed-in user' using errcode = '42501';
  end if;
  -- RF-231: the server was restored and this phone has not followed it yet (PT410). Before any row is looked at.
  v_restore := public.server_restore_conflict(p_restore_id);
  if v_restore is not null then
    raise exception 'server_restored' using errcode = 'PT410', detail = v_restore::text;
  end if;
  if public.sync_table_mode(p_table) is null then
    raise exception 'table % is not synced', p_table using errcode = '22023';
  end if;
  -- F15: a phone that has not seen the latest health erase must erase its own copy first (PT409, detail = epoch).
  v_health_epoch := public.health_erase_conflict(p_table, p_health_epoch, false);
  if v_health_epoch is not null then
    raise exception 'health_erased' using errcode = 'PT409', detail = v_health_epoch::text;
  end if;
  if public.sync_table_needs_health_consent(p_table) and not public.health_consent_ok() then
    raise exception 'consent_required' using errcode = 'PT403';
  end if;
  if p_limit is null or p_limit < 1 or p_limit > 1000 then
    raise exception 'limit must be between 1 and 1000' using errcode = '22023';
  end if;
  if p_cursor is not null then
    begin
      if p_cursor !~ '^[^,]+,[^,]+$' then
        raise exception 'malformed' using errcode = '22000';
      end if;
      v_after_at := split_part(p_cursor, ',', 1)::timestamptz;
      v_after_id := split_part(p_cursor, ',', 2)::uuid;
    exception
      when data_exception then
        raise exception 'invalid sync cursor' using errcode = '22023';
    end;
    if v_after_at < now() - public.sync_cursor_max_age() then
      return jsonb_build_object(
        'records', '[]'::jsonb, 'next_cursor', null, 'has_more', false, 'cursor_expired', true);
    end if;
  end if;

  -- One row more than the limit tells whether another page follows.
  execute format(
    'select coalesce(jsonb_agg(to_jsonb(p) - ''user_id'' order by p.updated_at, p.id), ''[]''::jsonb)
     from (
       select t.* from public.%I as t
       where t.user_id = $1
         and (t.updated_at, t.id) > ($2, $3)
         and t.updated_at < $4
       order by t.updated_at, t.id
       limit $5
     ) as p',
    p_table)
  into v_records
  using v_user, v_after_at, v_after_id, v_settled_before, p_limit + 1;

  v_has_more := jsonb_array_length(v_records) > p_limit;
  if v_has_more then
    v_records := v_records - p_limit;
  end if;

  -- RF-111: rows younger than the settle window exist (any row of the caller: live, tombstone, or the caller's own
  -- push). This page is then not the whole table yet, even when has_more is false. Uses the (user_id, updated_at) index.
  execute format(
    'select exists (select 1 from public.%I as t where t.user_id = $1 and t.updated_at >= $2)',
    p_table)
  into v_held_back
  using v_user, v_settled_before;

  v_last := v_records -> -1;
  if v_last is not null then
    v_next_cursor := to_char(
        (v_last ->> 'updated_at')::timestamptz at time zone 'UTC',
        'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')
      || ',' || (v_last ->> 'id');
  end if;

  return jsonb_build_object(
    'records', v_records, 'next_cursor', v_next_cursor, 'has_more', v_has_more, 'held_back', v_held_back,
    'cursor_expired', false);
end;
$$;
revoke all on function public.sync_pull(text, text, integer, integer, uuid) from public, anon;
grant execute on function public.sync_pull(text, text, integer, integer, uuid) to authenticated;

-- 5. The erase, shared -------------------------------------------------------------------------------------------------------

-- Everything "Delete my health information" deletes for one person. Used by erase_my_health_data and by the preparation of
-- a restored server. The restore stamps go with their rows. Rows that stay (the profile, the settings, review days) keep
-- theirs: without it a newer version on a phone that comes back later would lose.
-- p_restored: this server was restored, or is being prepared. Then the profile is written even without a wheelchair answer,
-- so the times next to it do not show who had one (Dr. Fatima, 27 Dec 2026).
create function private.erase_health_rows(p_user_id uuid, p_restored boolean)
returns void
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_entry record;
begin
  for v_entry in
    select r.table_name, r.user_column
    from private.user_data_tables r
    where r.table_schema = 'public' and r.erase_with_health
    order by r.table_name
  loop
    execute format('delete from public.%I where %I = $1', v_entry.table_name, v_entry.user_column)
    using p_user_id;
  end loop;
  delete from private.restored_row_stamps s
  where s.user_id = p_user_id and exists (
    select 1 from private.user_data_tables r
    where r.table_schema = 'public' and r.table_name = s.table_name and r.erase_with_health);

  -- RF-18 (Dr. Fatima 2026-12-06, 4.2 condition 2): events that show the person stored health data go too. The
  -- other events stay (they are not health data); account deletion removes all of them.
  delete from public.events ev
  where ev.user_id = p_user_id
    and ev.name in (select n.name from private.event_names n where n.reveals_health);

  -- Wheelchair use goes back to unanswered (null), never "No", so Activity asks again before it scores steps.
  update public.profile set wheelchair = null
  where user_id = p_user_id and (wheelchair is not null or p_restored) and not deleted;
end;
$$;
revoke all on function private.erase_health_rows(uuid, boolean) from public, anon, authenticated;

-- As in 20270105100000_health_erase_request_ids; the deletes moved to private.erase_health_rows.
-- After a restore the profile keeps its version: the erase writes the row, and without this a newer height on a phone that
-- comes back later would lose against the older one.
create or replace function public.erase_my_health_data(p_request_id uuid, p_known_epoch integer default null, p_age_ms bigint default null)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_answer integer;
  v_epoch integer;
  v_erased_at timestamptz;
  v_restored boolean;
  v_profile_version timestamptz;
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
  select e.epoch, e.erased_at into v_epoch, v_erased_at from private.health_epochs e where e.user_id = v_user for update;

  select r.epoch into v_answer
  from private.health_erase_requests r
  where r.user_id = v_user and r.request_id = p_request_id;
  if found then
    return v_answer;
  end if;

  -- RF-132. Compared as numbers, because an absurd age overflows an interval. Any null makes this false: delete.
  if p_known_epoch >= 0 and v_epoch > p_known_epoch
    and p_age_ms >= 0 and extract(epoch from now() - v_erased_at) * 1000 < p_age_ms then
    insert into private.health_erase_requests (user_id, request_id, epoch, erased_at)
    values (v_user, p_request_id, p_known_epoch, v_erased_at);
    return p_known_epoch;
  end if;

  update private.health_epochs as e set epoch = e.epoch + 1, erased_at = now()
  where e.user_id = v_user
  returning e.epoch into v_epoch;
  insert into private.health_erase_requests (user_id, request_id, epoch, erased_at)
  values (v_user, p_request_id, v_epoch, now());

  v_restored := exists (select 1 from private.server_restores);
  if v_restored then
    select private.restored_row_version('profile', v_user, to_jsonb(p)) into v_profile_version
    from public.profile p where p.user_id = v_user and not p.deleted
    for update;
  end if;
  perform private.erase_health_rows(v_user, v_restored);
  if v_profile_version is not null then
    perform private.save_restored_stamp('profile', v_user, to_jsonb(p), v_profile_version)
    from public.profile p where p.user_id = v_user and not p.deleted;
  end if;

  return v_epoch;
end;
$$;

-- 6. The purge waits -----------------------------------------------------------------------------------------------------------

-- As in 20261203100000_purge_job, plus the pause.
create or replace function private.purge_tombstones_batch(p_table text, p_batch_size integer default 1000)
returns integer
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_count integer;
begin
  if public.sync_table_mode(p_table) is null then
    raise exception 'table % is not synced', p_table using errcode = '22023';
  end if;
  if p_batch_size is null or p_batch_size < 1 or p_batch_size > 10000 then
    raise exception 'batch size must be between 1 and 10000' using errcode = '22023';
  end if;
  -- RF-231: after a restore a phone may come back months later with a live copy of a row that was deleted here. So the
  -- markers of the tables that are emptied stay. Not extras: its markers keep the kind of extra, and no phone holds that
  -- table. profile and user_settings are not emptied and go as usual.
  if p_table <> 'extras' and private.tombstone_content_columns(p_table) is not null
     and exists (select 1 from private.server_restores) then
    return 0;
  end if;
  execute format(
    'delete from public.%1$I
     where id in (
       select t.id from public.%1$I as t
       where t.deleted and t.updated_at < now() - private.tombstone_retention()
       limit $1)',
    p_table)
  using p_batch_size;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- 7. Preparing a restored server -------------------------------------------------------------------------------------------

-- The tables that come from the old database, in the order they are copied. In restore_old they have the same table name.
-- is_synced: the answers phones can edit. Of these only the rows stamped after `since` are loaded: the others are in the
-- backup. A new synced table is in the list by itself. user_settings is loaded whole, because it holds the market that
-- decides which health agreement counts.
create function private.restored_tables()
returns table (step integer, table_schema text, table_name text, is_synced boolean)
language sql
stable
set search_path = ''
as $$
  values (1, 'auth', 'users', false), (2, 'auth', 'identities', false),
         (3, 'private', 'account_deletions', false), (4, 'private', 'account_deletion_receipts', false),
         (5, 'private', 'health_epochs', false), (6, 'private', 'health_erase_requests', false),
         (7, 'private', 'consent_floors', false), (8, 'private', 'consent_floor_changes', false),
         (9, 'public', 'user_settings', false), (10, 'public', 'consents', false), (11, 'public', 'buddies', false),
         (12, 'private', 'restored_row_stamps', false)
  union all
  select 12 + row_number() over (order by c.relname)::integer, 'public', c.relname::text, true
  from pg_catalog.pg_class c
  where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and c.relname <> 'user_settings'
    and public.sync_table_mode(c.relname::text) = 'edit';
$$;

-- Makes every row of restore_old.<table> the same in the restored table: updates the ones that differ, then adds the
-- missing ones. A row that is not in restore_old stays.
-- A unique index is checked row by row, so two rows that exchanged an email address or a day would fail, and one account
-- would stop the whole restore. So first every row whose unique values will change lets go of them, whatever its table:
--   * a row with `deleted` is marked as deleted: these indexes count live rows only;
--   * otherwise the values become empty (auth.users);
--   * if they can't be empty (auth.identities), the row is taken out, and added again below.
-- Then every row gets its final values. pgTAP 44 fails if a new unique index fits none of the three.
-- p_where: a condition on `o`, the old row.
create function private.copy_from_old_database(p_schema text, p_table text, p_where text default 'true')
returns void
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_target regclass := format('%I.%I', p_schema, p_table)::regclass;
  v_key text[];
  v_match text;
  v_columns text;
  v_values text;
  v_changes text;
  v_emptied text;
  v_moves text;
begin
  select array_agg(a.attname::text) into v_key
  from pg_catalog.pg_index i
  join pg_catalog.pg_attribute a on a.attrelid = i.indrelid and a.attnum = any (i.indkey)
  where i.indrelid = v_target and i.indisprimary;
  select string_agg(format('t.%1$I = o.%1$I', k), ' and ') into v_match from unnest(v_key) as k;
  select string_agg(format('%I', a.attname), ', ' order by a.attnum),
         string_agg(format('o.%I', a.attname), ', ' order by a.attnum),
         string_agg(format('%1$I = o.%1$I', a.attname), ', ' order by a.attnum) filter (where a.attname::text <> all (v_key))
  into v_columns, v_values, v_changes
  from pg_catalog.pg_attribute a
  where a.attrelid = v_target and a.attnum > 0 and not a.attisdropped and a.attgenerated = '';

  -- Of the columns in its unique indexes: the ones that can be empty, and "one of them changes".
  select string_agg(format('%I = null', a.attname), ', ') filter (where not a.attnotnull),
         string_agg(format('t.%1$I is distinct from o.%1$I', a.attname), ' or ')
  into v_emptied, v_moves
  from pg_catalog.pg_attribute a
  where a.attrelid = v_target and exists (
    select 1 from pg_catalog.pg_index i
    where i.indrelid = v_target and i.indisunique and not i.indisprimary and a.attnum = any (i.indkey));
  if v_moves is not null then
    if exists (select 1 from pg_catalog.pg_attribute a
               where a.attrelid = v_target and a.attname = 'deleted' and not a.attisdropped) then
      execute format('update %1$I.%2$I as t set deleted = true from restore_old.%2$I as o
                        where %3$s and (%4$s) and not t.deleted and (o.deleted or %5$s)',
        p_schema, p_table, v_match, p_where, v_moves);
    elsif v_emptied is not null then
      execute format('update %1$I.%2$I as t set %6$s from restore_old.%2$I as o where %3$s and (%4$s) and (%5$s)',
        p_schema, p_table, v_match, p_where, v_moves, v_emptied);
    else
      execute format('delete from %1$I.%2$I as t using restore_old.%2$I as o where %3$s and (%4$s) and (%5$s)',
        p_schema, p_table, v_match, p_where, v_moves);
    end if;
  end if;

  execute format('update %1$I.%2$I as t set %3$s from restore_old.%2$I as o
                    where %4$s and (%5$s) and to_jsonb(t) is distinct from to_jsonb(o)',
    p_schema, p_table, v_changes, v_match, p_where);
  execute format('insert into %1$I.%2$I (%3$s) overriding system value select %4$s from restore_old.%2$I as o
                    where (%6$s) and not exists (select 1 from %1$I.%2$I as t where %5$s)',
    p_schema, p_table, v_columns, v_values, v_match, p_where);
end;
$$;

-- Run once by the operator (postgres), with the server closed and the old database loaded in restore_old. All or nothing.
-- Returns the id of the restore.
-- p_left_out: synced tables of the old database that can't be read. Their newer rows are then lost unless a phone still has
-- them (private.left_out_tables counts what is known). Erases, deleted accounts, decisions and accounts can't be left out:
-- without them the server stays closed (Dr. Fatima, 27 Dec 2026).
create function private.prepare_restored_server(p_restored_to timestamptz, p_left_out text[] default '{}')
returns uuid
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_since timestamptz := p_restored_to - interval '24 hours';
  v_now timestamptz := clock_timestamp();
  v_missing text;
  v_table record;
  v_user uuid;
  v_restore uuid;
  v_taken text;
begin
  if p_restored_to is null or p_restored_to > now() then
    raise exception 'restored_to must be a time in the past' using errcode = '22023';
  end if;
  if p_left_out is null or exists (
    select 1 from unnest(p_left_out) as l (name)
    where not exists (select 1 from private.restored_tables() c where c.is_synced and c.table_name = l.name)
  ) then
    raise exception 'only synced tables can be left out: %',
      (select string_agg(c.table_name, ', ' order by c.table_name) from private.restored_tables() c where c.is_synced)
      using errcode = '22023';
  end if;

  -- The old database must be complete.
  if to_regclass('restore_old.restore_times') is null or to_regclass('restore_old.saved_row_stamps') is null then
    raise exception 'restore_old is missing: run scripts/save-restored-stamps.sql, then load the old database'
      using errcode = '55000';
  end if;
  select string_agg(c.table_name || '.' || a.attname, ', ') into v_missing
  from private.restored_tables() c
  join pg_catalog.pg_attribute a on a.attrelid = format('%I.%I', c.table_schema, c.table_name)::regclass
    and a.attnum > 0 and not a.attisdropped
  where c.table_name <> all (p_left_out) and not exists (
    select 1 from pg_catalog.pg_attribute o
    where o.attrelid = to_regclass(format('restore_old.%I', c.table_name)) and o.attname = a.attname and not o.attisdropped);
  if v_missing is not null then
    raise exception 'restore_old is incomplete: %', v_missing using errcode = '55000';
  end if;
  if not exists (
    select 1 from restore_old.restore_times t
    where t.restored_to = p_restored_to and t.loaded_at is not null and t.prepared_at is null
  ) then
    raise exception 'restore_old is not fully loaded, already used, or its stamps were saved for another restored_to'
      using errcode = '55000';
  end if;
  if exists (select 1 from auth.users) and not exists (select 1 from restore_old.users) then
    raise exception 'restore_old.users is empty' using errcode = '55000';
  end if;

  -- A deletion that was still running left rows in the old database. They must not come back.
  for v_table in
    select r.table_name as name, r.user_column
    from private.user_data_tables r
    join private.restored_tables() c on c.table_schema = r.table_schema and c.table_name = r.table_name
    where r.table_name <> 'account_deletions' and r.table_name <> all (p_left_out)
  loop
    execute format('delete from restore_old.%I as t using restore_old.account_deletions as o where t.%I = o.user_id',
      v_table.name, v_table.user_column);
  end loop;

  -- Erases the backup does not know. By epoch, not by time: a wrong restored_to cannot miss one.
  for v_user in
    select o.user_id from restore_old.health_epochs o
    left join private.health_epochs e on e.user_id = o.user_id
    where o.epoch > coalesce(e.epoch, 0)
  loop
    perform private.erase_health_rows(v_user, true);
  end loop;

  -- Deleted accounts: only the ones in the log of deletions, never someone who is just missing from the old database. If
  -- the sign-in record was deleted too, it goes now: a new account may have the same email address.
  for v_user in select o.user_id from restore_old.account_deletions o loop
    perform public.delete_user_data(v_user);
  end loop;
  delete from auth.users u
  using restore_old.account_deletions o
  where u.id = o.user_id and o.auth_deleted_at is not null;

  -- An account that is only missing from the old database stays. If someone there has its email address or its sign-in method
  -- now, a person decides. Checked here, because the unique index would fail with the address in its message.
  select string_agg(distinct format('%s and %s (%s)', t.missing, t.now_with, t.what), '; ') into v_taken
  from (
    select u.id as missing, o.id as now_with, 'email address' as what
    from auth.users u join restore_old.users o on o.email = u.email and o.id <> u.id
    where not exists (select 1 from restore_old.users k where k.id = u.id)
    union all
    select i.user_id, o.user_id, 'sign-in method'
    from auth.identities i
    join restore_old.identities o on o.provider = i.provider and o.provider_id = i.provider_id and o.id <> i.id
    where not exists (select 1 from restore_old.identities k where k.id = i.id)
  ) as t;
  if v_taken is not null then
    raise exception 'an account of the backup and one of the old database have the same email address or sign-in method: %', v_taken
      using errcode = '55000', hint = 'A person decides (README, "When two accounts have the same address"). Delete no account by default.';
  end if;

  -- Rows that a migration or the erase above changed look new now. Their own time is the saved one; if none was saved
  -- they were older than `since`, and `since` is low enough: phones send nothing older again.
  for v_table in
    select c.relname::text as name
    from pg_catalog.pg_class c
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' and public.sync_table_mode(c.relname::text) = 'edit'
    order by c.relname
  loop
    execute format(
      'insert into private.restored_row_stamps (user_id, table_name, record_id, original_stamp, stored_at)
       select t.user_id, $1, t.id, coalesce(p.original_stamp, s.updated_at, $2), t.updated_at
       from public.%I as t
       left join restore_old.saved_row_stamps as s on s.table_name = $1 and s.record_id = t.id
       -- A stamp from an earlier restore still counts for the row as it was.
       left join private.restored_row_stamps as p
         on p.user_id = t.user_id and p.table_name = $1 and p.record_id = t.id and p.stored_at = s.updated_at
       where t.updated_at > $2 and s.updated_at is distinct from t.updated_at
       on conflict (user_id, table_name, record_id) do update
         set original_stamp = excluded.original_stamp, stored_at = excluded.stored_at',
      v_table.name)
    using v_table.name, v_since;
  end loop;

  -- The server is closed, so an old row stamped after `since` is never older than the one in the backup: it is copied as it
  -- was, with its time, and needs no stamp. A phone that has the same version changes nothing with it.
  -- The copies keep their old times, and an old "no" must not write new decisions dated today: triggers off. Not on the
  -- tables of the auth schema: they belong to Supabase, so we may not switch a trigger off there. Our two on auth.users
  -- (20270110100000: no password, no email change) stay on. They let an account pass as it was, with a changed address too.
  for v_table in
    select c.table_schema, c.table_name from private.restored_tables() c where c.table_name <> all (p_left_out) order by c.step
  loop
    if v_table.table_schema <> 'auth' then
      execute format('alter table %I.%I disable trigger user', v_table.table_schema, v_table.table_name);
    end if;
    if v_table.table_name = 'restored_row_stamps' then
      -- Not for a left-out table: its rows are the ones of the backup, and have their stamps from above.
      perform private.copy_from_old_database(v_table.table_schema, v_table.table_name,
        format('o.table_name <> all (%L::text[])', p_left_out));
    else
      perform private.copy_from_old_database(v_table.table_schema, v_table.table_name);
    end if;
    if v_table.table_name = 'account_deletions' then
      -- The hourly retry runs every step again.
      update private.account_deletions d
      set data_deleted_at = null, revenuecat_deleted_at = null, auth_deleted_at = null
      from restore_old.account_deletions o
      where d.user_id = o.user_id;
    end if;
    if v_table.table_schema <> 'auth' then
      execute format('alter table %I.%I enable trigger user', v_table.table_schema, v_table.table_name);
    end if;
  end loop;
  perform setval(pg_get_serial_sequence('private.consent_floor_changes', 'id'),
    (select coalesce(max(c.id), 0) + 1 from private.consent_floor_changes c), false);

  -- Product events of everyone whose latest decision is "no".
  delete from public.events ev
  using (
    select distinct on (c.user_id) c.user_id, c.granted
    from public.consents c
    where c.purpose = 'product_improvement' and c.item is null and not c.deleted
    order by c.user_id, c.decided_at desc, c.updated_at desc
  ) as latest
  where ev.user_id = latest.user_id and not latest.granted;

  -- Every sign-in from the backup ends: one that was ended after it (sign-out, a lost phone) would work again. People sign
  -- in once more; phones keep their data. An access token already given out works until it runs out (README, step 11).
  delete from auth.refresh_tokens;
  delete from auth.sessions;

  insert into private.server_restores (restored_to, since, restored_at, markers_end_at, left_out)
  values (p_restored_to, v_since, v_now, v_now + interval '12 months', p_left_out)
  returning id into v_restore;
  update restore_old.restore_times set prepared_at = v_now;
  return v_restore;
end;
$$;

-- What is still wrong on a restored server, compared with restore_old. Every line must be 0 before it opens. Changes
-- nothing. Run by scripts/check-restore.sql.
create function private.check_restored_server()
returns table (check_name text, problems bigint)
language plpgsql
stable
set search_path = ''
as $$
declare
  v_table record;
  v_count bigint;
  v_prepared_at timestamptz := (select t.prepared_at from restore_old.restore_times t);
  -- Reported by private.left_out_tables, not here: someone decides about them.
  v_left_out text[] := coalesce((
    select r.left_out from private.server_restores r join restore_old.restore_times t on r.restored_at = t.prepared_at), '{}');
begin
  check_name := 'health rows from before an erase';
  select count(*) into problems
  from public.events ev
  join restore_old.health_epochs e on e.user_id = ev.user_id
  join private.event_names n on n.name = ev.name and n.reveals_health
  where ev.updated_at < e.erased_at;
  -- An answer from setup always has the stamp of 1970 (5.3.12), also one given after the erase, so its stamp says nothing. The
  -- preparation erases by epoch and doesn't look at stamps.
  for v_table in
    select r.table_name as name, r.user_column, 'true' as condition
    from private.user_data_tables r where r.table_schema = 'public' and r.erase_with_health
    union all select 'profile', 'user_id', 't.wheelchair is not null'
  loop
    execute format(
      'select count(*) from public.%1$I as t join restore_old.health_epochs as e on e.user_id = t.%2$I and e.erased_at is not null
       where %3$s and private.restored_row_version(%1$L, t.%2$I, to_jsonb(t)) < e.erased_at
         and private.restored_row_version(%1$L, t.%2$I, to_jsonb(t)) <> ''1970-01-01T00:00:00Z''',
      v_table.name, v_table.user_column, v_table.condition)
    into v_count;
    problems := problems + v_count;
  end loop;
  return next;

  check_name := 'rows of deleted accounts';
  select count(*) into problems
  from auth.users u join restore_old.account_deletions o on o.user_id = u.id where o.auth_deleted_at is not null;
  for v_table in select r.table_schema, r.table_name as name, r.user_column from private.user_data_tables r loop
    execute format('select count(*) from %I.%I as t join restore_old.account_deletions as o on o.user_id = t.%I',
      v_table.table_schema, v_table.name, v_table.user_column)
    into v_count;
    problems := problems + v_count;
  end loop;
  return next;

  check_name := 'deletions not in the log';
  select count(*) into problems
  from restore_old.account_deletions o
  where not exists (select 1 from private.account_deletions d where d.user_id = o.user_id);
  return next;

  -- Rows of the old database that are missing here or differ. The steps in account_deletions differ on purpose.
  for v_table in
    select c.table_schema, c.table_name as name from private.restored_tables() c
    where c.table_name <> 'account_deletions' and c.table_name <> all (v_left_out) order by c.step
  loop
    -- Left out in step 7 and not prepared yet: a line in the report, or this would stop with an error and report nothing.
    if to_regclass(format('restore_old.%I', v_table.name)) is null then
      check_name := format('not loaded from the old database: %s.%s', v_table.table_schema, v_table.name);
      problems := 1;
      return next;
      continue;
    end if;
    check_name := format('differs from the old database: %s.%s', v_table.table_schema, v_table.name);
    execute format(
      'select count(*) from (select to_jsonb(o) from restore_old.%2$I as o where %3$s except select to_jsonb(t) from %1$I.%2$I as t) as d',
      v_table.table_schema, v_table.name,
      case when v_table.name = 'restored_row_stamps' then format('o.table_name <> all (%L::text[])', v_left_out) else 'true' end)
    into problems;
    return next;
  end loop;

  -- And the other way round: the backup may hold a decision or a buddy link that was gone from the old database. Nothing
  -- deletes it, so a person must. People who are missing themselves are in the list of check-restore.sql.
  check_name := 'not in the old database: public.consents';
  select count(*) into problems
  from public.consents c join restore_old.users u on u.id = c.user_id
  where not exists (select 1 from restore_old.consents o where o.id = c.id);
  return next;
  check_name := 'not in the old database: public.buddies';
  select count(*) into problems
  from public.buddies b
  join restore_old.users u on u.id = b.user_id
  join restore_old.users bu on bu.id = b.buddy_user_id
  where not exists (select 1 from restore_old.buddies o where o.id = b.id);
  return next;

  check_name := 'product events after a no';
  select count(*) into problems
  from public.events ev
  join (
    select distinct on (c.user_id) c.user_id, c.granted
    from restore_old.consents c
    where c.purpose = 'product_improvement' and c.item is null and not c.deleted
    order by c.user_id, c.decided_at desc, c.updated_at desc
  ) as latest on latest.user_id = ev.user_id
  where not latest.granted;
  return next;

  check_name := 'sign-ins from before the restore';
  problems := (select count(*) from auth.sessions s where s.created_at < coalesce(v_prepared_at, 'infinity'))
    + (select count(*) from auth.refresh_tokens r where r.created_at < coalesce(v_prepared_at, 'infinity'));
  return next;

  check_name := 'no restore recorded';
  problems := case when exists (
    select 1 from restore_old.restore_times t join private.server_restores r on r.restored_to = t.restored_to
    where t.prepared_at is not null) then 0 else 1 end;
  return next;
end;
$$;

-- What is known about the tables that were left out, for the decision whether to open and for telling people. known_*: of
-- the part that could be loaded, what is missing or different here; null if nothing was loaded. people_at_most: everyone
-- in the old database, because what can't be read can't be narrowed down. Run by scripts/check-restore.sql.
create function private.left_out_tables()
returns table (table_name text, known_rows bigint, known_people bigint, people_at_most bigint)
language plpgsql
stable
set search_path = ''
as $$
begin
  people_at_most := (select count(*) from restore_old.users);
  for table_name in
    select unnest(r.left_out) from private.server_restores r
    join restore_old.restore_times t on r.restored_at = t.prepared_at order by 1
  loop
    known_rows := null;
    known_people := null;
    if to_regclass(format('restore_old.%I', table_name)) is not null then
      execute format(
        'select count(*), count(distinct o.user_id) from restore_old.%1$I as o
         where not exists (select 1 from public.%1$I as t where t.id = o.id and to_jsonb(t) = to_jsonb(o))
           and not exists (select 1 from restore_old.account_deletions as d where d.user_id = o.user_id)', table_name)
      into known_rows, known_people;
    end if;
    return next;
  end loop;
end;
$$;

revoke all on function private.restored_tables() from public, anon, authenticated;
revoke all on function private.copy_from_old_database(text, text, text) from public, anon, authenticated;
revoke all on function private.left_out_tables() from public, anon, authenticated;
revoke all on function private.prepare_restored_server(timestamptz, text[]) from public, anon, authenticated;
revoke all on function private.check_restored_server() from public, anon, authenticated;
