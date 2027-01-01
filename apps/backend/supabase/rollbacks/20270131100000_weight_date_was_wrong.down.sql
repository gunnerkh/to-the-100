-- Rollback of 20270131100000_weight_date_was_wrong.sql: drops date_was_wrong of health_daily and periodic_answers with its
-- triggers, and takes it out of the tombstone content list. No weight and no answer is lost.
-- ONLY BEFORE ANYONE OUTSIDE THE TEAM USES THE APP (compliance 6.3). What is lost: which weights had a wrong date. Such a weight
-- can then look normal on a phone that learns it from this server, the real weight next to it is cleared, and the
-- low-weight protection can go off. Later, write a new migration that fixes the problem instead.
-- Phones don't have to be undone first: sync_push ignores columns the table doesn't have. A phone keeps its own yes, but doesn't
-- send it again by itself. If the migration runs again, the server knows only what is sent or still too early from then on.
-- Tested by scripts/test-wrong-date-rollback.sh.

drop trigger keep_date_was_wrong on public.health_daily;
drop trigger keep_date_was_wrong on public.periodic_answers;
drop function private.keep_date_was_wrong();
drop function private.saved_before_its_day(date, timestamptz);
alter table public.health_daily drop column date_was_wrong;
alter table public.periodic_answers drop column date_was_wrong;

do $do$
begin
  execute replace(pg_catalog.pg_get_functiondef('private.tombstone_content_columns(text)'::regprocedure),
    ', "date_was_wrong": null', '');
end;
$do$;

delete from supabase_migrations.schema_migrations where version = '20270131100000';
