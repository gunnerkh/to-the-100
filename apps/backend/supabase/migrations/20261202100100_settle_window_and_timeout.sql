-- Settle window and statement timeout (architecture 5.3.2, decision 7).
-- sync_pull holds a row back until it is older than the settle window. That is only safe while
-- every app write ends sooner, so the authenticated role's statement timeout is pinned here, in
-- version control, instead of relying on the Supabase default (a pgTAP guard in
-- 34_sync_round_two checks timeout + 2 s <= window). Service-role writers to synced tables (the
-- invite edge function, scheduled jobs) keep each transaction under 5 seconds: one statement per
-- transaction, or `set local statement_timeout = '5s'` first (docs/process/pr-checklist.md).
-- Rollback: supabase/rollbacks/20261202100100_settle_window_and_timeout.down.sql

-- Applies to requests through the Data API: PostgREST applies the impersonated role's settings
-- on every request. Supabase ships the same value today; setting it here makes it ours.
alter role authenticated set statement_timeout = '8s';

-- The one place the settle window is defined. In public, not private: sync_pull runs as the
-- caller, and app users have no usage on the private schema.
create function public.sync_settle_window()
returns interval
language sql
immutable
security invoker
set search_path = ''
as $$
  select interval '10 seconds';
$$;
revoke all on function public.sync_settle_window() from public, anon;
grant execute on function public.sync_settle_window() to authenticated;

-- Returns the caller's rows in one table changed after the cursor, oldest first, tombstones
-- included: {"records": [...], "next_cursor": text or null, "has_more": boolean}.
-- The cursor is opaque to the app: "<updated_at in UTC>,<id>" of the last row returned. Rows
-- are ordered by (updated_at, id), so rows with the same updated_at are never split or repeated
-- across pages. Pass null for the first pull; keep next_cursor for the next one.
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
