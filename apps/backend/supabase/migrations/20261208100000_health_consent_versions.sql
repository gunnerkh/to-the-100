-- Health-consent versions and floors per market (Dr. Fatima's ruling of 1 Dec 2026, C1-C7,
-- docs/compliance/version-scheme-and-lawyer-pack-2026-12-01.md; build design in architecture 13.4, Hirao;
-- founder approval 1 Dec 2026). Markets and the user_settings scope: Dr. Fatima's answers of 1 Dec 2026.
--
-- Health-data consent versions are `{major}.{minor}-{market}` ("1.0-eu"). A major is a forcing version. The
-- server keeps a floor per market and counts a health grant only when it meets it:
--   C1  Old dated versions ("2026-11-29-eu", "2026-11-29-default") are major 0; "default" is now `ww`.
--   C2  Fail closed: the version must parse, its market must be one of public.consent_markets() and have a
--       floor row, its major must reach the floor, and it must be the user's current market.
--   C3  The current market is a stored setting, `public.user_settings.consent_market`, never location. No
--       settings row means no consent. The row syncs without the health consent and carries nothing else
--       (pgTAP column allow-list in 13_health_consent_versions).
--   C4  `consents.language`, the language of the text shown; required on every health row of major 1 or more.
--   C5  The phone applies the floor too; it fetches public.health_consent_floors().
--   C6  Floors change only through private.set_consent_floor (service role or a reviewed migration), which
--       appends to the append-only private.consent_floor_changes. Lowering needs an approver (Dr. Fatima).
--       Every floor is seeded at 1; supabase/seed.sql (local only) lowers them to 0 for the major-0 test texts.
--       Which texts are in released builds is a runbook step (architecture 13.4), not checked here.
--   C7  No new state: a forced user's AI grant stays, but counts only once the health grant counts again.
--
-- Gates: sync_push and sync_pull refuse every table except consents, user_settings and events with
-- `consent_required` (SQLSTATE PT403, HTTP 403); the decision 44 insert policy on consents; ai-extract
-- (rpc health_consent_ok); buddy_shared_status (an owner whose health grant does not count shares nothing, H15).
--
-- New user table: user_settings (secure_user_table: owner-only RLS, export and deletion). The floor tables are
-- server configuration, not user data: no export or deletion entry.
-- Rollback: supabase/rollbacks/20261208100000_health_consent_versions.down.sql

-- Markets and version parsing (C1, C2) ---------------------------------------------------------------------------

-- The one list of health-consent markets. The app keeps the same list (architecture 13.4, phone item 7).
create function public.consent_markets()
returns text[]
language sql
immutable
security invoker
set search_path = ''
as $$
  select array['eu', 'uk', 'us', 'jp', 'az', 'ww']::text[];
$$;

-- "1.0-eu" -> 'eu'; "2026-11-29-eu" -> 'eu'; "2026-11-29-default" -> 'ww'; anything else, or a market not in
-- the list ("1.0-EU", "1.0", "1.0-xx", "x", null) -> null.
create function public.consent_market(p_version text)
returns text
language sql
immutable
security invoker
set search_path = ''
as $$
  select m
  from (
    select case
      when p_version ~ '^[0-9]{1,4}\.[0-9]{1,4}-[a-z]{2}$' then right(p_version, 2)
      when p_version ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}-default$' then 'ww'
      when p_version ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}-[a-z]{2}$' then right(p_version, 2)
    end as m
  ) as x
  where m = any (public.consent_markets());
$$;

-- "1.0-eu" -> 1; "12.3-jp" -> 12; dated -> 0; null whenever consent_market is null.
create function public.consent_major(p_version text)
returns integer
language sql
immutable
security invoker
set search_path = ''
as $$
  select case
    when public.consent_market(p_version) is null then null
    when p_version ~ '^[0-9]{1,4}\.' then split_part(p_version, '.', 1)::integer
    else 0
  end;
$$;

do $$
declare
  v_function text;
begin
  foreach v_function in array array[
    'public.consent_markets()', 'public.consent_market(text)', 'public.consent_major(text)'
  ] loop
    execute format('revoke all on function %s from public, anon', v_function);
    execute format('grant execute on function %s to authenticated, service_role', v_function);
  end loop;
end;
$$;

-- C4: the language shown ------------------------------------------------------------------------------------------

alter table public.consents
  add column language text check (language in ('en', 'az', 'ja'));
comment on column public.consents.language is
  'Language of the text shown (C4). Health versions end in the market, so for health this is the only record of it.';
alter table public.consents add constraint consents_health_language_check
  check (
    purpose <> 'health_processing'
    or language is not null
    or coalesce(public.consent_major(consent_version), 0) = 0
  );

-- C3: the market setting -------------------------------------------------------------------------------------------

