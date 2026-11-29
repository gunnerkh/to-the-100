-- Live-only natural keys on every synced table (architecture 5.3.2, decision 2).
-- With delete wins a tombstone stays for 30 days. A plain unique constraint would block a new
-- record for the same key in that time: a reset profile, a new focus for a week whose focus was
-- deleted, a re-invited buddy. 20261129100000 did this for the per-day tables; this migration
-- does the rest, so one rule holds for every table (a guard test in 01_schema_guards checks it).
-- Lookups by natural key must add `and not deleted`.
-- Rollback: supabase/rollbacks/20261202100000_live_unique_keys.down.sql

alter table public.profile drop constraint profile_user_id_key;
create unique index profile_user_live_key on public.profile (user_id) where not deleted;

alter table public.tobacco drop constraint tobacco_user_id_key;
create unique index tobacco_user_live_key on public.tobacco (user_id) where not deleted;

alter table public.weekly_answers drop constraint weekly_answers_user_id_week_start_key;
create unique index weekly_answers_user_week_live_key on public.weekly_answers (user_id, week_start) where not deleted;

alter table public.focus drop constraint focus_user_id_week_start_key;
create unique index focus_user_week_live_key on public.focus (user_id, week_start) where not deleted;

alter table public.score_snapshots drop constraint score_snapshots_user_id_day_key;
create unique index score_snapshots_user_day_live_key on public.score_snapshots (user_id, day) where not deleted;

-- The invite edge function must look for an existing link with `and not deleted`.
alter table public.buddies drop constraint buddies_user_id_buddy_user_id_key;
create unique index buddies_user_buddy_live_key on public.buddies (user_id, buddy_user_id) where not deleted;
