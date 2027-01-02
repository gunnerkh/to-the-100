#!/usr/bin/env bash
# Tests the two checks of the sign-in settings (SEC-001, architecture 8.1), one wrong setting at a time:
#   - check-sign-in-config.sh with changed copies of config.toml;
#   - check-hosted-sign-in.sh with stand-in answers from a fake `curl`: nothing leaves this machine.
# No network, no database. Part of `pnpm test`.
set -euo pipefail

cd "$(dirname "$0")/.."
command -v jq >/dev/null 2>&1 || { echo "FAIL sign-in settings check: jq not installed"; exit 1; }
work_dir="$(mktemp -d)"
trap 'rm -rf "$work_dir"' EXIT

fail() {
  echo "FAIL sign-in settings check: $1"
  exit 1
}

# config.toml ------------------------------------------------------------------------------------------------------

config_check() {
  bash scripts/check-sign-in-config.sh "$1" >"$work_dir/output" 2>&1
}

config_check supabase/config.toml || fail "config.toml fails: $(cat "$work_dir/output")"

# "section|setting|wrong value"; an empty value removes the line.
config_cases='auth.email|enable_confirmations|false
auth.email|enable_confirmations|
auth.email|secure_password_change|false
auth.email|double_confirm_changes|false
auth.email|otp_expiry|3600
auth.email|otp_expiry|0
auth.email|otp_expiry|
auth.email|max_frequency|"1s"
auth.email|max_frequency|"1m0s"
auth.email|max_frequency|
auth.email|otp_length|4
auth.email|enable_signup|false
auth|enable_signup|false
auth|enable_anonymous_sign_ins|true
auth|enable_manual_linking|true
auth.sms|enable_signup|true'

