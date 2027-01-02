#!/usr/bin/env bash
# 2f: rolling back 20270117100000_alcohol_questions deletes the answers to the three alcohol questions, so
# - it refuses while there is one, also when only a deleted row is left;
# - it runs when there is none, and when the loss is accepted; "Do you drink alcohol?" and the main focus stay.
# After it, the migration's row is gone from the migration history, so the next deployment runs it again.
# Called by scripts/test.sh with the database container's name. Every run is one rolled-back transaction.
set -euo pipefail

db_container="$1"
target="20270117100000"
cd "$(dirname "$0")/.."

# shellcheck source=lib/docker-timeout.sh
source scripts/lib/docker-timeout.sh

user="ffffffff-0000-4000-8000-00000000f0c0"
# The two older answers, one live and one deleted answer to the new questions.
setup_sql="
insert into auth.users (id, email) values ('${user}', 'alcohol-rollback@example.test');
insert into public.setup_answers (user_id, question, answer, deleted) values
  ('${user}', 'alcohol', 'yes', false),
  ('${user}', 'main_focus', 'sleep', false),
  ('${user}', 'alcohol_days', '3', false),
  ('${user}', 'alcohol_most', null, true);
insert into supabase_migrations.schema_migrations (version) values ('${target}') on conflict (version) do nothing;"
new_questions="question in ('alcohol_days', 'alcohol_usual', 'alcohol_most')"

check_sql="
do \$\$
begin
  if exists (select 1 from supabase_migrations.schema_migrations where version = '${target}') then
    raise exception 'alcohol rollback: ${target} is still in the migration history';
  end if;
  if (select string_agg(question || '=' || answer, ',' order by question) from public.setup_answers where user_id = '${user}')
     is distinct from 'alcohol=yes,main_focus=sleep' then
    raise exception 'alcohol rollback: the older setup answers changed, or a new one is left';
  end if;
end
\$\$;"

# Rolls back to before the target in a transaction that is undone. $1: SQL before it, $2: SQL after it.
roll_back() {
  {
    echo "begin;"
    # 20270201100000 refuses while a number of drinks is marked as from a log; this transaction is rolled back.
    echo "set local tothe100.accept_log_mark_loss = 'yes';"
    # 20270202100000 refuses while there is time with people.
    echo "set local tothe100.accept_people_time_loss = 'yes';"
    # On the way: 20270118100000 refuses while there are readings from the health app.
    echo "set local tothe100.accept_health_reading_loss = 'yes';"
    echo "$setup_sql"
    echo "$1"
    for down in $(ls supabase/rollbacks/*.down.sql | sort -r); do
      [[ "$(basename "$down")" < "$target" ]] && break
      cat "$down"
    done
    echo "$2"
    for up in $(ls supabase/migrations/*.sql | sort); do
      [[ "$(basename "$up")" < "$target" ]] || cat "$up"
    done
    echo "rollback;"
  } | docker_psql "$db_container" -o /dev/null
}

# $1: what the database still has, $2: SQL before the rollback. The message is checked too: a run that stopped for
# another reason proves nothing.
expect_refusal() {
  local refusal
  if refusal="$(roll_back "$2" "" 2>&1)"; then
    echo "FAIL alcohol rollback: it deleted $1 without being told to"
    exit 1
  fi
  if ! grep -q "setup_answers has answers to the three alcohol questions" <<<"$refusal"; then
    echo "FAIL alcohol rollback: it stopped for another reason than $1"
    echo "$refusal"
    exit 1
  fi
}

expect_refusal "an answer" ""
expect_refusal "a deleted row" "delete from public.setup_answers where ${new_questions} and not deleted;"

roll_back "delete from public.setup_answers where ${new_questions};" "$check_sql"
roll_back "set local tothe100.accept_alcohol_answer_loss = 'yes';" "$check_sql"

echo "ok   alcohol rollback (refused while there is an answer to the three questions, or a deleted row; runs without any, or when the loss is accepted; the older answers stay; its row leaves the migration history)"
