#!/usr/bin/env bash
# RF-231: rehearses the runbook "Restoring a backup" (README) for real, on a LOCAL stack only. Server side, no phones.
#
#   bash scripts/rehearse-restore.sh        under a minute; the local stack must be running, with every migration applied
#   REHEARSE_PEOPLE=5000 bash ...           more made-up people (365 check-ins each), to see how long the steps take
#
# 1. A "live" database with made-up people, one migration behind. A real backup of it (pg_dump).
# 2. Changes after the backup: the migration, edits, a new day, a deleted day, a deleted and a replaced weight, a
#    health erase, an account deletion, a withdrawn consent, a sign-up, a changed email, sharing switched off.
# 3. The backup is restored (pg_restore) in a second database, and the runbook is followed. The commands are read from the
#    README itself, so a step that is wrong there fails here. "Live" plays the old database.
# 4. Then: nothing deleted, erased or withdrawn is back, and before any phone returns the server has every row it had. Phones
#    that send those rows again change nothing.
#
# It works in two databases of its own (rehearse_live, rehearse_restored) in the stack's container, and drops them at the
# end. The database `postgres` is only read; the cron commands run there in a transaction that is rolled back, because
# pg_cron exists only there. The container comes from project_id in supabase/config.toml, on this machine only.
# One run at a time on a stack.
# Not covered, only a hosted staging project can show it: README, "Check on staging first".
set -euo pipefail

cd "$(dirname "$0")/.."
# shellcheck source=lib/docker-timeout.sh
source scripts/lib/docker-timeout.sh
# shellcheck source=lib/restore-runbook.sh
source scripts/lib/restore-runbook.sh

# This machine only -----------------------------------------------------------------------------------------------------------

docker_host="$(local_docker_host)"
# Pinned for every docker command below: a DOCKER_CONTEXT must not send one of them elsewhere.
export DOCKER_HOST="$docker_host"
unset DOCKER_CONTEXT
project_id="$(sed -n 's/^project_id = "\(.*\)"/\1/p' supabase/config.toml)"
[ -n "$project_id" ] || stop "no project_id in supabase/config.toml"
container="supabase_db_${project_id}"
[ "$(run_with_timeout "$docker_timeout_seconds" docker inspect -f '{{.State.Running}}' "$container" 2>/dev/null || true)" = "true" ] \
  || stop "the local stack '${project_id}' is not running"

work="/tmp/rehearse-restore"

cleanup() {
  admin -d postgres -c 'drop database if exists rehearse_live with (force)' \
    -c 'drop database if exists rehearse_restored with (force)' >/dev/null 2>&1 || true
  docker exec "$container" rm -rf "$work" >/dev/null 2>&1 || true
}
# One run at a time on a stack: two would drop each other's databases. So nothing is dropped before the lock is held.
lock="/tmp/rehearse-restore.lock"
docker exec "$container" mkdir "$lock" 2>/dev/null || stop "another rehearsal is running on the stack '${project_id}'.
If you are sure that none is (one was killed), remove its lock and start again:
  docker exec $container rmdir $lock"
trap 'cleanup; docker exec "$container" rmdir "$lock"' EXIT
cleanup

passed=0
failed=0
is() { # what, got, expected
  if [ "$2" = "$3" ]; then
    passed=$((passed + 1))
    echo "ok   $1"
  else
    failed=$((failed + 1))
    echo "FAIL $1: got '$2', expected '$3'"
  fi
}
say() { echo "--   $1"; }

# Two reads that are compared are first saved, each on its own line. A read that fails then stops this script; inside
# <(...) or as an argument it would only be empty, and two empty answers are "the same".

# 1. The live server -----------------------------------------------------------------------------------------------------------

say "making the live server"
prepare_work_folder rehearse_live rehearse_restored
new_database rehearse_live
# The stack's tables and functions, and only the rows that migrations write: no person's rows.
docker exec "$container" bash -euo pipefail -c "
  pg_dump -U supabase_admin -d postgres -Fc --schema-only ${schemas[*]} |
    pg_restore -U supabase_admin -d rehearse_live --exit-on-error
  pg_dump -U supabase_admin -d postgres -Fc --data-only --disable-triggers -t private.event_names \
    -t private.user_data_tables -t private.consent_floors -t private.consent_floor_changes \
    -t supabase_migrations.schema_migrations -t auth.schema_migrations |
    pg_restore -U supabase_admin -d rehearse_live --exit-on-error --disable-triggers"

