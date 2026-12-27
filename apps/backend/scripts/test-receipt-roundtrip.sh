#!/usr/bin/env bash
# Account-deletion receipt, end to end on a running local Supabase (architecture 5.4.1, "Local stack" test).
#
# Real Auth, PostgREST, edge runtime and Postgres; no fakes. It:
#   1. starts the local stack if it is not running (Auth, PostgREST, Kong, edge runtime, Postgres only)
#   2. creates a throwaway user and signs it in
#   3. makes a receipt like the phone does (32 random bytes, base64url) and its lowercase hex SHA-256
#   4. calls delete-account with the session token and {"receiptHash": "<hex>"}: 200 "deleted"
#   5. checks the database: exactly one receipt row whose bytes are the hash (this proves the "\\x<hex>" bytea format
#      through PostgREST: a wrong format stores other bytes or trips the 32-byte check), the table has only
#      receipt_hash and created_at, no row mentions the user id, and the auth user is gone
#   6. calls account-deletion-status with NO Authorization header and NO apikey: the receipt answers 200
#      {"status":"deleted"}, a random receipt 200 {"status":"not_found"}
#   7. calls delete-account again: with the old, still valid token 200 "deleted" (#120); with an expired token for
#      the deleted user 401 (the original problem, kept as a regression marker)
#   8. the anon key cannot call account_deletion_receipt_found through PostgREST; the service role can, with "\\x<hex>"
#   9. the edge runtime's logs contain neither receipt nor hash
# Then it removes its own receipt and deletion-log rows. Tokens, keys, the receipt and the sign-in code are never printed.
#
# Skips with exit 0 when the Supabase CLI or Docker is missing, like scripts/test.sh; with REQUIRE_DATABASE=1 a skip
# is a failure. KEEP_STACK=1 leaves a stack this script started running (a stack that was already running is
# always left running).
set -euo pipefail

cd "$(dirname "$0")/.."
# shellcheck source=lib/docker-timeout.sh
source scripts/lib/docker-timeout.sh

prefix="@tothe100/backend receipt round trip"

skip() {
  if [ "${REQUIRE_DATABASE:-0}" = "1" ]; then
    echo "${prefix}: FAILED: required (REQUIRE_DATABASE=1) but $1"
    exit 1
  fi
  echo "${prefix}: SKIPPED: $1"
  exit 0
}

command -v supabase >/dev/null 2>&1 || skip "Supabase CLI not installed"
command -v docker >/dev/null 2>&1 || skip "Docker not installed"
for tool in curl openssl; do
  command -v "$tool" >/dev/null 2>&1 || skip "$tool not installed"
done

info_status=0
run_with_timeout "$docker_timeout_seconds" docker info >/dev/null 2>&1 || info_status=$?
if is_timeout_status "$info_status"; then
  docker_unresponsive_message "docker info" "$docker_timeout_seconds"
  exit 1
fi
[ "$info_status" = "0" ] || skip "Docker is not running"

project_id="$(sed -n 's/^project_id = "\(.*\)"/\1/p' supabase/config.toml)"
db_container="supabase_db_${project_id}"
work_dir="$(mktemp -d)"
started_here=0
failures=0

# Every service except Auth (gotrue), Kong, PostgREST and the edge runtime; Postgres always starts.
excluded="realtime,storage-api,imgproxy,mailpit,postgres-meta,studio,logflare,vector,supavisor"

cleanup() {
  rm -rf "$work_dir"
  if [ "$started_here" = "1" ] && [ "${KEEP_STACK:-0}" != "1" ]; then
    echo "${prefix}: stopping the stack this script started"
    supabase stop --no-backup >/dev/null 2>&1 || true
  fi
}
trap cleanup EXIT

fail() {
  echo "${prefix}: FAIL: $1"
  failures=$((failures + 1))
}

pass() {
  echo "${prefix}: ok: $1"
}

status_value() {
  sed -n "s/^$1=\"\(.*\)\"$/\1/p" "$work_dir/status.env"
}

read_status() {
  supabase status -o env >"$work_dir/status.env" 2>/dev/null
}

# Kong answers only when the API services are up; a db-only start (`supabase db start`) has no API_URL that answers.
api_running() {
  read_status || return 1
  local url
  url="$(status_value API_URL)"
  [ -n "$url" ] && curl -s -o /dev/null --max-time 5 "${url}/auth/v1/health" -H "apikey: $(status_value PUBLISHABLE_KEY)"
}

