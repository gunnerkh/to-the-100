-- Rollback of 20270108200000_checkin_sleep_times.sql: drops checkins.sleep_start, sleep_end, sleep_only_if_empty and
-- sleep_cleared, and restores the tombstone content list (20270106100000) and the export (20261213100000).
-- ONLY FOR A SERVER WITHOUT REAL SLEEP TIMES. It would destroy every one of them, so it refuses while a check-in has any:
-- write a new migration that fixes the problem instead. Whoever accepts the loss says so in the same session:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -1 -c "set tothe100.accept_sleep_time_loss = 'yes'" -f <this file>
-- What is lost then, also on phones:
-- - Phones keep the times they have: a check-in from a server without the columns names no times. Check-ins with times get a
--   new updated_at, so a phone downloads them again, learns that its copy is the only one and warns before a sign-out. A
--   phone that signs out before that download (sync_pull holds a new row back for 10 seconds) deletes the last copy.
-- - A night cleared just before can come back from a phone that had not received the clear: sleep_cleared goes too, so
--   the server no longer knows which nights were cleared.
-- Phones don't have to be undone first: sync_push ignores columns the table doesn't have.
-- To bring the columns back, first ship a phone migration that sets sleep_sync = 2 on every live check-in with times and
-- clears the download position of the check-ins. Only then add the columns, and refuse older app versions: a phone still
-- at sleep_sync = 0 would take the empty times as cleared. The position must be cleared again once the columns are back.
-- Tested by scripts/test-sleep-rollback.sh.

-- One block, so nothing is dropped unless the check passed. The lock: no push may land between the check and the drop.
do $$
begin
  lock table public.checkins in access exclusive mode;
  if current_setting('tothe100.accept_sleep_time_loss', true) is distinct from 'yes'
    and exists (select 1 from public.checkins where sleep_end is not null and not deleted) then
    raise exception 'checkins has confirmed sleep times, and this rollback would destroy them'
      using hint = 'Write a new migration instead. To accept the loss: set tothe100.accept_sleep_time_loss = ''yes''.';
  end if;
  -- The trigger sets updated_at.
  update public.checkins set day = day where sleep_end is not null and not deleted;
  drop trigger keep_saved_sleep_times on public.checkins;
  alter table public.checkins drop column sleep_cleared, drop column sleep_only_if_empty, drop column sleep_end, drop column sleep_start;
end;
$$;
drop function private.keep_saved_sleep_times();

create or replace function private.tombstone_content_columns(p_table text)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select case p_table
    when 'checkins' then '{"mood": null, "mood_tags": null, "drinks": null, "smoke_free": null, "rested": null,
                           "good_groups": null, "limit_answer": null, "limit_groups": null, "extras": null,
                           "done_at": null}'::jsonb
    when 'food_days' then '{"good_groups": [], "limit_groups": [], "source": null}'::jsonb
    -- No natural key, so the day is content too.
    when 'activities' then '{"day": null, "activity_type": null, "met": null, "minutes": null, "source": null}'::jsonb
    when 'health_daily' then '{"steps": null, "active_minutes": null, "sleep_start": null, "sleep_end": null,
                               "weight_kg": null, "vo2_max": null, "mindful_minutes": null, "stand_hours": null}'::jsonb
    when 'health_numbers' then '{"number_type": null, "value": null, "value_secondary": null, "unit": null,
                                 "measured_on": null, "in_target_range": null, "source": null,
                                 "saved_at": null}'::jsonb
    when 'health_number_settings' then '{"blood_sugar_left_out": null, "blood_sugar_left_out_on": null,
                                         "glucose_unit": null, "hba1c_unit": null, "cholesterol_unit": null}'::jsonb
    when 'weekly_answers' then '{"social_days": null, "call_share": null, "strength_days": null, "sitting_hours": null,
                                 "tv_hours": null, "cigarettes": null, "completed_at": null}'::jsonb
    -- No natural key, so the date is content too.
    when 'periodic_answers' then '{"answer_type": null, "answered_on": null, "value": null, "item_answers": null}'::jsonb
    -- day and extra_type are the natural key: nothing else to empty.
    when 'extras' then '{}'::jsonb
    when 'focus' then '{"pillar": null, "action": null, "dismissed_pillars": [], "counts_from": null}'::jsonb
    -- No natural key, so the week and the day are content too.
    when 'focus_days' then '{"week_start": null, "day": null, "action": null, "source": null,
                             "marked_on": null}'::jsonb
    when 'score_snapshots' then '{"score": null, "measured_count": null, "config_version": null,
                                  "pillar_fractions": {}}'::jsonb
    when 'tobacco' then '{"status": null, "quit_date": null, "products": [], "smoking_at_home": null,
                          "answered_on": null, "stopped_ago": null}'::jsonb
    -- question and from_day are the natural keys and stay; what the person chose goes.
    when 'setup_answers' then '{"answer": null}'::jsonb
    when 'review_days' then '{"day": null}'::jsonb
  end;
$$;
revoke all on function private.tombstone_content_columns(text) from public;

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
  v_live text;
  v_tables jsonb := '{}'::jsonb;
begin
  for v_entry in
    select r.table_schema, r.table_name, r.user_column
    from private.user_data_tables r
    where r.include_in_export
    order by r.table_name
  loop
    v_live := case
      when exists (
        select 1 from information_schema.columns c
        where c.table_schema = v_entry.table_schema and c.table_name = v_entry.table_name and c.column_name = 'deleted')
      then ' and not t.deleted'
      else ''
    end;
    execute format(
      'select coalesce(jsonb_agg(to_jsonb(t) order by t.updated_at, t.id), ''[]''::jsonb)
         from %I.%I t where t.%I = $1%s',
      v_entry.table_schema, v_entry.table_name, v_entry.user_column, v_live)
    into v_rows
    using p_user_id;
    v_tables := v_tables || jsonb_build_object(v_entry.table_name, v_rows);
  end loop;

  return jsonb_build_object('user_id', p_user_id, 'exported_at', now(), 'tables', v_tables);
end;
$$;

delete from supabase_migrations.schema_migrations where version = '20270108200000';
