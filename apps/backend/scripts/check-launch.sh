#!/usr/bin/env bash
# Launch check for a hosted Supabase project (Dr. Fatima's consent ruling, 30 Nov 2026, required change 2).
# Run before the first real users, and before every release that points the app at a new project:
#   1. the repo's backend config switches nothing on (scripts/check-release-config.sh);
#   2. the project's edge function secrets do not include AI_ALLOW_FAKE_VENDOR at all;
#   3. the project's real sign-in settings are safe (scripts/check-hosted-sign-in.sh; architecture 8.1, SEC-001);
#   4. no account can have a password or change its address (scripts/check-launch-sign-in.sql);
#   5. no `consents` row has major version 0, no health row is dated or unparseable, and every market's
#      health-consent floor and the buddy-sharing floor are at least 1 (scripts/check-launch-consents.sql; architecture 13.4).
#
# Usage (from apps/backend; the token is from the dashboard, Account, Access Tokens, and serves the CLI too):
#   read -rs SUPABASE_ACCESS_TOKEN && export SUPABASE_ACCESS_TOKEN   # paste the token, then Enter
#   DATABASE_URL='postgresql://postgres.<ref>@<pooler host>:5432/postgres' bash scripts/check-launch.sh --project-ref <ref>
# Leave the password out of DATABASE_URL: psql asks for it, so it stays out of shell history.
# psql asks twice. Needs psql (brew install libpq) and jq. Every step must pass; a step that cannot run is a failure, never a skip.
#
# AI_CONSENT_REQUIRED_MAJOR is not read here: `supabase secrets list` shows names, not values. It needs no check of
# its own because ai-extract refuses to start with 0 unless AI_VENDOR=fake and AI_ALLOW_FAKE_VENDOR=1
# (functions/_shared/aiConsent.ts), and step 2 proves the flag is absent.
set -euo pipefail

cd "$(dirname "$0")/.."

project_ref=""
while [ $# -gt 0 ]; do
  case "$1" in
    --project-ref) project_ref="${2:-}"; shift 2 ;;
    *) echo "unknown argument: $1"; exit 2 ;;
  esac
done

stop() {
  echo "@tothe100/backend: launch check FAILED: $1"
  exit 1
}

[ -n "$project_ref" ] || stop "--project-ref <ref> is required"
[ -n "${DATABASE_URL:-}" ] || stop "DATABASE_URL is not set (Supabase dashboard, Connect, session pooler; no password)"
command -v supabase >/dev/null 2>&1 || stop "Supabase CLI not installed"
command -v psql >/dev/null 2>&1 || stop "psql not installed (brew install libpq)"

echo "@tothe100/backend: 1/5 repo backend config"
bash scripts/check-release-config.sh

echo "@tothe100/backend: 2/5 edge function secrets of ${project_ref}"
secrets="$(supabase secrets list --project-ref "$project_ref")" || stop "could not list the project's secrets"
# Not `echo ... | grep -q`: with pipefail a match can count as "not found" (RF-331).
if grep -qw 'AI_ALLOW_FAKE_VENDOR' <<<"$secrets"; then
  stop "AI_ALLOW_FAKE_VENDOR is set on ${project_ref}; remove it: supabase secrets unset AI_ALLOW_FAKE_VENDOR --project-ref ${project_ref}"
fi
echo "@tothe100/backend: AI_ALLOW_FAKE_VENDOR is not set"

echo "@tothe100/backend: 3/5 sign-in settings of ${project_ref}"
bash scripts/check-hosted-sign-in.sh "$project_ref" || stop "unsafe or unreadable sign-in settings"

echo "@tothe100/backend: 4/5 no passwords, no email changes"
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -X -q -f scripts/check-launch-sign-in.sql || stop "a password or an email change is possible, or the database could not be reached"

echo "@tothe100/backend: 5/5 consents with major version 0 and health-consent floors"
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -X -q -f scripts/check-launch-consents.sql || stop "test consents or low health-consent floors found, or the database could not be reached"

echo "@tothe100/backend: launch check OK for ${project_ref}"
