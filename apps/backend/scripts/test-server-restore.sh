#!/usr/bin/env bash
# RF-231: the restore rehearsal with phones (architecture 5.3.12, section 15). The phones' real code, a real backup, the
# runbook's own commands, and then the phones come back.
#
#   bash scripts/test-server-restore.sh          a few minutes. Needs Docker, the Supabase CLI and `pnpm install`
#   REHEARSAL_RUN=complete bash ...              only that run (or left-out)
#
# Two runs, at the same time, each with a stack of its own and the same stories:
#   complete   the whole old database can be read. Everything is back before any phone is
#   left-out   none of the tables with answers can be read. The server lost what came after the backup, so the phones have to
#              fill the gaps: what 5.3.12 is about on the phone's side
#
# A run starts a stack of its own, runs apps/mobile/src/sync/serverRestore.integration.test.ts against it and removes the
# stack again. The test calls this script back for what an operator does, while its phones wait:
#   backup          the backup (pg_dump)
#   save-old        a dump of the server as it is now: the "old database" of the runbook
#   restore         empties the server, loads the backup and follows the runbook until the server is open again
#   age <user>      makes a person's check-ins 9 days old: from before the time that phones send again
#   support <user>  what support does after `health_epoch_ahead` (README, step 2 there)
#
# THIS SCRIPT EMPTIES A DATABASE. So a run works on one stack only, which it made itself:
#   - Docker on this machine (a unix socket), pinned for everything it calls;
#   - the run's project id below. It is not an option, and nothing else uses it, not even the other run;
#   - before a command writes anything, it checks that the container is the very one this run started (its id);
#   - it starts nothing when anything with that project id exists already or another run holds the lock, and it removes only
#     what it started.
# test-server-restore-refusals.sh proves the refusals.
set -euo pipefail

cd "$(dirname "$0")/.."
# shellcheck source=lib/docker-timeout.sh
source scripts/lib/docker-timeout.sh
# shellcheck source=lib/restore-runbook.sh
source scripts/lib/restore-runbook.sh

# Without a run or a command: both runs. What they said is printed one after the other.
if [ -z "${REHEARSAL_RUN:-}" ] && [ $# = 0 ]; then
  logs="$(mktemp -d "${TMPDIR:-/tmp}/restore-rehearsal.XXXXXX")"
  REHEARSAL_RUN=complete bash scripts/test-server-restore.sh > "$logs/complete" 2>&1 &
  complete=$!
  REHEARSAL_RUN=left-out bash scripts/test-server-restore.sh > "$logs/left-out" 2>&1 &
  left_out=$!
  # Each run removes its own stack when it is stopped.
  trap 'kill "$complete" "$left_out" 2>/dev/null; wait; rm -rf "$logs"; exit 130' INT TERM
  status=0
  wait "$complete" || status=1
  wait "$left_out" || status=1
  for run in complete left-out; do
    echo "== the run '$run'"
    cat "$logs/$run"
  done
  rm -rf "$logs"
  exit "$status"
fi

# 5592x and 5582x are next to the usual 5542x.
case "${REHEARSAL_RUN:-}" in
  complete) readonly project_id="hale-rehearsal-tmp" ports=5592 inspector_port=8593 ;;
  left-out) readonly project_id="hale-rehearsal-gaps-tmp" ports=5582 inspector_port=8594 ;;
  *) stop "refused: REHEARSAL_RUN is '${REHEARSAL_RUN:-}', not complete or left-out" ;;
esac
readonly container="supabase_db_${project_id}"
readonly api_container="supabase_rest_${project_id}"
readonly work="/tmp/${project_id}"
readonly label="com.supabase.cli.project"
# This run's files: the copy of the backend, the container's id, the logs.
run_folder="${REHEARSAL_DIR:-/tmp/${project_id}}"

docker_host="$(local_docker_host)"
export DOCKER_HOST="$docker_host"
unset DOCKER_CONTEXT

# The only stack it touches ------------------------------------------------------------------------------------------------

config_project_id() { sed -n 's/^project_id = "\(.*\)"/\1/p' "$run_folder/backend/supabase/config.toml" 2>/dev/null || true; }

