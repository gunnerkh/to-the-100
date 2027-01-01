-- Rollback of 20261221100000_ai_hard_ceiling.sql: restores ai_log_reserve as in 20261201100000_ai_fair_use_cap and
-- drops the ceiling. No user data changes. REOPENS RF-16: lab reports and failed reads are again unlimited, so do not
-- run it while a real vendor key is in a hosted project.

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
revoke all on function public.ai_log_reserve(uuid, text, text) from public, anon, authenticated;
grant execute on function public.ai_log_reserve(uuid, text, text) to service_role;

drop function if exists private.ai_attempt_counts(uuid);

alter table private.ai_log_limits
  drop column if exists ceiling_hourly,
  drop column if exists ceiling_rolling_24h;

delete from supabase_migrations.schema_migrations where version = '20261221100000';
