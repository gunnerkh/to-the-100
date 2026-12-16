-- RF-23 PR A (docs/architecture/rf-23-score-snapshots-plan.md sections 2, 6 and 7): the score snapshot shape is checked
-- on the server, and the unused focus.progress_days is dropped.
--   1. private.pillar_ids(): the 11 pillar ids in one place. focus.pillar's check uses it instead of its own written-out
--      list (20261128100300), so the two checks cannot drift.
--   2. private.valid_pillar_fractions(): a pillar_fractions object has only known pillar ids as keys (so at most 11)
--      and every value is a JSON number from 0 to 1. {} passes, so tombstones still pass. Until now the column only
--      had to be an object ("shape is checked by the app before sync"); the server no longer trusts that. An
--      unmeasured pillar is absent, not 0 (scoring spec 8, "New area added").
--   3. focus.progress_days goes: unused since #284 (MF-19). The server stopped reading it in 20261216100000 and every
--      value written since is 0. buddy_shared_status() never read it (it counts focus_days) and keeps its
--      focus_progress_days output name, which is the API. An older phone that still sends progress_days is fine:
--      sync_push fills the row with jsonb_populate_record, which ignores keys that have no column.
--      private.tombstone_content_columns() loses the key (as in 20261217100000 otherwise).
-- No new index: the live unique key (user_id, day) and the (user_id, updated_at) pull index already cover the reads.
-- pgTAP: 31_score_snapshots (and 03, 11, 19, 21, 22 no longer write progress_days, except 22's older-phone push).
-- Rollback: supabase/rollbacks/20261229100000_score_snapshots_shape_and_drop_progress_days.down.sql

-- 1. The pillar ids --------------------------------------------------------------------------------------------------

-- Same order as core-scoring's pillar list. Changing it is a scoring config change (scoring spec 8): the phone, this
-- list and the focus check move together.
create function private.pillar_ids()
returns text[]
language sql
immutable
parallel safe
set search_path = ''
as $$
  select array['activity', 'food', 'smokeFree', 'fitness', 'healthNumbers', 'sleep',
               'familyFriends', 'alcohol', 'body', 'mood', 'purpose']::text[];
$$;
comment on function private.pillar_ids() is
  'The 11 pillar ids (RF-23). Used by the focus.pillar check and private.valid_pillar_fractions.';
-- Check constraints call it as the writing role (sync_writer through sync_push, as a member of authenticated).
revoke all on function private.pillar_ids() from public, anon;
grant execute on function private.pillar_ids() to authenticated, service_role;

-- A null pillar is a tombstone (focus_pillar_live_check, 20261214100000): `= any` gives null, so it passes as before.
alter table public.focus drop constraint focus_pillar_check;
alter table public.focus add constraint focus_pillar_check check (pillar = any (private.pillar_ids()));

-- 2. The pillar_fractions shape --------------------------------------------------------------------------------------

-- Security definer: a SQL function body is parsed as the caller, and the writing role has no usage on the private
-- schema (see private.clear_tombstone_content, 20261214100000), so the call to private.pillar_ids() would fail with
-- 42501. It reads only its argument and the fixed id list; it touches no table.
create function private.valid_pillar_fractions(p_fractions jsonb)
returns boolean
language sql
immutable
parallel safe
security definer
set search_path = ''
as $$
  select jsonb_typeof(p_fractions) = 'object'
    and not exists (
      select 1
      from jsonb_each(p_fractions) as e (pillar, fraction)
      where not (e.pillar = any (private.pillar_ids()))
        or case when jsonb_typeof(e.fraction) = 'number' then e.fraction::numeric not between 0 and 1 else true end
    );
$$;
comment on function private.valid_pillar_fractions(jsonb) is
  'True when a score snapshot''s pillar_fractions holds only known pillar ids (at most 11) with numbers from 0 to 1 (RF-23).';
revoke all on function private.valid_pillar_fractions(jsonb) from public, anon;
grant execute on function private.valid_pillar_fractions(jsonb) to authenticated, service_role;

-- The old check of the same name only asked for an object; the new one includes that. Added not valid, then
-- validated, so a bad test row on staging shows up here as a clear error rather than a long lock.
alter table public.score_snapshots drop constraint score_snapshots_pillar_fractions_check;
alter table public.score_snapshots add constraint score_snapshots_pillar_fractions_check
  check (private.valid_pillar_fractions(pillar_fractions)) not valid;
alter table public.score_snapshots validate constraint score_snapshots_pillar_fractions_check;

comment on table public.score_snapshots is
  'Daily score per check-in day, calculated on the phone (RF-23, docs/architecture/rf-23-score-snapshots-plan.md). '
  'A row only when the score has a number. Synced in edit mode with natural key {day}; health data.';
comment on column public.score_snapshots.pillar_fractions is
  'Pillar id -> fraction 0-1, measured pillars only (an unmeasured pillar is absent). Checked by valid_pillar_fractions.';

-- 3. Drop focus.progress_days ----------------------------------------------------------------------------------------

alter table public.focus drop constraint focus_progress_days_check;
alter table public.focus drop column progress_days;

-- As in 20261217100000, without progress_days in the focus entry. Unchanged for every other table.
create or replace function private.tombstone_content_columns(p_table text)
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
  end;
$$;
revoke all on function private.tombstone_content_columns(text) from public;
