#!/usr/bin/env bash
# SEC-001 (architecture 8.1): the sign-in settings in supabase/config.toml stay safe. Run by check-release-config.sh, so
# in `pnpm test`: no network, no database. The hosted project's own settings: check-hosted-sign-in.sh.
# Usage: check-sign-in-config.sh [config file]   (another file only in test-sign-in-settings-check.sh)
set -euo pipefail

cd "$(dirname "$0")/.."
config="${1:-supabase/config.toml}"
[ -f "$config" ] || { echo "@tothe100/backend: FAILED sign-in config: no file ${config}"; exit 1; }

failed=0
fail() {
  echo "@tothe100/backend: FAILED sign-in config: $1"
  failed=1
}

# The value of one setting in one section, without quotes. Empty when the setting is missing or commented out.
value() {
  awk -v section="[$1]" -v key="$2" '
    /^\[/ { inside = ($0 == section); next }
    inside && $1 == key && $2 == "=" { gsub(/"/, "", $3); print $3; exit }
  ' "$config"
}

must_be() {
  local found
  found="$(value "$1" "$2")"
  [ "$found" = "$3" ] || fail "[$1] $2 must be $3 (found: ${found:-nothing})"
}

# Whole seconds from $3 to $4. A value written in another form ("1m0s") counts as unreadable, so it fails.
must_be_seconds() {
  local found
  found="$(value "$1" "$2")"
  found="${found%s}"
  [[ "$found" =~ ^[0-9]{1,6}$ ]] && [ "$found" -ge "$3" ] && [ "$found" -le "$4" ] \
    || fail "[$1] $2 must be $3 to $4 seconds (found: ${found:-nothing})"
}

must_be auth enable_signup true
must_be auth.email enable_signup true
must_be auth.email enable_confirmations true
must_be auth.email secure_password_change true
must_be auth.email double_confirm_changes true
must_be_seconds auth.email otp_expiry 60 600
must_be_seconds auth.email max_frequency 60 600
must_be auth.email otp_length 6
must_be auth enable_anonymous_sign_ins false
must_be auth enable_manual_linking false
must_be auth.sms enable_signup false

[ "$failed" = "0" ] || exit 1
echo "@tothe100/backend: sign-in config OK (addresses are confirmed, codes last 10 minutes at most, one email a minute)"
