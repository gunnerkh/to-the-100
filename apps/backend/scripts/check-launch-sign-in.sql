-- SEC-001 (architecture 8.1): the half of the sign-in fix that lives in the database. Before real users arrive:
--   1. the triggers keep_no_password and refuse_email_change are on auth.users, switched on, and their functions still do
--      their work (migration 20270110100000);
--   2. no account has a password;
--   3. no session was started with a password;
--   4. no email change is waiting.
-- After a restore too, before the server opens (README, "Restoring a backup", step 9): a backup can bring 2, 3 and 4 back,
-- and one from before the migration has no triggers.
-- Fails (psql exit status 3 with ON_ERROR_STOP) on the first broken rule. Read-only: it changes nothing. Run by
-- scripts/check-launch.sh. Tested by scripts/test-launch-sign-in-check.sh.

do $$
declare
  found bigint;
begin
  -- tgtype 23: before, for each row, insert and update. tgqual and tgattr: no "when" and no "update of", so every write.
  -- tgenabled D is off, R fires only on a replica.
  if not exists (
    select 1
    from pg_trigger t
    join pg_proc p on p.oid = t.tgfoid
    where t.tgrelid = 'auth.users'::regclass
      and t.tgname = 'keep_no_password'
      and t.tgtype = 23
      and t.tgqual is null
      and t.tgattr::text = ''
      and t.tgenabled in ('O', 'A')
      and p.oid = to_regprocedure('private.keep_no_password()')
      and p.prosrc like '%new.encrypted_password := null;%'
  ) then
    raise exception 'launch check FAILED: passwords are not refused: the trigger keep_no_password on auth.users is missing, off or changed'
      using hint = 'It comes from migration 20270110100000. During a restore, apply only that file (README, "Restoring a backup", step 9), never supabase db push.';
  end if;

  -- The same for the other one.
  if not exists (
    select 1
    from pg_trigger t
    join pg_proc p on p.oid = t.tgfoid
    where t.tgrelid = 'auth.users'::regclass
      and t.tgname = 'refuse_email_change'
      and t.tgtype = 23
      and t.tgqual is null
      and t.tgattr::text = ''
      and t.tgenabled in ('O', 'A')
      and p.oid = to_regprocedure('private.refuse_email_change()')
      and p.prosrc like '%raise exception ''email_change_refused''%raise exception ''email_change_refused''%'
  ) then
    raise exception 'launch check FAILED: email changes are not refused: the trigger refuse_email_change on auth.users is missing, off or changed'
      using hint = 'It comes from migration 20270110100000. During a restore, apply only that file (README, "Restoring a backup", step 9), never supabase db push.';
  end if;

  select count(*) into found from auth.users where coalesce(encrypted_password, '') <> '';
  if found > 0 then
    raise exception 'launch check FAILED: % account(s) have a password', found
      using hint = 'Find out how it got there first. Then empty them as migration 20270110100000 does.';
  end if;

  select count(distinct session_id) into found from auth.mfa_amr_claims where authentication_method = 'password';
  if found > 0 then
    raise exception 'launch check FAILED: % session(s) were started with a password', found
      using hint = 'The app never makes one. End them as migration 20270110100000 does.';
  end if;

  select count(*) into found from auth.users where coalesce(email_change, '') <> '';
  if found > 0 then
    raise exception 'launch check FAILED: % email change(s) are waiting', found
      using hint = 'Remove them as migration 20270110100000 does.';
  end if;

  raise notice 'launch check OK: no passwords and no email changes';
end
$$;
