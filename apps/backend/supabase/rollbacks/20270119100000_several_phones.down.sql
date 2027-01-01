-- Rollback of 20270119100000_several_phones.sql: drops food_days.several_phones, checkins.drinks_seen and checkins.drinks_by with
-- their triggers, and takes them out of the tombstone content list and the export. No day, food group or answer is lost.
-- ONLY BEFORE ACCOUNTS OPEN, or with the idea "An alcohol-free day" switched off. What is lost:
-- - Which days two phones logged. A phone that knows another one marks every food day from such a server, which is the careful
--   side. A phone that knew the other one only from this column no longer learns of it.
-- - The rule for the drinks answer: an older "None" from another phone can replace a higher number again.
-- - Food groups are no longer joined: the last phone's list replaces the stored one. Lists joined before stay joined.
-- Phones don't have to be undone first: sync_push ignores columns the table doesn't have. If the migration runs again later,
-- every live food day starts as "yes".
-- Tested by scripts/test-several-phones-rollback.sh.

drop trigger mark_several_phones on public.food_days;
drop trigger join_food_groups on public.food_days;
drop trigger keep_higher_drinks on public.checkins;
drop function private.mark_several_phones();
drop function private.join_food_groups();
drop function private.keep_higher_drinks();
alter table public.food_days drop column several_phones;
alter table public.checkins drop column drinks_seen, drop column drinks_by;

do $do$
declare
  v_content text;
begin
  v_content := pg_catalog.pg_get_functiondef('private.tombstone_content_columns(text)'::regprocedure);
  v_content := replace(v_content, ', "drinks_seen": null, "drinks_by": null', '');
  execute replace(v_content, ', "several_phones": false', '');
  execute replace(pg_catalog.pg_get_functiondef('public.export_user_data(uuid)'::regprocedure),
    $$ - ''drinks_seen'' - ''drinks_by''$$, '');
end;
$do$;

delete from supabase_migrations.schema_migrations where version = '20270119100000';
