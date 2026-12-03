-- Tombstones keep no content on the server (architecture 5.3.5 step 1; Dr. Fatima, Export privacy check R2).
-- A deleted row keeps only what sync needs: id, user_id, its natural key, deleted, updated_at and device_id.
--   1. private.tombstone_content_columns(table): every content column of a synced table and its empty value.
--   2. Columns with no honest empty value lose NOT NULL; a live row still needs them (check deleted or col is not null).
--   3. Trigger tombstone_clear (before insert or update) empties the content of every row that is or becomes a
--      tombstone. Triggers fire in name order: set_updated_at, tombstone_clear, tombstone_wins.
--   4. One-time clean-up of the tombstones already stored, keeping their updated_at so no phone pulls them again.
-- Export already leaves tombstones out (20261213100000).
-- Rollback: supabase/rollbacks/20261214100000_tombstone_content.down.sql (constraints only: content cannot come back)

-- 1. The content columns ---------------------------------------------------------------------------------------------

-- Column -> the value a tombstone holds: JSON null for SQL null, [] for an empty array, {} for an empty jsonb object,
-- 0 for a counter whose default is 0. Null for a table that is not emptied: profile and user_settings (never
-- tombstoned by the app), consents and events (append-only history), buddies (a link and its switches, no content).
-- The guard test (19_tombstone_content) fails for a column of any public table that is not a sync column, a natural
-- key column, listed here, or listed there as kept with a reason.
create function private.tombstone_content_columns(p_table text)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select case p_table
    when 'checkins' then '{"mood": null, "mood_tags": null, "drinks": null, "smoke_free": null, "rested": null,
                           "good_groups": null, "limit_answer": null, "limit_groups": null, "extras": null,
                           "done_at": null}'::jsonb
    when 'food_days' then '{"good_groups": [], "limit_groups": [], "source": null}'::jsonb
    -- No natural key, so the day is content too.
    when 'activities' then '{"day": null, "activity_type": null, "met": null, "minutes": null, "source": null}'::jsonb
    when 'health_daily' then '{"steps": null, "active_minutes": null, "sleep_start": null, "sleep_end": null,
                               "weight_kg": null, "vo2_max": null, "mindful_minutes": null, "stand_hours": null}'::jsonb
    when 'health_numbers' then '{"number_type": null, "value": null, "value_secondary": null, "unit": null,
                                 "measured_on": null, "in_target_range": null, "source": null}'::jsonb
    when 'weekly_answers' then '{"social_days": null, "call_share": null, "strength_days": null, "sitting_hours": null,
                                 "tv_hours": null, "cigarettes": null, "completed_at": null}'::jsonb
    -- No natural key, so the date is content too.
    when 'periodic_answers' then '{"answer_type": null, "answered_on": null, "value": null, "item_answers": null}'::jsonb
    -- day and extra_type are the natural key: nothing else to empty.
    when 'extras' then '{}'::jsonb
    when 'focus' then '{"pillar": null, "action": null, "progress_days": 0, "dismissed_pillars": []}'::jsonb
    when 'score_snapshots' then '{"score": null, "measured_count": null, "config_version": null,
                                  "pillar_fractions": {}}'::jsonb
    when 'tobacco' then '{"status": null, "quit_date": null, "products": [], "smoking_at_home": null}'::jsonb
  end;
$$;
revoke all on function private.tombstone_content_columns(text) from public;

-- 2. Columns a tombstone holds as null -------------------------------------------------------------------------------

-- Hirao's six (food_days.source, periodic_answers.answer_type, answered_on and value, focus.pillar and action) and
-- the NOT NULL content columns of the tables no phone holds yet, which have no honest empty value either (a 0 score
-- or an empty activity type would look like a real answer). The existing value checks pass for null.
do $$
declare
  v_column record;
begin
  for v_column in
    select * from (values
      ('food_days', 'source'),
      ('periodic_answers', 'answer_type'), ('periodic_answers', 'answered_on'), ('periodic_answers', 'value'),
      ('focus', 'pillar'), ('focus', 'action'),
      ('activities', 'day'), ('activities', 'activity_type'), ('activities', 'met'), ('activities', 'minutes'),
      ('activities', 'source'),
      ('health_numbers', 'number_type'), ('health_numbers', 'value'), ('health_numbers', 'unit'),
      ('health_numbers', 'measured_on'), ('health_numbers', 'source'),
      ('score_snapshots', 'score'), ('score_snapshots', 'measured_count'), ('score_snapshots', 'config_version'),
      ('tobacco', 'status')
    ) as c (table_name, column_name)
  loop
    execute format('alter table public.%I alter column %I drop not null', v_column.table_name, v_column.column_name);
    execute format('alter table public.%I add constraint %I check (deleted or %I is not null)',
      v_column.table_name, v_column.table_name || '_' || v_column.column_name || '_live_check', v_column.column_name);
  end loop;
end;
$$;

-- 3. The emptying trigger --------------------------------------------------------------------------------------------

-- Every path: a pushed delete, a tombstone inserted by a phone, the rekey path, a direct update. An update of a row
-- that is already a tombstone is emptied here too, then ignored by tombstone_wins (which keeps the stored row).
-- Security definer: sync_push runs as the signed-in user, who has no usage on the private schema, so the call to
-- private.tombstone_content_columns would fail (42501) and every pushed delete would come back as 'forbidden'. The
-- function only reads NEW and the fixed column list; it touches no table.
create function private.clear_tombstone_content()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.deleted then
    new := jsonb_populate_record(new, coalesce(private.tombstone_content_columns(tg_table_name::text), '{}'::jsonb));
  end if;
  return new;
end;
$$;
revoke all on function private.clear_tombstone_content() from public;

do $$
declare
  v_table text;
begin
  for v_table in
    select c.relname::text from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r'
      and private.tombstone_content_columns(c.relname::text) is not null
    order by c.relname
  loop
    execute format(
      'create trigger tombstone_clear before insert or update on public.%I
         for each row execute function private.clear_tombstone_content()', v_table);
  end loop;
end;
$$;

-- 4. Tombstones already stored ---------------------------------------------------------------------------------------

-- Empties every stored tombstone through tombstone_clear. tombstone_wins (which ignores any update of a tombstone)
-- and set_updated_at are off for the update only, so updated_at is kept and no phone pulls the rows again (the phones
-- empty their own copies). Returns the number of rows touched. Owner only (ALTER TABLE): the migration and pgTAP.
create function private.clear_stored_tombstones()
returns bigint
language plpgsql
set search_path = ''
as $$
declare
  v_table text;
  v_rows bigint;
  v_total bigint := 0;
begin
  for v_table in
    select c.relname::text from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r'
      and private.tombstone_content_columns(c.relname::text) is not null
    order by c.relname
  loop
    execute format('alter table public.%I disable trigger set_updated_at', v_table);
    execute format('alter table public.%I disable trigger tombstone_wins', v_table);
    execute format('update public.%I set deleted = true where deleted', v_table);
    get diagnostics v_rows = row_count;
    v_total := v_total + v_rows;
    execute format('alter table public.%I enable trigger tombstone_wins', v_table);
    execute format('alter table public.%I enable trigger set_updated_at', v_table);
  end loop;
  return v_total;
end;
$$;
revoke all on function private.clear_stored_tombstones() from public;

select private.clear_stored_tombstones();
