-- RF-67 (G-09): a buddy could not leave a link, and an owner could reactivate an ended link.
--
-- Before: only the owner could change public.buddies (sync_push, RF-15), so the buddy had no way out of a link; and
-- nothing stopped an update from 'ended' back to 'active', so an owner (or any server path) could quietly start sharing
-- with someone again after the link was ended.
--
-- After:
--   1. public.leave_buddy_link(p_link_id): the buddy ends a link they are the buddy on. Security definer (the buddy has
--      no write grant on the owner's row), and it checks auth.uid() itself: only a live link whose buddy_user_id is the
--      caller is changed. Any other id, a link where the caller is the owner, a stranger's link or an id that does not
--      exist, gives the same 42501, so ids cannot be probed. Leaving an ended link again is a no-op, so a phone can
--      retry. It only sets status; the owner's switches are the owner's and stay as they are. updated_at moves, so the
--      owner's phone learns of it on its next sync_pull.
--   2. Ended stays ended: a BEFORE UPDATE trigger on public.buddies refuses any update from 'ended' to another status,
--      whatever the path (sync_push as sync_writer, a direct update, service_role or postgres). It raises 42501 like
--      keep_buddy_parties, which sync_push already turns into a per-row 'forbidden' rejection, so an owner's push of
--      other rows is not blocked. To share with that person again, a new link is created (the invite edge function).
--      Other columns of an ended link may still change (ended to ended), so a tombstone or a switch edit still syncs.
--
-- No table or column is added, so the export and both deletes are unchanged.
-- pgTAP: 33_buddy_leave_and_ended_final (and 01's list of security-definer functions).
-- Rollback: rollbacks/20270102100000_buddy_leave_and_ended_final.down.sql.

-- 2. Ended stays ended --------------------------------------------------------------------------------------------------

create function private.keep_buddy_ended()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.status = 'ended' and new.status is distinct from 'ended' then
    raise exception 'an ended buddy link cannot be reactivated' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function private.keep_buddy_ended() from public;
create trigger keep_buddy_ended before update on public.buddies
  for each row execute function private.keep_buddy_ended();

-- 1. The buddy leaves ---------------------------------------------------------------------------------------------------

create function public.leave_buddy_link(p_link_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
begin
  if v_user is null then
    raise exception 'leave_buddy_link needs a signed-in user' using errcode = '42501';
  end if;

  update public.buddies b
     set status = 'ended'
   where b.id = p_link_id
     and b.buddy_user_id = v_user
     and not b.deleted
     and b.status <> 'ended';
  if found then
    return;
  end if;

  -- Already ended by an earlier call (a retry): nothing to do.
  if exists (select 1 from public.buddies b
             where b.id = p_link_id and b.buddy_user_id = v_user and not b.deleted) then
    return;
  end if;

  raise exception 'no buddy link to leave' using errcode = '42501';
end;
$$;
comment on function public.leave_buddy_link(uuid) is
  'RF-67: the buddy ends a link they are the buddy on. Same 42501 for any other id.';
revoke all on function public.leave_buddy_link(uuid) from public, anon;
grant execute on function public.leave_buddy_link(uuid) to authenticated;
