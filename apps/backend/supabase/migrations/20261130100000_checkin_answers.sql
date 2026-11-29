-- Check-in answers: the daily check-in record holds every card's answer (daily-check-in.md,
-- PRD F3): mood, rested, drinks, the two food questions, smoke-free and extras.
-- Rule for every answer column: null means "not answered" (the card was blank or not shown),
-- never "no". An empty array is an answer: "None of these" for good_groups, no extras chosen.
-- Sync mode stays 'edit'; one live check-in per user and day (partial index from
-- 20261129100000) is unchanged. No new table, so export and deletion are unchanged.
-- Rollback: supabase/rollbacks/20261130100000_checkin_answers.down.sql

-- True when every element is a short camelCase id (as used by the app and tools/ai-eval), there
-- are no nulls or duplicates, and there are at most p_max elements. Used by check constraints.
-- It stays executable by PUBLIC: check constraints run it as the writing role (authenticated),
-- which has no other access to the private schema.
create function private.is_id_list(p_values text[], p_max integer)
returns boolean
language sql
immutable
parallel safe
set search_path = ''
as $$
  select p_values is null or (
    cardinality(p_values) <= p_max
    and array_position(p_values, null) is null
    and cardinality(p_values) = (select count(distinct v) from unnest(p_values) as v)
    and not exists (select 1 from unnest(p_values) as v where v !~ '^[a-z][A-Za-z0-9]{0,47}$')
  );
$$;

alter table public.checkins
  -- Card D, question 1: good groups eaten today. '{}' = "None of these".
  add column good_groups text[],
  -- Card D, question 2: "Any of these today?" true = Yes, false = No.
  add column limit_answer boolean,
  -- Card D, the chips shown after "Yes". Only allowed when limit_answer is true.
  add column limit_groups text[],
  -- The "Anything extra today?" row. '{}' = row shown, nothing chosen.
  add column extras text[];

-- Group ids are the scoring spec 6.2 groups, spelled as in tools/ai-eval/src/taxonomy.ts.
-- Changing them is a scoring change (decisions log) and a migration.
alter table public.checkins
  add constraint checkins_good_groups_check check (
    private.is_id_list(good_groups, 7)
    and good_groups <@ array['vegetables', 'fruit', 'wholeGrains', 'beansLentilsSoy',
                             'nutsSeeds', 'fishSeafood', 'healthyOils']::text[]),
  add constraint checkins_limit_groups_check check (
    private.is_id_list(limit_groups, 5)
    and limit_groups <@ array['processedMeat', 'sugaryDrinks', 'friedOrFastFood',
                              'sweetsPastries', 'verySalty']::text[]),
  -- Chips can only be chosen after "Yes". "Yes" with no chip yet is allowed.
  add constraint checkins_limit_groups_need_yes check (
    limit_groups is null or cardinality(limit_groups) = 0 or limit_answer is true),
  add constraint checkins_extras_check check (private.is_id_list(extras, 12));

-- Drinks is the real count of standard drinks (10 g), not a 0-3 bucket: "3 or more" opens a
-- stepper (daily-check-in.md card C), and heavy-drinking days start at 4 or 6 drinks (scoring
-- spec 6.8). 50 only stops typing errors.
alter table public.checkins drop constraint checkins_drinks_check;
alter table public.checkins add constraint checkins_drinks_check check (drinks between 0 and 50);

comment on column public.checkins.mood is 'User''s own tap on 5 faces (1-5); null = not answered. Never inferred.';
comment on column public.checkins.rested is 'Morning rested faces (1-5); null = not answered.';
comment on column public.checkins.drinks is 'Standard drinks (10 g) today; null = not answered or not a drinker.';
comment on column public.checkins.smoke_free is 'Quit mode: true = smoke-free, false = slipped; null = not answered.';
comment on column public.checkins.good_groups is 'Good food groups; {} = none of these; null = not answered.';
comment on column public.checkins.limit_answer is 'Limit foods today: true = yes, false = no; null = not answered.';
comment on column public.checkins.limit_groups is 'Limit food groups chosen after yes; null = not chosen.';
comment on column public.checkins.extras is 'Extras chosen; {} = row shown, none chosen; null = not shown or not answered.';
