-- The sleep times a person confirmed in the check-in reach the server (RF-210 part S; docs/architecture/rf210-answers-sync.md,
-- section 5; Dr. Fatima's ruling of 26 Dec 2026, section 2).
--
-- Until now they were only on the phone, so signing out or changing phones lost them. Two columns on public.checkins: when
-- the person fell asleep and woke up, for the night that ends on `day`. Only times the person confirmed: a suggestion or a
-- sleep record from Apple Health or Health Connect never comes here (the phone never sends one).
-- - sync_push writes only the columns a record names. An app from before this names neither, so its push leaves saved
--   times as they are. An explicit null clears them: the person removed them.
-- - Everything checkins already has covers the columns too: row-level security (own rows only), the health agreement, both
--   deletes, the health epoch and the export (all generic over the columns).
-- - sleep_only_if_empty (RF-227) goes with times a phone had from before they synced: they are saved only while the account
--   has none for that night, whatever another phone saved since the sender's last download. A trigger decides that under the
--   row's lock and empties the marker, so it is never stored. sync_push is unchanged, and an older app never sends it.
-- - sleep_cleared (RF-227): the person removed the times of that night, so times from before the update don't bring them
--   back. The same trigger keeps it, whatever a phone sends. Phones read it: such a night is not sent again.
-- - Not for buddies: buddy_shared_status reads done_at only, and buddies can't read the table.
-- Existing rows get null and keep their updated_at. Nothing here depends on a region. The server goes live before the phone
-- part (phone migration 21): that migration downloads the check-ins again once and expects the columns.
-- pgTAP: 43_checkin_sleep_times.
-- Rollback: supabase/rollbacks/20270108200000_checkin_sleep_times.down.sql

-- A row that breaks a check is refused whole, with its other answers, so the checks accept everything the check-in card can
-- give: the same time twice (0 hours, not counted by the score) and a night of up to 25 hours (the day the clocks go back).
-- The night ends on `day` where the person was. In UTC that is the day before, the same day or the day after.
alter table public.checkins
  add column sleep_start timestamptz,
  add column sleep_end timestamptz,
  add column sleep_only_if_empty boolean,
  add column sleep_cleared boolean,
  add constraint checkins_sleep_pair_check check ((sleep_start is null) = (sleep_end is null)),
  add constraint checkins_sleep_length_check check (sleep_end >= sleep_start and sleep_end <= sleep_start + interval '25 hours'),
  add constraint checkins_sleep_day_check check ((sleep_end at time zone 'UTC')::date between day - 1 and day + 1),
  add constraint checkins_sleep_only_if_empty_check check (sleep_only_if_empty is null);
comment on column public.checkins.sleep_start is
  'When the person fell asleep, confirmed by them; null = not confirmed. Never a suggestion or a Health record. Not for buddies.';
comment on column public.checkins.sleep_end is
  'When the person woke up on this day, confirmed by them; null = not confirmed. Never a suggestion or a Health record. Not for buddies.';

comment on column public.checkins.sleep_only_if_empty is
  'Only in what a phone sends: true = save these sleep times only if there are none yet. Always null once stored.';
comment on column public.checkins.sleep_cleared is
  'True = the account had sleep times for this night and the person removed them; otherwise null. Set by a trigger only.';

-- Times sent only if there are none yet (RF-227) ----------------------------------------------------------------------------

-- `old` is the row as it is once this update holds its lock, so times another phone saved a moment ago count too. The name
-- sorts before tombstone_clear, which then still empties a deleted check-in.
create function private.keep_saved_sleep_times()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.sleep_cleared := null;
  if tg_op = 'UPDATE' then
    if new.sleep_only_if_empty and (old.sleep_end is not null or old.sleep_cleared) then
      new.sleep_start := old.sleep_start;
      new.sleep_end := old.sleep_end;
    end if;
    if new.sleep_end is null and (old.sleep_end is not null or old.sleep_cleared) then
      new.sleep_cleared := true;
    end if;
  end if;
  new.sleep_only_if_empty := null;
  return new;
end;
$$;
revoke all on function private.keep_saved_sleep_times() from public;

create trigger keep_saved_sleep_times
  before insert or update on public.checkins
  for each row execute function private.keep_saved_sleep_times();

-- Tombstone content: as in 20270106100000 plus the four columns ----------------------------------------------------------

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
                               "weight_kg": null, "vo2_max": null, "mindful_minutes": null, "stand_hours": null}'::jsonb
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

-- Export: as in 20261213100000 without the marker, which is always empty, and sleep_cleared, which only sync needs -------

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
      'select coalesce(jsonb_agg(to_jsonb(t) - ''sleep_only_if_empty'' - ''sleep_cleared'' order by t.updated_at, t.id), ''[]''::jsonb)
         from %I.%I t where t.%I = $1%s',
      v_entry.table_schema, v_entry.table_name, v_entry.user_column, v_live)
    into v_rows
    using p_user_id;
    v_tables := v_tables || jsonb_build_object(v_entry.table_name, v_rows);
  end loop;

  return jsonb_build_object('user_id', p_user_id, 'exported_at', now(), 'tables', v_tables);
end;
$$;