apply_migration() { # service, version
  local file
  file="$(ls "supabase/migrations/$2"_*.sql)"
  sql "$1" -1 -o /dev/null < "$file"
  sql "$1" -c "insert into supabase_migrations.schema_migrations (version, name)
    values ('$2', '$(basename "$file" .sql | cut -d_ -f2-)')"
}
latest="$(ls supabase/migrations | sed -n 's/^\([0-9]\{14\}\)_.*/\1/p' | sort | tail -1)"
is "the stack has every migration" "$(sql old -c 'select max(version) from supabase_migrations.schema_migrations')" "$latest"
# One migration behind at the time of the backup.
sql old -1 -o /dev/null < "$(ls "supabase/rollbacks/${latest}"_*.down.sql)"

# Made-up people. ana edits, ben erases, cem deletes the account, dia withdraws, eli signs up later with cem's address,
# fay changes the email and stops sharing with gus. gus does nothing.
person() {
  case "$1" in
    ana) n=a ;; ben) n=b ;; cem) n=c ;; dia) n=d ;; eli) n=e ;; fay) n=f ;; gus) n=1 ;;
  esac
  echo "23100000-0000-4000-8000-00000000000${n}"
}
as_person() { # service, person, sql
  sql "$1" <<SQL
begin;
select set_config('request.jwt.claims', '{"sub":"$(person "$2")","role":"authenticated"}', true) \\g /dev/null
set local role authenticated;
$3
commit;
SQL
}
day_id() { echo "2310$2-0000-4000-8000-0000000000$1"; } # person's two digits, four-digit day
push_day() { # service, person, digits, month-day, answers, epoch
  as_person "$1" "$2" "select jsonb_array_length(public.sync_push('checkins', '[{\"op\": \"insert\", \"record\": {
    \"id\": \"$(day_id "$3" "$4")\", \"day\": \"2026-${4:0:2}-${4:2:2}\", $5}}]', $6) -> 'accepted');"
}

# ana's weights from the health app, one row per day of November.
weight_id() { echo "231a0000-0000-4000-8000-00000000$1"; } # four-digit day
push_weight() { # operation, month-day, answers
  as_person old ana "select jsonb_array_length(public.sync_push('health_daily', '[{\"op\": \"$1\", \"record\": {
    \"id\": \"$(weight_id "$2")\", \"day\": \"2026-${2:0:2}-${2:2:2}\", $3}}]', 0) -> 'accepted');"
}
weights_of_ana() { # service
  sql "$1" -c "select string_agg(to_char(day, 'DD') || ':' || coalesce(weight_kg::float8::text, '-') || ':' || coalesce(weight_deleted, false), ' '
    order by day) from public.health_daily where user_id = '$(person ana)'"
}

join_up() { # person, email
  local id
  id="$(person "$1")"
  sql old -c "insert into auth.users (id, email, aud, role) values ('$id', '$2', 'authenticated', 'authenticated');
    insert into auth.identities (user_id, provider, provider_id, identity_data)
      values ('$id', 'email', '$id', '{\"sub\": \"$id\", \"email\": \"$2\"}');
    insert into public.user_settings (user_id, consent_market) values ('$id', 'eu');
    insert into public.consents (user_id, purpose, consent_version, language, granted, decided_at) values
      ('$id', 'health_processing', '99.0-eu', 'en', true, now()), ('$id', 'product_improvement', '99.0-en', 'en', true, now());"
}
for name in ana ben cem dia fay gus; do
  join_up "$name" "$name@example.test"
  sql old -c "insert into public.profile (user_id, birth_year, height_cm, wheelchair) values ('$(person "$name")', 1960, 165, true);
    insert into public.tobacco (user_id, status) values ('$(person "$name")', 'former');
    insert into public.events (user_id, name, occurred_at) values ('$(person "$name")', 'checkin_completed', now()),
      ('$(person "$name")', 'sync_change_parked', now());"
