-- Limits for dates and for the number of rows (RF-278; architecture 5.3, "Limits on the server").
--
-- 1. A day is from 1969-01-01 to 400 days after the server's date (UTC), in the ten synced tables whose main date had no
--    limit. A phone's clock can be wrong, so the limits are wide: nothing a person entered is refused for a clock that is
--    some months off, or for one that starts at 1 January 1970 (that is 31 December 1969 west of UTC and before 04:00, and
--    the week began in 1969).
--    - A deleted row may keep any day, so a row from outside the limits can still be deleted.
--    - The upper limit only moves forward, so a stored row never becomes invalid.
--    - Not changed: health_numbers.measured_on (the server's date + 1), review_days.from_day (+ 14) and consents. pgTAP 65
--      lists every other date of a synced table that has no limit of its own.
-- 2. A person has at most 50,000 rows in one table, deleted ones included. sync_push counts once per call and stops at the
--    limit, so a call that starts below it is stored whole (at most 500 changes). Only a new row is refused, as 'invalid'. An edit,
--    a delete, a row sent twice and a second row for a day that is there still work. Not for consents: a "no" is never refused.
-- A refused row stays on the phone (parked; an event is dropped), and the others of the call go on. Every app version knows 'invalid'.
--
-- sync_push is changed where it stands, as in 20270119100000, so nothing another migration added is lost. Owner, grants,
-- comment and settings stay. No table, column or stored row changes: the export and both deletes stay as they are.
-- Nothing here depends on a region.
-- It stops when a stored row is outside the limits. Then a person looks at that row first.
-- pgTAP: 65_date_and_row_limits. Rollback: supabase/rollbacks/20270130100000_date_and_row_limits.down.sql

-- 1. Dates -----------------------------------------------------------------------------------------------------------------

alter table public.checkins add constraint checkins_day_range_check
  check (deleted or (day >= date '1969-01-01' and day <= current_date + 400));
alter table public.food_days add constraint food_days_day_range_check
  check (deleted or (day >= date '1969-01-01' and day <= current_date + 400));
alter table public.health_daily add constraint health_daily_day_range_check
  check (deleted or (day >= date '1969-01-01' and day <= current_date + 400));
alter table public.score_snapshots add constraint score_snapshots_day_range_check
  check (deleted or (day >= date '1969-01-01' and day <= current_date + 400));
alter table public.activities add constraint activities_day_range_check
  check (deleted or (day >= date '1969-01-01' and day <= current_date + 400));
alter table public.extras add constraint extras_day_range_check
  check (deleted or (day >= date '1969-01-01' and day <= current_date + 400));
alter table public.weekly_answers add constraint weekly_answers_week_start_range_check
  check (deleted or (week_start >= date '1969-01-01' and week_start <= current_date + 400));
alter table public.focus add constraint focus_week_start_range_check
  check (deleted or (week_start >= date '1969-01-01' and week_start <= current_date + 400));
-- focus_days.day and marked_on are tied to the week by checks of their own.
alter table public.focus_days add constraint focus_days_week_start_range_check
  check (deleted or (week_start >= date '1969-01-01' and week_start <= current_date + 400));
alter table public.periodic_answers add constraint periodic_answers_answered_on_range_check
  check (deleted or (answered_on >= date '1969-01-01' and answered_on <= current_date + 400));

-- 2. Rows ------------------------------------------------------------------------------------------------------------------

-- Stable, not immutable: pgTAP replaces it with a small number.
create function private.max_rows_per_table()
returns integer
language sql
stable
set search_path = ''
as $$
  select 50000;
$$;
comment on function private.max_rows_per_table() is
  'The most rows one person can have in one synced table, deleted ones included. Not for consents.';
revoke all on function private.max_rows_per_table() from public, anon, authenticated;
grant execute on function private.max_rows_per_table() to sync_writer;

-- sync_push belongs to sync_writer. postgres is a member that doesn't inherit, so it counts as the owner only inside
-- this block. An error undoes the grant too.
do $do$
declare
  v_change record;
  v_definition text := pg_catalog.pg_get_functiondef('public.sync_push(text, jsonb, integer, uuid)'::regprocedure);
begin
  grant sync_writer to postgres with inherit true;
  for v_change in
    select * from (values
      -- The variable.
      ($a$  v_stored jsonb;
$a$, $b$  v_is_full boolean := false;
$b$),
      -- The count, once per call.
      ($a$    raise exception 'at most 500 changes per push' using errcode = '22023';
  end if;
$a$, $b$  -- RF-278: whether the person's rows, deleted ones included, have reached the limit. Not for consents.
  if p_table <> 'consents'
     and exists (select 1 from jsonb_array_elements(p_records) as e where e.value ->> 'op' = 'insert') then
    execute format(
      'select count(*) >= $2 from (select 1 from public.%I as t where t.user_id = $1 limit $2) as counted', p_table)
    into v_is_full
    using v_user, private.max_rows_per_table();
  end if;
$b$),
      -- The refusal, right after the insert: only a row that is really new comes here with a value.
      ($a$        using v_record, v_user;
        v_inserting := false;
$a$, $b$        if v_is_full and v_row is not null then
          raise exception 'too many rows' using errcode = '23514';
        end if;
$b$)
    ) as c (after_text, added)
  loop
    if length(v_definition) - length(replace(v_definition, v_change.after_text, '')) <> length(v_change.after_text) then
      raise exception 'sync_push: expected % once', v_change.after_text;
    end if;
    v_definition := replace(v_definition, v_change.after_text, v_change.after_text || v_change.added);
  end loop;
  execute v_definition;
  grant sync_writer to postgres with inherit false, set true;
end;
$do$;
