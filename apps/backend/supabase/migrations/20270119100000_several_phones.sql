-- Two phones, one day (RF-267; Dr. Fatima and Hirao, 31 Dec 2026).
--
-- 1. food_days.several_phones: more than one phone logged this day. Each phone knows only the alcohol of its own meal logs, so
--    it must know when another one logged the day too. device_id can't say that: it names only the last phone.
--    - A trigger sets it when an update of a live day names another phone than the stored row. Two new rows of one day are
--      covered: sync_push writes the second one as an update of the first. An update that leaves device_id out changes nothing;
--      a row without a phone, stored or sent, counts as another phone's.
--    - It is never taken back while the day lives, and what a phone sends in it is ignored. A deleted day loses it.
--    - Yes or no only: no device, no time, nothing about alcohol. It is in every answer to a push, in every download and in
--      the export.
-- 2. The food groups of two versions of a live day are joined, so the last phone no longer replaces the other one's meals.
--    Only food_days: in the check-in the last list counts, because a person can take a group out there.
-- 3. checkins.drinks_seen and checkins.drinks_by: a number of drinks above 0 from another phone is lowered or cleared only by
--    a change on a phone that was showing that number. Otherwise the higher number stays, whichever arrives first.
--    - drinks_seen is only in what a phone sends: the number the account had when the person changed it. -1 = none, -2 = a
--      row sent again after a restore of the server, where the original stamp has decided already. Not named = not seen: an
--      older app sends whole rows and doesn't say. A trigger empties it, so it is never stored.
--    - drinks_by: the phone that gave the stored number. One phone never argues with itself. Not in the export (device_id
--      is; this one only serves sync).
-- sync_push and sync_pull are generic over the columns and don't change. So are row-level security (own rows only), the health
-- agreement, both deletes and the health epoch. Not for buddies.
-- Stored rows: a live food day starts as "yes", because nobody knows who logged it. A stored number of drinks gets the row's
-- phone, which sent the whole row. Neither changes updated_at. Nothing here depends on a region.
-- The server goes live before the phone part. An older app ignores all three.
-- pgTAP: 54_several_phones. Rollback: supabase/rollbacks/20270119100000_several_phones.down.sql

alter table public.food_days add column several_phones boolean not null default false;
comment on column public.food_days.several_phones is
  'True = more than one phone logged this day. Set by a trigger only; stays while the day lives. Not for buddies.';

alter table public.checkins
  add column drinks_seen smallint,
  add column drinks_by text,
  add constraint checkins_drinks_seen_check check (drinks_seen is null),
  add constraint checkins_drinks_by_check check (char_length(drinks_by) <= 64);
comment on column public.checkins.drinks_seen is
  'Only in what a phone sends: the number of drinks it was showing (-1 none, -2 sent again after a restore). Never stored.';
comment on column public.checkins.drinks_by is
  'device_id of the phone that gave the stored number of drinks. Set by a trigger only. Not in the export.';

-- Stored rows. All triggers are off, so updated_at stays and no phone downloads them again.
alter table public.food_days disable trigger user;
update public.food_days set several_phones = true where not deleted;
alter table public.food_days enable trigger user;
alter table public.checkins disable trigger user;
update public.checkins set drinks_by = device_id where drinks is not null and not deleted;
alter table public.checkins enable trigger user;

-- The names of the three triggers sort before tombstone_clear, which then still empties a deleted row, and tombstone_wins,
-- which keeps a row that is already deleted. `old` is the row once this update holds its lock.

create function private.mark_several_phones()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.several_phones := false;
  else
    -- A row that names no phone counts as another phone.
    new.several_phones := old.several_phones or old.device_id is null or new.device_id is null
      or new.device_id is distinct from old.device_id;
  end if;
  return new;
end;
$$;
revoke all on function private.mark_several_phones() from public;

create trigger mark_several_phones
  before insert or update on public.food_days
  for each row execute function private.mark_several_phones();

create function private.join_food_groups()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- The stored groups first, each group once.
  new.good_groups := array(
    select g.id from unnest(old.good_groups || new.good_groups) with ordinality as g (id, place)
    group by g.id order by min(g.place));
  new.limit_groups := array(
    select g.id from unnest(old.limit_groups || new.limit_groups) with ordinality as g (id, place)
    group by g.id order by min(g.place));
  return new;
end;
$$;
revoke all on function private.join_food_groups() from public;

-- A missing list (null) isn't joined: it is still refused, as before.
create trigger join_food_groups
  before update on public.food_days
  for each row
  when (not old.deleted and not new.deleted and new.good_groups is not null and new.limit_groups is not null)
  execute function private.join_food_groups();

create function private.keep_higher_drinks()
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
revoke all on function private.keep_higher_drinks() from public;

create trigger keep_higher_drinks
  before insert or update on public.checkins
  for each row execute function private.keep_higher_drinks();

-- Tombstone content and export: changed where they stand, as in 20270115100000, so nothing another migration added is lost.
-- pgTAP 19 checks the list, 54 the export.
do $do$
declare
  v_change record;
  v_definition text;
begin
  for v_change in
    select * from (values
      ('private.tombstone_content_columns(text)', '"sleep_cleared": null', ', "drinks_seen": null, "drinks_by": null'),
      ('private.tombstone_content_columns(text)', '"good_groups": [], "limit_groups": [], "source": null', ', "several_phones": false'),
      ('public.export_user_data(uuid)', $$- ''weight_deleted''$$, $$ - ''drinks_seen'' - ''drinks_by''$$)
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
