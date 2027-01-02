-- Activities and time with people that a person logs (step 3c; decision 110; Dr. Fatima, 2 Jan 2027, section 1).
--
-- 1. public.people_time: the day and the kind (family, friends, a call). No name, no text, no note, not how long. Health data.
--    Two rows of one day are two moments, so there is no natural key and nothing is joined.
-- 2. public.activities: a live row needs only its day and its kind. met, minutes and source are optional. The server never
--    fills them in: minutes that weren't given stay empty, and 0 is refused as before.
-- 3. Kinds are fixed lists, the same as `activityKinds` and `peopleKinds` in core-ai-extraction. activity_type took any text
--    up to 48 characters, so a name or a sentence fitted. A pattern for ids would still take a first name.
--    - A new kind needs a migration before an app offers it. An older app then gets a kind it doesn't know: it skips the row,
--      and the row stays in the account.
--    - A newer app on an older server: only that row is refused, as 'invalid'. It stays on the phone, and the other rows of
--      the call are stored.
-- 4. Both tables need the health agreement for every save, as all health tables do. One exception, only for these two: a push
--    with nothing but deletes of stored rows goes through without it, so a person can still delete a row after a "no". A
--    deleted row keeps no content, so nothing new is stored.
--
-- Everything else is generic over the registry and the columns: sync, both deletes, the export, the purge, the row limit and the
-- copy after a restore. Not for buddies. Nothing here depends on a region.
-- No app uses this yet: the server goes live before the phone part.
-- It stops when a stored activity has another kind. No app has written one; a person looks at that row first.
-- pgTAP: 69_people_time. Rollback: supabase/rollbacks/20270202100000_people_time.down.sql

-- 1. people_time -----------------------------------------------------------------------------------------------------------

-- The content is nullable because a tombstone keeps none (architecture 5.3.5); a live row needs both.
create table public.people_time (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day date
    constraint people_time_day_live_check check (deleted or day is not null)
    constraint people_time_day_range_check
      check (deleted or (day >= date '1969-01-01' and day <= current_date + 400)),
  kind text
    constraint people_time_kind_live_check check (deleted or kind is not null)
    constraint people_time_kind_check check (kind in ('family', 'friends', 'call')),
  updated_at timestamptz not null default now(),
  deleted boolean not null default false,
  device_id text check (char_length(device_id) <= 64)
);
comment on table public.people_time is
  'Time with people a person logged: the day and a fixed kind, nothing about who or how long. Health data. Never for buddies or AI.';
select private.secure_user_table('people_time');

create trigger tombstone_wins before update on public.people_time
  for each row execute function private.keep_tombstone();
create trigger tombstone_clear before insert or update on public.people_time
  for each row execute function private.clear_tombstone_content();

update private.user_data_tables
set erase_with_health = true
where table_schema = 'public' and table_name = 'people_time' and user_column = 'user_id';

-- 2. and 3. activities -----------------------------------------------------------------------------------------------------

alter table public.activities
  drop constraint activities_met_live_check,
  drop constraint activities_minutes_live_check,
  drop constraint activities_source_live_check,
  drop constraint activities_activity_type_check,
  add constraint activities_activity_type_check
    check (activity_type in ('walk', 'cycling', 'housework', 'gardening', 'swimming', 'strength', 'other'));
comment on column public.activities.minutes is 'Only when the person gave them. Empty = not given, never a guess.';

-- Sync mode and tombstone content: changed where they stand, as in 20270201100000.
do $do$
declare
  v_change record;
  v_definition text;
begin
  for v_change in
    select * from (values
      ('public.sync_table_mode(text)', $a$    when 'activities' then 'edit'
$a$, $b$    when 'people_time' then 'edit'
$b$),
      ('private.tombstone_content_columns(text)',
        $a$    when 'activities' then '{"day": null, "activity_type": null, "met": null, "minutes": null, "source": null}'::jsonb
$a$, $b$    when 'people_time' then '{"day": null, "kind": null}'::jsonb
$b$)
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

-- 4. Deletes after a "no" ----------------------------------------------------------------------------------------------------

-- Strict: one change that isn't an update to `"deleted": true` makes the whole push a normal one.
create function private.only_deletes_logs(p_table text, p_records jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_table in ('activities', 'people_time')
    and case when jsonb_typeof(p_records) = 'array' then
      jsonb_array_length(p_records) > 0 and not exists (
        select 1 from jsonb_array_elements(p_records) as e
        where e.value -> 'op' is distinct from '"update"'::jsonb
          or e.value -> 'record' -> 'deleted' is distinct from 'true'::jsonb)
    else false end;
$$;
comment on function private.only_deletes_logs(text, jsonb) is
  'True for a push to activities or people_time that only deletes stored rows. sync_push takes it without the health agreement.';
revoke all on function private.only_deletes_logs(text, jsonb) from public, anon, authenticated;
grant execute on function private.only_deletes_logs(text, jsonb) to sync_writer;

-- As in 20270130100000: postgres counts as the owner of sync_push only inside this block.
do $do$
declare
  v_from text := $a$ and not public.health_consent_ok() then$a$;
  v_to text := $b$ and not public.health_consent_ok()
     and not private.only_deletes_logs(p_table, p_records) then$b$;
  v_definition text := pg_catalog.pg_get_functiondef('public.sync_push(text, jsonb, integer, uuid)'::regprocedure);
begin
  grant sync_writer to postgres with inherit true;
  if length(v_definition) - length(replace(v_definition, v_from, '')) <> length(v_from) then
    raise exception 'sync_push: expected % once', v_from;
  end if;
  execute replace(v_definition, v_from, v_to);
  grant sync_writer to postgres with inherit false, set true;
end;
$do$;
