#!/usr/bin/env bash
# RF-331: check-naming.sh and check-release-config.sh on input longer than a pipe holds (64 KB). With `... | grep -q` and
# pipefail, grep stops at a match near the start, the writer is cut off, and the match counts as "not found". On a short
# list that happens by chance, on these long ones every time. Needs no database and no network: both checks run as copies
# in a small git repo of their own. check-launch.sh has the same case in test-sign-in-settings-check.sh.
# Called by scripts/test.sh.
set -euo pipefail

cd "$(dirname "$0")/.."
backend="$(pwd)"
folder="$(mktemp -d "${TMPDIR:-/tmp}/long-input.XXXXXX")"
trap 'rm -rf "$folder"' EXIT
# A git hook sets these, and git would then use the real repo.
# shellcheck disable=SC2046 # a list of names, one word each
unset $(git rev-parse --local-env-vars) NAMING_BASE_REF REQUIRE_NAMING_BASE
export GIT_AUTHOR_NAME=test GIT_AUTHOR_EMAIL=test@example.test GIT_COMMITTER_NAME=test GIT_COMMITTER_EMAIL=test@example.test

app="$folder/apps/backend"
mkdir -p "$app/scripts" "$app/supabase/functions" "$app/supabase/tests" "$app/supabase/migrations" "$app/supabase/rollbacks"
cp scripts/check-naming.sh scripts/check-release-config.sh scripts/check-sign-in-config.sh "$app/scripts/"
cp supabase/config.toml "$app/supabase/"
cp -R supabase/templates "$app/supabase/"
cp supabase/functions/.env.example "$app/supabase/functions/"
git -C "$folder" init -q
git -C "$folder" symbolic-ref HEAD refs/heads/main

failed=0
expect() { # what, passes or fails, the script, what its output must contain
  local result=passes output
  output="$(bash "$app/scripts/$3" 2>&1)" || result=fails
  if [ "$result" = "$2" ] && grep -qF -- "$4" <<<"$output"; then
    echo "ok   $2: $1"
  else
    failed=1
    echo "FAIL expected '$2' with '$4': $1"
    sed -n '1,10s/^/     /p' <<<"$output"
  fi
}

# check-naming.sh. The base commit lists 20,000 more tests and migrations (about 1 MB each) that are not in the folder.
add_migration() {
  echo "select 1;" >"$app/supabase/migrations/$1.sql"
  echo "delete from supabase_migrations.schema_migrations where version = '${1%%_*}';" >"$app/supabase/rollbacks/$1.down.sql"
}
echo "select 1;" >"$app/supabase/tests/01_old.test.sql"
add_migration 20260101000000_old
git -C "$folder" add -A
blob="$(git -C "$folder" hash-object -w "$app/supabase/tests/01_old.test.sql")"
awk -v blob="$blob" 'BEGIN {
  for (i = 1; i <= 20000; i++) {
    printf "100644 %s\tapps/backend/supabase/tests/50_made_up_name_to_make_the_list_long_%05d.test.sql\n", blob, i
    printf "100644 %s\tapps/backend/supabase/migrations/202602010%05d_made_up_name_to_make_the_list_long.sql\n", blob, i
  }
}' | git -C "$folder" update-index --add --index-info
commit="$(git -C "$folder" commit-tree -m base "$(git -C "$folder" write-tree)")"
git -C "$folder" update-ref refs/heads/main "$commit"

expect "an old test and an old migration at the start of a long list" passes check-naming.sh "naming OK"
echo "select 1;" >"$app/supabase/tests/02_new.test.sql"
expect "a new test with a number that is too low" fails check-naming.sh "new pgTAP file 02_new.test.sql"
rm "$app/supabase/tests/02_new.test.sql"
add_migration 20260102000000_new
expect "a new migration that sorts too early" fails check-naming.sh "new migration 20260102000000_new.sql"

# check-release-config.sh. The wrong line comes first, then about 1 MB of harmless lines.
git -C "$folder" read-tree --empty
git -C "$folder" add apps/backend/supabase/config.toml
harmless() { awk 'BEGIN { for (i = 1; i <= 20000; i++) print "made_up_setting_to_make_the_file_long_" i " = 1" }'; }
long_config() { # first line of config.toml
  { echo "$1"; cat "$backend/supabase/config.toml"; echo "[made_up]"; harmless; } >"$app/supabase/config.toml"
}
long_config ""
expect "a long config.toml without AI settings" passes check-release-config.sh "release config OK"
long_config "AI_VENDOR = 'fake'"
expect "an AI setting at the start of a long config.toml" fails check-release-config.sh "supabase/config.toml mentions"
long_config ""
on=1 # apart, or the release check finds the setting in this file
{ echo "AI_ALLOW_FAKE_VENDOR=${on}"; harmless; } >"$folder/deploy.env"
git -C "$folder" add deploy.env
expect "the fake vendor switched on at the start of a long file" fails check-release-config.sh "deploy.env sets AI_ALLOW_FAKE_VENDOR=${on}"

exit "$failed"
