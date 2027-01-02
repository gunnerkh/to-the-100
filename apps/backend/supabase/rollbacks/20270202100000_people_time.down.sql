-- Rollback of 20270202100000_people_time.sql: drops public.people_time, lets activities take any kind of up to 48 characters
-- again, and takes the exception for deletes out of sync_push.
-- It would delete every "time with people" row, so it refuses while there is a live one: write a new migration that fixes the
-- problem instead. Whoever accepts the loss says so in the same session:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -1 -c "set tothe100.accept_people_time_loss = 'yes'" -f <this file>
-- Phones keep their own rows. Don't run it once the phone part is out, not even with that yes: afterwards sync_push and sync_pull
-- refuse the table (no sync mode).
-- Activities keep all their rows. The three older rules (met, minutes and source are needed) come back as "not valid", which
-- leaves stored rows alone: a row without them can still be read, exported and deleted, but not edited.
-- Tested by scripts/test-people-rollback.sh.

-- One block and first, so nothing changes unless the check passed. The lock: no push may land between the check and the drop.
do $$
begin
  lock table public.people_time in access exclusive mode;
  if current_setting('tothe100.accept_people_time_loss', true) is distinct from 'yes'
    and exists (select 1 from public.people_time where not deleted) then
    raise exception 'people_time has rows, and this rollback would delete them'
      using hint = 'Write a new migration instead. To accept the loss: set tothe100.accept_people_time_loss = ''yes''.';
  end if;
  drop table public.people_time;
end;
$$;

-- As in the migration: postgres counts as the owner of sync_push only inside this block.
do $do$
declare
  v_from text := $b$ and not public.health_consent_ok()
     and not private.only_deletes_logs(p_table, p_records) then$b$;
  v_to text := $a$ and not public.health_consent_ok() then$a$;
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
drop function private.only_deletes_logs(text, jsonb);

do $do$
declare
  v_change record;
  v_definition text;
begin
  for v_change in
    select * from (values
      ('public.sync_table_mode(text)', $b$    when 'people_time' then 'edit'
$b$),
      ('private.tombstone_content_columns(text)', $b$    when 'people_time' then '{"day": null, "kind": null}'::jsonb
$b$)
    ) as c (function_name, added)
  loop
    v_definition := pg_catalog.pg_get_functiondef(v_change.function_name::regprocedure);
    if length(v_definition) - length(replace(v_definition, v_change.added, '')) <> length(v_change.added) then
      raise exception '%: expected % once', v_change.function_name, v_change.added;
    end if;
    execute replace(v_definition, v_change.added, '');
  end loop;
end;
$do$;

delete from private.user_data_tables where table_schema = 'public' and table_name = 'people_time';
delete from private.restored_row_stamps where table_name = 'people_time';

comment on column public.activities.minutes is null;
alter table public.activities
  drop constraint activities_activity_type_check,
  add constraint activities_activity_type_check check (char_length(activity_type) between 1 and 48),
  add constraint activities_met_live_check check (deleted or met is not null) not valid,
  add constraint activities_minutes_live_check check (deleted or minutes is not null) not valid,
  add constraint activities_source_live_check check (deleted or source is not null) not valid;

delete from supabase_migrations.schema_migrations where version = '20270202100000';