if ! api_running; then
  echo "${prefix}: starting the local stack (Auth, PostgREST, Kong, edge runtime, Postgres)"
  if run_with_timeout "$docker_timeout_seconds" docker inspect "$db_container" >/dev/null 2>&1; then
    # A db-only stack from `supabase db start`: `supabase start` would report "already running" and add nothing.
    supabase stop --no-backup >/dev/null
  fi
  supabase start -x "$excluded" >/dev/null
  started_here=1
  api_running || { echo "${prefix}: FAILED: the stack started but the API does not answer"; exit 1; }
fi

api_url="$(status_value API_URL)"
publishable_key="$(status_value PUBLISHABLE_KEY)"
secret_key="$(status_value SECRET_KEY)"
[ -n "$api_url" ] && [ -n "$publishable_key" ] && [ -n "$secret_key" ] \
  || { echo "${prefix}: FAILED: 'supabase status -o env' gave no API_URL, PUBLISHABLE_KEY or SECRET_KEY"; exit 1; }

# One HTTP call. Writes the body to $work_dir/body and prints the status code. Headers go in through a file so no key
# or token ever appears in a process listing or in this script's output.
call() {
  local method="$1" path="$2" body="$3" headers_file="$4"
  curl -s -o "$work_dir/body" -w '%{http_code}' --max-time 60 -X "$method" "${api_url}${path}" \
    -H 'content-type: application/json' -H "@${headers_file}" --data-binary "$body"
}

write_headers() {
  local file="$1" key="$2" bearer="$3"
  : >"$file"
  chmod 600 "$file"
  [ -n "$key" ] && printf 'apikey: %s\n' "$key" >>"$file"
  [ -n "$bearer" ] && printf 'authorization: Bearer %s\n' "$bearer" >>"$file"
  return 0
}

body_field() {
  sed -n "s/.*\"$1\":\"\([^\"]*\)\".*/\1/p" "$work_dir/body" | head -1
}

secret_bearer=""
[ "$(printf '%s' "$secret_key" | tr -cd '.' | wc -c | tr -d ' ')" = "2" ] && secret_bearer="$secret_key"
write_headers "$work_dir/service.h" "$secret_key" "$secret_bearer"
write_headers "$work_dir/anon.h" "$publishable_key" ""
write_headers "$work_dir/none.h" "" ""

# 1. The edge runtime loads functions on first use; wait until account-deletion-status answers a bad body with 400.
ready=0
for _ in $(seq 1 45); do
  code="$(call POST /functions/v1/account-deletion-status '{}' "$work_dir/none.h" || true)"
  if [ "$code" = "400" ]; then ready=1; break; fi
  sleep 2
done
[ "$ready" = "1" ] || { echo "${prefix}: FAILED: account-deletion-status did not answer (last HTTP ${code:-none})"; exit 1; }
pass "edge runtime serves account-deletion-status without any key (400 for a bad body)"

# 2. A throwaway user. The address uses the reserved .test domain. It signs in with a code, as the app does (no account
# has a password, SEC-001); generate_link answers the code without sending an email.
email="receipt-$(openssl rand -hex 6)@example.test"
code="$(call POST /auth/v1/admin/users \
  "{\"email\":\"${email}\",\"email_confirm\":true}" "$work_dir/service.h")"
user_id="$(body_field id)"
[ "$code" = "200" ] && [ -n "$user_id" ] || { echo "${prefix}: FAILED: could not create a user (HTTP ${code})"; exit 1; }
code="$(call POST /auth/v1/admin/generate_link "{\"type\":\"magiclink\",\"email\":\"${email}\"}" "$work_dir/service.h")"
sign_in_code="$(body_field email_otp)"
[ "$code" = "200" ] && [ -n "$sign_in_code" ] || { echo "${prefix}: FAILED: could not get a sign-in code (HTTP ${code})"; exit 1; }
code="$(call POST /auth/v1/verify \
  "{\"type\":\"email\",\"email\":\"${email}\",\"token\":\"${sign_in_code}\"}" "$work_dir/anon.h")"
access_token="$(body_field access_token)"
rm -f "$work_dir/body"
[ "$code" = "200" ] && [ -n "$access_token" ] || { echo "${prefix}: FAILED: could not sign the user in (HTTP ${code})"; exit 1; }
write_headers "$work_dir/user.h" "$publishable_key" "$access_token"
pass "created and signed in a test user"

# 3. The receipt, as the phone makes it: 32 random bytes, base64url without padding (43 characters), and the
# lowercase hex SHA-256 of its UTF-8 bytes.
receipt="$(openssl rand 32 | openssl base64 -A | tr '+/' '-_' | tr -d '=')"
receipt_hash="$(printf '%s' "$receipt" | openssl dgst -sha256 | awk '{print $NF}')"
[ "${#receipt}" = "43" ] && [ "${#receipt_hash}" = "64" ] || { echo "${prefix}: FAILED: bad receipt or hash length"; exit 1; }

