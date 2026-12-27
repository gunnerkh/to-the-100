# The runbook "Restoring a backup" (README) for the scripts that rehearse it: rehearse-restore.sh (server only) and
# test-server-restore.sh (with phones). Sourced with bash, from apps/backend, after docker-timeout.sh. Both run the
# commands of the README itself, so a step that is wrong there fails here.
#
# The caller sets:
#   container            the database container of its stack
#   work                 a folder of its own in that container
#   restored_to          the backup's moment, before a command that needs it

stop() {
  echo "$(basename "$0" .sh): $1" >&2
  exit 1
}

# This machine only. Prints the address, so the caller can pin it (DOCKER_HOST) for everything it starts.
local_docker_host() {
  local host
  host="${DOCKER_HOST:-$(docker context inspect --format '{{.Endpoints.docker.Host}}')}"
  case "$host" in
    unix://*) echo "$host" ;;
    *) stop "refused: Docker is not on this machine ($host)" ;;
  esac
}

in_container() { docker exec -i -w "$work" -e PGSERVICEFILE="$work/services" "$container" "$@"; }
# Setting up and cleaning up only: the runbook's own steps run as postgres, as an operator would.
admin() { docker exec -i "$container" psql -U supabase_admin -v ON_ERROR_STOP=1 -X -q -At "$@"; }
sql() { in_container psql "service=$1" -v ON_ERROR_STOP=1 -X -q -At "${@:2}"; }

# The runbook's files and its two connections, for these two databases.
prepare_work_folder() { # database of `old`, database of `restored`
  local file
  docker exec "$container" mkdir -p "$work/scripts" "$work/supabase/migrations"
  for file in scripts/save-restored-stamps.sql scripts/check-restore.sql scripts/check-launch-sign-in.sql \
    supabase/migrations/20270110100000_no_passwords.sql; do
    docker exec -i "$container" sh -c "cat > '$work/$file'" < "$file"
  done
  docker exec -i "$container" sh -c "cat > '$work/services'" <<SERVICES
[old]
host=127.0.0.1
user=postgres
dbname=$1
[restored]
host=127.0.0.1
user=postgres
dbname=$2
SERVICES
}

schemas=(-n auth -n public -n private -n supabase_migrations)
# An empty database that a dump of those schemas can be loaded into.
new_database() {
  admin -d postgres -c "create database $1 owner postgres template template0"
  admin -d "$1" -c 'create schema extensions authorization postgres' -c 'create extension "uuid-ossp" schema extensions' \
    -c 'create extension pgcrypto schema extensions' -c 'drop schema public'
}

runbook="$(sed -n '/^### Restoring a backup/,/^## /p' README.md)"
# The Nth ```sh block, without its indent.
block() {
  printf '%s\n' "$runbook" | awk -v n="$1" '
    /^ *```sh$/ { i++; inside = 1; match($0, /^ */); indent = RLENGTH; next }
    /^ *```$/ { inside = 0 }
    inside && i == n { print substr($0, indent + 1) }' | sed "s|<restored_to>|${restored_to}|g"
}
# A statement in the text: fails if the README no longer has it.
statement() {
  case "$runbook" in
    *"\`$1\`"*) printf '%s' "$1" | sed "s|<restored_to>|${restored_to:-}|g" ;;
    *) stop "the runbook no longer has: $1" ;;
  esac
}
# The first block sets up the shell for the others.
run_block() { { block 1; block "$1"; } | in_container bash -euo pipefail -s; }
