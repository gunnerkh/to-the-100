-- Rollback of 20261201100000_ai_fair_use_cap.sql. Plus and family plan members go back to no
-- limit; Free keeps 3 a day and 6 in 24 hours (now as constants again). No user data is lost:
-- private.ai_log_attempts is untouched. Only the limits config row is dropped; note its values
-- first if they were changed.

drop function if exists private.ai_paid_usage(uuid, date);

-- The definitions from 20261130100100_ai_log_quota.sql.
create or replace function public.ai_log_reserve(p_user_id uuid, p_kind text, p_time_zone text)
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

create or replace function public.ai_log_quota(p_user_id uuid, p_time_zone text)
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

drop table if exists private.ai_log_limits;

delete from supabase_migrations.schema_migrations where version = '20261201100000';
