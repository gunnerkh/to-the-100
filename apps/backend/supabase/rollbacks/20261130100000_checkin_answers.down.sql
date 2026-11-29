-- Rollback of 20261130100000_checkin_answers.sql. DESTROYS the server copy of the food and
-- extras answers in check-ins (the four new columns). The phones keep their own copy and push
-- again after the migration is re-applied.
-- The old drinks check allows 0-3 only. If a check-in has more than 3 drinks, this script stops
-- with an error instead of changing the answer: decide per case first, then run it again.
do $$
begin
  if exists (select 1 from public.checkins where drinks > 3) then
    raise exception 'cannot restore the 0-3 drinks check: some check-ins have more than 3 drinks';
  end if;
end;
$$;

alter table public.checkins drop constraint checkins_drinks_check;
alter table public.checkins add constraint checkins_drinks_check check (drinks between 0 and 3);

alter table public.checkins
  drop constraint checkins_extras_check,
  drop constraint checkins_limit_groups_need_yes,
  drop constraint checkins_limit_groups_check,
  drop constraint checkins_good_groups_check;
alter table public.checkins
  drop column extras,
  drop column limit_groups,
  drop column limit_answer,
  drop column good_groups;

comment on column public.checkins.mood is null;
comment on column public.checkins.rested is null;
comment on column public.checkins.drinks is null;
comment on column public.checkins.smoke_free is null;

drop function if exists private.is_id_list(text[], integer);

delete from supabase_migrations.schema_migrations where version = '20261130100000';
