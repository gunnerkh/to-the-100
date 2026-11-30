-- Weekly review done state on every phone (docs/design/weekly-review.md, Build notes gap 1, H5):
-- `weekly_answers.completed_at` is when "Save my week" was tapped, so a second phone does not show
-- the review card again and knows the edit window. Null = not saved yet (or saved on an app
-- version without this column). It is the user's own action time, not a health value.
-- Proposed by Halimat, built by Gunduz; Hirao decides in review (H5).
-- Sync mode stays 'edit' with natural key {week_start}; sync_push and sync_pull pick the column
-- up from the table itself. No new table, so export (to_jsonb of the row) and deletion are
-- unchanged.
-- Rollback: supabase/rollbacks/20261205100000_weekly_answers_completed_at.down.sql

alter table public.weekly_answers
  add column completed_at timestamptz
    check (completed_at is null or completed_at >= timestamptz '2026-01-01 00:00:00+00');

comment on column public.weekly_answers.completed_at is
  'When the weekly review was saved ("Save my week"), from the phone. Null = not saved.';
