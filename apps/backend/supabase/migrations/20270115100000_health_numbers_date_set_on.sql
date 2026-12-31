-- RF-238: the check-in day in which a reading got its date (architecture 5.3.7).
--
-- A reading saved between midnight and 04:00 with the new date counts in the check-in day before it (Dr. Fatima, 27 Dec
-- 2026, step 1 rulings 5.7). Until now the phone worked that day out again from the save time and updated_at, in its time
-- zone of now. So a flight, an upload after 04:00 or another edit could move the reading to another day. New is one column,
-- date_set_on: the check-in day the phone was in when measured_on was entered or last changed.
-- - The phone sets it. The server stores what it gets and never works a day out: it doesn't know the person's time zone.
-- - An app from before this doesn't name it, and sync_push writes only the columns a record names. While measured_on stays
--   the same, the stored day stays. Once such an app changes measured_on, the day belongs to the old date, so two triggers
--   clear it. An app that names the day keeps it, also when it is the same day as before.
-- - Empty means the rule from before (`readingDayFor` in packages/core-scoring). Readings stored before this stay empty: the
--   day can't be worked out any more. They keep their updated_at.
-- - Everything health_numbers already has covers it: row-level security (own rows only), the health agreement, both deletes,
--   the health epoch, sending again after a restore (5.3.12) and the export. Not for buddies, who can't read the table.
-- Nothing here depends on a region. The server goes live before the phone part (phone migration health_numbers_date_set_on):
-- on a server without the column, the answer to a push would empty the day on the phone.
-- pgTAP: 50_health_numbers_date_set_on.
-- Rollback: supabase/rollbacks/20270115100000_health_numbers_date_set_on.down.sql

alter table public.health_numbers
  add column date_set_on date,
  -- 'infinity' is the note between the two triggers below.
  add constraint health_numbers_date_set_on_check check (isfinite(date_set_on));
comment on column public.health_numbers.date_set_on is
  'The check-in day in which the reading got its measured_on, set by the phone; null = not known. Not updated by other edits.';

-- A trigger sees the row, not whether the record named the day. `before update of date_set_on` fires only when it did, also
-- with the same day as before. The first trigger notes that as 'infinity' when the date changed too; the second one, which
-- fires on every update, then puts the day back, and otherwise clears the day of a changed date.
-- So a record that names 'infinity' (or '-infinity') itself is refused here, before it can pass for that note. It comes back
-- as 'invalid', as the check above does for a new reading. Not in a delete: that empties the day anyway, and must not fail.
create function private.note_named_reading_day()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not isfinite(new.date_set_on) then
    raise exception 'date_set_on is not a day' using errcode = 'check_violation';
  end if;
  new.date_set_on := 'infinity';
  return new;
end;
$$;
revoke all on function private.note_named_reading_day() from public;

create function private.clear_old_reading_day()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.date_set_on := case when new.date_set_on = 'infinity' then old.date_set_on end;
  return new;
end;
$$;
revoke all on function private.clear_old_reading_day() from public;

-- The names give the order, and both sort before tombstone_clear, which then still empties a deleted reading.
create trigger reading_day_1_named
  before update of date_set_on on public.health_numbers
  for each row
  when ((new.measured_on is distinct from old.measured_on and new.date_set_on = old.date_set_on)
        or (not isfinite(new.date_set_on) and not new.deleted))
  execute function private.note_named_reading_day();
create trigger reading_day_2_clear
  before update on public.health_numbers
  for each row
  when (new.date_set_on = 'infinity'
        or (new.measured_on is distinct from old.measured_on and new.date_set_on = old.date_set_on))
  execute function private.clear_old_reading_day();

-- Tombstone content: date_set_on joins the list of health_numbers. The function is changed where it stands, not written out
-- again, so nothing another migration added to it is lost whatever the order they were merged in. pgTAP 19 checks the list.
do $$
declare
  v_old constant text := '"saved_at": null';
  v_definition text := pg_catalog.pg_get_functiondef('private.tombstone_content_columns(text)'::regprocedure);
begin
  if (length(v_definition) - length(replace(v_definition, v_old, ''))) <> length(v_old) then
    raise exception 'private.tombstone_content_columns: expected one saved_at, in health_numbers';
  end if;
  execute replace(v_definition, v_old, v_old || ', "date_set_on": null');
end;
$$;
