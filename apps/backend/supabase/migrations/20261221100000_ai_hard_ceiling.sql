-- RF-16 (review sprint 5 Dec 2026, P1; team decision T-RS9): a hidden hard ceiling on AI vendor calls per user.
-- Before: lab reports never counted and failed reads were refunded, so one account could make unlimited paid vendor
-- calls (20261201100000:87, 95). Now, after the Free limit and the fair-use cap, ai_log_reserve also refuses when the
-- user already has 20 attempts in the last hour or 60 in the last 24 hours, counting every kind (meal photo, voice,
-- lab report) and every outcome (succeeded, failed, cancelled, in flight). Refusal reason 'hard_ceiling' (the
-- ai-extract function answers `try_later` and logs `ai_extract_ceiling`). A refused attempt stores nothing.
-- The numbers live in private.ai_log_limits (ceiling_hourly, ceiling_rolling_24h): change them with an UPDATE.
-- ai_log_quota is unchanged: the ceiling is hidden, and someone who stays within normal use never meets it.
-- No new user data: counted from private.ai_log_attempts (already in export and deletion, kept 35 days).
-- pgTAP: 27_ai_hard_ceiling. Rollback: supabase/rollbacks/20261221100000_ai_hard_ceiling.down.sql

alter table private.ai_log_limits
  add column ceiling_hourly integer not null default 20 check (ceiling_hourly >= 0),
  add column ceiling_rolling_24h integer not null default 60 check (ceiling_rolling_24h >= 0);
comment on column private.ai_log_limits.ceiling_hourly is
  'RF-16: hidden ceiling, AI attempts per user in the last hour, every kind and outcome.';
comment on column private.ai_log_limits.ceiling_rolling_24h is
  'RF-16: hidden ceiling, AI attempts per user in the last 24 hours, every kind and outcome.';

-- Every attempt of the user in the last hour and the last 24 hours, whatever its kind, plan or status.
create function private.ai_attempt_counts(p_user_id uuid, out last_hour integer, out last_24h integer)
language sql
stable
set search_path = ''
as $$
  select
    (count(*) filter (where a.created_at > now() - interval '1 hour'))::integer,
    count(*)::integer
  from private.ai_log_attempts a
  where a.user_id = p_user_id
    and a.created_at > now() - interval '24 hours';
$$;
revoke all on function private.ai_attempt_counts(uuid) from public, anon, authenticated;
grant execute on function private.ai_attempt_counts(uuid) to service_role;

-- As in 20261201100000_ai_fair_use_cap, plus the ceiling.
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
  v_attempts record;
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

  -- RF-16: the hidden ceiling, after the plan limits (so Free and fair use keep their own sheets). Every kind and
  -- every outcome counts, lab reports and refunds included: each attempt may be a paid vendor call.
  select * into v_attempts from private.ai_attempt_counts(p_user_id);
  if v_attempts.last_hour >= v_limits.ceiling_hourly or v_attempts.last_24h >= v_limits.ceiling_rolling_24h then
    return jsonb_build_object('allowed', false, 'attempt_id', null, 'plan', v_plan,
      'counts', v_counts, 'local_day', v_day, 'reason', 'hard_ceiling');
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
