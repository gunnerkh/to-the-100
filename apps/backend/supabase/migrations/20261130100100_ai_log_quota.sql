-- Free daily limit on AI logs (PRD F4, paywall 1 and 11, snap-confirm 6; Kataoka's rule of
-- 30 Nov 2026):
--   * Free: 3 AI logs a day, on the user's local day (time-zone name sent by the phone).
--   * A read that returned a result counts, even if the user then discards it.
--   * A read that failed (vendor error, time-out, invalid response, no food found) is refunded.
--   * Lab reports never count, on any plan.
--   * Plus and family plan members: no limit.
-- The ai-extract edge function (service role) reserves a slot before the vendor call and
-- marks it succeeded or failed afterwards. Users have no access to these tables or functions:
-- the phone learns its state from the quota edge function, so a modified app cannot refund
-- itself or change its plan.
--
-- Server-only tables live in `private` (not exposed through the Data API, not synced). The
-- table registry gets a schema column so export and deletion include them.
-- Rollback: supabase/rollbacks/20261130100100_ai_log_quota.down.sql

-- 1. Registry: tables may be in public (synced) or private (server-only).
alter table private.user_data_tables
  add column table_schema text not null default 'public'
    check (table_schema in ('public', 'private'));
alter table private.user_data_tables drop constraint user_data_tables_pkey;
alter table private.user_data_tables add primary key (table_schema, table_name, user_column);
-- Export output is keyed by table name, so names stay unique across both schemas
-- (user_data_tables_one_export_per_table already enforces this for exported tables).

create or replace function public.export_user_data(p_user_id uuid)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_entry record;
  v_rows jsonb;
  v_tables jsonb := '{}'::jsonb;
begin
  for v_entry in
    select r.table_schema, r.table_name, r.user_column
    from private.user_data_tables r
    where r.include_in_export
    order by r.table_name
  loop
    execute format(
      'select coalesce(jsonb_agg(to_jsonb(t) order by t.updated_at, t.id), ''[]''::jsonb)
         from %I.%I t where t.%I = $1',
      v_entry.table_schema, v_entry.table_name, v_entry.user_column)
    into v_rows
    using p_user_id;
    v_tables := v_tables || jsonb_build_object(v_entry.table_name, v_rows);
  end loop;

  return jsonb_build_object('user_id', p_user_id, 'exported_at', now(), 'tables', v_tables);
end;
$$;

create or replace function public.delete_user_data(p_user_id uuid)
returns table (table_name text, user_column text, rows_deleted bigint)
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  v_entry record;
  v_count bigint;
begin
  for v_entry in
    select r.table_schema, r.table_name, r.user_column
    from private.user_data_tables r
    order by r.table_schema, r.table_name, r.user_column
  loop
    execute format('delete from %I.%I where %I = $1',
      v_entry.table_schema, v_entry.table_name, v_entry.user_column)
    using p_user_id;
    get diagnostics v_count = row_count;
    table_name := v_entry.table_name;
    user_column := v_entry.user_column;
    rows_deleted := v_count;
    return next;
  end loop;
end;
$$;

-- 2. Entitlements. One row per user who has ever had a paid plan; no row means Free.
-- Written only by the server: the revenuecat-webhook (Plus, including the store's free month)
-- and the family group functions (members of an active family plan) through set_entitlement.
-- valid_until is the store's expiry; a missed expiry webhook cannot leave a user on Plus forever.
create table private.entitlements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  plan text not null check (plan in ('free', 'plus', 'family')),
  valid_until timestamptz,
  updated_at timestamptz not null default now()
);
comment on table private.entitlements is
  'Server-set plan per user. No row = free. Set only through set_entitlement (service role).';

