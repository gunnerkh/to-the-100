-- RF-21 (review sprint 5 Dec 2026, P1; Hirao H-03): profile sync, server side. The profile already syncs on the
-- server (edit mode, one live row per user adopted by natural key, health consent required, erase sets wheelchair to
-- null and stamps updated_at so other phones pull it). The one gap is the same as RF-18's for events: a phone that has
-- not seen the latest "Delete my health information" could push its old wheelchair answer back. Profile is not an
-- erase_with_health table (the erase keeps the other fields), so sync_push does not refuse the whole push.
--
--   A push whose health epoch is behind the person's latest erase (recorded by health_erase_conflict since
--   20261220100000) cannot set wheelchair: on update the stored value is kept, on insert it is null (unanswered).
--   The other fields of the same push are stored. The phone learns of the erase on its next health push or pull
--   (PT409), clears its own wheelchair and pushes again with the new epoch.
--
-- sync_push is not replaced. No new table, so export and deletion are unchanged.
-- pgTAP: 29_profile_sync. Rollback: supabase/rollbacks/20261223100000_profile_sync_wheelchair_epoch.down.sql

create function private.keep_erased_wheelchair()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_push_epoch text := nullif(current_setting('tothe100.push_health_epoch', true), '');
  v_epoch integer;
begin
  -- Clearing the answer is always allowed (the erase itself does it), and so is leaving it unchanged.
  if v_push_epoch is null or new.wheelchair is null then
    return new;
  end if;
  if tg_op = 'UPDATE' and new.wheelchair is not distinct from old.wheelchair then
    return new;
  end if;
  -- Locked like health_erase_conflict: an erase running now finishes first (and this sees its epoch), or waits for
  -- this push and then clears the value.
  insert into private.health_epochs (user_id) values (new.user_id) on conflict (user_id) do nothing;
  select e.epoch into v_epoch from private.health_epochs e where e.user_id = new.user_id for share;
  if coalesce(v_epoch, 0) > v_push_epoch::integer then
    if tg_op = 'UPDATE' then
      new.wheelchair := old.wheelchair;
    else
      new.wheelchair := null;
    end if;
  end if;
  return new;
end;
$$;
revoke all on function private.keep_erased_wheelchair() from public, anon, authenticated;

create trigger keep_erased_wheelchair
  before insert or update on public.profile
  for each row
  execute function private.keep_erased_wheelchair();
