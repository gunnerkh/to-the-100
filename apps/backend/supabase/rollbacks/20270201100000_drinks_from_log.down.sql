-- Rollback of 20270201100000_drinks_from_log.sql: drops checkins.drinks_from_log, log_good_groups and log_limit_groups with their
-- trigger, takes them out of the tombstone content list and the export, and restores the drinks rule of 20270119100000.
-- It would destroy every "filled in from a log" mark, so it refuses while a check-in has one: write a new migration that fixes
-- the problem instead. Whoever accepts the loss says so in the same session:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -1 -c "set tothe100.accept_log_mark_loss = 'yes'" -f <this file>
-- What is lost then:
-- - Which numbers came from a log. They count as the person's own answers: a log on another phone doesn't add to them, and
--   "Alcohol yesterday" doesn't ask about them there. Too few drinks can count. No number, food group or day is lost.
-- - Food groups that a log sends apart no longer reach the check-in. The meal itself stays in food_days.
-- NEVER run this once a build with RF-312 part 3 is out (phone migration 31), not even with that yes; write a new migration
-- instead. Such an app sends only the food groups of a new log. A server without these columns accepts the check-in but ignores
-- the groups, and its answer then removes them from the check-in on the phone too.
-- Older apps don't have to be undone first: sync_push ignores columns the table doesn't have.
-- Tested by scripts/test-log-mark-rollback.sh.

-- One block, so nothing is dropped unless the check passed. The lock: no push may land between the check and the drop.
do $$
begin
  lock table public.checkins in access exclusive mode;
  if current_setting('tothe100.accept_log_mark_loss', true) is distinct from 'yes'
    and exists (select 1 from public.checkins where drinks_from_log and not deleted) then
    raise exception 'checkins has numbers of drinks marked as from a log, and this rollback would destroy the marks'
      using hint = 'Write a new migration instead. To accept the loss: set tothe100.accept_log_mark_loss = ''yes''.';
  end if;
  drop trigger join_log_groups on public.checkins;
  drop trigger keep_higher_drinks on public.checkins;
  alter table public.checkins drop column drinks_from_log, drop column log_good_groups, drop column log_limit_groups;
end;
$$;
drop function private.join_log_groups();

-- As in 20270119100000_several_phones.
create or replace function private.keep_higher_drinks()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_seen smallint := new.drinks_seen;
begin
  new.drinks_seen := null;
  if tg_op = 'UPDATE' then
    if new.drinks is not distinct from old.drinks then
      -- Not named, or the same number again.
      new.drinks_by := old.drinks_by;
      return new;
    end if;
    if old.drinks > coalesce(new.drinks, 0)
       and (old.drinks_by is null or new.device_id is distinct from old.drinks_by)
       and v_seen is distinct from old.drinks and v_seen is distinct from -2 then
      new.drinks := old.drinks;
      new.drinks_by := old.drinks_by;
      return new;
    end if;
  end if;
  new.drinks_by := case when new.drinks is not null then new.device_id end;
  return new;
end;
$$;
create trigger keep_higher_drinks
  before insert or update on public.checkins
  for each row execute function private.keep_higher_drinks();

do $do$
begin
  execute replace(pg_catalog.pg_get_functiondef('private.tombstone_content_columns(text)'::regprocedure),
    ', "drinks_from_log": null, "log_good_groups": null, "log_limit_groups": null', '');
  execute replace(pg_catalog.pg_get_functiondef('public.export_user_data(uuid)'::regprocedure),
    $$ - ''log_good_groups'' - ''log_limit_groups''$$, '');
end;
$do$;

delete from supabase_migrations.schema_migrations where version = '20270201100000';