require_own_stack() {
  local started configured running
  started="$(cat "$run_folder/container-id" 2>/dev/null || true)"
  [ -n "$started" ] || stop "refused: this run started no stack. Run it without a command"
  configured="$(config_project_id)"
  [ "$configured" = "$project_id" ] || stop "refused: the project is '${configured}', not '${project_id}'"
  running="$(run_with_timeout "$docker_timeout_seconds" docker inspect \
    -f "{{.Id}} {{.State.Running}} {{index .Config.Labels \"${label}\"}}" "$container" 2>/dev/null || true)"
  [ "$running" = "$started true $project_id" ] || stop "refused: '${container}' is not the one this run started"
}

existing() {
  docker ps -aq --filter "label=${label}=${project_id}" &&
    docker ps -aq --filter "name=_${project_id}\$" &&
    docker volume ls -q --filter "label=${label}=${project_id}" &&
    docker volume ls -q --filter "name=_${project_id}\$"
}

say() { echo "--   $1"; }

# What the operator does ---------------------------------------------------------------------------------------------------

take_backup() {
  restored_to="$(sql restored -c "select to_char(clock_timestamp() at time zone 'UTC', 'YYYY-MM-DD HH24:MI:SS.US') || '+00'")"
  echo "$restored_to" > "$run_folder/restored-to"
  docker exec "$container" pg_dump -U supabase_admin -d postgres -Fc "${schemas[@]}" -f "$work/backup.dump"
  say "backup taken at $restored_to"
}

# In a real incident nothing is written after this: the server is closed first. The test does write, to rehearse an erase
# that got lost (`health_epoch_ahead`).
save_old_database() {
  docker exec "$container" pg_dump -U supabase_admin -d postgres -Fc "${schemas[@]}" -f "$work/old.dump"
  say "old database saved"
}

wait_for_api() {
  local port
  port="$(sed -n '/^\[api\]/,/^port/s/^port = //p' "$run_folder/backend/supabase/config.toml")"
  # Without a key the gateway answers by itself. With one, 200 comes from the Data API.
  for _ in $(seq 1 60); do
    [ "$(curl -s -m 5 -o /dev/null -w '%{http_code}' -H "apikey: ${SYNC_TEST_SECRET_KEY:-}" "http://127.0.0.1:${port}/rest/v1/" || true)" != 200 ] \
      || return 0
    sleep 1
  done
  stop "the Data API did not come back"
}

# A block of the runbook with the one change that it asks for when a table can't be read.
run_changed_block() { # number, text, new text
  local commands changed
  commands="$(block "$1")"
  changed="${commands/"$2"/$3}"
  [ "$changed" != "$commands" ] || stop "the runbook no longer has: $2"
  { block 1; printf '%s\n' "$changed"; } | in_container bash -euo pipefail -s
}

load_old_database() {
  if [ "$REHEARSAL_RUN" = complete ]; then
    run_block 3 >/dev/null
  else
    run_changed_block 3 "left_out=''" "left_out='${left_out}'" >/dev/null
    [ "$(sql restored -c "select to_regclass('restore_old.checkins') is null and to_regclass('restore_old.consents') is not null")" = t ] \
      || stop "the tables were not left out"
  fi
}

prepare_server() {
  if [ "$REHEARSAL_RUN" = complete ]; then
    run_block 4 >/dev/null
  else
    run_changed_block 4 "('${restored_to}')" "('${restored_to}', string_to_array('${left_out}', ' '))" >/dev/null
  fi
}

restore_server() {
  local list_jobs stop_jobs start_jobs job_names end_sessions versions status left_out
  restored_to="$(cat "$run_folder/restored-to")"
  list_jobs="$(statement 'select array_agg(jobname order by jobname) from cron.job where active;')"
  stop_jobs="$(statement 'select cron.alter_job(jobid, active := false) from cron.job;')"
  start_jobs="$(statement "select cron.alter_job(jobid, active := true) from cron.job where jobname = any ('<the list of step 2>');")"
  end_sessions="$(statement 'delete from auth.refresh_tokens; delete from auth.sessions;')"

  say "runbook 2: close the server"
  docker stop "$api_container" >/dev/null
  job_names="$(sql restored -c "$list_jobs")"
  [ -n "$job_names" ] || stop "no cron job is on"
  sql restored -o /dev/null -c "$stop_jobs"
  # Without the two waits: every sign-in here was made by this run, and none is used until the server is open. Auth itself
  # stays on, because the setting is in the dashboard (README, "Check on staging first").
  sql restored -c "$end_sessions"
  [ "$(sql restored -c "$(statement 'select count(*) from auth.sessions;')")" = 0 ] || stop "a sign-in is left"

  say "runbook 3: the old database, in a database of its own"
  new_database rehearsal_old
  docker exec "$container" pg_restore -U supabase_admin -d rehearsal_old --exit-on-error "$work/old.dump"

  say "runbook 4: restore"
  # Emptied and loaded in place, because Auth and the Data API use this database; a real restore starts with an empty one.
  # Triggers off for both: the rows keep their times, and the guards of append-only tables refuse to be emptied.
  admin -d postgres <<'SQL'
set session_replication_role = replica;
do $$
begin
  execute (
    select 'truncate ' || string_agg(format('%I.%I', n.nspname, c.relname), ', ')
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname in ('auth', 'public', 'private') and c.relkind in ('r', 'p'));
end;
$$;
SQL
  [ "$(sql restored -c 'select (select count(*) from auth.users) + (select count(*) from public.checkins)')" = 0 ] \
    || stop "the server was not emptied"
  docker exec "$container" pg_restore -U supabase_admin -d postgres --data-only --disable-triggers --single-transaction \
    --exit-on-error -n auth -n public -n private "$work/backup.dump"
  sql restored -o /dev/null -c "$stop_jobs"
  sql restored -c "$end_sessions"

  say "runbook 5: save the row times"
  run_block 2 >/dev/null

  say "runbook 6: the migrations of both databases"
  versions='select version from supabase_migrations.schema_migrations order by 1'
  [ "$(sql old -c "$versions")" = "$(sql restored -c "$versions")" ] || stop "the two databases have different migrations"

  # Only the left-out run uses it: every table with answers.
  left_out="$(sql restored -c "$(statement 'select table_name from private.restored_tables() where is_synced;')" | tr '\n' ' ')"
  left_out="${left_out% }"
  case " $left_out " in *" checkins "*) ;; *) stop "no list of the tables with answers" ;; esac

  say "runbook 7: load the old database"
  load_old_database

  # Test 21 (architecture 5.3.12, section 15): the check must report a server that nobody prepared. The phones' test reads what it said.
  say "runbook 9 before 8: the check on a server that is not prepared"
  status=0
  run_block 5 > "$run_folder/check-unprepared.txt" 2>&1 || status=$?
  echo "exit status $status" >> "$run_folder/check-unprepared.txt"

  say "runbook 8: prepare"
  prepare_server

  say "runbook 9: check"
  run_block 5 > "$run_folder/check-prepared.txt" 2>&1 || { cat "$run_folder/check-prepared.txt"; stop "the check failed"; }
  sql restored -c "$(statement 'drop schema restore_old cascade;')" 2>/dev/null
  # It is there already here; rehearse-restore.sh also has a backup from before it.
  say "runbook 9: the guard against passwords"
  run_block 6 >/dev/null 2>&1 || stop "the guard against passwords is not there"

  say "runbook 10: start the jobs, run the deletions again"
  sql restored -o /dev/null -c "${start_jobs/<the list of step 2>/$job_names}"
  [ "$(sql restored -c "$list_jobs")" = "$job_names" ] || stop "other cron jobs are on than before"
  # Its answer here is only a warning: Vault has no secrets on this stack, so it can't call the edge function.
  sql restored -o /dev/null -c "$(statement 'select private.call_account_deletion_retry();')" 2>/dev/null
  say "deletions that are due: $(sql restored -c "$(statement 'select count(*) from public.account_deletions_due(500);')")"

  say "runbook 11: open"
  docker start "$api_container" >/dev/null
  wait_for_api
  say "the server is open"
}

