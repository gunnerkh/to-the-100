-- A pull cursor also says up to when deletes are known (RF-261; architecture 5.3.2, decision 4).
--
-- The phone downloads a table again in full when it can have missed a delete: deleted rows are purged after 30 days. Until now
-- sync_pull read that from the time of the last row alone. So a full download whose first page ended on a row older than 29
-- days was called expired on its second page, every time, and a table without new rows was downloaded again at every sync.
--
-- The cursor is now "<updated_at>,<id>,<deletes known up to>", both times in UTC with six decimals. The first two parts stay
-- the last row received. The third is a time of this server:
--   - a pull from the beginning with more pages: now, and the next pages keep it. A cursor without one gets none there;
--   - the last page, with rows: now;
--   - the last page, without rows: now, when the third part is missing or more than a day old. Otherwise it stays;
--   - no row at all: the cursor stays null.
-- Expired = the position and the third part are both more than 29 days old (sync_cursor_max_age). A third part that is missing
-- or in the future doesn't count: the position alone decides, as before.
-- Rows held back for the settle window are no gap: a delete among them is later than the position, comes with a next pull, and
-- is kept for 30 days.
--
-- The phone doesn't read the cursor's third part. A cursor of two parts, from before this migration, is still accepted.
-- Only sync_pull changes, and only this. No table, no column, the same signature, grants and answer fields.
-- Deploy this before an app build with the phone part: that build downloads every table once more after its update.
-- pgTAP: 55_cursor_deletes_known. Rollback: supabase/rollbacks/20270120100000_cursor_deletes_known.down.sql

-- As in 20270109100000_server_restore, plus the third part.
create or replace function public.sync_pull(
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
  v_position text;
  v_known timestamptz;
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
      if p_cursor !~ '^[^,]+,[^,]+(,[^,]+)?$' then
        raise exception 'malformed' using errcode = '22000';
      end if;
      v_after_at := split_part(p_cursor, ',', 1)::timestamptz;
      v_after_id := split_part(p_cursor, ',', 2)::uuid;
      v_known := nullif(split_part(p_cursor, ',', 3), '')::timestamptz;
    exception
      when data_exception then
        raise exception 'invalid sync cursor' using errcode = '22023';
    end;
    v_position := split_part(p_cursor, ',', 1) || ',' || split_part(p_cursor, ',', 2);
    -- A time that hasn't come yet says nothing.
    if v_known > now() then
      v_known := null;
    end if;
    -- RF-261: every delete is either after the position or known up to the third part. One of them must be young enough.
    if v_after_at < now() - public.sync_cursor_max_age()
       and (v_known is null or v_known < now() - public.sync_cursor_max_age()) then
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
    v_position := to_char(
        (v_last ->> 'updated_at')::timestamptz at time zone 'UTC',
        'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')
      || ',' || (v_last ->> 'id');
  end if;

  -- The third part of the next cursor.
  v_known := case
    -- The first page of a pull from the beginning: a row deleted after now comes with a later page or a later pull.
    when v_has_more and p_cursor is null then now()
    -- Kept as it came. A cursor without one gets none before its last page.
    when v_has_more then v_known
    -- Nothing new: written again once a day, so a quiet table's cursor doesn't change at every sync.
    when v_last is null and v_known >= now() - interval '1 day' then v_known
    else now()
  end;

  return jsonb_build_object(
    'records', v_records,
    -- Null while the caller has no row: there is no position to go on from.
    'next_cursor', v_position || coalesce(',' || to_char(v_known at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'), ''),
    'has_more', v_has_more, 'held_back', v_held_back, 'cursor_expired', false);
end;
$$;
