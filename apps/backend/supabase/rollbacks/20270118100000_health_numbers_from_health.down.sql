-- Rollback of 20270118100000_health_numbers_from_health.sql: drops health_numbers.measured_at and restores the older checks
-- and the shared tombstone_wins trigger.
-- ONLY FOR A SERVER WITHOUT READINGS FROM THE HEALTH APP. The older checks can't hold such a reading (it has no numbers),
-- and without the marks one that a person deleted could come back, so it refuses while there is either: write a new
-- migration that fixes the problem instead.
-- Whoever accepts that loss says so in the same session; the readings from the health app and their answers are then
-- deleted from the server (typed readings stay):
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -1 -c "set tothe100.accept_health_reading_loss = 'yes'" -f <this file>
-- Phones keep their own rows. A push of such a row is rejected as invalid afterwards.

-- One block, so nothing is dropped unless the check passed. The lock: no push may land between the check and the drop.
do $$
begin
  lock table public.health_numbers in access exclusive mode;
  if current_setting('tothe100.accept_health_reading_loss', true) is distinct from 'yes'
    and exists (select 1 from public.health_numbers where source = 'health' or measured_at is not null) then
    raise exception 'health_numbers has readings from the health app or deleted-here marks, and this rollback would lose them'
      using hint = 'Write a new migration instead. To accept it: set tothe100.accept_health_reading_loss = ''yes''.';
  end if;
  delete from public.health_numbers where source = 'health';

  create or replace trigger tombstone_wins before update on public.health_numbers
    for each row execute function private.keep_tombstone();
  drop function private.keep_health_number_tombstone();

  alter table public.health_numbers
    drop constraint health_numbers_measured_at_check,
    drop constraint health_numbers_health_type_check,
    drop constraint health_numbers_source_check,
    add constraint health_numbers_source_check check (source in ('manual', 'lab_photo')),
    drop constraint health_numbers_value_live_check,
    add constraint health_numbers_value_live_check check (deleted or value is not null),
    drop constraint health_numbers_check,
    add constraint health_numbers_check check ((number_type = 'blood_pressure') = (value_secondary is not null)),
    drop constraint health_numbers_in_target_range_live_check,
    add constraint health_numbers_in_target_range_live_check check (deleted or in_target_range is not null),
    drop column measured_at;
end;
$$;

comment on column public.health_numbers.source is
  'manual (number pad or keyboard dictation) or lab_photo (values read from a photo that is never kept; decision 67).';

delete from supabase_migrations.schema_migrations where version = '20270118100000';