done
for entry in "ana aa" "ben bb" "cem cc" "dia dd" "fay ff" "gus 11"; do
  for day in 1101 1102 1103; do push_day old ${entry% *} ${entry#* } "$day" '"mood": 3' 0 >/dev/null; done
done
for day in 1101 1102; do push_weight insert "$day" '"weight_kg": 71.4' >/dev/null; done
sql old -c "insert into public.buddies (id, user_id, buddy_user_id, share_score) values
    ('231d0000-0000-4000-8000-0000000000f1', '$(person fay)', '$(person gus)', true),
    ('231d0000-0000-4000-8000-00000000001f', '$(person gus)', '$(person fay)', true);
  insert into public.consents (user_id, purpose, item, buddy_link_id, consent_version, language, granted, decided_at)
    values ('$(person fay)', 'buddy_sharing', 'score', '231d0000-0000-4000-8000-0000000000f1', '99.0-en', 'en', true, now());"
# Days of use: the first day is 9 days old, the second 5, the third 3 hours.
sql old <<'SQL'
do $$
declare v_table text;
begin
  foreach v_table in array array['checkins', 'health_daily', 'profile', 'tobacco', 'user_settings', 'events', 'consents', 'buddies'] loop
    execute format('alter table public.%I disable trigger user', v_table);
    execute format('update public.%I set updated_at = now() - interval ''9 days''', v_table);
    execute format('alter table public.%I enable trigger user', v_table);
  end loop;
  alter table public.checkins disable trigger user;
  update public.checkins set updated_at = now() - interval '5 days' where day = '2026-11-02';
  update public.checkins set updated_at = now() - interval '3 hours' where day = '2026-11-03';
  alter table public.checkins enable trigger user;
end;
$$;
SQL

# A crowd, so the times below mean something: a year of check-ins each, 9 days old.
sql old -c "
  insert into auth.users (id, email) select gen_random_uuid(), 'crowd-' || n || '@example.test'
    from generate_series(1, ${REHEARSE_PEOPLE:-200}) as n;
  alter table public.checkins disable trigger user;
  insert into public.checkins (user_id, day, mood, updated_at)
    select u.id, d::date, 3, now() - interval '9 days'
    from auth.users u, generate_series('2025-10-01'::date, '2026-09-30'::date, interval '1 day') as d where u.email like 'crowd-%';
  alter table public.checkins enable trigger user;"

# ana is signed in when the backup is made, and signs out after it.
sql old -c "insert into auth.sessions (id, user_id, created_at, updated_at)
  values ('231f0000-0000-4000-8000-0000000000aa', '$(person ana)', now(), now());"

restored_to="$(sql old -c "select to_char(now() at time zone 'UTC', 'YYYY-MM-DD HH24:MI:SS.US') || '+00'")"
say "backup (pg_dump) at $restored_to"
docker exec "$container" pg_dump -U supabase_admin -d rehearse_live -Fc "${schemas[@]}" -f "$work/backup.dump"

# 2. After the backup ----------------------------------------------------------------------------------------------------------

say "life goes on after the backup"
apply_migration old "$latest"
is "ana edits a day" "$(push_day old ana aa 1101 '"mood": 5' 0)" 1
is "ana adds a day" "$(push_day old ana aa 1104 '"mood": 4' 0)" 1
is "ana deletes a day" "$(push_day old ana aa 1102 '"deleted": true' 0)" 1
is "ana deletes a weight in our app" "$(push_weight update 1101 '"weight_kg": null, "weight_deleted": true')" 1
is "ana's other weight is replaced by a newer one" "$(push_weight update 1102 '"weight_kg": null, "weight_deleted": false'
  push_weight insert 1103 '"weight_kg": 70.9, "weight_deleted": false')" $'1\n1'