require_user_id() {
  [[ "${1:-}" =~ ^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$ ]] || stop "not a user id"
}

age_check_ins() {
  sql restored -1 -c "alter table public.checkins disable trigger user" \
    -c "update public.checkins set updated_at = updated_at - interval '9 days' where user_id = '$1'" \
    -c "alter table public.checkins enable trigger user"
}

# The number comes from the log line, as support gets it.
repair_health_epoch() {
  local epoch command phones_number="<the phone's>"
  epoch="$(docker logs "$container" 2>&1 | sed -n "s/.*health_epoch_ahead user=$1 phone=\([0-9]*\) server=.*/\1/p" | tail -1)"
  [ -n "$epoch" ] || stop "no log line health_epoch_ahead for this person"
  command="$(statement "insert into private.health_epochs as e (user_id, epoch, erased_at) values ('<id>', <the phone's>, now()) on conflict (user_id) do update set epoch = excluded.epoch, erased_at = coalesce(e.erased_at, excluded.erased_at) where excluded.epoch > e.epoch;")"
  command="${command/"$phones_number"/$epoch}"
  sql restored -c "${command/<id>/$1}"
  say "support: the health epoch is $epoch now"
}

if [ $# -gt 0 ]; then
  require_own_stack
  # Printed at the end of the run.
  exec >> "$run_folder/operator.log" 2>&1
  case "$1" in
    backup) take_backup ;;
    save-old) save_old_database ;;
    restore) restore_server ;;
    age) require_user_id "${2:-}"; age_check_ins "$2" ;;
    support) require_user_id "${2:-}"; repair_health_epoch "$2" ;;
    *) stop "unknown command: $1" ;;
  esac
  exit 0
