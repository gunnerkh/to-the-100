-- Fair-use cap on AI reads for Plus and family plan members (founder decision 36; details from
-- Kataoka, 1 Dec 2026, pending the founder's check, so the numbers live in a config row):
--   * Plus (including the store's free month) and family plan members: 30 AI reads per local
--     day. Reaching it gives its own reason, 'fair_use', so the phone shows the kind fair-use
--     sheet (no upsell), not the Free limit sheet.
--   * Counted like the Free limit: a read that returned a result counts; errors, time-outs,
--     invalid responses, "no food found", dropped connections and Cancel before the result are
--     refunded; lab reports never count.
--   * Per local day (the phone's IANA time zone), with a ceiling of 2 days' worth in any
--     24 hours so switching time zones cannot open extra days; someone who stays in one time
--     zone never reaches the ceiling. Same design as the Free ceiling (3 a day, 6 in 24 hours),
--     which was already in 20261130100100 and moves into the same config row here.
-- No new user data: the cap is computed from private.ai_log_attempts, which is already in
-- export and deletion. The config row is not user data and is not in the registry.
-- Rollback: supabase/rollbacks/20261201100000_ai_fair_use_cap.down.sql

-- 1. Limits as config. One row; change it with an UPDATE (service role), no code change.
create table private.ai_log_limits (
  id boolean primary key default true check (id),
  free_daily integer not null check (free_daily >= 0),
  free_rolling_24h integer not null check (free_rolling_24h >= 0),
  paid_daily integer not null check (paid_daily >= 0),
  paid_rolling_24h integer not null check (paid_rolling_24h >= 0),
  updated_at timestamptz not null default now()
);
comment on table private.ai_log_limits is
  'AI read limits (one row). free_* = Free plan; paid_* = Plus and family fair-use cap (founder decision 36).';
create trigger set_updated_at before insert or update on private.ai_log_limits
  for each row execute function private.set_updated_at();
alter table private.ai_log_limits enable row level security;
revoke all on private.ai_log_limits from public, anon, authenticated;
grant select, update on private.ai_log_limits to service_role;

insert into private.ai_log_limits (free_daily, free_rolling_24h, paid_daily, paid_rolling_24h)
values (3, 6, 30, 60);

-- 2. Paid-plan usage: every meal or voice read that holds a slot (succeeded, or still in flight
-- for under 2 minutes), whatever the plan was when it was made. So a user who used 3 reads on
-- Free and upgrades has 27 left that day. Lab reports never count.
create function private.ai_paid_usage(p_user_id uuid, p_day date, out used_today integer, out used_24h integer)
language sql
stable
set search_path = ''
as $$
  select
    (count(*) filter (where a.local_day = p_day))::integer,
    (count(*) filter (where a.created_at > now() - interval '24 hours'))::integer
  from private.ai_log_attempts a
  where a.user_id = p_user_id
    and a.kind <> 'lab_report'
    and (a.status = 'succeeded' or (a.status = 'reserved' and a.created_at > now() - interval '2 minutes'))
    and (a.local_day = p_day or a.created_at > now() - interval '24 hours');
$$;
revoke all on function private.ai_paid_usage(uuid, date) from public;
grant execute on function private.ai_paid_usage(uuid, date) to service_role;

-- 3. Reserve: Free keeps its rule (reason 'daily_limit'); Plus and family get the fair-use cap
-- (reason 'fair_use'). Same return shape, same per-user lock.
create or replace function public.ai_log_reserve(p_user_id uuid, p_kind text, p_time_zone text)
returns jsonb
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  v_limits private.ai_log_limits;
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

  select * into strict v_limits from private.ai_log_limits;
  v_plan := private.effective_plan(p_user_id);
  v_counts := v_plan = 'free' and p_kind <> 'lab_report';

  if v_counts then
    select * into v_usage from private.ai_free_usage(p_user_id, v_day);
    if v_usage.used_today >= v_limits.free_daily or v_usage.used_24h >= v_limits.free_rolling_24h then
      return jsonb_build_object('allowed', false, 'attempt_id', null, 'plan', v_plan,
        'counts', true, 'local_day', v_day, 'reason', 'daily_limit');
    end if;
  elsif p_kind <> 'lab_report' then
    select * into v_usage from private.ai_paid_usage(p_user_id, v_day);
    if v_usage.used_today >= v_limits.paid_daily or v_usage.used_24h >= v_limits.paid_rolling_24h then
      return jsonb_build_object('allowed', false, 'attempt_id', null, 'plan', v_plan,
        'counts', false, 'local_day', v_day, 'reason', 'fair_use');
    end if;
  end if;

  insert into private.ai_log_attempts (user_id, local_day, kind, plan, counts)
  values (p_user_id, v_day, p_kind, v_plan, v_counts)
  returning id into v_id;

  return jsonb_build_object('allowed', true, 'attempt_id', v_id, 'plan', v_plan,
    'counts', v_counts, 'local_day', v_day, 'reason', null);
end;
$$;

-- 4. Quota: now also for paid plans, so the phone can show the fair-use sheet before the camera
-- opens. Returns {"plan", "local_day", "daily_limit", "remaining", "limit_kind"} with
-- limit_kind 'free_daily' (Free) or 'fair_use' (Plus, family). The app never shows a running
-- counter; it only uses remaining = 0. Lab reports are always allowed and are not reflected here.
create or replace function public.ai_log_quota(p_user_id uuid, p_time_zone text)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_limits private.ai_log_limits;
  v_day date;
  v_plan text;
  v_usage record;
begin
  if p_user_id is null then
    raise exception 'user id is required' using errcode = '22023';
  end if;
  v_day := private.ai_local_day(p_time_zone, now());
  select * into strict v_limits from private.ai_log_limits;
  v_plan := private.effective_plan(p_user_id);
  if v_plan = 'free' then
    select * into v_usage from private.ai_free_usage(p_user_id, v_day);
    return jsonb_build_object('plan', v_plan, 'local_day', v_day, 'daily_limit', v_limits.free_daily,
      'remaining', greatest(0, least(v_limits.free_daily - v_usage.used_today,
                                     v_limits.free_rolling_24h - v_usage.used_24h)),
      'limit_kind', 'free_daily');
  end if;
  select * into v_usage from private.ai_paid_usage(p_user_id, v_day);
  return jsonb_build_object('plan', v_plan, 'local_day', v_day, 'daily_limit', v_limits.paid_daily,
    'remaining', greatest(0, least(v_limits.paid_daily - v_usage.used_today,
                                   v_limits.paid_rolling_24h - v_usage.used_24h)),
    'limit_kind', 'fair_use');
end;
$$;

-- create or replace keeps the grants from 20261130100100; state them again so this file alone
-- shows who may call what.
do $$
declare
  v_function text;
begin
  foreach v_function in array array[
    'public.ai_log_reserve(uuid, text, text)',
    'public.ai_log_quota(uuid, text)'
  ] loop
    execute format('revoke all on function %s from public, anon, authenticated', v_function);
    execute format('grant execute on function %s to service_role', v_function);
  end loop;
end;
$$;
