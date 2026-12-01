# Docker calls with a time limit (sourced by scripts/test.sh and the scripts it calls). When Docker Desktop
# hangs, `docker inspect` and `docker exec` wait forever; with these the run stops with a clear message instead.
#   DOCKER_TIMEOUT_SECONDS       quick calls such as `docker inspect` (default 20)
#   DOCKER_PSQL_TIMEOUT_SECONDS  one psql run inside the database container (default 600)

docker_timeout_seconds="${DOCKER_TIMEOUT_SECONDS:-20}"
docker_psql_timeout_seconds="${DOCKER_PSQL_TIMEOUT_SECONDS:-600}"

# Runs a command with a limit in seconds. GNU timeout (Linux CI, or Homebrew coreutils) when present, else perl's
# alarm, which every macOS has. On timeout the status is 124 (timeout), 137 (killed) or 142 (alarm).
run_with_timeout() {
  local seconds="$1"
  shift
  if command -v timeout >/dev/null 2>&1; then
    timeout -k 5 "$seconds" "$@"
  elif command -v gtimeout >/dev/null 2>&1; then
    gtimeout -k 5 "$seconds" "$@"
  else
    perl -e 'alarm shift; exec @ARGV or die "cannot run $ARGV[0]: $!\n"' "$seconds" "$@"
  fi
}

is_timeout_status() {
  [ "$1" = "124" ] || [ "$1" = "137" ] || [ "$1" = "142" ]
}

docker_unresponsive_message() {
  echo "@tothe100/backend: FAILED: Docker did not answer '$1' within $2 seconds. Docker looks stuck:" \
    "restart Docker Desktop (or the Docker service), then run the tests again." >&2
}

# psql inside the database container, with the psql time limit. On timeout it prints the message and returns 124.
docker_psql() {
  local container="$1"
  shift
  local status=0
  run_with_timeout "$docker_psql_timeout_seconds" \
    docker exec -i "$container" psql -U postgres -d postgres -v ON_ERROR_STOP=1 -q -X "$@" || status=$?
  if is_timeout_status "$status"; then
    docker_unresponsive_message "docker exec ${container} psql" "$docker_psql_timeout_seconds"
    return 124
  fi
  return "$status"
}
