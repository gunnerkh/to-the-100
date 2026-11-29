-- Sync push and pull (architecture 5.3). The phone calls these as Supabase RPCs:
--   sync_push(table, changes)       inserts new and updates existing records of the caller,
--                                   one table per call
--   sync_pull(table, cursor, limit) returns the caller's records changed after a cursor, paged
-- Both run as the caller (security invoker), so row-level security still decides every read and
-- write. They add no new privileges; they only save the app one request per record.
-- Wire format: rows as JSON with the table's own snake_case column names. `user_id` is never
-- read from the client and never sent back; `updated_at` is always the server's clock.
-- No tables are added, so export and deletion are unchanged.
-- Rollback: supabase/rollbacks/20261129100100_sync_push_pull.down.sql

-- How each synced table accepts pushes. A table not listed here cannot be pushed or pulled.
--   edit:   insert new records, update existing ones (a tombstone is never changed)
--   append: insert only; pushing an existing id again returns the stored row unchanged
--           (consents and events are append-only: the server refuses updates there)
--   update: update the caller's existing row only (buddies: rows are created by the invite
--           edge function; the owner changes the sharing switches)
-- A guard test checks this list against every public table and its grants.
create function public.sync_table_mode(p_table text)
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
    when 'weekly_answers' then 'edit'
    when 'periodic_answers' then 'edit'
    when 'tobacco' then 'edit'
    when 'focus' then 'edit'
    when 'score_snapshots' then 'edit'
    when 'consents' then 'append'
    when 'events' then 'append'
    when 'buddies' then 'update'
  end;
$$;
revoke all on function public.sync_table_mode(text) from public, anon;
grant execute on function public.sync_table_mode(text) to authenticated;

-- Pushes a batch (at most 500) of changes to one table for the caller. Each element is
--   {"op": "insert" | "update", "record": {...}}
-- "insert" is for a record created on the phone and never pushed; "update" for every change to
-- a record the server already has (architecture 5.3.1). An update never creates a row.
-- Returns {"accepted": [stored rows], "rejected": [{"id", "reason"}], "dropped": [ids]}.
--   accepted  the row as stored, with the server's updated_at. For an update of a tombstone
--             this is the unchanged tombstone (delete wins, see private.keep_tombstone).
--   dropped   an update that matched no row of the caller: the record was deleted and purged
--             (or never belonged to the caller). Nothing is stored; the phone drops the change.
--   rejected  with a reason, never the database message (it can contain values):
--     conflict  another live row already has the same natural key (for example a second
--               check-in for the same day), or the id of an insert belongs to someone else
--     invalid   a value breaks a type or check constraint, or the element is malformed
--     forbidden row-level security or the table's grants refused it (for example an update to
--               an append-only table, an insert into buddies, or events without consent)
-- An insert whose id the caller already has (a retry after a lost response) is applied as an
-- update in edit tables, and returns the stored row in append tables, so retries are safe.
-- Each change runs in its own savepoint, so one bad record does not fail the batch. Only keys
-- that are table columns are written; push whole records (a missing column gets its default on
-- insert and keeps its value on update).
create function public.sync_push(p_table text, p_records jsonb)
returns jsonb
language plpgsql
volatile
security invoker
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
begin
  if v_user is null then
    raise exception 'sync_push needs a signed-in user' using errcode = '42501';
  end if;
  if v_mode is null then
    raise exception 'table % is not synced', p_table using errcode = '22023';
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

    begin
      if v_op = 'insert' then
        execute format(
          'insert into public.%1$I as t (user_id, %2$s)
             select $2, %3$s from jsonb_populate_record(null::public.%1$I, $1) as r
           on conflict (id) do nothing
           returning to_jsonb(t) - ''user_id''',
          p_table, v_insert_list, v_select_list)
        into v_row
        using v_record, v_user;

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

  return jsonb_build_object('accepted', v_accepted, 'rejected', v_rejected, 'dropped', v_dropped);
end;
$$;
revoke all on function public.sync_push(text, jsonb) from public, anon;
grant execute on function public.sync_push(text, jsonb) to authenticated;

-- Returns the caller's rows in one table changed after the cursor, oldest first, tombstones
-- included: {"records": [...], "next_cursor": text or null, "has_more": boolean}.
-- The cursor is opaque to the app: "<updated_at in UTC>,<id>" of the last row returned. Rows
-- are ordered by (updated_at, id), so rows with the same updated_at are never split or repeated
-- across pages. Pass null for the first pull; keep next_cursor for the next one.
--
-- Settle window: updated_at is the writing transaction's start time, and a transaction can
-- commit after another one that started later. A row is therefore only returned once its
-- updated_at is more than 10 seconds old; by then every transaction that could still write an
-- earlier updated_at has finished (Supabase's default statement timeout for API roles is
-- 8 seconds), so a cursor never moves past a row that has not committed yet. Other devices see
-- a change up to 10 seconds late; the device that made it already has it.
create function public.sync_pull(p_table text, p_cursor text default null, p_limit integer default 500)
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
  v_settled_before timestamptz := now() - interval '10 seconds';
  v_records jsonb;
  v_has_more boolean;
  v_last jsonb;
  v_next_cursor text := p_cursor;
begin
  if v_user is null then
    raise exception 'sync_pull needs a signed-in user' using errcode = '42501';
  end if;
  if public.sync_table_mode(p_table) is null then
    raise exception 'table % is not synced', p_table using errcode = '22023';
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

  v_last := v_records -> -1;
  if v_last is not null then
    v_next_cursor := to_char(
        (v_last ->> 'updated_at')::timestamptz at time zone 'UTC',
        'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')
      || ',' || (v_last ->> 'id');
  end if;

  return jsonb_build_object('records', v_records, 'next_cursor', v_next_cursor, 'has_more', v_has_more);
end;
$$;
revoke all on function public.sync_pull(text, text, integer) from public, anon;
grant execute on function public.sync_pull(text, text, integer) to authenticated;
