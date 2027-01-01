-- A weight whose date was certainly wrong keeps that fact (RF-286; architecture 5.3.4; Dr. Fatima and Hirao, 1 Jan 2027).
--
-- A weight saved before its own day has a wrong date: the phone's clock was ahead. Until now that was told from updated_at. A
-- weight that first reaches the server on or after that date gets a later updated_at and looks normal, so the real weight next
-- to it is cleared and the low-weight protection can go off. New is one yes or no with the weight: health_daily.date_was_wrong
-- (weight from the health app) and periodic_answers.date_was_wrong (typed weight). No time and no reason.
-- - True or null; a sent "false" is stored as null. The phone sets it. The server sets it too, for apps that don't know the
--   column: only on a weight with a number, more than 14 hours before its day begins in UTC. Nowhere on earth has that day
--   begun then. The same limit as isSavedEarly on the phone.
-- - Once true it stays true for that row, whatever a phone sends or leaves out. That includes a day whose number was
--   emptied because a newer weight came: the same number can be copied again on its day.
-- - It goes with the weight: null on a deleted row, on a weight the person deleted in the app (weight_deleted), and on every
--   answer that isn't a weight. A trigger does all of this, so there is no check constraint.
-- - Whole rows are exported, so it is in the export, also for a day without a number. Both deletes, row-level security (own
--   rows only), the health agreement and the health epoch already cover both tables. Not for buddies, not for the AI.
-- sync_push and sync_pull are generic over the columns and don't change. No stored row is changed. Nothing here depends on a
-- region. The server goes live before the phone part: a server without the column drops what the phone says.
-- pgTAP: 66_weight_date_was_wrong. Rollback: supabase/rollbacks/20270131100000_weight_date_was_wrong.down.sql

alter table public.health_daily add column date_was_wrong boolean;
alter table public.periodic_answers add column date_was_wrong boolean;
comment on column public.health_daily.date_was_wrong is
  'True = this day''s weight was certainly saved before the day had begun anywhere. Otherwise null. Stays until the weight is deleted.';
comment on column public.periodic_answers.date_was_wrong is
  'Weights only. True = certainly saved before its day had begun anywhere. Otherwise null. Stays until the weight is deleted.';

-- p_at is more than 14 hours before p_day begins in UTC. Exactly 14 hours is not early.
create function private.saved_before_its_day(p_day date, p_at timestamptz)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_day > ((p_at at time zone 'UTC') + interval '14 hours')::date;
$$;
revoke all on function private.saved_before_its_day(date, timestamptz) from public;

-- Security definer: the writing role has no usage on private. It only reads NEW and OLD.
create function private.keep_date_was_wrong()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_is_weight boolean;
  v_early boolean;
begin
  if tg_table_name = 'health_daily' then
    -- The old mark counts too: keep_weight_deleted puts it back only after this trigger.
    v_is_weight := new.weight_deleted is not true and (tg_op = 'INSERT' or old.weight_deleted is not true);
    v_early := new.weight_kg is not null and private.saved_before_its_day(new.day, now());
  else
    v_is_weight := new.answer_type is not distinct from 'weight';
    v_early := new.value is not null and private.saved_before_its_day(new.answered_on, now());
  end if;
  if v_is_weight and not new.deleted
    and (v_early or new.date_was_wrong or (tg_op = 'UPDATE' and old.date_was_wrong)) then
    new.date_was_wrong := true;
  else
    new.date_was_wrong := null;
  end if;
  return new;
end;
$$;
revoke all on function private.keep_date_was_wrong() from public;

create trigger keep_date_was_wrong before insert or update on public.health_daily
  for each row execute function private.keep_date_was_wrong();
create trigger keep_date_was_wrong before insert or update on public.periodic_answers
  for each row execute function private.keep_date_was_wrong();

-- Tombstone content: both columns, changed in place ---------------------------------------------------------------------------

do $do$
declare
  v_after_text text;
  v_definition text := pg_catalog.pg_get_functiondef('private.tombstone_content_columns(text)'::regprocedure);
begin
  -- The first is in the list of health_daily, the second in the list of periodic_answers.
  foreach v_after_text in array array['"weight_deleted": null', '"item_answers": null'] loop
    if length(v_definition) - length(replace(v_definition, v_after_text, '')) <> length(v_after_text) then
      raise exception 'private.tombstone_content_columns: expected % once', v_after_text;
    end if;
    v_definition := replace(v_definition, v_after_text, v_after_text || ', "date_was_wrong": null');
  end loop;
  execute v_definition;
end;
$do$;
