#!/usr/bin/env bash
# Tests scripts/check-launch-sign-in.sql against the local database, one fault at a time (SEC-001, architecture 8.1), and
# that the triggers don't stop a later version of Auth from changing its columns.
# Each run is inside a transaction that is rolled back. Called by scripts/test.sh with the database container's name.
set -euo pipefail

cd "$(dirname "$0")/.."
# shellcheck source=lib/docker-timeout.sh
source scripts/lib/docker-timeout.sh
db_container="$1"
user_id="ffffffff-0000-4000-8000-00000000c0c1"
# Used without its last part, which cleans what was there before.
migration="supabase/migrations/20270110100000_no_passwords.sql"

# $1: SQL run before the check; $2: the database role (optional).
run_check_with() {
  {
    echo "begin;"
    echo "$1"
    cat scripts/check-launch-sign-in.sql
    echo "rollback;"
  } | docker_psql "$db_container" -U "${2:-postgres}" 2>&1
}

fail() {
  echo "FAIL launch sign-in check: $1"
  exit 1
}

# The check must fail with its own message: an SQL error in the set-up would also end in a failure.
must_fail() {
  local label="$1" message="$2" output
  if output="$(run_check_with "$3" "${4:-postgres}")"; then fail "passed with ${label}"; fi
  grep -qF "launch check FAILED: ${message}" <<<"$output" || fail "${label}: another error: ${output}"
}

run_check_with "" >/dev/null || fail "failed on a database with every migration"

# An upgrade of Auth runs as the owner of auth.users. In one session, so that a function which remembers the old types
# would fail too.
upgrade="insert into auth.users (id, email, encrypted_password) values ('${user_id}', 'launch-check@example.test', 'not-a-real-hash');
  update auth.users set last_sign_in_at = now() where id = '${user_id}';
  alter table auth.users alter column email type text, alter column email_change type text, alter column encrypted_password type text;
  update auth.users set encrypted_password = 'not-a-real-hash', last_sign_in_at = now() where id = '${user_id}';
  do \$\$
  begin
    update auth.users set email_change = 'other@example.test' where id = '${user_id}';
    raise exception 'the change was accepted';
  exception when others then
    if sqlerrm <> 'email_change_refused' then raise; end if;
  end
  \$\$;"
output="$(run_check_with "$upgrade" supabase_admin)" || fail "the columns can't change their type: ${output}"
# Without the columns there is nothing to refuse, and people must still be able to sign in. The launch check then fails.
missing_columns="insert into auth.users (id, email) values ('${user_id}', 'launch-check@example.test');
  alter table auth.users rename column encrypted_password to a_new_name;
  alter table auth.users rename column email_change to another_new_name;
  update auth.users set last_sign_in_at = now() where id = '${user_id}';
  delete from auth.users where id = '${user_id}';
  insert into auth.users (id, email) values ('${user_id}', 'launch-check@example.test');
  \\echo people can still sign in"
if output="$(run_check_with "$missing_columns" supabase_admin)"; then fail "passed although the columns are gone"; fi
grep -qx "people can still sign in" <<<"$output" || fail "sign-in stops when the columns are gone: ${output}"

refused="passwords are not refused"
must_fail "no trigger" "$refused" "drop function private.keep_no_password() cascade;"
# Only the table's owner may switch it off, so these two use the local superuser.
must_fail "the trigger off" "$refused" "alter table auth.users disable trigger keep_no_password;" supabase_admin
must_fail "a trigger that fires only on a replica" "$refused" \
  "alter table auth.users enable replica trigger keep_no_password;" supabase_admin
must_fail "a function that keeps the password" "$refused" \
  "create or replace function private.keep_no_password() returns trigger language plpgsql as 'begin return new; end';"

must_fail "a trigger that names a column" "$refused" \
  "drop trigger keep_no_password on auth.users;
  create trigger keep_no_password before insert or update of email on auth.users for each row execute function private.keep_no_password();" \
  supabase_admin

changes="email changes are not refused"
must_fail "no email-change trigger" "$changes" "drop function private.refuse_email_change() cascade;"
must_fail "the email-change trigger off" "$changes" "alter table auth.users disable trigger refuse_email_change;" supabase_admin
must_fail "a function that accepts email changes" "$changes" \
  "create or replace function private.refuse_email_change() returns trigger language plpgsql as 'begin return new; end';"

# An account from before the triggers.
drop_both="drop function private.keep_no_password() cascade; drop function private.refuse_email_change() cascade;"
triggers_only="$(sed '/^-- What was there before/,$d' "$migration")"
must_fail "an account with a password" "1 account(s) have a password" \
  "${drop_both}
  update auth.users set encrypted_password = null;
  insert into auth.users (id, email, encrypted_password) values ('${user_id}', 'launch-check@example.test', 'not-a-real-hash');
  ${triggers_only}"
must_fail "a waiting email change" "1 email change(s) are waiting" \
  "${drop_both}
  insert into auth.users (id, email, email_change) values ('${user_id}', 'launch-check@example.test', 'other@example.test');
  ${triggers_only}"
must_fail "a session started with a password" "1 session(s) were started with a password" \
  "insert into auth.users (id, email) values ('${user_id}', 'launch-check@example.test');
  insert into auth.sessions (id, user_id, created_at, updated_at) values ('${user_id}', '${user_id}', now(), now());
  insert into auth.mfa_amr_claims (id, session_id, created_at, updated_at, authentication_method)
    values (gen_random_uuid(), '${user_id}', now(), now(), 'password');"

echo "ok   launch sign-in check (passes with the migration; fails without either trigger, with one off or changed, and with a stored password, a password session or a waiting email change)"
