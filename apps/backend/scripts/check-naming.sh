#!/usr/bin/env bash
# RF-69: file naming checks for migrations and pgTAP tests. Needs no database and no network, so it runs at the
# start of scripts/test.sh even when the database tests are skipped. Fails if:
#   1. two pgTAP files in supabase/tests share a number prefix (NN_), or a file has no prefix;
#   2. a migration name is not <14-digit version>_<snake_case_name>.sql, or two migrations share a version;
#   3. a migration has no supabase/rollbacks/<name>.down.sql, or a rollback has no migration,
#      or a rollback doesn't delete its own row from supabase_migrations.schema_migrations exactly once (RF-232): with the
#      row left, the next deployment takes the migration for applied and doesn't run it;
#   4. a migration added on this branch sorts before (or equal to) the latest migration on the branch it came from,
#      or a pgTAP file added on this branch uses a number not greater than every number there. "The branch it came
#      from" is `git merge-base HEAD <base>`, with <base> = $NAMING_BASE_REF, else origin/main, else main. Files
#      present at the merge base are old; every other file (committed on this branch or not yet committed) is new.
#      So two PRs that both add 36_ pass alone, and the second fails once it merges main in. Without git or a base
#      ref (for example a shallow CI checkout), this part is skipped with a printed reason; 1-3 still run.
#      With REQUIRE_NAMING_BASE=1, as in the Database job on GitHub, that is a failure (RF-309).
# Why the merge base and not "today": migration versions run ahead of today's date (see the README, "Adding a
# migration or a test"), so `supabase migration new` (today's timestamp) would sort before existing ones and is
# exactly what check 4 catches. Comparing against the merge base needs no list kept by hand.
set -euo pipefail
# Byte order for every sort and string comparison, whatever the machine's locale.
export LC_ALL=C

cd "$(dirname "$0")/.."

failed=0
fail() {
  echo "@tothe100/backend: FAILED naming: $1"
  failed=1
}

# 1. pgTAP test prefixes.
prefixes=""
for test_file in supabase/tests/*.test.sql; do
  name="$(basename "$test_file")"
  prefix="$(printf '%s' "$name" | sed -n 's/^\([0-9][0-9]\)_[a-z0-9_]*\.test\.sql$/\1/p')"
  if [ -z "$prefix" ]; then
    fail "supabase/tests/${name} is not named NN_snake_case_name.test.sql"
    continue
  fi
  prefixes="${prefixes}${prefix} ${name}"$'\n'
done
for dup in $(printf '%s' "$prefixes" | cut -d' ' -f1 | sort | uniq -d); do
  fail "pgTAP prefix ${dup}_ is used by more than one file: $(printf '%s' "$prefixes" | awk -v p="$dup" '$1 == p { printf "%s ", $2 }')"
done

# 2. Migration names and unique versions.
versions=""
for migration in supabase/migrations/*.sql; do
  name="$(basename "$migration")"
  if ! printf '%s' "$name" | grep -qE '^[0-9]{14}_[a-z0-9_]+\.sql$'; then
    fail "supabase/migrations/${name} is not named <YYYYMMDDHHMMSS>_snake_case_name.sql"
    continue
  fi
  versions="${versions}${name%%_*}"$'\n'
done
for dup in $(printf '%s' "$versions" | sort | uniq -d); do
  fail "migration version ${dup} is used by more than one file"
done

# 3. Migrations and rollbacks pair up one to one.
for migration in supabase/migrations/*.sql; do
  name="$(basename "$migration" .sql)"
  [ -f "supabase/rollbacks/${name}.down.sql" ] || fail "missing rollback script supabase/rollbacks/${name}.down.sql"
done
for down in supabase/rollbacks/*.down.sql; do
  name="$(basename "$down" .down.sql)"
  [ -f "supabase/migrations/${name}.sql" ] || fail "rollback ${down} has no migration supabase/migrations/${name}.sql"
  history="delete from supabase_migrations.schema_migrations where version = '${name%%_*}';"
  [ "$(grep -cxF "$history" "$down")" = 1 ] || fail "rollback ${down} must have this line once: ${history}"
done

# 4. New migrations and new pgTAP files come after everything at the merge base.
base_ref=""
for ref in ${NAMING_BASE_REF:-} origin/main main; do
  if git rev-parse --verify --quiet "${ref}^{commit}" >/dev/null 2>&1; then
    base_ref="$ref"
    break
  fi
done
merge_base=""
[ -n "$base_ref" ] && merge_base="$(git merge-base HEAD "$base_ref" 2>/dev/null || true)"

# Is this one of the lines? Not `printf ... | grep -q`: grep stops at the first match, and when printf is still writing,
# pipefail turns the match into a failure, so an old file counts as new (RF-331).
is_listed() { grep -qxF "$1" <<<"$2"; }

# Bare file names in a folder of this app at the merge base. <commit>:<path> is from the repo root (show-prefix is
# apps/backend/), and --full-tree stops ls-tree from also filtering by the current directory.
names_at_base() {
  git ls-tree --full-tree --name-only "${merge_base}:$(git rev-parse --show-prefix)$1" 2>/dev/null | sort || true
}

if [ -z "$merge_base" ] && [ "${REQUIRE_NAMING_BASE:-}" = 1 ]; then
  fail "'new files come last' can't be checked: no git merge base with origin/main or main"
elif [ -z "$merge_base" ]; then
  echo "@tothe100/backend: naming: SKIPPED the 'new files come last' part: no git merge base with origin/main or main"
else
  old="$(names_at_base supabase/migrations | grep -E '\.sql$' || true)"
  latest_old="$(printf '%s\n' "$old" | tail -1)"
  if [ -z "$latest_old" ]; then
    fail "found no migrations at the merge base ${merge_base} with ${base_ref}; the 'sorts last' check could not run"
  else
    for migration in supabase/migrations/*.sql; do
      name="$(basename "$migration")"
      is_listed "$name" "$old" && continue
      if [[ ! "$name" > "$latest_old" ]]; then
        fail "new migration ${name} sorts before ${latest_old}, the latest at the merge base with ${base_ref}; use a version after it (README, \"Adding a migration or a test\")"
      fi
    done
  fi

  old_tests="$(names_at_base supabase/tests | grep -E '^[0-9][0-9]_.*\.test\.sql$' || true)"
  highest_old="$(printf '%s\n' "$old_tests" | cut -c1-2 | tail -1)"
  if [ -z "$highest_old" ]; then
    fail "found no pgTAP files at the merge base ${merge_base} with ${base_ref}; the 'next number' check could not run"
  else
    for test_file in supabase/tests/*.test.sql; do
      name="$(basename "$test_file")"
      is_listed "$name" "$old_tests" && continue
      prefix="${name:0:2}"
      [[ "$prefix" =~ ^[0-9][0-9]$ ]] || continue # reported by check 1
      if [[ ! "$prefix" > "$highest_old" ]]; then
        fail "new pgTAP file ${name} uses ${prefix}_, but ${highest_old}_ is already the highest at the merge base with ${base_ref}; use a number after it"
      fi
    done
  fi
fi

if [ "$failed" != "0" ]; then
  exit 1
fi
echo "@tothe100/backend: naming OK ($(ls supabase/tests/*.test.sql | wc -l | tr -d ' ') pgTAP files, $(ls supabase/migrations/*.sql | wc -l | tr -d ' ') migrations, each with a rollback)"
