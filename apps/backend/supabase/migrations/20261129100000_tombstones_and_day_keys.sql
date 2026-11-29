-- Delete wins (architecture 5.3.1): once a row is a tombstone (deleted = true), no update can
-- change it again, so a late edit from another phone can never bring a deleted record back.
-- Per-day tables allow a new live row for a day that only has a tombstone.
-- Rollback: supabase/rollbacks/20261129100000_tombstones_and_day_keys.down.sql

-- An update of a tombstone is ignored: the row stays exactly as it was (including updated_at)
-- and RETURNING gives the tombstone back, so the pushing phone learns the record is deleted.
-- Deleting rows for real (account deletion, the 30-day purge) is a DELETE and is not affected.
-- The trigger is named so it fires after set_updated_at (triggers fire in name order), which
-- means the stored updated_at is kept as well.
create function private.keep_tombstone()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.deleted then
    return old;
  end if;
  return new;
end;
$$;

-- Every public table is a synced table with a `deleted` column (a guard test checks both).
do $$
declare
  v_table text;
begin
  for v_table in
    select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r'
    order by c.relname
  loop
    execute format(
      'create trigger tombstone_wins before update on public.%I
         for each row execute function private.keep_tombstone()', v_table);
  end loop;
end;
$$;

-- One live row per day (and per extra type), not one row ever: a day whose record was deleted
-- can get a new record with a new id. The table constraints are replaced by partial indexes.
alter table public.checkins drop constraint checkins_user_id_day_key;
create unique index checkins_user_day_live_key on public.checkins (user_id, day) where not deleted;

alter table public.food_days drop constraint food_days_user_id_day_key;
create unique index food_days_user_day_live_key on public.food_days (user_id, day) where not deleted;

alter table public.health_daily drop constraint health_daily_user_id_day_key;
create unique index health_daily_user_day_live_key on public.health_daily (user_id, day) where not deleted;

alter table public.extras drop constraint extras_user_id_day_extra_type_key;
create unique index extras_user_day_type_live_key on public.extras (user_id, day, extra_type) where not deleted;
