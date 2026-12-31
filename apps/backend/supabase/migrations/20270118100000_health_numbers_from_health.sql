-- Blood pressure from the health app (2b, RF-39; Dr. Fatima's rulings of 27 Dec 2026, sections 6 and 6.1; architecture
-- 5.3.7, "the storage rule").
--
-- The numbers stay on the phone that read them. The account gets the time, the answer and the source, and this table
-- refuses the numbers, whatever a phone sends.
--   1. source also accepts 'health', for blood pressure only.
--   2. measured_at: the moment the health app gives. Every live 'health' row has it and no other live row does.
--   3. A live 'health' row has no value and no diastolic value, and may still be without an answer. Every other live row
--      keeps the checks it had.
--   4. A tombstone may keep measured_at, and nothing else: that is the "deleted here" mark, which stops the phones from
--      importing the same reading again. So measured_at is not in private.tombstone_content_columns (test 19). Which
--      deletes leave a mark is the phone's rule; it sends null for a reading that was replaced.
--      The mark wins over "replaced" (Hirao, 27 Dec 2026): when one phone replaced a reading and another deleted it here,
--      the tombstone still takes the mark, whichever arrives first. So health_numbers has its own tombstone_wins function.
--      The mark goes with the row: "Delete my health information", the account deletion and the 30-day tombstone purge.
-- sync_push (a broken check is a rejected row, 'invalid'), sync_pull, the export (live rows only) and both deletes are
-- generic over the columns, so they don't change. No row changes.
-- date_set_on (RF-238) stays as it is: an imported reading leaves it empty, its day comes from measured_at. The two
-- reading_day triggers fire before those of tombstones and look only at measured_on and date_set_on.
-- The server goes live before the phone part. An app without it skips 'health' rows when it downloads them.
-- pgTAP: 52_health_numbers_from_health. Rollback: supabase/rollbacks/20270118100000_health_numbers_from_health.down.sql

alter table public.health_numbers
  add column measured_at timestamptz,
  drop constraint health_numbers_source_check,
  add constraint health_numbers_source_check check (source in ('manual', 'lab_photo', 'health')),
  add constraint health_numbers_health_type_check check (source <> 'health' or number_type = 'blood_pressure'),
  add constraint health_numbers_measured_at_check check (deleted or (source = 'health') = (measured_at is not null)),
  drop constraint health_numbers_value_live_check,
  add constraint health_numbers_value_live_check check (deleted or (source = 'health') = (value is null)),
  -- The unnamed check of 20261128100300: only blood pressure has a diastolic value, and it always has one.
  drop constraint health_numbers_check,
  add constraint health_numbers_check check (
    case when source = 'health' then value_secondary is null
      else (number_type = 'blood_pressure') = (value_secondary is not null)
    end),
  drop constraint health_numbers_in_target_range_live_check,
  add constraint health_numbers_in_target_range_live_check
    check (deleted or source = 'health' or in_target_range is not null);

-- As private.keep_tombstone (the stored tombstone stays), except that a tombstone without a mark takes one from a later
-- delete. updated_at moves with it, or the other phones would never download the mark. Fires after tombstone_clear.
create function private.keep_health_number_tombstone()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not old.deleted then
    return new;
  end if;
  if new.deleted and old.measured_at is null and new.measured_at is not null then
    old.measured_at := new.measured_at;
    old.updated_at := new.updated_at;
  end if;
  return old;
end;
$$;
revoke all on function private.keep_health_number_tombstone() from public;

create or replace trigger tombstone_wins before update on public.health_numbers
  for each row execute function private.keep_health_number_tombstone();

comment on column public.health_numbers.source is
  'manual (number pad or keyboard dictation), lab_photo (values read from a photo that is never kept; decision 67) or health (blood pressure from the health app: no numbers here).';
comment on column public.health_numbers.measured_at is
  'When a reading from the health app was measured. On a tombstone: the person deleted it in the app, don''t import it again.';
