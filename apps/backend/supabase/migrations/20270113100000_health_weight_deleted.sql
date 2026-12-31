-- The weight from Apple Health or Health Connect is saved, and can be deleted in our app (architecture 5.3.4, H4; Dr. Fatima's
-- ruling of 27 Dec 2026, section 5).
--
-- health_daily has had weight_kg since 20261128100200. New is one column, weight_deleted: the person deleted that day's
-- weight in our app. The health app may still have it, so without the mark another phone would send it again.
-- - The phone sets it. Once true it stays true, whatever a phone sends, and that day never has a weight again. A trigger does
--   that under the row's lock, so a phone that hadn't heard of the delete can't undo it. The row stays live; only the health
--   erase and the account deletion remove it. Its other columns (steps and so on) are not touched. No phone deletes such a
--   row; if one asks for it, everything but the day and the mark goes. As a deleted row it would lose the mark, and the day
--   could then have a weight again under a new id. The answer shows the phone the live row with the mark.
--   A marked row also keeps its day, or the mark would move away with it.
-- - The deleted number is not kept, only the day. The mark is left out of the export (only sync needs it, like sleep_cleared).
-- - A phone names only the weight columns, so sync_push leaves the others as they are. An older app never names the mark.
-- - Everything health_daily already has covers it: row-level security (own rows only), the health agreement, both deletes, the
--   health epoch and the export. Not for buddies: buddy_shared_status reads only the steps of health_daily.
-- No rows are changed. Nothing here depends on a region. The server goes live before the phone part (phone migration 24): on
-- a server without the column, a deleted weight could come back from another phone.
-- pgTAP: 48_health_weight_deleted.
-- Rollback: supabase/rollbacks/20270113100000_health_weight_deleted.down.sql

alter table public.health_daily
  add column weight_deleted boolean,
  add constraint health_daily_weight_deleted_check check (weight_deleted is not true or weight_kg is null);
comment on column public.health_daily.weight_deleted is
  'True = the person deleted this day''s weight in the app: no weight comes back for the day. Otherwise null. Not in the export.';

-- The name sorts before tombstone_clear, which then still empties a deleted row without the mark. An update of a row that is
-- already deleted is still ignored (tombstone_wins). Security definer, because
-- the writing role may not run private.tombstone_content_columns. It only reads NEW, OLD and that fixed column list.
create function private.keep_weight_deleted()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.weight_deleted or (tg_op = 'UPDATE' and old.weight_deleted) then
    if new.deleted then
      new := jsonb_populate_record(new, private.tombstone_content_columns('health_daily'));
      new.deleted := false;
    end if;
    -- sync_push lets an update name another day. The mark is the day's, so a marked row keeps its day.
    if tg_op = 'UPDATE' and old.weight_deleted then
      new.day := old.day;
    end if;
    new.weight_deleted := true;
    new.weight_kg := null;
  else
    new.weight_deleted := null;
  end if;
  return new;
end;
$$;
revoke all on function private.keep_weight_deleted() from public;

create trigger keep_weight_deleted
  before insert or update on public.health_daily
  for each row execute function private.keep_weight_deleted();

-- Tombstone content: as in 20270108200000 plus weight_deleted ---------------------------------------------------------------

create or replace function private.tombstone_content_columns(p_table text)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select case p_table
    when 'checkins' then '{"mood": null, "mood_tags": null, "drinks": null, "smoke_free": null, "rested": null,
                           "good_groups": null, "limit_answer": null, "limit_groups": null, "extras": null,
                           "done_at": null, "sleep_start": null, "sleep_end": null, "sleep_only_if_empty": null,
                           "sleep_cleared": null}'::jsonb
    when 'food_days' then '{"good_groups": [], "limit_groups": [], "source": null}'::jsonb
    -- No natural key, so the day is content too.
    when 'activities' then '{"day": null, "activity_type": null, "met": null, "minutes": null, "source": null}'::jsonb
    when 'health_daily' then '{"steps": null, "active_minutes": null, "sleep_start": null, "sleep_end": null,
                               "weight_kg": null, "vo2_max": null, "mindful_minutes": null, "stand_hours": null,
                               "weight_deleted": null}'::jsonb
    when 'health_numbers' then '{"number_type": null, "value": null, "value_secondary": null, "unit": null,
                                 "measured_on": null, "in_target_range": null, "source": null,
                                 "saved_at": null}'::jsonb
    when 'health_number_settings' then '{"blood_sugar_left_out": null, "blood_sugar_left_out_on": null,
                                         "glucose_unit": null, "hba1c_unit": null, "cholesterol_unit": null}'::jsonb
    when 'weekly_answers' then '{"social_days": null, "call_share": null, "strength_days": null, "sitting_hours": null,
                                 "tv_hours": null, "cigarettes": null, "completed_at": null}'::jsonb
    -- No natural key, so the date is content too.
    when 'periodic_answers' then '{"answer_type": null, "answered_on": null, "value": null, "item_answers": null}'::jsonb
    -- day and extra_type are the natural key: nothing else to empty.
    when 'extras' then '{}'::jsonb
    when 'focus' then '{"pillar": null, "action": null, "dismissed_pillars": [], "counts_from": null}'::jsonb
    -- No natural key, so the week and the day are content too.
    when 'focus_days' then '{"week_start": null, "day": null, "action": null, "source": null,
                             "marked_on": null}'::jsonb
    when 'score_snapshots' then '{"score": null, "measured_count": null, "config_version": null,
                                  "pillar_fractions": {}}'::jsonb
    when 'tobacco' then '{"status": null, "quit_date": null, "products": [], "smoking_at_home": null,
                          "answered_on": null, "stopped_ago": null}'::jsonb
    -- question and from_day are the natural keys and stay; what the person chose goes.
    when 'setup_answers' then '{"answer": null}'::jsonb
    when 'review_days' then '{"day": null}'::jsonb
  end;
$$;
revoke all on function private.tombstone_content_columns(text) from public;

-- Export: as in 20270108200000 without weight_deleted ----------------------------------------------------------------------

create or replace function public.export_user_data(p_user_id uuid)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_entry record;
  v_rows jsonb;
  v_live text;
  v_tables jsonb := '{}'::jsonb;
begin
  for v_entry in
    select r.table_schema, r.table_name, r.user_column
    from private.user_data_tables r
    where r.include_in_export
    order by r.table_name
  loop
    v_live := case
      when exists (
        select 1 from information_schema.columns c
        where c.table_schema = v_entry.table_schema and c.table_name = v_entry.table_name and c.column_name = 'deleted')
      then ' and not t.deleted'
      else ''
    end;
    execute format(
      'select coalesce(jsonb_agg(to_jsonb(t) - ''sleep_only_if_empty'' - ''sleep_cleared'' - ''weight_deleted'' order by t.updated_at, t.id), ''[]''::jsonb)
         from %I.%I t where t.%I = $1%s',
      v_entry.table_schema, v_entry.table_name, v_entry.user_column, v_live)
    into v_rows
    using p_user_id;
    v_tables := v_tables || jsonb_build_object(v_entry.table_name, v_rows);
  end loop;

  return jsonb_build_object('user_id', p_user_id, 'exported_at', now(), 'tables', v_tables);
end;
$$;
