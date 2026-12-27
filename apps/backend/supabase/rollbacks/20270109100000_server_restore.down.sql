-- Rolls back 20270109100000_server_restore (RF-231): sync_push and sync_pull without a restore id, health_erase_conflict without the
-- check of a higher epoch, the erase, the purge and the sleep times trigger as they were, and the two tables go.
--
-- Only for a server that was never restored: it refuses to run otherwise. Without the restore id a phone would read rows
-- the server lost as deleted.

do $$
begin
  if exists (select 1 from private.server_restores) then
    raise exception 'this server was restored from a backup: fix forward, do not roll back';
  end if;
end;
$$;

drop function private.check_restored_server();
drop function private.left_out_tables();
drop function private.prepare_restored_server(timestamptz, text[]);
drop function private.copy_from_old_database(text, text, text);
drop function private.restored_tables();

-- As in 20261203100000_purge_job.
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

-- As in 20270105100000_health_erase_request_ids.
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
drop function private.erase_health_rows(uuid, boolean);

-- postgres may set sync_writer but does not inherit it, so it can only drop the function while it does.
grant sync_writer to postgres with inherit true;
drop function public.sync_push(text, jsonb, integer, uuid);
grant sync_writer to postgres with inherit false, set true;
drop function public.sync_pull(text, text, integer, integer, uuid);

-- As in 20261209100000_health_erase_and_account_deletion and 20261224100000_writes_through_sync_only.
create function public.sync_push(p_table text, p_records jsonb, p_health_epoch integer default null)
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
begin
  if v_user is null then
    raise exception 'sync_push needs a signed-in user' using errcode = '42501';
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
    if jsonb_typeof(v_change) = 'object' and jsonb_typeof(v_change -> 'record') = 'object' then
      v_op := v_change ->> 'op';
      v_record := v_change -> 'record';
      v_id := left(v_record ->> 'id', 64);
    end if;

    if v_id is null or v_op is null or v_op not in ('insert', 'update') then
      v_rejected := v_rejected || jsonb_build_array(jsonb_build_object('id', v_id, 'reason', 'invalid'));
      continue;
    end if;

    -- The server sets these two; the client's values are never parsed.
    v_record := v_record - '{user_id,updated_at}'::text[];
    v_columns := array(select c from unnest(v_table_columns) as c where v_record ? c);
    v_insert_list := (select string_agg(format('%I', c), ', ') from unnest(v_columns) as c);
    v_select_list := (select string_agg(format('r.%I', c), ', ') from unnest(v_columns) as c);
    v_update_list := coalesce(
      (select string_agg(format('%1$I = r.%1$I', c), ', ') from unnest(v_columns) as c where c <> 'id'),
      'id = t.id');
    v_was_insert := v_op = 'insert';
    v_inserting := false;

    begin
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
      v_accepted := v_accepted || jsonb_build_array(v_row);
    end if;
  end loop;

  return jsonb_build_object(
    'accepted', v_accepted, 'rejected', v_rejected, 'dropped', v_dropped, 'rekeyed', v_rekeyed);
end;
$$;
revoke all on function public.sync_push(text, jsonb, integer) from public, anon;
grant execute on function public.sync_push(text, jsonb, integer) to authenticated;
comment on function public.sync_push(text, jsonb, integer) is
  'The only write path for synced tables (RF-15). Security definer as sync_writer; RLS policies still apply.';
grant create on schema public to sync_writer;
alter function public.sync_push(text, jsonb, integer) owner to sync_writer;
revoke create on schema public from sync_writer;

-- As in 20270103100000_sync_pull_held_back.
create function public.sync_pull(
  p_table text, p_cursor text default null, p_limit integer default 500, p_health_epoch integer default null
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
begin
  if v_user is null then
    raise exception 'sync_pull needs a signed-in user' using errcode = '42501';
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
revoke all on function public.sync_pull(text, text, integer, integer) from public, anon;
grant execute on function public.sync_pull(text, text, integer, integer) to authenticated;

-- As in 20261220100000_events_allow_list.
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
  return null;
end;
$$;

drop function private.fill_night(uuid, jsonb, jsonb);
-- As in 20270108200000_checkin_sleep_times. Nights already marked stay marked.
create or replace function private.keep_saved_sleep_times()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.sleep_cleared := null;
  if tg_op = 'UPDATE' then
    if new.sleep_only_if_empty and (old.sleep_end is not null or old.sleep_cleared) then
      new.sleep_start := old.sleep_start;
      new.sleep_end := old.sleep_end;
    end if;
    if new.sleep_end is null and (old.sleep_end is not null or old.sleep_cleared) then
      new.sleep_cleared := true;
    end if;
  end if;
  new.sleep_only_if_empty := null;
  return new;
end;
$$;
comment on column public.checkins.sleep_cleared is
  'True = the account had sleep times for this night and the person removed them; otherwise null. Set by a trigger only.';
drop function private.save_restored_stamp(text, uuid, jsonb, timestamptz);
drop function private.restored_row_version(text, uuid, jsonb);
delete from private.user_data_tables where table_schema = 'private' and table_name = 'restored_row_stamps';
drop table private.restored_row_stamps;
revoke usage on schema private from sync_writer;
drop function public.server_restore_conflict(uuid);
drop table private.server_restores;

delete from supabase_migrations.schema_migrations where version = '20270109100000';
