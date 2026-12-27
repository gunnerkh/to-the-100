-- Before a restored server opens again (RF-231, architecture 5.3.12, README "Restoring a backup"): after
-- private.prepare_restored_server, while the schema restore_old is still there. Read-only: it changes nothing.
--
--   psql "service=restored" -v ON_ERROR_STOP=1 -X -f scripts/check-restore.sql
--
-- Every line of the first list must be 0, or it fails (psql exit status 3). The second list needs a person.

\echo What is still wrong (every line must be 0):
select check_name, problems from private.check_restored_server();

\echo Tables that were left out. known_*: of the part that could be read; empty: none of it. A person decides whether to open:
select table_name, known_rows, known_people, people_at_most from private.left_out_tables();

\echo Accounts in the backup that are in neither the old database nor its log of deletions. Nothing was deleted: decide for
\echo each one why it is missing. Only ids are shown.
select u.id, u.created_at
from auth.users u
where not exists (select 1 from restore_old.users o where o.id = u.id)
  and not exists (select 1 from restore_old.account_deletions d where d.user_id = u.id)
order by u.created_at;

\echo Sign-in methods in the backup that the old database no longer had. The person may have removed them:
select i.user_id, i.provider
from auth.identities i
where exists (select 1 from restore_old.users o where o.id = i.user_id)
  and not exists (select 1 from restore_old.identities o where o.id = i.id)
order by i.user_id, i.provider;

do $$
declare
  v_wrong text;
begin
  select string_agg(format('%s (%s)', c.check_name, c.problems), ', ') into v_wrong
  from private.check_restored_server() c
  where c.problems <> 0;
  if v_wrong is not null then
    raise exception 'restore check FAILED: %', v_wrong using hint = 'Do not open the server.';
  end if;
end;
$$;

\echo restore check passed