is "ana types a weight for the day of the deleted one" "$(as_person old ana "select jsonb_array_length(public.sync_push('periodic_answers',
  '[{\"op\": \"insert\", \"record\": {\"id\": \"231b0000-0000-4000-8000-000000001101\", \"answer_type\": \"weight\",
  \"answered_on\": \"2026-11-01\", \"value\": 72.4}}]', 0) -> 'accepted');")" 1
is "ben erases the health information" \
  "$(as_person old ben "select public.erase_my_health_data('231e0000-0000-4000-8000-0000000000bb', 0, 0);")" 1
is "ben adds a day after the erase" "$(push_day old ben bb 1105 '"mood": 2' 1)" 1
sql old -o /dev/null <<SQL
set role service_role;
select public.account_deletion_start('$(person cem)', false, decode(repeat('23', 32), 'hex'));
select public.account_deletion_step('$(person cem)', 'revenuecat');
reset role;
delete from auth.users where id = '$(person cem)';
select public.account_deletion_step('$(person cem)', 'auth');
SQL
is "dia withdraws the health consent" "$(as_person old dia "select jsonb_array_length(public.sync_push('consents',
  '[{\"op\": \"insert\", \"record\": {\"id\": \"231c0000-0000-4000-8000-0000000000dd\", \"purpose\": \"health_processing\",
  \"consent_version\": \"99.0-eu\", \"language\": \"en\", \"granted\": false, \"decided_at\": \"$(sql old -c 'select now()')\"}}]') -> 'accepted');")" 1
join_up eli cem@example.test
push_day old eli ee 1106 '"mood": 1' 0 >/dev/null
# As Auth does it: the address is in two tables.
sql old -c "update auth.users set email = 'fay-new@example.test' where id = '$(person fay)';
  update auth.identities set identity_data = identity_data || '{\"email\": \"fay-new@example.test\"}' where user_id = '$(person fay)';
  update public.buddies set share_score = false where id = '231d0000-0000-4000-8000-0000000000f1';"
# Two people of the crowd exchange addresses, and gus's first two days change places (over a free day, as a phone would).
sql old -c "update auth.users set email = 'between@example.test' where email = 'crowd-1@example.test';
  update auth.users set email = 'crowd-1@example.test' where email = 'crowd-2@example.test';
  update auth.users set email = 'crowd-2@example.test' where email = 'between@example.test';
  update public.checkins set day = '2026-12-01' where id = '$(day_id 11 1101)';
  update public.checkins set day = '2026-11-01' where id = '$(day_id 11 1102)';
  update public.checkins set day = '2026-11-02' where id = '$(day_id 11 1101)';"
sql old -c "insert into public.consents (user_id, purpose, consent_version, language, granted, decided_at)
  values ('$(person fay)', 'product_improvement', '99.0-en', 'en', false, now());
  insert into public.consents (user_id, purpose, item, buddy_link_id, consent_version, language, granted, decided_at)
  values ('$(person fay)', 'buddy_sharing', 'score', '231d0000-0000-4000-8000-0000000000f1', '99.0-en', 'en', false, now());"

sql old -c "delete from auth.sessions where user_id = '$(person ana)'"
# gus is signed in when the server closes.
sql old -c "insert into auth.sessions (id, user_id, created_at, updated_at)
    values ('231f0000-0000-4000-8000-000000000011', '$(person gus)', now(), now());
  insert into auth.refresh_tokens (token, user_id, session_id, revoked, created_at, updated_at)
    values ('rehearse-gus', '$(person gus)', '231f0000-0000-4000-8000-000000000011', false, now(), now());"

# 3. The runbook ---------------------------------------------------------------------------------------------------------------

say "runbook 2, 4, 6 and 10: the cron commands (in 'postgres', rolled back)"
list_jobs="$(statement 'select array_agg(jobname order by jobname) from cron.job where active;')"
stop_jobs="$(statement 'select cron.alter_job(jobid, active := false) from cron.job;')"
start_jobs="$(statement "select cron.alter_job(jobid, active := true) from cron.job where jobname = any ('<the list of step 2>');")"
# One job is off before the restore, and stays off. The restore brings cron.job back as it was in the backup: here with
# every job on.
cron() {
  docker exec -i "$container" psql -h 127.0.0.1 -U postgres -d postgres -v ON_ERROR_STOP=1 -X -q -At <<SQL
begin;
select cron.alter_job(jobid, active := jobname <> 'purge-account-deletions') from cron.job \\g /dev/null
$1
rollback;
SQL
}
job_names="$(cron "$list_jobs")"
is "the list has the jobs that are on" "$(cron "select '$job_names'::text[] = array_agg(jobname) and count(*) > 1
  from (select jobname::text from cron.job where active order by jobname) as j;")" t
is "the jobs stop, also after the restore, and only those of the list start again" "$(cron "
${stop_jobs%;} \\g /dev/null
select count(*) from cron.job where active;
select cron.alter_job(jobid, active := true) from cron.job \\g /dev/null
${stop_jobs%;} \\g /dev/null
select count(*) from cron.job where active;
${start_jobs/<the list of step 2>/$job_names}
select string_agg(jobname, ',') from cron.job where not active;" | grep .)" $'0\n0\npurge-account-deletions'

say "runbook 2: every sign-in on the old server ends"
end_sessions="$(statement 'delete from auth.refresh_tokens; delete from auth.sessions;')"
count_sessions="$(statement 'select count(*) from auth.sessions;')"
is "gus is signed in" "$(sql old -c "$count_sessions")" 1
sql old -c "$end_sessions"
is "nobody is any more" "$(sql old -c "$count_sessions")" 0
is "and no token is left" "$(sql old -c 'select count(*) from auth.refresh_tokens')" 0

say "runbook 4: restore (pg_restore)"
new_database rehearse_restored
docker exec "$container" pg_restore -U supabase_admin -d rehearse_restored --exit-on-error "$work/backup.dump"
is "the backup has ana's sign-in again" "$(sql restored -c 'select count(*) from auth.sessions')" 1
sql restored -c "$end_sessions"
is "it ends again" "$(sql restored -c "$count_sessions")" 0
is "the backup has cem again" "$(sql restored -c "select count(*) from auth.users where id = '$(person cem)'")" 1

say "runbook 5: save the row times"
run_block 2 >/dev/null
is "times saved" "$(sql restored -c "select count(*) from restore_old.saved_row_stamps where table_name = 'checkins'")" 6

say "runbook 6: the migrations the old database had"
old_versions="$(sql old -c 'select version from supabase_migrations.schema_migrations order by 1')"
restored_versions="$(sql restored -c 'select version from supabase_migrations.schema_migrations order by 1')"
missing="$(comm -23 <(echo "$old_versions") <(echo "$restored_versions"))"
is "one is missing" "$missing" "$latest"
for version in $missing; do apply_migration restored "$version"; done
# That migration changes no rows, so pretend one did: it gives every check-in a new time.
sql restored -c "update public.checkins set device_id = 'migration'"

say "runbook 7: load the old database"
# First with a table that can't be read, then from the start, as the README says for a step that stopped halfway.
{ block 1; block 3 | sed "s/^left_out=''$/left_out='food_days extras'/"; } | in_container bash -euo pipefail -s >/dev/null
is "a table that can't be read is left out" "$(sql restored -c "select to_regclass('restore_old.food_days') is null
  and to_regclass('restore_old.extras') is null and to_regclass('restore_old.checkins') is not null")" t
sql restored <<'SQL'
do $$
declare v_table text;
begin
  for v_table in select tablename from pg_tables where schemaname = 'restore_old'
    and tablename not in ('restore_times', 'saved_row_stamps')
  loop
    execute format('drop table restore_old.%I', v_table);
  end loop;
end;
$$;
SQL
# The operator types another time here than in step 5: two days later, so nothing would be new enough. It must not matter.
typed_before="$restored_to"
restored_to="$(sql restored -c "select '$restored_to'::timestamptz + interval '2 days'")"
run_block 3 >/dev/null
restored_to="$typed_before"
is "every table there has row-level security" "$(sql restored -c "select count(*) from pg_tables
  where schemaname = 'restore_old' and not rowsecurity")" 0
is "only answers from after \`since\` are loaded" "$(sql restored -c "select count(*) > 0
  and bool_and(updated_at > '$restored_to'::timestamptz - interval '24 hours') from restore_old.checkins")" t
is "it is marked as loaded" "$(sql restored -c 'select loaded_at is not null from restore_old.restore_times')" t

say "runbook 9 before 8: the check must fail on a server that is not prepared"
status=0
run_block 5 >/dev/null 2>&1 || status=$?
is "check-restore.sql fails" "$status" 3

say "runbook 8: prepare"
is "the runbook's commands have no time limit" "$({ block 1; echo 'psql "service=restored" -X -At -c "show statement_timeout"'; } |
  in_container bash -s)" 0
started="$(date +%s)"
run_block 4 >/dev/null
is "it is prepared" "$(sql restored -c 'select count(*) from private.server_restores')" 1
rows="$(sql restored -c 'select count(*) from public.checkins')"
say "preparing took about $(($(date +%s) - started)) s, with $rows check-ins, all changed by the pretend migration"
restore_id="$(sql restored -c 'select id from private.server_restores')"

say "runbook 9: check"
status=0
check="$(run_block 5 2>&1)" || status=$?
printf '%s\n' "$check" | sed 's/^/       /'
is "check-restore.sql passes" "$status" 0
command="$(statement 'drop schema restore_old cascade;')"
sql restored -c "$command" 2>/dev/null

say "runbook 9: the guard against passwords"
versions='select string_agg(version, $$,$$ order by version) from supabase_migrations.schema_migrations'
versions_before="$(sql restored -c "$versions")"
status=0
run_block 6 >/dev/null 2>&1 || status=$?
is "it is there already, and the check passes" "$status" 0
is "nothing was applied" "$(sql restored -c "$versions")" "$versions_before"
# The other case: neither the backup nor the old database had it. One account of its own, with what the guard removes.
no_guard="23100000-0000-4000-8000-000000000099"
sql restored -1 -o /dev/null < supabase/rollbacks/20270110100000_no_passwords.down.sql 2>/dev/null
sql restored -c "insert into auth.users (id, email, encrypted_password, email_change)
    values ('$no_guard', 'no-guard@example.test', 'not-a-real-hash', 'other@example.test');
  insert into auth.sessions (id, user_id, created_at, updated_at) values ('$no_guard', '$no_guard', now(), now());
  insert into auth.mfa_amr_claims (id, session_id, created_at, updated_at, authentication_method)
    values (gen_random_uuid(), '$no_guard', now(), now(), 'password');"
status=0
in_container psql "service=restored" -X -q -v ON_ERROR_STOP=1 -f scripts/check-launch-sign-in.sql >/dev/null 2>&1 || status=$?
is "without it the check fails" "$status" 3
status=0
run_block 6 >/dev/null 2>&1 || status=$?
is "the command adds it, and the check passes" "$status" 0
is "and records it" "$(sql restored -c "$versions")" "$versions_before"
is "the password, the waiting email change and the sign-in are gone" "$(sql restored -c "select coalesce(encrypted_password, ''),
  coalesce(email_change, ''), (select count(*) from auth.sessions where user_id = u.id) from auth.users u where id = '$no_guard'")" '||0'
sql restored -c "delete from auth.users where id = '$no_guard'"

say "runbook 10: deletions that are due"
command="$(statement 'select count(*) from public.account_deletions_due(500);')"
is "cem's deletion is due again" "$(sql restored -c "$command")" 1
# Its answer here is only a warning: Vault has no secrets in this database.
command="$(statement 'select private.call_account_deletion_retry();')"
status=0
sql restored -c "$command" >/dev/null 2>&1 || status=$?
is "the retry can be called" "$status" 0

# 4. What must be true ---------------------------------------------------------------------------------------------------------

say "nothing deleted, erased or withdrawn is back"
is "cem has no row in any table" "$(sql restored <<SQL
create temporary table left_over (n bigint);
do \$\$
declare v record;
begin
  for v in select * from private.user_data_tables loop
    execute format('insert into left_over select count(*) from %I.%I where %I = %L', v.table_schema, v.table_name, v.user_column,
      '$(person cem)');
  end loop;
end;
\$\$;
select sum(n) + (select count(*) from auth.users where id = '$(person cem)') from left_over;
SQL
)" 0
is "cem's receipt is known" "$(sql restored -c "select public.account_deletion_receipt_found(decode(repeat('23', 32), 'hex'))")" t
is "eli has cem's old address" "$(sql restored -c "select email from auth.users where id = '$(person eli)'")" cem@example.test
is "ben has only the day from after the erase, no wheelchair answer and one neutral event" "$(sql restored -c "select
  (select string_agg(day::text, ',') from public.checkins where user_id = '$(person ben)'),
  (select count(*) from public.tobacco where user_id = '$(person ben)'),
  (select count(*) from public.profile where user_id = '$(person ben)' and wheelchair is not null),
  (select string_agg(name, ',') from public.events where user_id = '$(person ben)')")" '2026-11-05|0|0|sync_change_parked'
