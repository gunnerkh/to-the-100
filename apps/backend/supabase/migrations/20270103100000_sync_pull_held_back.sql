-- RF-111 (Hirao's #397 review): sync_pull also says when it held rows back.
--
-- Before: sync_pull leaves out every row younger than public.sync_settle_window() (10 seconds, architecture 5.3.2
-- decision 7), on every pull, the first one included, and says nothing about it. A phone's first pull that ran within
-- 10 seconds of another phone's write came back "complete" with nothing. The app then settled its held onboarding copy
-- (tobacco, profile) as "the account has no row" and sent it as an insert; sync_push's live-only natural key adopted
-- that insert into the other phone's live row (rekeyed), so the copy overwrote the account's quit plan or profile.
--
-- After: the result has one more field, held_back (boolean). It is true when the caller has rows in the table that are
-- younger than the settle window, so this pull did not return them: the table is not complete yet, even with
-- has_more false. The cursor_expired answer is unchanged (architecture 5.3.2 decision 4 fixes it exactly); it has no
-- records and the phone pulls again from null, and a missing held_back counts as false. The app settles an onboarding
-- copy only after a pull where has_more and held_back are both false. Nothing else changes:
-- records, cursors, paging, the gates and their order are as in 20261209100000_health_erase_and_account_deletion.
-- An older app ignores the field.
--
-- held_back is also true for the caller's own push of the last 10 seconds: the server cannot tell which phone a row
-- came from. That only delays a settle by one pass. The check is one probe of the (user_id, updated_at) index.
--
-- Same signature, so `create or replace`: the grants stay; they are restated below as they were.
-- No table or column is added, so the export and both deletes are unchanged.
-- Rollback: supabase/rollbacks/20270103100000_sync_pull_held_back.down.sql puts back the 20261209100000 body.

create or replace function public.sync_pull(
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
