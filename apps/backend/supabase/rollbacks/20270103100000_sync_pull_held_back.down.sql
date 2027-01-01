-- Rollback of 20270103100000_sync_pull_held_back.sql: sync_pull as in 20261209100000_health_erase_and_account_deletion,
-- without held_back. REOPENS RF-111: a first pull inside the settle window looks complete, and a held onboarding copy
-- (tobacco, profile) can be settled as "no server row" and overwrite another phone's row. Apps that read held_back see
-- it missing and treat it as false. No data changes.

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

revoke all on function public.sync_pull(text, text, integer, integer) from public, anon;
grant execute on function public.sync_pull(text, text, integer, integer) to authenticated;

delete from supabase_migrations.schema_migrations where version = '20270103100000';