is "ben's epoch is 1" "$(sql restored -c "select epoch from private.health_epochs where user_id = '$(person ben)'")" 1
is "ben's erase sent again deletes nothing" "$(as_person restored ben \
  "select public.erase_my_health_data('231e0000-0000-4000-8000-0000000000bb', 0, 0);")" 1
refused() { # person, table, restore id or null, epoch
  as_person restored "$1" "\\set VERBOSITY verbose
select public.sync_pull('$2', null, 500, ${4:-0}, $3);" 2>&1 | sed -n 's/^.*ERROR:  \([A-Z0-9]*\): \(.*\)$/\1 \2/p'
}
is "dia's health data is shut" "$(refused dia checkins "'$restore_id'")" 'PT403 consent_required'
is "every sign-in is ended" "$(sql restored -c 'select count(*) from auth.sessions')" 0
is "fay keeps the new email, in both tables" "$(sql restored -c "select u.email, i.email
  from auth.users u join auth.identities i on i.user_id = u.id where u.id = '$(person fay)'")" 'fay-new@example.test|fay-new@example.test'
restored_users="$(sql restored -c "select md5(string_agg(to_jsonb(u)::text, '' order by id)) from auth.users u")"
old_users="$(sql old -c "select md5(string_agg(to_jsonb(u)::text, '' order by id)) from auth.users u")"
is "every account is the same as before, also the two that exchanged addresses" "$restored_users" "$old_users"
is "fay shares nothing" "$(sql restored -c "select share_score, private.buddy_item_consented(user_id, id, 'score')
  from public.buddies where id = '231d0000-0000-4000-8000-0000000000f1'")" 'f|f'