-- Only the market and the sync columns (Dr. Fatima, 1 Dec 2026): this table syncs without the health consent,
-- so nothing health-related may ever be added to it (pgTAP column allow-list).
create table public.user_settings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  consent_market text not null check (consent_market = any (public.consent_markets())),
  updated_at timestamptz not null default now(),
  deleted boolean not null default false,
  device_id text check (char_length(device_id) <= 64)
);
comment on table public.user_settings is
  'The consent market the user chose (C3). Syncs without the health consent; market and sync columns only.';
select private.secure_user_table('user_settings');
create unique index user_settings_user_live_key on public.user_settings (user_id) where not deleted;
create trigger tombstone_wins before update on public.user_settings
  for each row execute function private.keep_tombstone();

-- Sync mode and natural key, as in 20261129100100 and 20261202100200 plus user_settings.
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
    when 'user_settings' then 'edit'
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
    when 'user_settings' then '{}'::text[]
  end;
$$;

-- C2 and C6: floors and their append-only history ------------------------------------------------------------------

create table private.consent_floors (
  purpose text not null check (purpose = 'health_processing'),
  market text not null check (market = any (public.consent_markets())),
  required_major integer not null check (required_major >= 0),
  updated_at timestamptz not null default now(),
  primary key (purpose, market)
);
comment on table private.consent_floors is
  'Lowest health-consent major that counts, per market (C2). Changed only by private.set_consent_floor (C6).';

