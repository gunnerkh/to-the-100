-- Rollback of 20261208100000_health_consent_versions.sql.
-- Health grants count again whenever the latest decision is a grant, with no floor and no market: sync_push and
-- sync_pull stop refusing health tables, buddy_shared_status and the decision 44 policy go back to "latest health
-- decision is a grant". ai-extract's call to health_consent_ok fails (503) until the function is rolled back too.
-- DESTROYS the floors and their change history (the C6 audit trail; export it first with
--   select * from private.consent_floor_changes order by id;
-- and keep it with the incident notes), the language of every consent row and every user_settings row. Phones
-- keep their own copies and push them again after the migration is re-applied.

drop policy owner_insert_health_first on public.consents;
create policy owner_insert_health_first on public.consents for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (purpose <> 'ai_logging' or not granted or public.has_consent('health_processing'))
  );
comment on policy owner_insert_health_first on public.consents is
  'Decision 44: an ai_logging grant needs the caller''s latest health_processing decision to be a grant.';

-- sync_push as in 20261202100200_sync_rekey.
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

-- sync_pull as in 20261202100300_sync_cursor_expiry.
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

-- buddy_shared_status as in 20261206100000_weekly_review_sync.
create or replace function public.buddy_shared_status()
returns table (
  owner_id uuid,
  day date,
  score smallint,
  steps integer,
  checkin_done boolean,
  focus_progress_days smallint
)
language sql
stable
security definer
set search_path = ''
as $$
  with links as (
    select
      b.user_id as owner_id,
      b.share_score and private.buddy_item_consented(b.user_id, 'score') as score_on,
      b.share_steps and private.buddy_item_consented(b.user_id, 'steps') as steps_on,
      b.share_checkin and private.buddy_item_consented(b.user_id, 'checkin') as checkin_on,
      b.share_focus and private.buddy_item_consented(b.user_id, 'focus') as focus_on
    from public.buddies b
    where b.buddy_user_id = (select auth.uid())
      and b.status = 'active'
      and not b.deleted
  ),
  days as (
    select g::date as day
    from generate_series(current_date - 6, current_date, interval '1 day') as g
  )
  select
    l.owner_id,
    d.day,
    case when l.score_on then s.score end,
    case when l.steps_on then h.steps end,
    case when l.checkin_on then c.id is not null end,
    case when l.focus_on then f.progress_days end
  from links l
  cross join days d
  left join public.score_snapshots s
    on s.user_id = l.owner_id and s.day = d.day and not s.deleted
  left join public.health_daily h
    on h.user_id = l.owner_id and h.day = d.day and not h.deleted
  left join public.checkins c
    on c.user_id = l.owner_id and c.day = d.day and not c.deleted
  left join lateral (
    select f.progress_days
    from public.focus f
    where f.user_id = l.owner_id
      and not f.deleted
      and f.week_start <= d.day
      and f.week_start > d.day - public.focus_week_max_days()
    order by f.week_start desc
    limit 1
  ) f on true
  where l.score_on or l.steps_on or l.checkin_on or l.focus_on;
$$;
revoke all on function public.buddy_shared_status() from public, anon;
grant execute on function public.buddy_shared_status() to authenticated;

-- Sync mode and natural key without user_settings, as in 20261129100100 and 20261202100200.
create or replace function public.sync_table_mode(p_table text)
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

create or replace function public.sync_natural_key(p_table text)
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

drop function public.sync_table_needs_health_consent(text);
drop function public.health_consent_floors();
drop function public.health_consent_ok();
drop function private.health_consent_ok_for(uuid);
drop function private.set_consent_floor(text, text, integer, text, text, text, text);
drop table private.consent_floor_changes;
drop table private.consent_floors;
drop function private.guard_consent_floor_write();

delete from private.user_data_tables where table_name = 'user_settings';
drop table public.user_settings;

alter table public.consents drop constraint consents_health_language_check;
alter table public.consents drop column language;

drop function public.consent_major(text);
drop function public.consent_market(text);
drop function public.consent_markets();

delete from supabase_migrations.schema_migrations where version = '20261208100000';