is "fay has no product events" "$(sql restored -c "select count(*) from public.events where user_id = '$(person fay)'")" 0
is "gus still has everything" "$(sql restored -c "select
  (select count(*) from public.checkins where user_id = '$(person gus)'),
  (select count(*) from public.events where user_id = '$(person gus)')")" '3|2'
restored_consents="$(sql restored -c "select md5(string_agg(to_jsonb(c)::text, '' order by id)) from public.consents c")"
old_consents="$(sql old -c "select md5(string_agg(to_jsonb(c)::text, '' order by id)) from public.consents c")"
is "consents are the same as before" "$restored_consents" "$old_consents"

say "health_epoch_ahead: what support runs, for a person without an epoch row and for one with"
command="$(statement "insert into private.health_epochs as e (user_id, epoch, erased_at) values ('<id>', <the phone's>, now()) on conflict (user_id) do update set epoch = excluded.epoch, erased_at = coalesce(e.erased_at, excluded.erased_at) where excluded.epoch > e.epoch;")"
phones_epoch="<the phone's>"
repair_for() { local line="${command/"$phones_epoch"/3}"; echo "${line/<id>/$(person "$1")}"; }
# Rolled back: the checks below need the epochs as they are.
is "gus gets a row, and ben's keeps the time of the erase" "$(sql restored <<SQL
begin;
delete from private.health_epochs where user_id = '$(person gus)';
create temporary table before on commit drop as select erased_at from private.health_epochs where user_id = '$(person ben)';
$(repair_for gus)
$(repair_for ben)
select string_agg(epoch || ' ' || case when user_id = '$(person ben)' then erased_at = (select erased_at from before)
  else erased_at = now() end, ',') from private.health_epochs where user_id in ('$(person gus)', '$(person ben)');
rollback;
SQL
)" '3 true,3 true'
is "a server that is further than the phone keeps its epoch" "$(sql restored <<SQL
begin;
update private.health_epochs set epoch = 4 where user_id = '$(person ben)';
create temporary table before on commit drop as select * from private.health_epochs where user_id = '$(person ben)';
$(repair_for ben)
select e.epoch, e = b from private.health_epochs e join before b using (user_id);
rollback;
SQL
)" '4|t'