create table private.consent_floor_changes (
  id bigint generated always as identity primary key,
  purpose text not null,
  market text not null,
  -- Null for the first floor of a market.
  old_required_major integer,
  new_required_major integer not null,
  -- The text version that justifies the change, for example "2.0-eu".
  text_version text not null,
  reason text not null check (char_length(reason) >= 10),
  -- The person, by name.
  changed_by text not null check (char_length(btrim(changed_by)) >= 2),
  -- Required when lowering (C6: Dr. Fatima's sign-off, name recorded).
  approved_by text,
  db_role text not null default session_user,
  changed_at timestamptz not null default now()
);
comment on table private.consent_floor_changes is
  'Append-only audit trail of health-consent floor changes (C6): who, when, old and new value, reason, text version.';

do $$
declare
  v_table text;
begin
  foreach v_table in array array['consent_floors', 'consent_floor_changes'] loop
    -- Row-level security on with no policies; only service_role (and the owner) read them, nobody writes
    -- them except set_consent_floor.
    execute format('alter table private.%I enable row level security', v_table);
    execute format('revoke all on private.%I from public, anon, authenticated, service_role', v_table);
    execute format('grant select on private.%I to service_role', v_table);
  end loop;
end;
$$;

-- Refuses every write unless set_consent_floor is running in this transaction, so even the service role or the
-- table owner can't change a floor or the history silently, and a floor row can never be deleted.
create function private.guard_consent_floor_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op in ('INSERT', 'UPDATE') and current_setting('tothe100.consent_floor_change', true) = 'on'
     and not (tg_table_name = 'consent_floor_changes' and tg_op = 'UPDATE') then
    return new;
  end if;
  raise exception 'private.% changes only through private.set_consent_floor; the history is append-only (C6)',
    tg_table_name using errcode = '42501';
end;
$$;
revoke all on function private.guard_consent_floor_write() from public;

create trigger guard_write before insert or update or delete on private.consent_floors
  for each row execute function private.guard_consent_floor_write();
create trigger guard_truncate before truncate on private.consent_floors
  for each statement execute function private.guard_consent_floor_write();
create trigger guard_write before insert or update or delete on private.consent_floor_changes
  for each row execute function private.guard_consent_floor_write();
create trigger guard_truncate before truncate on private.consent_floor_changes
  for each statement execute function private.guard_consent_floor_write();

-- The only way to change a floor (C6). Refuses a market not in the list, a text version that is not the new floor's
-- major in that market, a no-op, and lowering without an approver. Which texts are in released builds is a runbook
-- step (architecture 13.4): the reason names the app release.
create function private.set_consent_floor(
  p_purpose text,
  p_market text,
  p_required_major integer,
  p_text_version text,
  p_reason text,
  p_changed_by text,
  p_approved_by text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old integer;
begin
  if p_purpose is distinct from 'health_processing' then
    raise exception 'consent floor: only health_processing has floors' using errcode = '22023';
  end if;
  if p_market is null or not (p_market = any (public.consent_markets())) then
    raise exception 'consent floor: unknown market %', p_market using errcode = '22023';
  end if;
  if p_required_major is null or p_required_major < 0 then
    raise exception 'consent floor: the floor must be 0 or more' using errcode = '22023';
  end if;
  if public.consent_major(p_text_version) is distinct from p_required_major
     or public.consent_market(p_text_version) is distinct from p_market then
    raise exception 'consent floor: text_version must be %.x-%', p_required_major, p_market using errcode = '22023';
  end if;

  select f.required_major into v_old
  from private.consent_floors f
  where f.purpose = p_purpose and f.market = p_market
  for update;

  if p_required_major = v_old then
    raise exception 'consent floor: % is already at %', p_market, v_old using errcode = '22023';
  end if;
  if p_required_major < v_old and nullif(btrim(p_approved_by), '') is null then
    raise exception 'consent floor: lowering fixes a mistake only and needs approved_by (Dr. Fatima)'
      using errcode = '22023';
  end if;

  perform set_config('tothe100.consent_floor_change', 'on', true);
  insert into private.consent_floors (purpose, market, required_major)
  values (p_purpose, p_market, p_required_major)
  on conflict (purpose, market) do update set required_major = excluded.required_major, updated_at = now();
  insert into private.consent_floor_changes
    (purpose, market, old_required_major, new_required_major, text_version, reason, changed_by, approved_by)
  values
    (p_purpose, p_market, v_old, p_required_major, p_text_version, p_reason, p_changed_by, nullif(btrim(p_approved_by), ''));
  perform set_config('tothe100.consent_floor_change', 'off', true);
end;
$$;
revoke all on function private.set_consent_floor(text, text, integer, text, text, text, text) from public, anon, authenticated;
grant execute on function private.set_consent_floor(text, text, integer, text, text, text, text) to service_role;

-- Every market starts at 1 (C1: no major-0 grant counts on a hosted project). supabase/seed.sql lowers them to 0
-- locally only.
select private.set_consent_floor('health_processing', m, 1, '1.0-' || m,
  'First floor: the first real health texts are 1.0 (C1). Dated and 0.x test grants never count.',
  'migration 20261208100000')
from unnest(public.consent_markets()) as m;

-- The check (C2, C3) -------------------------------------------------------------------------------------------------

-- Whether a user's health-data grant counts: the latest health_processing decision (order as has_consent) is a
-- grant, its version parses, its market has a floor and its major reaches it, and the user's live
-- user_settings.consent_market is that market. Reads other users' rows: only for security-definer callers.
create function private.health_consent_ok_for(p_user uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce(
    (
      select l.granted
        and f.required_major is not null
        and public.consent_major(l.consent_version) >= f.required_major
        and s.consent_market = public.consent_market(l.consent_version)
      from (
        select c.granted, c.consent_version
        from public.consents c
        where c.user_id = p_user
          and c.purpose = 'health_processing'
          and c.item is null
          and not c.deleted
        order by c.decided_at desc, c.updated_at desc
        limit 1
      ) as l
      left join private.consent_floors f
        on f.purpose = 'health_processing' and f.market = public.consent_market(l.consent_version)
      left join public.user_settings s
        on s.user_id = p_user and not s.deleted
    ),
    false
  );
$$;
revoke all on function private.health_consent_ok_for(uuid) from public;

-- The caller's own answer. Used by sync_push, sync_pull, the consents insert policy and ai-extract (user token).
create function public.health_consent_ok()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid()) is not null and private.health_consent_ok_for((select auth.uid()));
$$;
revoke all on function public.health_consent_ok() from public, anon;
grant execute on function public.health_consent_ok() to authenticated;

-- The floors, for the phone (C5: it applies the higher of its built-in floor and the last one fetched).
create function public.health_consent_floors()
returns table (market text, required_major integer)
language sql
stable
security definer
set search_path = ''
as $$
  select f.market, f.required_major
  from private.consent_floors f
  where f.purpose = 'health_processing'
  order by f.market;
$$;
revoke all on function public.health_consent_floors() from public, anon;
grant execute on function public.health_consent_floors() to authenticated;

-- Tables a phone may sync without a health grant that counts: consent decisions (so withdrawals and new grants
-- arrive), the market setting (C3; it carries nothing else) and product events (their own consent).
create function public.sync_table_needs_health_consent(p_table text)
returns boolean
language sql
immutable
security invoker
set search_path = ''
as $$
  select p_table not in ('consents', 'user_settings', 'events');
$$;
revoke all on function public.sync_table_needs_health_consent(text) from public, anon;
grant execute on function public.sync_table_needs_health_consent(text) to authenticated;

-- Decision 44 with C2: an ai_logging grant needs a health grant that counts.
drop policy owner_insert_health_first on public.consents;
create policy owner_insert_health_first on public.consents for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (purpose <> 'ai_logging' or not granted or public.health_consent_ok())
  );
comment on policy owner_insert_health_first on public.consents is
  'Decision 44 and C2: an ai_logging grant needs the caller''s health_processing grant to count (floor, market).';


-- sync_push and sync_pull: as in 20261202100200_sync_rekey and 20261202100300_sync_cursor_expiry, plus the
-- gate (C2): a table that needs the health consent is refused as a whole with `consent_required` (PT403) while
-- the caller's health grant does not count. consents, user_settings and events go through.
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

-- buddy_shared_status: as in 20261206100000_weekly_review_sync, plus H15 and C2: an owner whose health grant does
-- not count (withdrawn, below the floor, another market or no market setting) shares nothing.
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
      and private.health_consent_ok_for(b.user_id)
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
