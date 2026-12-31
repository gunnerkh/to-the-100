-- Rollback of 20270115100000_health_numbers_date_set_on.sql: drops health_numbers.date_set_on with its triggers and takes it
-- out of the tombstone content list. The readings stay.
-- ONLY FOR A SERVER WITHOUT STORED DAYS. A day can't be worked out again, so it refuses while a reading has one: write a new
-- migration that fixes the problem instead. Whoever accepts the loss says so in the same session:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -1 -c "set tothe100.accept_reading_day_loss = 'yes'" -f <this file>
-- What is lost then: those readings count by the rule from before again, so one saved between midnight and 04:00 can count a
-- day later or earlier after a flight or a later edit. A phone loses its own day when it downloads the reading again or
-- sends a change of it. No reading, date, answer or save time is lost.
-- Phones don't have to be undone first: sync_push ignores columns the table doesn't have.

-- One block, so nothing is dropped unless the check passed. The lock: no push may land between the check and the drop.
do $$
declare
  v_added constant text := ', "date_set_on": null';
begin
  lock table public.health_numbers in access exclusive mode;
  if current_setting('tothe100.accept_reading_day_loss', true) is distinct from 'yes'
    and exists (select 1 from public.health_numbers where date_set_on is not null and not deleted) then
    raise exception 'health_numbers has days on which readings got their date, and this rollback would destroy them'
      using hint = 'Write a new migration instead. To accept the loss: set tothe100.accept_reading_day_loss = ''yes''.';
  end if;
  drop trigger reading_day_1_named on public.health_numbers;
  drop trigger reading_day_2_clear on public.health_numbers;
  alter table public.health_numbers drop column date_set_on;
  execute replace(pg_catalog.pg_get_functiondef('private.tombstone_content_columns(text)'::regprocedure), v_added, '');
end;
$$;
drop function private.note_named_reading_day();
drop function private.clear_old_reading_day();

delete from supabase_migrations.schema_migrations where version = '20270115100000';