say "what the server lost is known by the restore id"
is "a phone without the id is refused" "$(refused ana checkins null)" 'PT410 server_restored'
is "an unknown id is refused" "$(refused ana checkins "'23100000-0000-4000-8000-00000000ffff'")" 'PT410 server_restored'
is "the id passes" "$(as_person restored ana "select public.sync_pull('checkins', null, 500, 0, '$restore_id') ? 'records';")" t

tables="$(sql old -c "select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'
  and public.sync_table_mode(relname) = 'edit' order by 1")"
# Every synced row that can be edited, without its server time and the phone that wrote it (the pretend migration sets that).
rows_of() {
  local table query=""
  for table in $tables; do
    query="${query:+$query union all }select '$table ' || id || ' ' || md5((to_jsonb(t) - 'updated_at' - 'device_id')::text) from public.$table t"
  done
  sql "$1" -c "select * from ($query) as r (line) order by line collate \"C\""
}
old_rows="$(rows_of old)"
restored_rows="$(rows_of restored)"
left="$(LC_ALL=C comm -3 <(echo "$old_rows") <(echo "$restored_rows"))"
is "both databases have the same rows, before any phone is back" "$left" ""
is "ana's three days: edited, deleted, untouched; and the new one" "$(sql restored -c "select string_agg(
  to_char(day, 'DD') || ':' || coalesce(mood::text, '-') || ':' || deleted, ' ' order by day)
  from public.checkins where user_id = '$(person ana)'")" '01:5:false 02:-:true 03:3:false 04:4:false'

