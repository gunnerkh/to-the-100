-- Right after a restore from a backup, BEFORE any migration (RF-231, architecture 5.3.12, README "Restoring a backup").
-- A migration gives the rows it changes a new updated_at. This saves the times of all rows stamped in the last 24 hours
-- before the backup, or later, so private.prepare_restored_server can still tell which version is newer. Plain SQL: the
-- restored database may be older than the functions.
--
--   psql "service=restored" -v ON_ERROR_STOP=1 -X -v restored_to='2027-01-31 02:00:00+00' -f scripts/save-restored-stamps.sql
--
-- `restored_to` is the backup's moment, with its time zone. Creates the closed schema restore_old; it fails if that exists.

begin;

create schema restore_old;
revoke all on schema restore_old from public;
create table restore_old.restore_times as
  select :'restored_to'::timestamptz as restored_to, null::timestamptz as loaded_at, null::timestamptz as prepared_at;
create table restore_old.saved_row_stamps (table_name text not null, record_id uuid not null, updated_at timestamptz not null);
-- Nobody but the operator reads this schema. Row-level security too, like every table; the owner still can.
alter table restore_old.restore_times enable row level security;
alter table restore_old.saved_row_stamps enable row level security;

do $$
declare
  v_table text;
begin
  if not exists (select 1 from restore_old.restore_times where restored_to <= now()) then
    raise exception 'restored_to must be a time in the past';
  end if;
  for v_table in
    select c.relname::text
    from pg_catalog.pg_class c
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r'
      and (select count(*) from pg_catalog.pg_attribute a
           where a.attrelid = c.oid and not a.attisdropped and a.attname in ('id', 'user_id', 'updated_at')) = 3
  loop
    execute format(
      'insert into restore_old.saved_row_stamps (table_name, record_id, updated_at)
       select %1$L, t.id, t.updated_at from public.%1$I as t, restore_old.restore_times as r
       where t.updated_at > r.restored_to - interval ''24 hours''', v_table);
  end loop;
end;
$$;

commit;

\echo saved row times:
select table_name, count(*) as rows from restore_old.saved_row_stamps group by table_name order by table_name;
