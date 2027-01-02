#!/usr/bin/env bash
# Release check on the repo's backend config (Dr. Fatima's consent ruling, 30 Nov 2026, required change 2).
# The AI settings in git must never turn on the fake vendor or accept test consents (major 0) on a hosted project:
#   1. supabase/functions/.env.example leaves AI_VENDOR, AI_ALLOW_FAKE_VENDOR and AI_CONSENT_REQUIRED_MAJOR empty.
#   2. supabase/config.toml sets none of the AI settings (secrets never go in that file).
#   3. No tracked file sets AI_ALLOW_FAKE_VENDOR=1 or AI_CONSENT_REQUIRED_MAJOR=0 outside the local test runs listed
#      below (so no CI workflow, deploy config or committed env file does).
#   4. RF-107: both sign-in email templates (magic_link, confirmation) exist and show {{ .Token }}.
#   5. SEC-001: the sign-in settings in config.toml are safe (scripts/check-sign-in-config.sh).
# The hosted project's own secrets are checked by scripts/check-launch.sh. Runs in `pnpm test`: no network, no
# database, only files tracked by git (a git-ignored local .env may set the flag).
set -euo pipefail

cd "$(dirname "$0")/.."
backend_root="$(pwd)"
repo_root="$(git rev-parse --show-toplevel)"

failed=0
fail() {
  echo "@tothe100/backend: FAILED release config: $1"
  failed=1
}

ai_settings='AI_VENDOR|AI_ALLOW_FAKE_VENDOR|AI_CONSENT_REQUIRED_MAJOR'

comment_line='^[[:space:]]*(#|//|/?\*)'
# Does a line that is not a comment match? Not `grep -v ... | grep -q`: grep -q stops at the first match, and when the
# other grep is still writing, pipefail turns the match into "not found", so a wrong setting passes (RF-331).
sets() { # pattern, comment pattern, file
  local lines
  lines="$(grep -vE "$2" "$3" || true)"
  grep -qE "$1" <<<"$lines"
}

# 1. The example env file: every AI setting empty, so copying it never switches anything on.
env_example="supabase/functions/.env.example"
for name in AI_VENDOR AI_ALLOW_FAKE_VENDOR AI_CONSENT_REQUIRED_MAJOR; do
  value="$(sed -n "s/^${name}=//p" "$env_example")"
  [ -z "$value" ] || fail "${env_example} sets ${name}=${value}; leave it empty"
done

# 2. config.toml is pushed to hosted projects; AI settings belong in `supabase secrets set` only.
if sets "$ai_settings" '^[[:space:]]*#' supabase/config.toml; then
  fail "supabase/config.toml mentions ${ai_settings//|/, }; set them with 'supabase secrets set', never in config.toml"
fi

# 3. Tracked files that switch on test behaviour. Comments, docs and unit tests may name the values.
local_test_runs=(
  'apps/mobile/scripts/test-ai-integration.sh'
  'apps/backend/scripts/check-release-config.sh'
)
switches_on="AI_ALLOW_FAKE_VENDOR['\"]?[[:space:]]*[=:][[:space:]]*['\"]?1|AI_CONSENT_REQUIRED_MAJOR['\"]?[[:space:]]*[=:][[:space:]]*['\"]?0"

is_local_test_run() {
  local path="$1" allowed
  for allowed in "${local_test_runs[@]}"; do [ "$path" = "$allowed" ] && return 0; done
  return 1
}

while IFS= read -r path; do
  case "$path" in
    *.md | *.test.ts | *.test.tsx) continue ;;
  esac
  is_local_test_run "$path" && continue
  if sets "$switches_on" "$comment_line" "${repo_root}/${path}"; then
    fail "${path} sets AI_ALLOW_FAKE_VENDOR=1 or AI_CONSENT_REQUIRED_MAJOR=0 (local test runs only, listed in ${0##*/})"
  fi
done < <(git -C "$repo_root" ls-files | grep -v '^$' | while IFS= read -r tracked; do
  [ -f "${repo_root}/${tracked}" ] && grep -lIE "$ai_settings" "${repo_root}/${tracked}" >/dev/null 2>&1 && echo "$tracked"
done)

cd "$backend_root"

# 4. RF-107: the app signs in with a 6-digit email code (platform-auth verifyOtp). Both sign-in emails (magic_link for
#    existing users, confirmation for new ones) must use a template whose body shows {{ .Token }}; without one the
#    stack sends a link only and nobody can sign in.
for kind in magic_link confirmation; do
  template_path="$(awk -v section="[auth.email.template.${kind}]" '
    $0 == section { inside = 1; next }
    /^\[/ { inside = 0 }
    inside && $1 == "content_path" { gsub(/"/, "", $3); print $3; exit }
  ' supabase/config.toml)"
  template_file="${template_path#./}"
  if [ -z "$template_path" ]; then
    fail "supabase/config.toml has no [auth.email.template.${kind}] content_path; the sign-in email must show the code (RF-107)"
  elif [ ! -f "$template_file" ]; then
    fail "the ${kind} template ${template_path} does not exist"
  elif ! grep -qF '{{ .Token }}' "$template_file"; then
    fail "the ${kind} template ${template_path} does not show {{ .Token }} (RF-107)"
  fi
done

# 5. SEC-001: sign-in settings.
bash scripts/check-sign-in-config.sh || failed=1

[ "$failed" = "0" ] || exit 1
echo "@tothe100/backend: release config OK (no fake vendor or test consents switched on in tracked files; sign-in emails show the code)"
