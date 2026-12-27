#!/usr/bin/env bash
# SEC-001 (architecture 8.1): nobody gets into an account by registering its email address with a password or by
# changing another account's address to it, and the code by email works. Runs
# packages/platform-auth/src/signInTakeover.integration.test.ts against the running local stack, which needs Auth, the
# gateway, the mail catcher and Postgres (`supabase start`).
#
# It also starts a second auth server on the same database with the settings from before the fix (no confirmations, one
# second between emails), so every run proves that the test still sees a takeover. That server listens on this machine
# only and is removed at the end. No key, token or code is printed.
set -euo pipefail

cd "$(dirname "$0")/.."
# shellcheck source=lib/docker-timeout.sh
source scripts/lib/docker-timeout.sh

fail() {
  echo "@tothe100/backend sign-in takeover: FAILED: $1"
  exit 1
}

command -v supabase >/dev/null 2>&1 || fail "Supabase CLI not installed"
command -v docker >/dev/null 2>&1 || fail "Docker not installed"

project_id="$(sed -n 's/^project_id = "\(.*\)"/\1/p' supabase/config.toml)"
auth_container="supabase_auth_${project_id}"
old_settings_container="${auth_container}_old_settings"
work_dir="$(mktemp -d)"

cleanup() {
  rm -rf "$work_dir"
  # The test switches the triggers off and on again. An interrupted run would leave this database without them.
  docker_psql "supabase_db_${project_id}" -U supabase_admin -c "alter table auth.users enable trigger keep_no_password;" \
    -c "alter table auth.users enable trigger refuse_email_change;" >/dev/null 2>&1 </dev/null \
    || echo "@tothe100/backend sign-in takeover: could not switch the triggers on auth.users on again. Run 'supabase db reset'."
  docker rm -f "$old_settings_container" >/dev/null 2>&1 || true
}
trap cleanup EXIT

status="$(supabase status -o env 2>/dev/null)" || fail "the local stack is not running (cd apps/backend && supabase start)"
value() {
  echo "$status" | sed -n "s/^$1=\"\{0,1\}\([^\"]*\)\"\{0,1\}$/\1/p"
}

# The running container keeps the settings it was started with, so an old stack would test old settings.
inspect() {
  run_with_timeout "$docker_timeout_seconds" docker inspect "$auth_container" --format "$1"
}
umask 077
inspect '{{range .Config.Env}}{{println .}}{{end}}' | grep -E '^(GOTRUE_|API_EXTERNAL_URL=)' >"$work_dir/current.env" \
  || fail "could not read the settings of ${auth_container}"
grep -vE '^(GOTRUE_MAILER_AUTOCONFIRM|GOTRUE_SMTP_MAX_FREQUENCY)=' "$work_dir/current.env" >"$work_dir/old.env"
printf 'GOTRUE_MAILER_AUTOCONFIRM=true\nGOTRUE_SMTP_MAX_FREQUENCY=1s\n' >>"$work_dir/old.env"

docker rm -f "$old_settings_container" >/dev/null 2>&1 || true
docker run -d --name "$old_settings_container" --network "$(inspect '{{range $name, $_ := .NetworkSettings.Networks}}{{$name}}{{end}}')" \
  --env-file "$work_dir/old.env" -p 127.0.0.1::9999 "$(inspect '{{.Config.Image}}')" >/dev/null \
  || fail "could not start the auth server with the old settings"
old_settings_url="http://$(docker port "$old_settings_container" 9999/tcp | head -1)"
for _ in $(seq 1 30); do
  curl -sf -o /dev/null --max-time 2 "${old_settings_url}/health" && ready=1 && break
  sleep 1
done
[ "${ready:-0}" = "1" ] || fail "the auth server with the old settings did not answer"

export TAKEOVER_TEST_AUTH_URL="$(value API_URL)/auth/v1"
export TAKEOVER_TEST_OLD_SETTINGS_AUTH_URL="$old_settings_url"
export TAKEOVER_TEST_PUBLISHABLE_KEY="$(value PUBLISHABLE_KEY)"
export TAKEOVER_TEST_SECRET_KEY="$(value SECRET_KEY)"
export TAKEOVER_TEST_MAIL_URL="$(value MAILPIT_URL)"
export TAKEOVER_TEST_DB_CONTAINER="supabase_db_${project_id}"
# The test skips itself without these, and a skip must not look like a pass.
for name in AUTH_URL PUBLISHABLE_KEY SECRET_KEY MAIL_URL; do
  variable="TAKEOVER_TEST_${name}"
  [ -n "${!variable}" ] || fail "'supabase status' gave no value for ${name}; is the full stack running?"
done

cd ../../packages/platform-auth
npx vitest run src/signInTakeover.integration.test.ts "$@"
