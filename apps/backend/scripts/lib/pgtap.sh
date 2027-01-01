# The pgTAP loop of scripts/test.sh (sourced; needs lib/docker-timeout.sh). Apart, so scripts/test-pgtap-run.sh can run it
# with a stand-in for Docker.

# What psql said, without a connection string or a password.
without_secrets() {
  sed -E -e 's#postgres(ql)?://[^[:space:]"]+#[connection string]#g' \
    -e "s#([Pp][Aa][Ss][Ss][Ww][Oo][Rr][Dd][[:space:]]*[=:][[:space:]]*)('[^']*'|\"[^\"]*\"|[^[:space:]]+)#\\1[hidden]#g"
}

# Prints the versions of the applied migrations, or says why they can't be read and returns 1.
applied_migrations() { # container
  local status=0 versions errors
  errors="$(mktemp "${TMPDIR:-/tmp}/psql-errors.XXXXXX")"
  versions="$(docker_psql "$1" -At -c 'select version from supabase_migrations.schema_migrations order by 1' 2>"$errors")" \
    || status=$?
  if [ "$status" != "0" ]; then
    echo "@tothe100/backend: FAILED: could not read the applied migrations (psql ended with ${status}):" >&2
    without_secrets < "$errors" | sed 's/^/    /' >&2
  fi
  rm -f "$errors"
  [ "$status" = "0" ] || return 1
  printf '%s\n' "$versions"
}

# Runs each file through psql and stops at nothing but a timeout. A file fails if psql ends with any error (a lost
# connection prints no "ERROR" and can come after good assertions), if an assertion is "not ok", if the plan is not met, or if
# nothing was asserted at all.
run_pgtap_files() { # container, files
  local container="$1" failed=0 test_file name output status asserted
  shift
  for test_file in "$@"; do
    name="$(basename "$test_file")"
    status=0
    output="$(docker_psql "$container" -At < "$test_file" 2>&1)" || status=$?
    if [ "$status" = "124" ]; then
      echo "FAIL ${name}: timed out"
      docker_unresponsive_message "docker exec ${container} psql" "$docker_psql_timeout_seconds"
      return 1
    fi
    asserted="$(grep -c '^ok' <<<"$output" || true)"
    if [ "$status" != "0" ] || [ "$asserted" = "0" ] || grep -qE '^not ok|ERROR|# Looks like' <<<"$output"; then
      echo "FAIL ${name} (psql ended with ${status}, ${asserted} assertions ok)"
      grep -vE '^ok' <<<"$output" | grep -E '^not ok|^#|[Ee][Rr][Rr][Oo][Rr]|FATAL|connection' | without_secrets | sed 's/^/    /' || true
      failed=1
    else
      echo "ok   ${name} (${asserted} assertions)"
    fi
  done
  return "$failed"
}
