-- Rollback of 20270130100000_date_and_row_limits.sql: takes the date limits off ten tables and the row limit out of sync_push.
-- No row changes, and phones notice nothing. Changes that were refused stay parked on the phone until the app is updated.
-- After it, rows from outside the date limits can be stored. The migration then stops when it runs again, until a person has
-- looked at them.
-- Tested by scripts/test-limits-rollback.sh.

-- As in the migration: postgres counts as the owner only inside this block.
do $do$
declare
  v_added text;
  v_definition text := pg_catalog.pg_get_functiondef('public.sync_push(text, jsonb, integer, uuid)'::regprocedure);
begin
  grant sync_writer to postgres with inherit true;
  foreach v_added in array array[
    $b$  v_is_full boolean := false;
$b$,
    $b$  -- RF-278: whether the person's rows, deleted ones included, have reached the limit. Not for consents.
  if p_table <> 'consents'
     and exists (select 1 from jsonb_array_elements(p_records) as e where e.value ->> 'op' = 'insert') then
    execute format(
      'select count(*) >= $2 from (select 1 from public.%I as t where t.user_id = $1 limit $2) as counted', p_table)
    into v_is_full
    using v_user, private.max_rows_per_table();
  end if;
$b$,
    $b$        if v_is_full and v_row is not null then
          raise exception 'too many rows' using errcode = '23514';
        end if;
$b$]
  loop
    if length(v_definition) - length(replace(v_definition, v_added, '')) <> length(v_added) then
      raise exception 'sync_push: expected % once', v_added;
    end if;
    v_definition := replace(v_definition, v_added, '');
  end loop;
  execute v_definition;
  grant sync_writer to postgres with inherit false, set true;
end;
$do$;
drop function private.max_rows_per_table();

alter table public.checkins drop constraint checkins_day_range_check;
alter table public.food_days drop constraint food_days_day_range_check;
alter table public.health_daily drop constraint health_daily_day_range_check;
alter table public.score_snapshots drop constraint score_snapshots_day_range_check;
alter table public.activities drop constraint activities_day_range_check;
alter table public.extras drop constraint extras_day_range_check;
alter table public.weekly_answers drop constraint weekly_answers_week_start_range_check;
alter table public.focus drop constraint focus_week_start_range_check;
alter table public.focus_days drop constraint focus_days_week_start_range_check;
alter table public.periodic_answers drop constraint periodic_answers_answered_on_range_check;

delete from supabase_migrations.schema_migrations where version = '20270130100000';
