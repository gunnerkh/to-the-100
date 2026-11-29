-- Rollback of 20261129100000_tombstones_and_day_keys.sql. No data is deleted.
-- The old constraints allow one row per day in total, tombstones included. If a day already has
-- a tombstone and a new live row, this script stops with an error instead of deleting either:
-- the tombstone is how other phones learn about the delete. Decide per case first (for example,
-- purge tombstones older than 30 days early), then run it again.
do $$
begin
  if exists (select 1 from public.checkins group by user_id, day having count(*) > 1)
     or exists (select 1 from public.food_days group by user_id, day having count(*) > 1)
     or exists (select 1 from public.health_daily group by user_id, day having count(*) > 1)
     or exists (select 1 from public.extras group by user_id, day, extra_type having count(*) > 1) then
    raise exception 'cannot restore one-row-per-day constraints: some days have a tombstone and a live row';
  end if;
end;
$$;

drop index if exists public.extras_user_day_type_live_key;
alter table public.extras add constraint extras_user_id_day_extra_type_key unique (user_id, day, extra_type);
drop index if exists public.health_daily_user_day_live_key;
alter table public.health_daily add constraint health_daily_user_id_day_key unique (user_id, day);
drop index if exists public.food_days_user_day_live_key;
alter table public.food_days add constraint food_days_user_id_day_key unique (user_id, day);
drop index if exists public.checkins_user_day_live_key;
alter table public.checkins add constraint checkins_user_id_day_key unique (user_id, day);

do $$
declare
  v_table text;
begin
  for v_table in
    select c.relname from pg_trigger t
    join pg_class c on c.oid = t.tgrelid
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and t.tgname = 'tombstone_wins'
  loop
    execute format('drop trigger tombstone_wins on public.%I', v_table);
  end loop;
end;
$$;
drop function if exists private.keep_tombstone();

delete from supabase_migrations.schema_migrations where version = '20261129100000';