fi

# The whole rehearsal ------------------------------------------------------------------------------------------------------

command -v supabase >/dev/null 2>&1 || stop "Supabase CLI not installed"
# One run at a time for this project id, whatever REHEARSAL_DIR says. Held from before the look at what exists until this
# run's stack is gone: otherwise two could both find nothing, and the first to finish would stop the other's stack.
readonly lock="/tmp/${project_id}.lock"
mkdir -m 700 "$lock" 2>/dev/null || stop "refused: another rehearsal of '${project_id}' is running. If you are sure that none is
  (one was killed): rmdir ${lock}"
trap 'rmdir "$lock"' EXIT
trap 'exit 130' INT TERM
left_over="$(existing)" || stop "Docker does not answer"
[ -z "$left_over" ] || stop "refused: something with the project id '${project_id}' exists. Another rehearsal is running, or one was
  killed. If none is running: supabase stop --no-backup --project-id ${project_id}"
mkdir -m 700 "$run_folder" 2>/dev/null || stop "refused: ${run_folder} exists. If no rehearsal is running, delete it"

started=""
finish() {
  local status=$?
  # A second signal during the clean-up must not leave the lock behind.
  trap '' INT TERM
  trap - EXIT
  [ ! -f "$run_folder/operator.log" ] || cat "$run_folder/operator.log"
  if [ -n "$started" ]; then
    supabase stop --no-backup --project-id "$project_id" >/dev/null 2>&1 || true
    left_over="$(existing || echo unknown)"
    [ -z "$left_over" ] || { echo "test-server-restore: the stack could not be removed completely" >&2; status=1; }
  fi
  rm -rf "$run_folder"
  rmdir "$lock" || status=1
  echo "test-server-restore: $([ "$status" = 0 ] && echo passed || echo FAILED) (${SECONDS}s)"
  exit "$status"
}
trap finish EXIT

# A copy, so config.toml keeps its own project id and ports. Without the edge functions, secrets and a linked project.
mkdir -p "$run_folder/backend/supabase"
cp -R supabase/migrations supabase/templates supabase/seed.sql "$run_folder/backend/supabase/"
# More sign-ins than usual, because all phones sign in at once.
sed -E -e "s/^project_id = .*/project_id = \"${project_id}\"/" -e "s/5542([0-9])/${ports}\\1/g" \
  -e "s/^inspector_port = .*/inspector_port = ${inspector_port}/" -e 's/^(token_verifications|sign_in_sign_ups) = .*/\1 = 1000/' \
  -e '/^\[functions\./,/^$/d' supabase/config.toml > "$run_folder/backend/supabase/config.toml"
[ "$(config_project_id)" = "$project_id" ] || stop "refused: could not give the copy its own project id"

say "starting the stack ${project_id}"
started=1
supabase start --workdir "$run_folder/backend" \
  -x studio,imgproxy,realtime,storage-api,logflare,vector,supavisor,postgres-meta,edge-runtime,mailpit > "$run_folder/start.log" 2>&1 \
  || { grep -vE 'eyJ|sb_' "$run_folder/start.log" | tail -20 >&2; stop "the stack did not start"; }
docker inspect -f '{{.Id}}' "$container" > "$run_folder/container-id"
require_own_stack
prepare_work_folder rehearsal_old postgres
say "the stack is up after ${SECONDS}s"

# REQUIRE_STACK: a test that skips itself would look like a rehearsal that passed.
REQUIRE_STACK=1 REHEARSAL_RUN="$REHEARSAL_RUN" REHEARSAL_DIR="$run_folder" REHEARSAL_SCRIPT="$PWD/scripts/test-server-restore.sh" \
  SYNC_TEST_STACK_DIR="$run_folder/backend" SYNC_TEST_FILE=src/sync/serverRestore.integration.test.ts \
  bash ../mobile/scripts/test-sync-integration.sh --ci --forceExit
