-- Rollback of 20270117100000_alcohol_questions.sql: setup_answers takes only 'alcohol' and 'main_focus' again.
-- ONLY FOR A SERVER WITHOUT ANSWERS TO THE THREE ALCOHOL QUESTIONS. The older check refuses their rows, so they have to go.
-- It refuses while there is one, deleted rows included: without a deleted row a phone that hasn't heard of the delete could
-- send its answer again once the questions are back. Write a new migration that fixes the problem instead.
-- Whoever accepts the loss says so in the same session; every row of the three questions is then deleted. "Do you drink
-- alcohol?" and the main focus stay:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -1 -c "set tothe100.accept_alcohol_answer_loss = 'yes'" -f <this file>
-- Phones keep their own answers. A push of one is refused as invalid afterwards; the other setup answers still sync.
-- Tested by scripts/test-alcohol-rollback.sh.

-- One block, so nothing is deleted unless the check passed. The lock: no push may land between the check and the delete.
do $$
begin
  lock table public.setup_answers in access exclusive mode;
  if current_setting('tothe100.accept_alcohol_answer_loss', true) is distinct from 'yes'
    and exists (select 1 from public.setup_answers where question in ('alcohol_days', 'alcohol_usual', 'alcohol_most')) then
    raise exception 'setup_answers has answers to the three alcohol questions, and this rollback would delete them'
      using hint = 'Write a new migration instead. To accept the loss: set tothe100.accept_alcohol_answer_loss = ''yes''.';
  end if;
  delete from public.setup_answers where question in ('alcohol_days', 'alcohol_usual', 'alcohol_most');
  alter table public.setup_answers
    drop constraint setup_answers_choice_check,
    add constraint setup_answers_choice_check check (
      case question
        when 'alcohol' then answer in ('noOrRarely', 'yes')
        when 'main_focus' then answer in ('energy', 'sleep', 'stress', 'fitness', 'eating', 'quitSmoking', 'drinkLess', 'notSure')
        else false
      end);
end;
$$;
comment on table public.setup_answers is
  'One row per setup question (RF-210): alcohol and main focus, fixed choices only. Health data. Never shared with buddies.';

delete from supabase_migrations.schema_migrations where version = '20270117100000';
