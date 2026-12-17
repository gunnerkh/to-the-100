#!/usr/bin/env bash
# Two simulated phones on one account, against the local Supabase stack (src/sync/twoDevices.integration.test.ts).
# Needs the full stack (API and Auth), not only the database:
#   cd apps/backend && supabase start
# The keys are the local stack's own development keys, read from `supabase status`; they are never written to a file.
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

export SYNC_TEST_SUPABASE_URL="$(value API_URL)"
# The new API keys (RF-98): publishable (RLS applies) and secret (bypasses RLS). Never the legacy JWT keys.
export SYNC_TEST_PUBLISHABLE_KEY="$(value PUBLISHABLE_KEY)"
export SYNC_TEST_SECRET_KEY="$(value SECRET_KEY)"

if [ -z "$SYNC_TEST_SUPABASE_URL" ] || [ -z "$SYNC_TEST_PUBLISHABLE_KEY" ] || [ -z "$SYNC_TEST_SECRET_KEY" ]; then
  echo "Could not read the API URL and keys from 'supabase status'. Is the full stack running (supabase start)?"
  exit 1
fi

exec npx jest src/sync/twoDevices.integration.test.ts --testTimeout=120000 "$@"
