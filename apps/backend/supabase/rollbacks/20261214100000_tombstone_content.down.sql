-- Rollback of 20261214100000_tombstone_content.sql. Restores the NOT NULL constraints and removes the emptying trigger.
-- Content already emptied cannot come back (that is the point of the migration). NOT NULL can only return while no
-- row holds a null in those columns, and every tombstone stored or pushed since the migration does: the rollback then
-- stops with an error and changes nothing. Ask Dr. Fatima before working round it (for example by purging those
-- tombstones early, which other phones then learn about only through a full pull).
-- After a rollback, phones that already run local migration 10 push tombstones with null in these columns, which the
-- server rejects as invalid (parked) until the migration is applied again.

do $$
declare
  v_column record;
  v_nulls bigint;
begin
  for v_column in
    select * from (values
      ('food_days', 'source'),
      ('periodic_answers', 'answer_type'), ('periodic_answers', 'answered_on'), ('periodic_answers', 'value'),
      ('focus', 'pillar'), ('focus', 'action'),
      ('activities', 'day'), ('activities', 'activity_type'), ('activities', 'met'), ('activities', 'minutes'),
      ('activities', 'source'),
      ('health_numbers', 'number_type'), ('health_numbers', 'value'), ('health_numbers', 'unit'),
      ('health_numbers', 'measured_on'), ('health_numbers', 'source'),
      ('score_snapshots', 'score'), ('score_snapshots', 'measured_count'), ('score_snapshots', 'config_version'),
      ('tobacco', 'status')
    ) as c (table_name, column_name)
  loop
    execute format('select count(*) from public.%I where %I is null', v_column.table_name, v_column.column_name)
    into v_nulls;
    if v_nulls > 0 then
      raise exception 'cannot restore NOT NULL on public.%.%: % row(s) hold null (emptied tombstones)',
        v_column.table_name, v_column.column_name, v_nulls;
    end if;
    execute format('alter table public.%I drop constraint %I',
      v_column.table_name, v_column.table_name || '_' || v_column.column_name || '_live_check');
    execute format('alter table public.%I alter column %I set not null', v_column.table_name, v_column.column_name);
  end loop;
end;
$$;

do $$
declare
  v_table text;
begin
  for v_table in
    select c.relname::text from pg_trigger t
    join pg_class c on c.oid = t.tgrelid
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and t.tgname = 'tombstone_clear' and not t.tgisinternal
  loop
    execute format('drop trigger tombstone_clear on public.%I', v_table);
  end loop;
end;
$$;

drop function private.clear_stored_tombstones();
drop function private.clear_tombstone_content();
drop function private.tombstone_content_columns(text);

delete from supabase_migrations.schema_migrations where version = '20261214100000';