while IFS='|' read -r section key wrong; do
  awk -v section="[$section]" -v key="$key" -v wrong="$wrong" '
    /^\[/ { inside = ($0 == section) }
    inside && $1 == key { if (wrong != "") print key " = " wrong; next }
    { print }
  ' supabase/config.toml >"$work_dir/config.toml"
  if config_check "$work_dir/config.toml"; then fail "config.toml passed with [$section] $key = ${wrong:-nothing}"; fi
  [ "$(grep -c "FAILED" "$work_dir/output")" = "1" ] && grep -qF "[$section] $key" "$work_dir/output" \
    || fail "[$section] $key = ${wrong:-nothing} was not the one setting named: $(cat "$work_dir/output")"
done <<<"$config_cases"

# The hosted project -----------------------------------------------------------------------------------------------

project_ref="abcdefghijklmnopqrst"
token="stand-in-token"
secret="stand-in-smtp-password"

# The fake curl writes $STAND_IN_BODY where -o says and answers $STAND_IN_STATUS, or fails when that is "none". It
# refuses another address, and a token in its arguments.
mkdir "$work_dir/bin"
cat >"$work_dir/bin/curl" <<'FAKE'
#!/usr/bin/env bash
case "$*" in *"$STAND_IN_TOKEN"*) echo "token in the arguments" >&2; exit 90 ;; esac
[ "${!#}" = "$STAND_IN_URL" ] || exit 91
[ "$STAND_IN_STATUS" = "none" ] && exit 28
while [ $# -gt 0 ]; do
  [ "$1" = "-o" ] && cp "$STAND_IN_BODY" "$2"
  [ "$1" = "-H" ] && { grep -qx "authorization: Bearer $STAND_IN_TOKEN" "${2#@}" || exit 92; }
  shift
done
printf '%s' "$STAND_IN_STATUS"
FAKE
chmod +x "$work_dir/bin/curl"

hosted_check() {
  PATH="$work_dir/bin:$PATH" SUPABASE_ACCESS_TOKEN="$token" STAND_IN_TOKEN="$token" STAND_IN_BODY="$1" STAND_IN_STATUS="$2" \
    STAND_IN_URL="https://api.supabase.com/v1/projects/${project_ref}/config/auth" \
    bash scripts/check-hosted-sign-in.sh "$project_ref" ${3:+"$3"} >"$work_dir/output" 2>&1
}

safe="$work_dir/safe.json"
cat >"$safe" <<JSON
{
  "disable_signup": false,
  "external_email_enabled": true,
  "site_url": "https://${project_ref}.supabase.co",
  "uri_allow_list": "",
  "hook_send_email_enabled": false,
  "mailer_autoconfirm": false,
  "mailer_allow_unverified_email_sign_ins": false,
  "mailer_secure_email_change_enabled": true,
  "security_update_password_require_reauthentication": true,
  "mailer_otp_exp": 600,
  "mailer_otp_length": 6,
  "smtp_max_frequency": 60,
  "smtp_pass": "${secret}",
  "rate_limit_verify": 30,
  "rate_limit_otp": 30,
  "external_anonymous_users_enabled": false,
  "external_phone_enabled": false,
  "external_web3_solana_enabled": false,
  "external_web3_ethereum_enabled": false,
  "saml_enabled": false,
  "passkey_enabled": false,
  "custom_oauth_enabled": false,
  "oauth_server_enabled": false,
  "security_manual_linking_enabled": false,
  "mailer_templates_magic_link_content": "<p>{{ .Token }}</p>",
  "mailer_templates_confirmation_content": "<p>{{ .Token }}</p>"
}
JSON
# Every provider Supabase offers today, off.
providers="apple azure bitbucket discord facebook figma github gitlab google kakao keycloak
  linkedin_oidc notion slack slack_oidc spotify twitch twitter workos x zoom"
for provider in $providers; do
  jq ".external_${provider}_enabled = false" "$safe" >"$work_dir/next.json"
  mv "$work_dir/next.json" "$safe"
done
hosted_check "$safe" 200 || fail "safe hosted settings fail: $(cat "$work_dir/output")"

# "setting|wrong value (JSON)". Each setting is also tried as null and left out, below.
hosted_cases='disable_signup|true
external_email_enabled|false
site_url|"https://example.com"
site_url|"https://*.supabase.co"
site_url|"https://abcdefghijklmnopqrst.supabase.co.example.com"
site_url|"http://localhost:3000"
site_url|""
uri_allow_list|"https://example.com"
uri_allow_list|"https://abcdefghijklmnopqrst.supabase.co/**"
uri_allow_list|"*"
hook_send_email_enabled|true
passkey_enabled|true
custom_oauth_enabled|true
oauth_server_enabled|true
external_a_later_provider_enabled|true
mailer_autoconfirm|true
mailer_allow_unverified_email_sign_ins|true
mailer_secure_email_change_enabled|false
security_update_password_require_reauthentication|false
mailer_otp_exp|3600
mailer_otp_exp|0
mailer_otp_exp|"600"
mailer_otp_length|4
smtp_max_frequency|1
rate_limit_verify|1000
rate_limit_verify|0
rate_limit_otp|1000
external_anonymous_users_enabled|true
external_phone_enabled|true
external_web3_solana_enabled|true
external_web3_ethereum_enabled|true
saml_enabled|true
security_manual_linking_enabled|true
mailer_templates_magic_link_content|"<a href=\"{{ .ConfirmationURL }}\">Sign in</a>"
mailer_templates_confirmation_content|"<a href=\"{{ .ConfirmationURL }}\">Sign in</a>"'

must_refuse() {
  local name="$1" label="$2"
  if hosted_check "$work_dir/wrong.json" 200; then fail "hosted settings passed with ${name} ${label}"; fi
  [ "$(grep -c "FAILED sign-in setting" "$work_dir/output")" = "1" ] && grep -q "setting ${name} " "$work_dir/output" \
    || fail "${name} ${label} was not the one setting named: $(cat "$work_dir/output")"
  if grep -qF -e "$secret" -e "$token" "$work_dir/output"; then fail "a secret was printed"; fi
}

while IFS='|' read -r name wrong; do
  jq --argjson wrong "$wrong" ".${name} = \$wrong" "$safe" >"$work_dir/wrong.json"
  must_refuse "$name" "= ${wrong}"
done <<<"$hosted_cases"
for provider in $providers; do
  jq ".external_${provider}_enabled = true" "$safe" >"$work_dir/wrong.json"
  must_refuse "external_${provider}_enabled" "= true"
done
for name in $(jq -r 'keys[] | select(. != "smtp_pass")' "$safe"); do
  jq ".${name} = null" "$safe" >"$work_dir/wrong.json"
  must_refuse "$name" "= null"
  jq "del(.${name})" "$safe" >"$work_dir/wrong.json"
  must_refuse "$name" "left out"
done

# Before a restored server opens: sign-ins must be off, and every other setting as usual.
closed="$work_dir/closed.json"
jq '.disable_signup = true | .external_email_enabled = false' "$safe" >"$closed"
hosted_check "$closed" 200 --sign-ins-off || fail "a closed server with safe settings fails: $(cat "$work_dir/output")"
if hosted_check "$closed" 200; then fail "passed with sign-ins off"; fi
for change in '.disable_signup = false' '.external_email_enabled = true' '.disable_signup = null' '.mailer_autoconfirm = true' \
  '.external_google_enabled = true'; do
  jq "$change" "$closed" >"$work_dir/wrong.json"
  if hosted_check "$work_dir/wrong.json" 200 --sign-ins-off; then fail "a closed server passed with ${change}"; fi
  [ "$(grep -c "FAILED sign-in setting" "$work_dir/output")" = "1" ] || fail "${change}: not one setting named: $(cat "$work_dir/output")"
done
if hosted_check "$safe" 200 --sign-in-off; then fail "passed with an unknown argument"; fi

# "Could not read" is a failure, even when the body looks safe.
for http_status in none 401 403 404 429 500; do
  if hosted_check "$safe" "$http_status"; then fail "passed when the API answered ${http_status}"; fi
done
for body in '' '[]' 'null' '<html></html>' '{}' '{"mailer_autoconfirm": false'; do
  printf '%s' "$body" >"$work_dir/unreadable"
  if hosted_check "$work_dir/unreadable" 200; then fail "passed with the answer '${body}'"; fi
done
if (token="" && hosted_check "$safe" 200); then fail "passed without an access token"; fi
if (project_ref="../other" && hosted_check "$safe" 200); then fail "passed with a bad project ref"; fi

# check-launch.sh as a whole, with a stand-in `supabase` and `psql`: it stops at each sign-in check that fails.
cat >"$work_dir/bin/supabase" <<'FAKE'
#!/usr/bin/env bash
echo "NAME"
[ -z "${STAND_IN_SECRET:-}" ] || { echo "$STAND_IN_SECRET"; seq -f 'MADE_UP_SECRET_%.0f' 1 50000; }
FAKE
cat >"$work_dir/bin/psql" <<'FAKE'
#!/usr/bin/env bash
[ "${!#}" != "${STAND_IN_FAILING_SQL:-}" ] || exit 3
FAKE
chmod +x "$work_dir/bin/supabase" "$work_dir/bin/psql"

launch_check() {
  PATH="$work_dir/bin:$PATH" SUPABASE_ACCESS_TOKEN="$token" STAND_IN_TOKEN="$token" STAND_IN_BODY="$1" STAND_IN_STATUS=200 \
    STAND_IN_URL="https://api.supabase.com/v1/projects/${project_ref}/config/auth" STAND_IN_FAILING_SQL="${2:-}" \
    DATABASE_URL="postgresql://stand-in.invalid/postgres" \
    bash scripts/check-launch.sh --project-ref "$project_ref" >"$work_dir/output" 2>&1
}

launch_check "$safe" || fail "check-launch.sh fails on a safe project: $(cat "$work_dir/output")"
jq '.mailer_autoconfirm = true' "$safe" >"$work_dir/wrong.json"
if launch_check "$work_dir/wrong.json"; then fail "check-launch.sh passed with unsafe sign-in settings"; fi
if launch_check "$safe" scripts/check-launch-sign-in.sql; then fail "check-launch.sh passed when a password was possible"; fi
# RF-331: with a list longer than a pipe holds, `| grep -q` would miss the first name every time.
if STAND_IN_SECRET=AI_ALLOW_FAKE_VENDOR launch_check "$safe"; then fail "check-launch.sh passed with the fake vendor in a long list of secrets"; fi
grep -q "AI_ALLOW_FAKE_VENDOR is set on" "$work_dir/output" || fail "check-launch.sh failed for another reason: $(cat "$work_dir/output")"
STAND_IN_SECRET=ANOTHER launch_check "$safe" || fail "check-launch.sh fails on a long list of safe secrets: $(cat "$work_dir/output")"

echo "ok   sign-in settings check (config.toml and stand-in hosted answers; each wrong, null or missing setting fails alone, and so does an answer that can't be read)"
