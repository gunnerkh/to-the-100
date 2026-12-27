-- SEC-001 (architecture 8.1): nobody else gets into a person's account. The app signs in with a code sent by email, but
-- Supabase Auth also offers two ways that the app doesn't use, and has no setting to refuse only them:
--   1. a password at sign-up. A password set by someone who registered another person's address could stay on the account
--      after its owner confirmed it. keep_no_password empties it on every write;
--   2. an email change. Someone could give their own account another person's address. If that person opened the link,
--      their next sign-in would lead into the other one's account. refuse_email_change refuses it.
-- Triggers, so it holds in every order and on every plan and region. The other half of 1 is the setting
-- enable_confirmations = true: without it, registering an address gives a session with no password check.
--
-- auth.users belongs to Supabase Auth, which changes it in its own upgrades. A column named in a trigger's definition
-- ("update of", "when") can't change its type any more, so both triggers fire on every write and the conditions are in the
-- functions. They read the row as JSON: if a column is gone one day, there is nothing to refuse and people can still sign
-- in. scripts/check-launch-sign-in.sql and pgTAP 45 fail then.

-- Creating a trigger waits for every open write to auth.users, and every sign-in waits behind it. Better to stop here and
-- try again than to hold up sign-ins.
set lock_timeout = '5s';

create function private.keep_no_password()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if coalesce(to_jsonb(new) ->> 'encrypted_password', '') <> '' then
    new.encrypted_password := null;
  end if;
  return new;
end;
$$;
comment on function private.keep_no_password() is
  'SEC-001: empties auth.users.encrypted_password on every write. Architecture 8.1; checked by scripts/check-launch-sign-in.sql.';

-- Every write, not only "update of encrypted_password": a write to another column also cleans a row that still has one.
create trigger keep_no_password
  before insert or update on auth.users
  for each row
  execute function private.keep_no_password();

-- Auth writes the new address to email_change first, and to email once the links were opened. Both steps are refused; the
-- second one matters for a waiting change that a backup brought back. An error, not an emptied column: Auth would keep the
-- links otherwise.
-- Still allowed: a write to email with no waiting change. Auth's admin API does that when an operator corrects an address,
-- and so does the copy after a restore. Every other write to an account with a waiting change also works, so its owner can sign in.
create function private.refuse_email_change()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_new jsonb := to_jsonb(new);
  v_old jsonb := '{}';
  v_asked text := coalesce(v_new ->> 'email_change', '');
  v_waiting text;
begin
  if tg_op = 'UPDATE' then
    v_old := to_jsonb(old);
  end if;
  v_waiting := coalesce(v_old ->> 'email_change', '');

  if v_asked <> '' and v_asked <> v_waiting then
    raise exception 'email_change_refused' using hint = 'The app has no email change. Architecture 8.1.';
  end if;
  if v_waiting <> '' and v_new ->> 'email' = v_waiting and v_new ->> 'email' is distinct from v_old ->> 'email' then
    raise exception 'email_change_refused' using hint = 'A waiting change is never completed. Architecture 8.1.';
  end if;
  return new;
end;
$$;
comment on function private.refuse_email_change() is
  'SEC-001: refuses an email change started by the person signed in. Architecture 8.1; checked by scripts/check-launch-sign-in.sql.';

create trigger refuse_email_change
  before insert or update on auth.users
  for each row
  execute function private.refuse_email_change();

-- A trigger needs no execute grant to fire, so nobody gets one.
revoke all on function private.keep_no_password(), private.refuse_email_change() from public;

-- What was there before -----------------------------------------------------------------------------------------------

-- Auth stored a random password for each account, which nobody knows, or one that somebody chose.
update auth.users set encrypted_password = null where coalesce(encrypted_password, '') <> '';

-- Sessions that a password started, sign-up included. The app never makes one: its codes are recorded as 'otp'.
delete from auth.sessions s
using auth.mfa_amr_claims c
where c.session_id = s.id and c.authentication_method = 'password';

-- Waiting email changes, with their links.
update auth.users
set email_change = '', email_change_token_new = '', email_change_token_current = '', email_change_sent_at = null,
    email_change_confirm_status = 0
where coalesce(email_change, '') <> '';
delete from auth.one_time_tokens where token_type in ('email_change_token_new', 'email_change_token_current');

reset lock_timeout;
