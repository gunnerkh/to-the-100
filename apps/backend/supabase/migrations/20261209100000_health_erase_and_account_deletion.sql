-- F15: "Delete my health information" and account deletion, server side (F15 plan sections 5 and 6, Hirao; decision 51;
-- Dr. Fatima's ruling of 1 Dec 2026, compliance 3.3 items 3-7, and her F15 checklist R3/R4; founder approval 1 Dec 2026).
--
-- Decision 53: past Health days are never imported again after an erase. The erase time is stored HERE, per user
-- (private.health_epochs.erased_at), not only on the phone: a new phone, a reinstall or a new sign-in reads it through
-- public.health_erase_status() before its first Apple Health or Health Connect read and imports nothing earlier.
--
-- Health erase:
--   * private.user_data_tables.erase_with_health marks the health tables (checkins, food_days, activities,
--     health_daily, health_numbers, weekly_answers, periodic_answers, tobacco, extras, focus, score_snapshots).
--     pgTAP 14 lists the expected value for every registry row, so a new table can't join without a decision.
--   * private.health_epochs (user_id, epoch, erased_at): no content. Goes with the account (cascade and registry).
--   * public.erase_my_health_data(): hard-deletes the caller's rows in every erase_with_health table, sets
--     profile.wheelchair to null (never "No"), raises the epoch and stamps erased_at, in one transaction. Keeps the
--     account, the other profile fields, consents, user_settings, buddies and events. Returns the new epoch.
--   * public.health_erase_status(): the caller's epoch (0 before any erase) and erased_at (the import floor).
--   * sync_push and sync_pull take p_health_epoch. For a health table, a caller whose epoch is behind gets
--     `health_erased` (SQLSTATE PT409, HTTP 409, detail = the current epoch). The phone erases its own copy, reads
--     health_erase_status, stores both and syncs again. The old signatures are dropped (a second overload would
--     confuse PostgREST). A push share-locks the epoch row, so a push and an erase never interleave.
--
-- Account deletion (the delete-account edge function, service role):
--   * private.account_deletions: one row per deletion, ids and times only, no foreign key (it outlives the auth
--     user). Not in the export and deletion registry on purpose: it is the record that the deletion ran and holds
--     no user content. Purged 30 days after the auth user is gone (daily pg_cron job).
--   * public.account_deletion_start(uid, apple_required): records the request and runs delete_user_data once, in the
--     same transaction. public.account_deletion_step(uid, step, error_code): marks revenuecat, apple or auth done or
--     failed. public.account_deletions_due(limit): unfinished rows for the hourly retry.
--
-- Backups: a restore must re-run the erase for every user whose health_epochs.erased_at is after the backup time
-- before restored data is used (apps/backend/README.md, "Restoring a backup").
-- Rollback: supabase/rollbacks/20261209100000_health_erase_and_account_deletion.down.sql

-- Health tables in the registry ---------------------------------------------------------------------------------------

alter table private.user_data_tables
  add column erase_with_health boolean not null default false;
comment on column private.user_data_tables.erase_with_health is
  'Deleted by erase_my_health_data ("Delete my health information", decision 51). Decided per table (pgTAP 14).';

update private.user_data_tables
set erase_with_health = true
where table_schema = 'public'
  and user_column = 'user_id'
  and table_name in (
    'checkins', 'food_days', 'activities', 'health_daily', 'health_numbers', 'weekly_answers',
    'periodic_answers', 'tobacco', 'extras', 'focus', 'score_snapshots'
  );

-- Health epochs ---------------------------------------------------------------------------------------------------------

-- Only these three columns (pgTAP 14 column allow-list): the row tells phones that an erase happened and when, never what.
create table private.health_epochs (
  user_id uuid primary key references auth.users (id) on delete cascade,
  epoch integer not null default 0 check (epoch >= 0),
  erased_at timestamptz,
  check ((epoch = 0) = (erased_at is null))
);
comment on table private.health_epochs is
  'Health erase counter per user (F15 5.3). No content. erased_at is the Health import floor of decision 53.';
alter table private.health_epochs enable row level security;
revoke all on private.health_epochs from public, anon, authenticated, service_role;
grant select, delete on private.health_epochs to service_role;

-- Not exported (no content, and no id or updated_at to order by); deleted with the account.
insert into private.user_data_tables (table_schema, table_name, user_column, include_in_export) values
  ('private', 'health_epochs', 'user_id', false);

-- For sync_push and sync_pull: the caller's current epoch when it is ahead of the phone's for a health table, else
-- null. With p_for_write (sync_push) the epoch row is created if needed and share-locked until the push commits, so
-- an erase waits for a running push and then deletes what it wrote, and a push that starts after an erase sees it.
create function public.health_erase_conflict(p_table text, p_health_epoch integer, p_for_write boolean default false)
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
revoke all on function public.health_erase_conflict(text, integer, boolean) from public, anon;
grant execute on function public.health_erase_conflict(text, integer, boolean) to authenticated;

-- "Delete my health information" (decision 51, F15 5.1 and 5.3). Hard delete, not tombstones: other phones learn
-- through the epoch, and a tombstone would keep the row's values for 30 days. Works with the health consent on or off.
create function public.erase_my_health_data()
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_epoch integer;
  v_entry record;
begin
  if v_user is null then
    raise exception 'erase_my_health_data needs a signed-in user' using errcode = '42501';
  end if;

  -- First, so a running push finishes before the deletes and a later push sees the new epoch.
  insert into private.health_epochs as e (user_id, epoch, erased_at)
  values (v_user, 1, now())
  on conflict (user_id) do update set epoch = e.epoch + 1, erased_at = now()
  returning e.epoch into v_epoch;

  for v_entry in
    select r.table_name, r.user_column
    from private.user_data_tables r
    where r.table_schema = 'public' and r.erase_with_health
    order by r.table_name
  loop
    execute format('delete from public.%I where %I = $1', v_entry.table_name, v_entry.user_column)
    using v_user;
  end loop;

  -- Wheelchair use goes back to unanswered (null), never "No", so Activity asks again before it scores steps.
  update public.profile set wheelchair = null
  where user_id = v_user and wheelchair is not null and not deleted;

  return v_epoch;
end;
$$;
revoke all on function public.erase_my_health_data() from public, anon;
grant execute on function public.erase_my_health_data() to authenticated;

-- The caller's epoch (0 before any erase) and erase time (null before any erase). Every phone reads it before its
-- first Health read after sign-in and imports nothing earlier than erased_at (decision 53, Dr. Fatima R3/R4).
create function public.health_erase_status()
returns table (epoch integer, erased_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(e.epoch, 0), e.erased_at
  from (select (select auth.uid()) as user_id) as me
  left join private.health_epochs e on e.user_id = me.user_id
  where me.user_id is not null;
$$;
revoke all on function public.health_erase_status() from public, anon;
grant execute on function public.health_erase_status() to authenticated;

-- The Health import floor alone (Hirao's name, F15 plan 2.1): erased_at, or null when the user never erased.
create function public.health_import_since()
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  select e.erased_at from private.health_epochs e where e.user_id = (select auth.uid());
$$;
revoke all on function public.health_import_since() from public, anon;
grant execute on function public.health_import_since() to authenticated;

-- sync_push and sync_pull with the health epoch --------------------------------------------------------------------------

drop function public.sync_push(text, jsonb);
drop function public.sync_pull(text, text, integer);

-- As in 20261208100000_health_consent_versions, plus the epoch gate before the consent gate.
create function public.sync_push(p_table text, p_records jsonb, p_health_epoch integer default null)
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

-- As in 20261208100000_health_consent_versions, plus the epoch gate before the consent gate.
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

-- Account deletion -----------------------------------------------------------------------------------------------------

create table private.account_deletions (
  -- No foreign key: the row outlives the auth user, as the record that the deletion ran.
  user_id uuid primary key,
  requested_at timestamptz not null default now(),
  data_deleted_at timestamptz,
  revenuecat_deleted_at timestamptz,
  -- True when the phone sent a Sign in with Apple code (Apple requires the token to be revoked).
  apple_required boolean not null default false,
  apple_revoked_at timestamptz,
  auth_deleted_at timestamptz,
  attempts integer not null default 0 check (attempts >= 0),
  -- A short code such as 'revenuecat_http_500', never a message (messages can quote values).
  last_error_code text check (last_error_code ~ '^[a-z0-9_]{1,48}$'),
  updated_at timestamptz not null default now(),
  check (auth_deleted_at is null or data_deleted_at is not null)
);
comment on table private.account_deletions is
  'Account deletion steps per user (F15 6): ids and times only. Purged 30 days after the auth user is deleted.';
create trigger set_updated_at before insert or update on private.account_deletions
  for each row execute function private.set_updated_at();
alter table private.account_deletions enable row level security;
revoke all on private.account_deletions from public, anon, authenticated;
grant select, insert, update, delete on private.account_deletions to service_role;

-- Records the request (or a repeat of it) and deletes every registered row of the user once, in one transaction, so
-- "data deleted" is never recorded without the data being gone. Returns the row as JSON.
create function public.account_deletion_start(p_user_id uuid, p_apple_required boolean default false)
returns jsonb
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  v_row private.account_deletions;
begin
  if p_user_id is null then
    raise exception 'user id is required' using errcode = '22023';
  end if;

  insert into private.account_deletions as d (user_id, apple_required, attempts)
  values (p_user_id, coalesce(p_apple_required, false), 1)
  on conflict (user_id) do update
    set attempts = d.attempts + 1,
        apple_required = d.apple_required or excluded.apple_required
  returning * into v_row;

  if v_row.data_deleted_at is null then
    perform public.delete_user_data(p_user_id);
    update private.account_deletions set data_deleted_at = now()
    where user_id = p_user_id
    returning * into v_row;
  end if;

  return to_jsonb(v_row);
end;
$$;

-- Marks one step done (p_error_code null) or failed (the code is kept for the retry job). Done steps stay done.
create function public.account_deletion_step(p_user_id uuid, p_step text, p_error_code text default null)
returns jsonb
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  v_row private.account_deletions;
begin
  if p_step is null or p_step not in ('revenuecat', 'apple', 'auth') then
    raise exception 'unknown account deletion step' using errcode = '22023';
  end if;
  select * into v_row from private.account_deletions d where d.user_id = p_user_id for update;
  if not found then
    raise exception 'no account deletion for this user' using errcode = '22023';
  end if;
  if v_row.data_deleted_at is null then
    raise exception 'user data must be deleted first' using errcode = '22023';
  end if;

  if p_error_code is not null then
    update private.account_deletions d set last_error_code = p_error_code
    where d.user_id = p_user_id
    returning * into v_row;
  else
    update private.account_deletions d
    set revenuecat_deleted_at = case when p_step = 'revenuecat' then coalesce(d.revenuecat_deleted_at, now()) else d.revenuecat_deleted_at end,
        apple_revoked_at = case when p_step = 'apple' then coalesce(d.apple_revoked_at, now()) else d.apple_revoked_at end,
        auth_deleted_at = case when p_step = 'auth' then coalesce(d.auth_deleted_at, now()) else d.auth_deleted_at end,
        last_error_code = null
    where d.user_id = p_user_id
    returning * into v_row;
  end if;

  return to_jsonb(v_row);
end;
$$;

-- Unfinished deletions for the hourly retry, oldest first. Apple is not retried here: its authorization code is
-- single-use and short-lived, and no Apple token is stored, so a failed revoke is left for a person (last_error_code).
create function public.account_deletions_due(p_limit integer default 50)
returns table (user_id uuid, data_deleted boolean, revenuecat_deleted boolean, auth_deleted boolean, attempts integer)
language sql
stable
security invoker
set search_path = ''
as $$
  select d.user_id, d.data_deleted_at is not null, d.revenuecat_deleted_at is not null,
         d.auth_deleted_at is not null, d.attempts
  from private.account_deletions d
  where d.data_deleted_at is null or d.revenuecat_deleted_at is null or d.auth_deleted_at is null
  order by d.requested_at
  limit greatest(1, least(coalesce(p_limit, 50), 500));
$$;

do $$
declare
  v_function text;
begin
  foreach v_function in array array[
    'public.account_deletion_start(uuid, boolean)',
    'public.account_deletion_step(uuid, text, text)',
    'public.account_deletions_due(integer)'
  ] loop
    execute format('revoke all on function %s from public, anon, authenticated', v_function);
    execute format('grant execute on function %s to service_role', v_function);
  end loop;
end;
$$;

-- Rows are kept 30 days after the auth user is deleted, then removed.
create function private.purge_account_deletions()
returns integer
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_count integer;
begin
  delete from private.account_deletions d where d.auth_deleted_at < now() - interval '30 days';
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;
revoke all on function private.purge_account_deletions() from public, anon, authenticated;
grant execute on function private.purge_account_deletions() to service_role;

do $$
begin
  if exists (select 1 from pg_catalog.pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('purge-account-deletions', '45 3 * * *', 'select private.purge_account_deletions()');
  else
    raise notice 'pg_cron is not available: schedule "select private.purge_account_deletions();" daily by other means';
  end if;
end;
$$;
