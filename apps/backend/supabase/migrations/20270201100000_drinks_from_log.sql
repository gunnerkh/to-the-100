-- A log and an own answer for one day, on two phones (RF-312 part 2, RF-267 part 3; Dr. Fatima and Hirao, 2 Jan 2027).
--
-- 1. checkins.drinks_from_log: a confirmed log filled in the number of drinks. Yes or empty: no amount, no time. It travels
--    with its number: both are kept, replaced and emptied together, so an old mark never stays next to a new number.
-- 2. Which number stays (private.keep_higher_drinks, replaced). The first rule that fits decides:
--    a. Sent again after a restore of the server (drinks_seen -2), and it is the newer row: what arrives.
--    b. No drinks_seen (an app from before this): the number as until now. What such an app sends has no mark, because it
--       doesn't know it: its number counts as the person's own answer.
--    c. The same number without the mark is a tap: the mark goes. The same number with the mark over an own answer: the own
--       answer stays. Only the phone that gave the number can set the mark again.
--    d. From the phone that gave the stored number: what arrives. One phone never argues with itself.
--    e. The number that the phone was showing already: the stored one stays. But without the mark it is a tap, an own answer, and
--       replaces a lower number from a log. An empty number never does.
--    f. The phone was showing the stored number: what arrives. But a lower number with the mark never replaces an own answer.
--    g. Otherwise the higher number stays, with its own mark or none, whichever arrives first. Also a log over "None".
--    The server never adds two numbers, so a push that is repeated after a lost answer never counts a drink twice.
--    A phone always sends drinks, drinks_seen and drinks_from_log together, the mark also when it is empty: sync_push keeps
--    what a push doesn't name, and the old mark would stay.
-- 3. checkins.log_good_groups and log_limit_groups: only in what a phone sends, the food groups of a new log. They are added to
--    the day's answers, as on one phone: "None of these" gives way, and a group we limit sets "Yes", also over "No". Adding
--    them twice changes nothing. good_groups and limit_groups are still the person's whole answer and replace the stored one.
--    A trigger empties both, so they are never stored.
--
-- The drinks trigger now runs only when a push names the drinks. A push with only the mood or the sleep times, and a night that
-- private.fill_night adds, leave the number, its mark and its phone as they are.
-- sync_push and sync_pull are generic over the columns and don't change. So are row-level security (own rows only), the health
-- agreement, both deletes and the health epoch (a late log after "Delete my health information" is refused). Not for buddies.
-- The mark is in the export (ruling 3.2); the other two are never stored.
-- Stored numbers have no mark: nobody knows which came from a log. No stored row changes, so no phone downloads one again.
-- The server goes live before the phone part. Nothing here depends on a region.
-- pgTAP: 68_drinks_from_log. Rollback: supabase/rollbacks/20270201100000_drinks_from_log.down.sql

alter table public.checkins
  add column drinks_from_log boolean,
  add column log_good_groups text[],
  add column log_limit_groups text[],
  add constraint checkins_drinks_from_log_check check (drinks_from_log is null or (drinks_from_log and drinks is not null)),
  add constraint checkins_log_groups_check check (log_good_groups is null and log_limit_groups is null);
comment on column public.checkins.drinks_from_log is
  'True = a confirmed log filled in the number of drinks; otherwise null. Kept by a trigger, together with the number. Not for buddies.';
comment on column public.checkins.log_good_groups is
  'Only in what a phone sends: good food groups of a new log, added to good_groups. Never stored.';
comment on column public.checkins.log_limit_groups is
  'Only in what a phone sends: limit food groups of a new log, added to limit_groups with "Yes". Never stored.';

create function private.join_log_groups()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- The day's own groups first, each group once. On an update that doesn't name them, `new` has the stored ones.
  if cardinality(new.log_good_groups) > 0 then
    new.good_groups := array(
      select g.id from unnest(coalesce(new.good_groups, '{}'::text[]) || new.log_good_groups) with ordinality as g (id, place)
      group by g.id order by min(g.place));
  end if;
  if cardinality(new.log_limit_groups) > 0 then
    new.limit_groups := array(
      select g.id from unnest(coalesce(new.limit_groups, '{}'::text[]) || new.log_limit_groups) with ordinality as g (id, place)
      group by g.id order by min(g.place));
    new.limit_answer := true;
  end if;
  new.log_good_groups := null;
  new.log_limit_groups := null;
  return new;
