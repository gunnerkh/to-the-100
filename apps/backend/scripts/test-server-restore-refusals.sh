#!/usr/bin/env bash
# RF-231: test-server-restore.sh empties a database, so this proves what it refuses. No Docker and no database: `docker` and
# `supabase` are stand-ins that write down what they are asked. A refusal must come before anything that changes something.
# Called by scripts/test.sh.
set -euo pipefail

cd "$(dirname "$0")/.."
folder="$(mktemp -d "${TMPDIR:-/tmp}/restore-refusals.XXXXXX")"
trap 'rm -rf "$folder"' EXIT
mkdir -p "$folder/bin" "$folder/run/backend/supabase"

cat > "$folder/bin/docker" <<'STUB'
#!/usr/bin/env bash
echo "docker $*" >> "$CALLS"
case "$1 ${2:-}" in
  "context inspect") echo "$ENDPOINT" ;;
  "inspect "*) echo "$FOUND" ;;
  "ps "* | "volume ls") printf '%s' "$EXISTING" ;;
esac
STUB
cat > "$folder/bin/supabase" <<'STUB'
#!/usr/bin/env bash
echo "supabase $*" >> "$CALLS"
exit 1
STUB
# The lock is an empty folder in /tmp, the same for every run. Here it is one in this test's folder, or a real rehearsal
# next to it would decide what this test says.
for name in mkdir rmdir; do
  cat > "$folder/bin/$name" <<STUB
#!/usr/bin/env bash
last="\${@: -1}"
case "\$last" in *.lock) exec /bin/$name "$folder/\$(basename "\$last")" ;; esac
exec /bin/$name "\$@"
STUB
done
chmod +x "$folder"/bin/*

failed=0

# Every case starts as the script's own running stack; its arguments change one thing.
prepare() {
  export REHEARSAL_RUN="$run"
  export CALLS="$folder/calls" ENDPOINT="unix:///var/run/docker.sock" FOUND="$own" EXISTING="" REHEARSAL_DIR="$folder/run"
  unset DOCKER_HOST DOCKER_CONTEXT
  : > "$CALLS"
  rmdir "$folder/$project.lock" 2>/dev/null || true
  echo "container-1" > "$folder/run/container-id"
  echo "project_id = \"$project\"" > "$folder/run/backend/supabase/config.toml"
}
run_script() { PATH="$folder/bin:$PATH" bash scripts/test-server-restore.sh "$@" 2>&1; }

refuses() { # what, command ("" for the whole rehearsal)
  local output status=0 changes
  # shellcheck disable=SC2086
  output="$(run_script $2)" || status=$?
  # Everything but questions.
  changes="$(grep -vE '^docker (context inspect|inspect|ps|volume ls) ' "$CALLS" || true)"
  if [ "$status" != 0 ] && [ -z "$changes" ] && [[ "$output" == *"refused: "* ]]; then
    echo "ok   refused: $1"
  else
    failed=1
    echo "FAIL not refused in time: $1 (status $status)"
    printf '%s\n' "$output" "$changes" | sed 's/^/     /'
  fi
}

expect_lock() { # gone or held, what
  local found=gone
  [ ! -d "$folder/$project.lock" ] || found=held
  if [ "$found" = "$1" ]; then
    echo "ok   $2"
  else
    failed=1
    echo "FAIL $2 (the lock is $found)"
  fi
}

use_run() { # the run, its project id, the other run's project id
  run="$1" project="$2" other="$3" own="container-1 true $2"
}

for each in "complete hale-rehearsal-tmp hale-rehearsal-gaps-tmp" "left-out hale-rehearsal-gaps-tmp hale-rehearsal-tmp"; do
# shellcheck disable=SC2086
use_run $each
echo "--   the run '$run'"

for command in backup save-old restore "age 23100000-0000-4000-8000-00000000000a" "support 23100000-0000-4000-8000-00000000000a"; do
  prepare; echo 'project_id = "tothe100"' > "$folder/run/backend/supabase/config.toml"
  refuses "the development stack (${command%% *})" "$command"
  prepare; FOUND="container-1 true tothe100"
  refuses "a container of another project (${command%% *})" "$command"
  prepare; FOUND="container-2 true $project"
  refuses "a stack that this run did not start (${command%% *})" "$command"
  prepare; FOUND="container-1 true $other"
  refuses "the stack of the other run (${command%% *})" "$command"
  prepare; echo "project_id = \"$other\"" > "$folder/run/backend/supabase/config.toml"
  refuses "the folder of the other run (${command%% *})" "$command"
  prepare; rm "$folder/run/container-id"
  refuses "no stack started (${command%% *})" "$command"
  prepare; export DOCKER_HOST="tcp://192.0.2.1:2375"
  refuses "Docker on another machine (${command%% *})" "$command"
  prepare; ENDPOINT="ssh://someone@192.0.2.1"
  refuses "a Docker context of another machine (${command%% *})" "$command"
done

prepare; export DOCKER_HOST="tcp://192.0.2.1:2375"
refuses "the whole rehearsal with Docker on another machine" ""
# With a run folder that doesn't exist yet: or the refusal of an existing one would answer for the others.
prepare; EXISTING="container-9" REHEARSAL_DIR="$folder/new-run"
refuses "the whole rehearsal while a stack with its project id exists" ""
expect_lock gone "a refused run gives its lock back"
prepare; REHEARSAL_DIR="$folder/new-run"; mkdir "$folder/$project.lock"
refuses "the whole rehearsal while another run holds the lock, with another run folder" ""
expect_lock held "the other run keeps its lock"
prepare
refuses "the whole rehearsal while its folder exists" ""

# Or the refusals above would prove nothing: on its own stack it does go on to the database.
prepare
run_script age 23100000-0000-4000-8000-00000000000a >/dev/null || true
if grep -q "^docker exec .*supabase_db_${project} " "$CALLS"; then
  echo "ok   its own stack is accepted"
else
  failed=1
  echo "FAIL its own stack is not accepted"
fi
done

# No run named, or another word: nothing starts and nothing is touched.
use_run complete hale-rehearsal-tmp hale-rehearsal-gaps-tmp
prepare; export REHEARSAL_RUN=""
refuses "a command that names no run" "restore"
prepare; export REHEARSAL_RUN="tothe100"
refuses "an unknown run" "restore"
prepare; export REHEARSAL_RUN="" EXISTING="container-9" REHEARSAL_DIR="$folder/new-run"
refuses "both runs while stacks with their project ids exist" ""

# Nothing else may use the id, or this script would refuse to start next to it.
if grep -q "hale-rehearsal" supabase/config.toml; then
  failed=1
  echo "FAIL supabase/config.toml uses the rehearsal's project id"
fi
[ "$failed" = 0 ]
