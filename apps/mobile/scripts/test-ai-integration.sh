#!/usr/bin/env bash
# The real AI client against the local edge functions with the fake vendor (src/aiExtract.integration.test.ts).
# Needs the full local stack (API, Auth, edge runtime):
#   cd apps/backend && supabase start
# This script serves `quota` and `ai-extract` with AI_VENDOR=fake and AI_ALLOW_FAKE_VENDOR=1 from a temporary env
# file (deleted on exit), runs the test, then stops the function server. The keys are the local stack's own
# development keys, read from `supabase status`; they are never written to a file.
set -euo pipefail

cd "$(dirname "$0")/.."

command -v supabase >/dev/null 2>&1 || { echo "Supabase CLI not installed"; exit 1; }

status="$(cd ../backend && supabase status -o env 2>/dev/null)" || {
  echo "Local Supabase is not running. Start it with: cd apps/backend && supabase start"
  exit 1
}

value() {
  echo "$status" | sed -n "s/^$1=\"\{0,1\}\([^\"]*\)\"\{0,1\}$/\1/p"
}

export AI_TEST_SUPABASE_URL="$(value API_URL)"
export AI_TEST_ANON_KEY="$(value ANON_KEY)"
export AI_TEST_SERVICE_ROLE_KEY="$(value SERVICE_ROLE_KEY)"

if [ -z "$AI_TEST_SUPABASE_URL" ] || [ -z "$AI_TEST_ANON_KEY" ] || [ -z "$AI_TEST_SERVICE_ROLE_KEY" ]; then
  echo "Could not read the API URL and keys from 'supabase status'. Is the full stack running (supabase start)?"
  exit 1
fi

env_file="$(mktemp "${TMPDIR:-/tmp}/ai-functions-env.XXXXXX")"
log_file="$(mktemp "${TMPDIR:-/tmp}/ai-functions-log.XXXXXX")"
printf 'AI_VENDOR=fake\nAI_ALLOW_FAKE_VENDOR=1\nAI_CONSENT_REQUIRED_MAJOR=0\n' > "$env_file"

# Known blocker (30 Nov 2026): Supabase CLI 2.78's edge runtime refuses supabase/functions/deno.lock (lockfile v5,
# written by Deno 2.5+) with "Unsupported lockfile version '5'", even with another --import-map. Upgrade the CLI
# (v3 ships a newer edge runtime) before this script can pass; see apps/backend/README "Not yet verified".
(cd ../backend && exec supabase functions serve --env-file "$env_file" >"$log_file" 2>&1) &
serve_pid=$!

cleanup() {
  kill "$serve_pid" 2>/dev/null || true
  wait "$serve_pid" 2>/dev/null || true
  rm -f "$env_file" "$log_file"
}
trap cleanup EXIT

# Ready when the function answers at all (405 for GET); up to 90 seconds for the first image pull and bundle.
for _ in $(seq 1 90); do
  code="$(curl -s -o /dev/null -w '%{http_code}' "$AI_TEST_SUPABASE_URL/functions/v1/quota" -H "apikey: $AI_TEST_ANON_KEY" -H "authorization: Bearer $AI_TEST_ANON_KEY" || true)"
  if [ "$code" = "405" ]; then break; fi
  if ! kill -0 "$serve_pid" 2>/dev/null; then
    echo "supabase functions serve stopped:"; cat "$log_file"; exit 1
  fi
  sleep 1
done
if [ "${code:-}" != "405" ]; then
  echo "The edge functions did not start (last HTTP status ${code:-none}):"; cat "$log_file"; exit 1
fi

npx jest src/aiExtract.integration.test.ts --testTimeout=60000 "$@"
