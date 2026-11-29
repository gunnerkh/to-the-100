-- Rollback of 20261202100000_live_unique_keys.sql. No data is deleted.
-- The old constraints allow one row per key in total, tombstones included. If a key already has
-- a tombstone and a new live row, this script stops with an error instead of deleting either:
-- the tombstone is how other phones learn about the delete. Decide per case first (for example,
-- purge tombstones older than 30 days early), then run it again.
do $$
begin
  if exists (select 1 from public.profile group by user_id having count(*) > 1)
     or exists (select 1 from public.tobacco group by user_id having count(*) > 1)
     or exists (select 1 from public.weekly_answers group by user_id, week_start having count(*) > 1)
     or exists (select 1 from public.focus group by user_id, week_start having count(*) > 1)
     or exists (select 1 from public.score_snapshots group by user_id, day having count(*) > 1)
     or exists (select 1 from public.buddies group by user_id, buddy_user_id having count(*) > 1) then
    raise exception 'cannot restore the plain unique constraints: some keys have a tombstone and a live row';
  end if;
end;
$$;

drop index if exists public.buddies_user_buddy_live_key;
alter table public.buddies add constraint buddies_user_id_buddy_user_id_key unique (user_id, buddy_user_id);
drop index if exists public.score_snapshots_user_day_live_key;
alter table public.score_snapshots add constraint score_snapshots_user_id_day_key unique (user_id, day);
drop index if exists public.focus_user_week_live_key;
alter table public.focus add constraint focus_user_id_week_start_key unique (user_id, week_start);
drop index if exists public.weekly_answers_user_week_live_key;
alter table public.weekly_answers add constraint weekly_answers_user_id_week_start_key unique (user_id, week_start);
drop index if exists public.tobacco_user_live_key;
alter table public.tobacco add constraint tobacco_user_id_key unique (user_id);
drop index if exists public.profile_user_live_key;
alter table public.profile add constraint profile_user_id_key unique (user_id);

delete from supabase_migrations.schema_migrations where version = '20261202100000';
