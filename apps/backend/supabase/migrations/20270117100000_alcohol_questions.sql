-- The three alcohol questions (2f; Dr. Fatima, docs/compliance/alcohol-questions-2026-12-27.md; docs/design/alcohol-questions.md).
--
-- public.setup_answers takes three more questions, with the app's own choices only. Each is a row of its own, as for the
-- other setup questions, so two phones can change different answers without losing one. A skipped question has no row.
-- "Not sure" is an answer: it blocks "An alcohol-free day", so it is stored.
-- Not here on purpose:
--   - No check that the person also answered "yes" to 'alcohol'. A phone that was offline can send its three answers after
--     another phone saved "No or rarely", and a refused row would stay on that phone. The app ignores them then, and
--     deletes them after a complete pull (section 5 of that page).
--   - No total, limit or conclusion ("heavy day"): the app works that out when it needs it and never stores it.
-- Health data like the rest of the table, so nothing else changes: the health agreement, the export, "Delete my health
-- information", the account deletion, one live row per question, and a deleted row that keeps the question and no answer.
-- The server goes live before the phone part.
-- pgTAP: 51_alcohol_questions. Rollback: supabase/rollbacks/20270117100000_alcohol_questions.down.sql

alter table public.setup_answers
  drop constraint setup_answers_choice_check,
  -- The same lists as `setupAnswerChoices` in platform-sync. An unknown question is refused, with or without an answer.
  add constraint setup_answers_choice_check check (
    case question
      when 'alcohol' then answer in ('noOrRarely', 'yes')
      when 'main_focus' then answer in ('energy', 'sleep', 'stress', 'fitness', 'eating', 'quitSmoking', 'drinkLess', 'notSure')
      when 'alcohol_days' then answer in ('lessThan1', '1', '2', '3', '4', '5', '6', '7', 'notSure')
      when 'alcohol_usual' then answer in ('upTo1', '2', '3', '4to5', '6plus', 'notSure')
      when 'alcohol_most' then answer in ('none', 'upTo1', '2', '3', '4to5', '6plus', 'notSure')
      else false
    end);

comment on table public.setup_answers is
  'One row per setup question (RF-210): alcohol, main focus and the three alcohol questions (2f), fixed choices only. Health data. Never shared with buddies. The three alcohol questions are never used for the score or AI.';