-- 3. AI read attempts. One row per vendor call the server allowed. No content is stored: no
-- photo, transcript, OCR text or result, only what the limit and cost reports need.
create table private.ai_log_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  -- The user's local date when the read started (from the phone's time-zone name).
  local_day date not null,
  kind text not null check (kind in ('meal_photo', 'voice', 'lab_report')),
  -- The plan when the read started.
  plan text not null check (plan in ('free', 'plus', 'family')),
  -- Whether the attempt uses one of the free daily slots: free plan and not a lab report.
  counts boolean not null,
  status text not null default 'reserved' check (status in ('reserved', 'succeeded', 'failed')),
  failure_reason text check (failure_reason in (
    'vendor_error', 'timeout', 'invalid_response', 'not_food', 'connection_lost', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((status = 'failed') = (failure_reason is not null))
);
comment on table private.ai_log_attempts is
  'AI vendor calls per user and local day, for the free daily limit. No content.';
create index ai_log_attempts_user_day_idx on private.ai_log_attempts (user_id, local_day);
create index ai_log_attempts_user_created_idx on private.ai_log_attempts (user_id, created_at);

do $$
declare
  v_table text;
begin
  foreach v_table in array array['entitlements', 'ai_log_attempts'] loop
    execute format(
      'create trigger set_updated_at before insert or update on private.%I
         for each row execute function private.set_updated_at()', v_table);
    -- Row-level security on with no policies: only roles that bypass it (service_role) can
    -- read or write, and only through the functions below.
    execute format('alter table private.%I enable row level security', v_table);
    execute format('revoke all on private.%I from public, anon, authenticated', v_table);
    execute format('grant select, insert, update, delete on private.%I to service_role', v_table);
  end loop;
end;
$$;

insert into private.user_data_tables (table_schema, table_name, user_column, include_in_export) values
  ('private', 'entitlements', 'user_id', true),
  ('private', 'ai_log_attempts', 'user_id', true);

-- 4. Helpers.

-- The local date of an instant in an IANA time zone ("Europe/Berlin", "Asia/Baku",
-- "Asia/Tokyo"). Only names from the time-zone database are accepted: abbreviations and POSIX
-- offsets such as "UTC+20" are refused, so a client cannot invent an offset.
create function private.ai_local_day(p_time_zone text, p_at timestamptz)
returns date
language plpgsql
stable
set search_path = ''
as $$
begin
  if p_time_zone is null
     or not exists (select 1 from pg_catalog.pg_timezone_names z where z.name = p_time_zone) then
    raise exception 'unknown time zone' using errcode = '22023';
  end if;
  return (p_at at time zone p_time_zone)::date;
end;
$$;

-- The plan that applies now. No row, or an expired one, means free.
create function private.effective_plan(p_user_id uuid)
returns text
language sql
stable
set search_path = ''
as $$
  select coalesce(
    (select e.plan from private.entitlements e
     where e.user_id = p_user_id and (e.valid_until is null or e.valid_until > now())),
    'free');
$$;

-- Free-plan usage for one user: slots used on the local day, and slots used in the last
-- 24 hours whatever the day. An attempt holds a slot when it succeeded, or while it is still
-- in flight (reserved less than 2 minutes ago; the edge function gives up after 15 seconds, so
-- an older reservation means the function died and the phone got no result).
-- The 24-hour ceiling (2 days' worth) stops a client from switching time zones to reach more
-- local days at once; someone who stays in one time zone never reaches it.
create function private.ai_free_usage(p_user_id uuid, p_day date, out used_today integer, out used_24h integer)
language sql
stable
set search_path = ''
as $$
  select
    (count(*) filter (where a.local_day = p_day))::integer,
    (count(*) filter (where a.created_at > now() - interval '24 hours'))::integer
  from private.ai_log_attempts a
  where a.user_id = p_user_id
    and a.counts
    and (a.status = 'succeeded' or (a.status = 'reserved' and a.created_at > now() - interval '2 minutes'))
    and (a.local_day = p_day or a.created_at > now() - interval '24 hours');
$$;

do $$
begin
  revoke all on function private.ai_local_day(text, timestamptz) from public;
  revoke all on function private.effective_plan(uuid) from public;
  revoke all on function private.ai_free_usage(uuid, date) from public;
  grant execute on function private.ai_local_day(text, timestamptz) to service_role;
  grant execute on function private.effective_plan(uuid) to service_role;
  grant execute on function private.ai_free_usage(uuid, date) to service_role;
end;
$$;

-- 5. Functions for the edge functions (service role only).

-- Reserves a slot before an AI vendor call. Call it first; call the vendor only if allowed.
-- p_kind: 'meal_photo' | 'voice' | 'lab_report'. p_time_zone: the phone's IANA time-zone name.
-- Returns {"allowed", "attempt_id", "plan", "counts", "local_day", "reason"}:
--   allowed true   attempt_id is the new attempt; pass it to ai_log_finish
--   allowed false  reason 'daily_limit'; nothing is stored; the phone shows the limit sheet
-- Two calls for the same user run one after the other (transaction-level advisory lock on the
-- user), so two reads started together at 2 of 3 cannot both get the last slot.
create function public.ai_log_reserve(p_user_id uuid, p_kind text, p_time_zone text)
returns jsonb
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  v_daily_limit constant integer := 3;
  v_day date;
  v_plan text;
  v_counts boolean;
  v_usage record;
  v_id uuid;
begin
  if p_user_id is null then
    raise exception 'user id is required' using errcode = '22023';
  end if;
  if p_kind is null or p_kind not in ('meal_photo', 'voice', 'lab_report') then
    raise exception 'unknown AI log kind' using errcode = '22023';
  end if;
  v_day := private.ai_local_day(p_time_zone, now());

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('ai_log_quota:' || p_user_id::text, 0));

  v_plan := private.effective_plan(p_user_id);
  v_counts := v_plan = 'free' and p_kind <> 'lab_report';

  if v_counts then
    select * into v_usage from private.ai_free_usage(p_user_id, v_day);
    if v_usage.used_today >= v_daily_limit or v_usage.used_24h >= 2 * v_daily_limit then
      return jsonb_build_object('allowed', false, 'attempt_id', null, 'plan', v_plan,
        'counts', true, 'local_day', v_day, 'reason', 'daily_limit');
    end if;
  end if;

  insert into private.ai_log_attempts (user_id, local_day, kind, plan, counts)
  values (p_user_id, v_day, p_kind, v_plan, v_counts)
  returning id into v_id;

  return jsonb_build_object('allowed', true, 'attempt_id', v_id, 'plan', v_plan,
    'counts', v_counts, 'local_day', v_day, 'reason', null);
end;
$$;

-- Marks a reserved attempt as succeeded (the phone gets a result; it counts even if the user
-- discards it) or failed (refunded). Call it before returning the result to the phone.
-- p_failure_reason (only with p_succeeded = false): 'vendor_error', 'timeout',
-- 'invalid_response', 'not_food' or 'connection_lost'.
-- Finishing is final: a second call returns the stored attempt unchanged, so a success can
-- never be turned into a refund later. Returns {"attempt_id", "status", "counts"}.
create function public.ai_log_finish(
  p_user_id uuid,
  p_attempt_id uuid,
  p_succeeded boolean,
  p_failure_reason text default null
)
returns jsonb
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  v_row private.ai_log_attempts;
begin
  if p_succeeded is null or (p_succeeded and p_failure_reason is not null) then
    raise exception 'a succeeded attempt has no failure reason' using errcode = '22023';
  end if;
  if not p_succeeded and (p_failure_reason is null or p_failure_reason not in (
       'vendor_error', 'timeout', 'invalid_response', 'not_food', 'connection_lost', 'cancelled')) then
    raise exception 'a failed attempt needs a known failure reason' using errcode = '22023';
  end if;

  update private.ai_log_attempts a
  set status = case when p_succeeded then 'succeeded' else 'failed' end,
      failure_reason = case when p_succeeded then null else p_failure_reason end
  where a.id = p_attempt_id and a.user_id = p_user_id and a.status = 'reserved'
  returning * into v_row;

  if v_row.id is null then
    select * into v_row from private.ai_log_attempts a
    where a.id = p_attempt_id and a.user_id = p_user_id;
    if v_row.id is null then
      raise exception 'unknown AI log attempt' using errcode = 'P0002';
    end if;
  end if;

  return jsonb_build_object('attempt_id', v_row.id, 'status', v_row.status, 'counts', v_row.counts);
end;
$$;

-- The user's state for the quota edge function, so the phone can show the limit sheet before
-- the camera or microphone opens (snap-confirm 6). The app never shows a running counter.
-- Returns {"plan", "local_day", "daily_limit", "remaining"}; daily_limit and remaining are null
-- for unlimited plans. Lab reports are always allowed and are not reflected here.
create function public.ai_log_quota(p_user_id uuid, p_time_zone text)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_daily_limit constant integer := 3;
  v_day date;
  v_plan text;
  v_usage record;
begin
  if p_user_id is null then
    raise exception 'user id is required' using errcode = '22023';
  end if;
  v_day := private.ai_local_day(p_time_zone, now());
  v_plan := private.effective_plan(p_user_id);
  if v_plan <> 'free' then
    return jsonb_build_object('plan', v_plan, 'local_day', v_day, 'daily_limit', null, 'remaining', null);
  end if;
  select * into v_usage from private.ai_free_usage(p_user_id, v_day);
  return jsonb_build_object('plan', v_plan, 'local_day', v_day, 'daily_limit', v_daily_limit,
    'remaining', greatest(0, least(v_daily_limit - v_usage.used_today,
                                   2 * v_daily_limit - v_usage.used_24h)));
end;
$$;

-- Sets a user's plan (revenuecat-webhook, family group functions). 'free' keeps the row so
-- the history of the last change stays visible to support. Returns the stored row.
create function public.set_entitlement(p_user_id uuid, p_plan text, p_valid_until timestamptz default null)
returns jsonb
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  v_row private.entitlements;
begin
  if p_user_id is null or p_plan is null or p_plan not in ('free', 'plus', 'family') then
    raise exception 'user id and a plan of free, plus or family are required' using errcode = '22023';
  end if;
  insert into private.entitlements as e (user_id, plan, valid_until)
  values (p_user_id, p_plan, p_valid_until)
  on conflict (user_id) do update set plan = excluded.plan, valid_until = excluded.valid_until
  returning * into v_row;
  return to_jsonb(v_row);
end;
$$;

do $$
declare
  v_function text;
begin
  foreach v_function in array array[
    'public.ai_log_reserve(uuid, text, text)',
    'public.ai_log_finish(uuid, uuid, boolean, text)',
    'public.ai_log_quota(uuid, text)',
    'public.set_entitlement(uuid, text, timestamptz)'
  ] loop
    execute format('revoke all on function %s from public, anon, authenticated', v_function);
    execute format('grant execute on function %s to service_role', v_function);
  end loop;
end;
$$;
