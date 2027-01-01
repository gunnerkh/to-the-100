-- Rollback of 20270102100000_buddy_leave_and_ended_final.sql: drops the buddy's leave function and the trigger that
-- keeps an ended link ended. REOPENS RF-67: the buddy has no way to leave a link, and an update (the owner's sync_push
-- included) can move an ended link back to active. No data changes: links the buddy left stay ended.

drop function if exists public.leave_buddy_link(uuid);
drop trigger if exists keep_buddy_ended on public.buddies;
drop function if exists private.keep_buddy_ended();

delete from supabase_migrations.schema_migrations where version = '20270102100000';
