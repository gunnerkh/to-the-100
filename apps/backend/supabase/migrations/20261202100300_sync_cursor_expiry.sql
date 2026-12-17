-- Old pull cursors (architecture 5.3.2, decision 4): sync_pull answers cursor_expired for a
-- cursor older than the tombstone purge can guarantee, and the phone re-pulls that table.
-- Both limits live here, next to each other; a guard test (34_sync_round_two) checks that the
-- cursor limit is shorter than the purge.
-- Rollback: supabase/rollbacks/20261202100300_sync_cursor_expiry.down.sql

-- How long a tombstone is kept before the purge job deletes it (architecture section 8). Read
-- by the purge job (service role), so it stays private.
create function private.tombstone_retention()
returns interval
language sql
immutable
set search_path = ''
as $$
  select interval '30 days';
$$;
revoke all on function private.tombstone_retention() from public, anon, authenticated;

-- The oldest cursor sync_pull still continues from: one day less than the retention, as margin
-- for the daily purge job. In public, because sync_pull runs as the caller.
create function public.sync_cursor_max_age()
returns interval
language sql
immutable
security invoker
set search_path = ''
as $$
  select interval '29 days';
$$;
revoke all on function public.sync_cursor_max_age() from public, anon;
grant execute on function public.sync_cursor_max_age() to authenticated;

-- Returns the caller's rows in one table changed after the cursor, oldest first, tombstones
-- included: {"records": [...], "next_cursor": text or null, "has_more": boolean,
-- "cursor_expired": boolean}.
-- The cursor is opaque to the app: "<updated_at in UTC>,<id>" of the last row returned. Rows
-- are ordered by (updated_at, id), so rows with the same updated_at are never split or repeated
-- across pages. Pass null for the first pull; keep next_cursor for the next one.
--
-- Old cursor (architecture 5.3.2, decision 4): tombstones are purged after
-- private.tombstone_retention() (30 days), so a cursor older than public.sync_cursor_max_age()
-- (29 days) may have missed a delete. Such a pull returns no records and cursor_expired = true;
-- the phone then pulls the table from null and tombstones the local records it did not get back.
-- A flag and not an error, because the client retries errors and then stops the whole pass.
--
-- Buddy links (decision 6): only the owner pulls a link. The buddy reads what is shared live
-- through buddy_shared_status() and never stores another person's sharing switches.
--
-- Settle window: updated_at is the writing transaction's start time, and a transaction can
-- commit after another one that started later. A row is therefore only returned once its
-- updated_at is older than public.sync_settle_window() (10 seconds); by then every transaction
-- that could still write an earlier updated_at has finished, because the authenticated role's
-- statement timeout (8 seconds, pinned above) ends every app write first. So a cursor never
-- moves past a row that has not committed yet. Other devices see a change up to 10 seconds
-- late; the device that made it already has it.
create or replace function public.sync_pull(p_table text, p_cursor text default null, p_limit integer default 500)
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

  v_last := v_records -> -1;
  if v_last is not null then
    v_next_cursor := to_char(
        (v_last ->> 'updated_at')::timestamptz at time zone 'UTC',
        'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')
      || ',' || (v_last ->> 'id');
  end if;

  return jsonb_build_object(
    'records', v_records, 'next_cursor', v_next_cursor, 'has_more', v_has_more, 'cursor_expired', false);
end;
$$;
