-- F10 Family tab, PR 1 part A (docs/architecture/f10-family-plan.md, 4.2): gaps G2, G3, G4 and G6. The consent part
-- (G1, G7, G8) is 20270104100100_buddy_consent_per_link.
--
--   1. Every link that exists is ended. No invite flow has ever created one; the plan does not assume staging is empty.
--   2. `buddies` leaves sync: not in sync_table_mode, no UPDATE for sync_writer, no owner_update policy. Its sync path
--      could turn a switch on with no consent row and could deadlock with the trigger in 5. No released phone pulls it.
--   3. A person reads only their own active links (G3). Before, the buddy could read the owner's whole row: switches,
--      device_id, and that the link was ended, which must stay silent. Their own active row still shows the other
--      person's account id (buddy_user_id): PR 3 removes app users' direct read of `buddies` when family_overview()
--      replaces it.
--   4. private.lock_people(): one transaction lock per person, always taken in the same order.
--   5. When a link ends or is deleted, the opposite row ends in the same transaction (G2). leave_buddy_link takes the
--      lock on both people first, or two people leaving at once would deadlock.
--   6. Ended links are deleted 30 days after they ended (G4). The daily job's main loop covers synced tables only.
--
-- No table or column is added, so the export and both deletes are unchanged.
-- pgTAP: 37_buddy_links_end_together. Two sessions: scripts/test-buddy-locks.sh. Real job: scripts/test-purge-job.sh.
-- Rollback: rollbacks/20270104100000_buddy_links_end_together.down.sql.

-- 1. Existing links ----------------------------------------------------------------------------------------------------

update public.buddies set status = 'ended' where status <> 'ended' and not deleted;

-- 2. Out of sync -------------------------------------------------------------------------------------------------------

-- As in 20261217100000_health_numbers_entry, without buddies.
create or replace function public.sync_table_mode(p_table text)
returns text
language sql
immutable
security invoker
set search_path = ''
as $$
  select case p_table
    when 'profile' then 'edit'
    when 'checkins' then 'edit'
    when 'food_days' then 'edit'
    when 'activities' then 'edit'
    when 'health_daily' then 'edit'
    when 'extras' then 'edit'
    when 'health_numbers' then 'edit'
    when 'health_number_settings' then 'edit'
    when 'weekly_answers' then 'edit'
    when 'periodic_answers' then 'edit'
    when 'tobacco' then 'edit'
    when 'focus' then 'edit'
    when 'focus_days' then 'edit'
    when 'score_snapshots' then 'edit'
    when 'consents' then 'append'
    when 'events' then 'append'
    when 'user_settings' then 'edit'
  end;
$$;

revoke update on public.buddies from sync_writer;
drop policy owner_update on public.buddies;
comment on table public.buddies is
  'Directional buddy link with per-item sharing switches. Not synced: written only by server functions (F10).';

-- 3. Own active links only ---------------------------------------------------------------------------------------------

drop policy owner_or_buddy_select on public.buddies;
create policy owner_select_active on public.buddies for select to authenticated
  using (user_id = (select auth.uid()) and status = 'active' and not deleted);

-- 4. One lock per person -----------------------------------------------------------------------------------------------

-- Held until the transaction ends. Call it before touching any row, then read again in a separate statement. The order
-- is by lock key, so two calls about the same people can never wait for each other, even if two ids share a key.
create function private.lock_people(variadic p_people uuid[])
returns void
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_key bigint;
begin
  for v_key in
    select distinct pg_catalog.hashtextextended('family:' || p.id::text, 0) as key
    from unnest(p_people) as p (id)
    where p.id is not null
    order by key
  loop
    perform pg_catalog.pg_advisory_xact_lock(v_key);
  end loop;
end;
$$;
revoke all on function private.lock_people(uuid[]) from public, anon, authenticated;

-- 5. Both directions end together --------------------------------------------------------------------------------------

create function private.end_opposite_buddy_link()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.buddies b
     set status = 'ended'
   where b.user_id = new.buddy_user_id
     and b.buddy_user_id = new.user_id
     and b.status <> 'ended'
     and not b.deleted;
  return null;
end;
$$;
revoke all on function private.end_opposite_buddy_link() from public, anon, authenticated;

-- Only when an active link stops being one: deleting an old ended row must not touch a newer link between the same people.
create trigger end_opposite_buddy_link
  after update on public.buddies
  for each row
  when (old.status = 'active' and not old.deleted and (new.status = 'ended' or new.deleted))
  execute function private.end_opposite_buddy_link();

-- As in 20270102100000_buddy_leave_and_ended_final, with the lock on both people first. PR 2b replaces it.
create or replace function public.leave_buddy_link(p_link_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_owner uuid;
begin
  if v_user is null then
    raise exception 'leave_buddy_link needs a signed-in user' using errcode = '42501';
  end if;

  select b.user_id into v_owner
  from public.buddies b
  where b.id = p_link_id and b.buddy_user_id = v_user and not b.deleted;
  if v_owner is null then
    raise exception 'no buddy link to leave' using errcode = '42501';
  end if;

  perform private.lock_people(v_user, v_owner);

  -- Nothing to change when an earlier call, or the other person, already ended it.
  update public.buddies b
     set status = 'ended'
   where b.id = p_link_id
     and b.buddy_user_id = v_user
     and not b.deleted
     and b.status <> 'ended';
end;
$$;

-- 6. Ended links are purged --------------------------------------------------------------------------------------------

-- One batch of links that ended (or were deleted) longer ago than the retention. updated_at is when the link ended: no
-- server function changes an ended link. Returns the number of rows deleted.
create function private.purge_ended_buddy_links_batch(p_batch_size integer default 1000)
returns integer
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_count integer;
begin
  if p_batch_size is null or p_batch_size < 1 or p_batch_size > 10000 then
    raise exception 'batch size must be between 1 and 10000' using errcode = '22023';
  end if;
  delete from public.buddies
  where id in (
    select b.id from public.buddies as b
    where (b.status = 'ended' or b.deleted)
      and b.updated_at < now() - private.tombstone_retention()
    limit p_batch_size);
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;
revoke all on function private.purge_ended_buddy_links_batch(integer) from public, anon, authenticated;

create index buddies_ended_updated_idx on public.buddies (updated_at) where status = 'ended' or deleted;

-- As in 20261220100000_events_allow_list, plus the ended links step.
create or replace procedure private.purge_expired_rows(p_batch_size integer default 1000)
language plpgsql
as $$
declare
  v_table text;
  v_count integer;
begin
  for v_table in
    select c.relname::text
    from pg_catalog.pg_class as c
    join pg_catalog.pg_namespace as n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' and public.sync_table_mode(c.relname::text) is not null
    order by c.relname
  loop
    loop
      v_count := private.purge_tombstones_batch(v_table, p_batch_size);
      commit;
      exit when v_count < p_batch_size;
    end loop;
  end loop;
  loop
    v_count := private.purge_ai_log_attempts_batch(p_batch_size);
    commit;
    exit when v_count < p_batch_size;
  end loop;
  -- RF-18: product events older than 13 months (server insert time).
  loop
    v_count := private.purge_events_batch(p_batch_size);
    commit;
    exit when v_count < p_batch_size;
  end loop;
  -- F10, G4: buddy links 30 days after they ended.
  loop
    v_count := private.purge_ended_buddy_links_batch(p_batch_size);
    commit;
    exit when v_count < p_batch_size;
  end loop;
end;
$$;
revoke all on procedure private.purge_expired_rows(integer) from public, anon, authenticated;