end;
$$;
revoke all on function private.join_log_groups() from public;

-- Sorts before tombstone_clear and tombstone_wins, like the one below.
create trigger join_log_groups
  before insert or update on public.checkins
  for each row
  when (new.log_good_groups is not null or new.log_limit_groups is not null)
  execute function private.join_log_groups();

create or replace function private.keep_higher_drinks()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_seen smallint := new.drinks_seen;
  v_mark boolean := case when new.drinks_from_log and new.drinks is not null and v_seen is not null then true end;
  v_is_same_phone boolean;
  v_stays boolean;
begin
  new.drinks_seen := null;
  new.drinks_from_log := v_mark;
  if tg_op = 'INSERT' then
    new.drinks_by := case when new.drinks is not null then new.device_id end;
    return new;
  end if;

  v_is_same_phone := coalesce(new.device_id = old.drinks_by, false);

  if new.drinks is not distinct from old.drinks then
    -- Not named, or the same number again.
    if v_seen is null or v_mark is not distinct from old.drinks_from_log then
      new.drinks_by := old.drinks_by;
    elsif v_mark and not v_is_same_phone and v_seen <> -2 then
      -- The person's own answer.
      new.drinks_from_log := null;
      new.drinks_by := old.drinks_by;
    else
      -- A tap takes the mark away, and the number is now this phone's: a repeated log of the other phone can't bring it back.
      new.drinks_by := new.device_id;
    end if;
    return new;
  end if;

  v_stays := case
    when v_seen is null then old.drinks > coalesce(new.drinks, 0) and not v_is_same_phone
    when v_seen = -2 or v_is_same_phone then false
    when v_seen = coalesce(new.drinks, -1)
      then not (v_mark is null and coalesce(old.drinks_from_log, false) and coalesce(new.drinks, -1) > old.drinks)
    when v_seen = coalesce(old.drinks, -1) then v_mark and old.drinks_from_log is null and old.drinks > new.drinks
    else coalesce(old.drinks, -1) > coalesce(new.drinks, -1)
  end;
  if v_stays then
    new.drinks := old.drinks;
    new.drinks_from_log := old.drinks_from_log;
    new.drinks_by := old.drinks_by;
  else
    new.drinks_by := case when new.drinks is not null then new.device_id end;
  end if;
  return new;
end;
$$;

-- On an update, `of` means: only if the push names one of these columns.
drop trigger keep_higher_drinks on public.checkins;
create trigger keep_higher_drinks
  before insert or update of drinks, drinks_seen, drinks_from_log, drinks_by on public.checkins
  for each row execute function private.keep_higher_drinks();

-- Tombstone content and export: changed where they stand, as in 20270119100000. pgTAP 19 checks the list, 68 the export.
do $do$
declare
  v_change record;
  v_definition text;
begin
  for v_change in
    select * from (values
      ('private.tombstone_content_columns(text)', ', "drinks_seen": null, "drinks_by": null',
        ', "drinks_from_log": null, "log_good_groups": null, "log_limit_groups": null'),
      ('public.export_user_data(uuid)', $$ - ''drinks_seen'' - ''drinks_by''$$, $$ - ''log_good_groups'' - ''log_limit_groups''$$)
    ) as c (function_name, after_text, added)
  loop
    v_definition := pg_catalog.pg_get_functiondef(v_change.function_name::regprocedure);
    if length(v_definition) - length(replace(v_definition, v_change.after_text, '')) <> length(v_change.after_text) then
      raise exception '%: expected % once', v_change.function_name, v_change.after_text;
    end if;
    execute replace(v_definition, v_change.after_text, v_change.after_text || v_change.added);
  end loop;
end;
$do$;