# 4. delete-account with the receipt hash.
code="$(call POST /functions/v1/delete-account "{\"receiptHash\":\"${receipt_hash}\"}" "$work_dir/user.h")"
if [ "$code" = "200" ] && grep -q '"status":"deleted"' "$work_dir/body"; then
  pass "delete-account with receiptHash: 200 $(cat "$work_dir/body")"
else
  fail "delete-account with receiptHash: HTTP ${code} $(cat "$work_dir/body")"
fi

# 5. The database. psql runs inside the database container.
sql() {
  docker_psql "$db_container" -At -c "$1"
}

rows="$(sql "select count(*) from private.account_deletion_receipts where receipt_hash = decode('${receipt_hash}', 'hex')")"
[ "$rows" = "1" ] && pass "one receipt row whose bytes are the SHA-256 (bytea \"\\\\x<hex>\" through PostgREST works)" \
  || fail "expected 1 receipt row with the hash's bytes, found ${rows}"
# The row as text is "(\x<hex>,<time>)"; it must not carry anything but the hash.
row_text="$(sql "select r::text from private.account_deletion_receipts r where receipt_hash = decode('${receipt_hash}', 'hex')")"
case "$row_text" in
  "(\"\\\\x${receipt_hash}\","* | "(\\\\x${receipt_hash},"*) pass "stored hash reads back as \\x<the same 64 hex>" ;;
  *) fail "stored row does not read back as the hash: ${row_text}" ;;
esac
columns="$(sql "select string_agg(column_name, ',' order by ordinal_position) from information_schema.columns
  where table_schema = 'private' and table_name = 'account_deletion_receipts'")"
[ "$columns" = "receipt_hash,created_at" ] && pass "receipt table columns are exactly receipt_hash, created_at" \
  || fail "receipt table columns are ${columns}"
user_hex="$(printf '%s' "$user_id" | tr -d '-')"
mentions="$(sql "select count(*) from private.account_deletion_receipts r
  where r::text ilike '%${user_id}%' or encode(r.receipt_hash, 'hex') ilike '%${user_hex}%'")"
[ "$mentions" = "0" ] && pass "no receipt row contains the user id" || fail "${mentions} receipt rows contain the user id"
auth_rows="$(sql "select count(*) from auth.users where id = '${user_id}'")"
[ "$auth_rows" = "0" ] && pass "auth user is gone" || fail "auth user still exists"
data_done="$(sql "select count(*) from private.account_deletions where user_id = '${user_id}' and data_deleted_at is not null")"
[ "$data_done" = "1" ] && pass "deletion log shows the data step done" || fail "deletion log has no finished data step"

# 6. account-deletion-status with no Authorization header and no apikey, as after the token expired.
code="$(call POST /functions/v1/account-deletion-status "{\"receipt\":\"${receipt}\"}" "$work_dir/none.h")"
deleted_body="$(cat "$work_dir/body")"
[ "$code" = "200" ] && [ "$deleted_body" = '{"status":"deleted"}' ] \
  && pass "account-deletion-status, the receipt, no auth: 200 ${deleted_body}" \
  || fail "account-deletion-status for the receipt: HTTP ${code} ${deleted_body}"

wrong_receipt="$(openssl rand 32 | openssl base64 -A | tr '+/' '-_' | tr -d '=')"
code="$(call POST /functions/v1/account-deletion-status "{\"receipt\":\"${wrong_receipt}\"}" "$work_dir/none.h")"
not_found_body="$(cat "$work_dir/body")"
[ "$code" = "200" ] && [ "$not_found_body" = '{"status":"not_found"}' ] \
  && pass "account-deletion-status, a random receipt, no auth: 200 ${not_found_body}" \
  || fail "account-deletion-status for a random receipt: HTTP ${code} ${not_found_body}"

# The hash itself is not a receipt: sending it (64 characters) is a 400, so a leaked hash never answers "deleted".
code="$(call POST /functions/v1/account-deletion-status "{\"receipt\":\"${receipt_hash}\"}" "$work_dir/none.h")"
[ "$code" = "400" ] && pass "the hash sent as a receipt: 400" || fail "the hash sent as a receipt: HTTP ${code}"

