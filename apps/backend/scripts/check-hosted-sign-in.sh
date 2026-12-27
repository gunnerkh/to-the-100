#!/usr/bin/env bash
# SEC-001 (architecture 8.1): reads a hosted project's real sign-in settings from Supabase's management API and fails
# when one is unsafe. Run by check-launch.sh. It changes nothing.
# Usage: SUPABASE_ACCESS_TOKEN=... bash scripts/check-hosted-sign-in.sh <project ref> [--sign-ins-off]
# --sign-ins-off: before a restored server opens (README, "Restoring a backup", step 11). Sign-ups and the email provider must
# then be off, and everything else is checked as usual.
#
# A setting that is missing or null fails like a wrong one: what could not be read was not checked. The answer also
# holds secrets (the email service's password), so it stays in a private temporary folder and only the names of wrong
# settings are printed.
set -euo pipefail

stop() {
  echo "@tothe100/backend: sign-in settings check FAILED: $1"
  exit 1
}

project_ref="${1:-}"
[[ "$project_ref" =~ ^[a-z]{20}$ ]] || stop "give the project ref (20 lower-case letters)"
case "${2:-}" in
  "") sign_ins="on" ;;
  --sign-ins-off) sign_ins="off" ;;
  *) stop "unknown argument: $2" ;;
esac
[ -n "${SUPABASE_ACCESS_TOKEN:-}" ] \
  || stop "SUPABASE_ACCESS_TOKEN is not set (Supabase dashboard, Account, Access Tokens; 'supabase login' does not set it)"
for tool in curl jq; do command -v "$tool" >/dev/null 2>&1 || stop "$tool not installed"; done

umask 077
work_dir="$(mktemp -d)"
trap 'rm -rf "$work_dir"' EXIT
settings="$work_dir/settings.json"

# The token goes in through a file, so it is never in a process list.
printf 'authorization: Bearer %s\n' "$SUPABASE_ACCESS_TOKEN" >"$work_dir/headers"
http_status="$(curl -s --max-time 30 -o "$settings" -w '%{http_code}' -H "@$work_dir/headers" \
  "https://api.supabase.com/v1/projects/${project_ref}/config/auth")" || stop "could not reach the management API"
[ "$http_status" = "200" ] || stop "the management API answered HTTP ${http_status}"
jq -e 'type == "object"' "$settings" >/dev/null 2>&1 || stop "the management API's answer is not a settings object"

# One rule per line: the setting, a jq condition that is true only for a safe value, and what to set.
# The two URLs: every email with a link sends the session to one of them, so they
# name only the project's own address. The app uses no links and no redirects.
rules="$(cat <<'RULES'
hook_send_email_enabled|. == false|Send Email hook: off (it would replace our emails)
site_url|. == "https://\($ref).supabase.co"|Site URL: the own address of the project, https://<project ref>.supabase.co
uri_allow_list|. == ""|Redirect URLs: none
mailer_autoconfirm|. == false|Confirm email: on
mailer_allow_unverified_email_sign_ins|. == false|sign-in with an unconfirmed address: off
mailer_secure_email_change_enabled|. == true|Secure email change: on
security_update_password_require_reauthentication|. == true|Secure password change: on
mailer_otp_exp|type == "number" and . >= 60 and . <= 600|Email OTP expiration: 60 to 600 seconds
mailer_otp_length|. == 6|Email OTP length: 6
smtp_max_frequency|type == "number" and . >= 60|time between two emails to one person: 60 seconds or more
rate_limit_verify|type == "number" and . >= 1 and . <= 30|token verifications in 5 minutes: 30 at most
rate_limit_otp|type == "number" and . >= 1 and . <= 30|sign-ups and sign-ins in 5 minutes: 30 at most
external_anonymous_users_enabled|. == false|Anonymous sign-ins: off
external_phone_enabled|. == false|Phone provider: off
external_web3_solana_enabled|. == false|Web3 (Solana): off
external_web3_ethereum_enabled|. == false|Web3 (Ethereum): off
saml_enabled|. == false|SAML: off
passkey_enabled|. == false|Passkeys: off
custom_oauth_enabled|. == false|Custom providers: off
oauth_server_enabled|. == false|OAuth server: off
security_manual_linking_enabled|. == false|Manual linking: off
mailer_templates_magic_link_content|type == "string" and test("\\{\\{ *\\.Token *\\}\\}")|the Magic Link email shows {{ .Token }}
mailer_templates_confirmation_content|type == "string" and test("\\{\\{ *\\.Token *\\}\\}")|the Confirm signup email shows {{ .Token }}
RULES
)"
# People can get in at all, or nobody can yet.
if [ "$sign_ins" = "on" ]; then
  rules+=$'\n''disable_signup|. == false|Allow new users to sign up: on'
  rules+=$'\n''external_email_enabled|. == true|Email provider: on'
else
  rules+=$'\n''disable_signup|. == true|Allow new users to sign up: off until the restored server opens'
  rules+=$'\n''external_email_enabled|. == false|Email provider: off until the restored server opens'
fi

# The providers the app doesn't use, by name, so that one missing from the answer fails, and any other one that the answer
# has, so that a provider Supabase adds later fails when it is on.
unused_providers="apple azure bitbucket discord facebook figma github gitlab google kakao keycloak linkedin_oidc notion slack
  slack_oidc spotify twitch twitter workos x zoom"
for provider in $unused_providers; do
  rules+=$'\n'"external_${provider}_enabled|. == false|this provider: off"
done
while read -r name; do
  grep -q "^${name}|" <<<"$rules" || rules+=$'\n'"${name}|. == false|this provider: off"
done < <(jq -r 'keys[] | select(test("^external_[a-z0-9_]+_enabled$"))' "$settings")

failed=0
while IFS='|' read -r name condition wanted; do
  if ! jq -e --arg ref "$project_ref" ".${name} | ${condition}" "$settings" >/dev/null 2>&1; then
    echo "@tothe100/backend: FAILED sign-in setting ${name} (wrong, or not in the answer). Needed: ${wanted}"
    failed=1
  fi
done <<<"$rules"

[ "$failed" = "0" ] || stop "fix the settings above (README, \"Sign-in settings\"), then run the check again"
echo "@tothe100/backend: sign-in settings of ${project_ref} OK (sign-ins are ${sign_ins})"
