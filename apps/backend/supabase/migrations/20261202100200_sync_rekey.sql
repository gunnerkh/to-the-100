-- Same day on two phones (architecture 5.3.2, decision 1). An insert that hits the caller's live
-- row with the same natural key is applied as an update of that row and comes back in
-- `rekeyed`; the phone keeps the server's id. No deterministic ids (a deleted day could never be
-- redone) and no field merge in SQL (domain logic belongs in core-scoring and platform-sync).
-- Depends on the live-only unique keys of 20261202100000.
-- Rollback: supabase/rollbacks/20261202100200_sync_rekey.down.sql

-- The natural-key columns of each edit table, besides user_id: '{}' for the one-per-user
-- profile and tobacco rows, null for tables without one. A guard test (08_sync_round_two)
-- checks it against the live-only unique indexes. In public, not private: sync_push runs as the
-- caller, and app users have no usage on the private schema.
create function public.sync_natural_key(p_table text)
returns text[]
language sql
immutable
security invoker
set search_path = ''
as $$
  select case p_table
    when 'checkins' then '{day}'::text[]
    when 'food_days' then '{day}'::text[]
    when 'health_daily' then '{day}'::text[]
    when 'score_snapshots' then '{day}'::text[]
    when 'extras' then '{day,extra_type}'::text[]
    when 'weekly_answers' then '{week_start}'::text[]
    when 'focus' then '{week_start}'::text[]
    when 'profile' then '{}'::text[]
    when 'tobacco' then '{}'::text[]
  end;
$$;
revoke all on function public.sync_natural_key(text) from public, anon;
grant execute on function public.sync_natural_key(text) to authenticated;

-- Pushes a batch (at most 500) of changes to one table for the caller. Each element is
--   {"op": "insert" | "update", "record": {...}}
-- "insert" is for a record created on the phone and never pushed; "update" for every change to
-- a record the server already has (architecture 5.3.1). An update never creates a row.
-- Returns {"accepted": [stored rows], "rejected": [{"id", "reason"}], "dropped": [ids],
--          "rekeyed": [{"from_id", "record"}]}.
--   accepted  the row as stored, with the server's updated_at. For an update of a tombstone
--             this is the unchanged tombstone (delete wins, see private.keep_tombstone).
--   rekeyed   an insert that hit the caller's live row with the same natural key (the same day
--             filled in on two phones, see public.sync_natural_key): applied as an update of
--             that row (all pushed columns except id), so the last copy to arrive wins. The
--             phone replaces its own id from_id with the stored row's id.
--   dropped   an update that matched no row of the caller: the record was deleted and purged
--             (or never belonged to the caller). Nothing is stored; the phone drops the change.
--   rejected  with a reason, never the database message (it can contain values):
--     conflict  an update would move a record onto a natural key another live row has (for
--               example onto a day that already has a check-in), the live row of a rekey was
--               deleted meanwhile, or the id of an insert belongs to someone else
--     invalid   a value breaks a type or check constraint, or the element is malformed
--     forbidden row-level security or the table's grants refused it (for example an update to
--               an append-only table, an insert into buddies, or events without consent)
-- An insert whose id the caller already has (a retry after a lost response) is applied as an
-- update in edit tables, and returns the stored row in append tables, so retries are safe.
-- Each change runs in its own savepoint, so one bad record does not fail the batch. Only keys
-- that are table columns are written; push whole records (a missing column gets its default on
-- insert and keeps its value on update).
create or replace function public.sync_push(p_table text, p_records jsonb)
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
  v_rekeyed jsonb := '[]'::jsonb;
  v_natural_key text[] := public.sync_natural_key(p_table);
  v_key_match text;
  v_inserting boolean;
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