# 7. delete-account after the auth user is gone. While the old token is still valid, Auth answers user_not_found and
# delete-account answers 200 "deleted" (#120). Once it has expired, the answer is 401: the original problem, and why
# the receipt exists. The local access token lives 1 hour, so the expired one is signed here with the local stack's
# JWT secret; a twin with a future exp, signed the same way, must get the 200, so expiry is the only difference.
code="$(call POST /functions/v1/delete-account "{\"receiptHash\":\"${receipt_hash}\"}" "$work_dir/user.h")"
[ "$code" = "200" ] && grep -q '"status":"deleted"' "$work_dir/body" \
  && pass "delete-account, old token still valid, user gone: 200 $(cat "$work_dir/body")" \
  || fail "delete-account, old token still valid: HTTP ${code} $(cat "$work_dir/body")"

base64url() {
  openssl base64 -A | tr '+/' '-_' | tr -d '='
}

jwt_secret="$(status_value JWT_SECRET)"
local_token() {
  local exp="$1" header payload signature
  header="$(printf '{"alg":"HS256","typ":"JWT"}' | base64url)"
  payload="$(printf '{"sub":"%s","aud":"authenticated","role":"authenticated","iat":%s,"exp":%s}' \
    "$user_id" "$(($(date +%s) - 7200))" "$exp" | base64url)"
  signature="$(printf '%s.%s' "$header" "$payload" | openssl dgst -sha256 -hmac "$jwt_secret" -binary | base64url)"
  printf '%s.%s.%s' "$header" "$payload" "$signature"
}

if [ -z "$jwt_secret" ]; then
  fail "'supabase status -o env' gave no JWT_SECRET, so the expired-token check cannot run"
else
  write_headers "$work_dir/fresh.h" "$publishable_key" "$(local_token "$(($(date +%s) + 600))")"
  write_headers "$work_dir/expired.h" "$publishable_key" "$(local_token "$(($(date +%s) - 3600))")"
  code="$(call POST /functions/v1/delete-account "{\"receiptHash\":\"${receipt_hash}\"}" "$work_dir/fresh.h")"
  [ "$code" = "200" ] && pass "delete-account, locally signed unexpired token, user gone: 200 (the signing works)" \
    || fail "delete-account, locally signed unexpired token: HTTP ${code} $(cat "$work_dir/body")"
  code="$(call POST /functions/v1/delete-account "{\"receiptHash\":\"${receipt_hash}\"}" "$work_dir/expired.h")"
  [ "$code" = "401" ] && pass "delete-account, the same token expired: 401 (regression marker; the receipt answers instead)" \
    || fail "delete-account, expired token: HTTP ${code} $(cat "$work_dir/body")"
fi

# 8. Only the service role may ask the lookup function directly.
code="$(call POST /rest/v1/rpc/account_deletion_receipt_found "{\"p_hash\":\"\\\\x${receipt_hash}\"}" "$work_dir/anon.h")"
[ "$code" = "401" ] || [ "$code" = "403" ] || [ "$code" = "404" ] \
  && pass "anon cannot call account_deletion_receipt_found (HTTP ${code})" \
  || fail "anon called account_deletion_receipt_found: HTTP ${code} $(cat "$work_dir/body")"
code="$(call POST /rest/v1/rpc/account_deletion_receipt_found "{\"p_hash\":\"\\\\x${receipt_hash}\"}" "$work_dir/service.h")"
[ "$code" = "200" ] && [ "$(cat "$work_dir/body")" = "true" ] \
  && pass "service role, p_hash \"\\\\x<hex>\": true" || fail "service role lookup: HTTP ${code} $(cat "$work_dir/body")"

# 9. The functions' real logs never carry the receipt or its hash.
logs_status=0
run_with_timeout "$docker_timeout_seconds" docker logs "supabase_edge_runtime_${project_id}" >"$work_dir/edge.log" 2>&1 \
  || logs_status=$?
if [ "$logs_status" != "0" ]; then
  fail "could not read the edge runtime logs (status ${logs_status})"
elif grep -q -e "$receipt" -e "$receipt_hash" -e "$wrong_receipt" "$work_dir/edge.log"; then
  fail "the edge runtime logs contain a receipt or a receipt hash"
elif ! grep -q 'account_deletion_status' "$work_dir/edge.log"; then
  fail "the edge runtime logs have no account_deletion_status line, so the log check proves nothing"
else
  pass "edge runtime logs have account_deletion_status lines and no receipt or hash"
fi

# Tidy up this run's rows (the user is already gone).
sql "delete from private.account_deletion_receipts where receipt_hash = decode('${receipt_hash}', 'hex');
  delete from private.account_deletions where user_id = '${user_id}'" >/dev/null

if [ "$failures" -gt 0 ]; then
  echo "${prefix}: FAILED (${failures} checks)"
  exit 1
fi
echo "${prefix}: all checks passed"