ana_weights='01:-:true 02:-:false 03:70.9:false'
is "ana's weights: deleted, replaced, new" "$(weights_of_ana restored)" "$ana_weights"
is "and the typed one" "$(sql restored -c "select value::float8 from public.periodic_answers where user_id = '$(person ana)'")" 72.4

say "the phones send the same rows again"
stamps_before="$(sql restored -c "select md5(string_agg(id || ' ' || updated_at, ',' order by id)) from public.checkins")"
for name in ana ben eli fay gus; do
  epoch=0
  [ "$name" != ben ] || epoch=1
  for table in $tables; do
    # A weight the person deleted goes without its stamp, as phones send it (architecture 5.3.12, section 3).
    changes="$(sql old -c "select coalesce(jsonb_agg(jsonb_build_object('op', 'insert', 'record', to_jsonb(t) - 'user_id' - 'updated_at')
      || case when to_jsonb(t) -> 'weight_deleted' = 'true' then '{}' else jsonb_build_object('original_stamp', updated_at) end
      order by deleted desc), '[]')
      from public.$table t where user_id = '$(person "$name")' and updated_at > '$restored_to'::timestamptz - interval '24 hours'")"
    rejected="$(as_person restored "$name" \
      "select jsonb_array_length(public.sync_push('$table', \$rows\$${changes}\$rows\$, $epoch, '$restore_id') -> 'rejected');")"
    [ "$rejected" = 0 ] || is "$name sends $table again" "$rejected rejected" "0 rejected"
  done
done
stamps_after="$(sql restored -c "select md5(string_agg(id || ' ' || updated_at, ',' order by id)) from public.checkins")"
is "which writes no check-in" "$stamps_after" "$stamps_before"
old_rows="$(rows_of old)"
restored_rows="$(rows_of restored)"
left="$(LC_ALL=C comm -3 <(echo "$old_rows") <(echo "$restored_rows"))"
is "both databases still have the same rows" "$left" ""
is "ana's deleted weight is still deleted" "$(weights_of_ana restored)" "$ana_weights"
# The end of a sign-in deletes nothing on a phone (serverRestore.test.ts). Here: the server still takes what waited there.
is "an answer of gus that was never sent is taken after signing in again" "$(as_person restored gus \
  "select jsonb_array_length(public.sync_push('checkins', '[{\"op\": \"insert\", \"record\": {\"id\": \"$(day_id 11 1107)\",
    \"day\": \"2026-11-07\", \"mood\": 4}}]', 0, '$restore_id') -> 'accepted');")" 1

echo "rehearse-restore: $passed passed, $failed failed (${SECONDS}s)"
[ "$failed" = 0 ]
