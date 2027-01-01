#!/usr/bin/env bash
# RF-297: what the pgTAP loop (lib/pgtap.sh) counts as a failure. No Docker and no database: `docker` is a stand-in that
# prints what psql would and ends with its status. Called by scripts/test.sh.
set -euo pipefail

cd "$(dirname "$0")/.."
folder="$(mktemp -d "${TMPDIR:-/tmp}/pgtap-run.XXXXXX")"
trap 'rm -rf "$folder"' EXIT
mkdir "$folder/bin"
cat > "$folder/bin/docker" <<'STUB'
#!/usr/bin/env bash
cat >/dev/null
printf '%s\n' "$PSQL_PRINTS"
exit "$PSQL_STATUS"
STUB
chmod +x "$folder/bin/docker"
export PATH="$folder/bin:$PATH"
echo "select 1;" > "$folder/one.test.sql"

# shellcheck source=lib/docker-timeout.sh
source scripts/lib/docker-timeout.sh
# shellcheck source=lib/pgtap.sh
source scripts/lib/pgtap.sh

failed=0
expect() { # what, passes or fails, psql's status, what psql prints
  local result=passes output
  export PSQL_STATUS="$3" PSQL_PRINTS="$4"
  output="$(run_pgtap_files stand-in "$folder/one.test.sql" 2>&1)" || result=fails
  if [ "$result" = "$2" ]; then
    echo "ok   $2: $1"
  else
    failed=1
    echo "FAIL expected '$2': $1"
    sed 's/^/     /' <<<"$output"
  fi
}

expect "every assertion is ok" passes 0 $'1..2\nok 1 - a\nok 2 - b'
expect "the connection is lost after good assertions" fails 2 $'1..2\nok 1 - a\nserver closed the connection unexpectedly'
expect "psql ends with an error and prints nothing" fails 1 ""
expect "psql stops at an SQL error" fails 3 $'ok 1 - a\nERROR:  relation "x" does not exist'
expect "an assertion is not ok" fails 0 $'1..1\nnot ok 1 - a'
expect "the plan is not met" fails 0 $'1..2\nok 1 - a\n# Looks like you planned 2 tests but ran 1'
expect "nothing is asserted, and psql ends well" fails 0 ""
expect "there is a plan and no assertion, and psql ends well" fails 0 "1..2"
expect "Docker doesn't answer in time" fails 124 ""

# A file that fails must not be forgotten when the next one passes.
echo "select 2;" > "$folder/two.test.sql"
cat > "$folder/bin/docker" <<'STUB'
#!/usr/bin/env bash
if grep -q "select 1"; then exit 2; fi
echo "ok 1 - a"
STUB
if run_pgtap_files stand-in "$folder/one.test.sql" "$folder/two.test.sql" >/dev/null 2>&1; then
  failed=1
  echo "FAIL expected 'fails': the first of two files fails"
else
  echo "ok   fails: the first of two files fails"
fi

# The applied migrations can't be read: psql's own message is shown, without what could open the database.
cat > "$folder/bin/docker" <<'STUB'
#!/usr/bin/env bash
echo 'psql: error: connection to server on socket "/tmp/.s.PGSQL.5432" failed: FATAL:  password authentication failed for user "postgres"' >&2
echo 'tried postgresql://postgres:made-up-1@127.0.0.1:5432/postgres' >&2
echo "tried host=127.0.0.1 password=made-up-2 PGPASSWORD='made-up 3'" >&2
exit 2
STUB
status=0
output="$(applied_migrations stand-in 2>&1)" || status=$?
if [ "$status" != "0" ] && grep -q "password authentication failed" <<<"$output" && ! grep -q "made-up" <<<"$output"; then
  echo "ok   fails: the applied migrations can't be read, and psql's message has no password"
else
  failed=1
  echo "FAIL the message when the applied migrations can't be read (status ${status})"
  sed 's/^/     /' <<<"$output"
fi

exit "$failed"
