#!/usr/bin/env bash
# Tests scripts/check-launch-consents.sql against the local database: it passes with real versions and floors of 1,
# and fails on a dated health row, a 0.3-eu AI row, an AI row without a language or a country, an unparseable health version, a missing market floor, a floor
# of 0, or a buddy-sharing floor that is missing or 0. Each run is inside a rolled-back transaction: the local
# database's own test rows are removed, and its floors (lowered to 0 by seed.sql) raised to 1, only inside it. Called
# by scripts/test.sh with the database container's name.
set -euo pipefail

cd "$(dirname "$0")/.."
# shellcheck source=lib/docker-timeout.sh
source scripts/lib/docker-timeout.sh
db_container="$1"
user_id="ffffffff-0000-4000-8000-00000000c0c0"

# Floors to 1 for every market, through the audited path, wherever they are lower (seed.sql sets 0).
raise_floors="select private.set_consent_floor('health_processing', m, 1, '1.0-' || m, 'launch check test, rolled back', 'test-launch-consents-check')
  from unnest(public.consent_markets()) as m
  where exists (select 1 from private.consent_floors f where f.purpose = 'health_processing' and f.market = m and f.required_major < 1);
select private.set_consent_floor('buddy_sharing', 'all', 1, '1.0-en', 'launch check test, rolled back', 'test-launch-consents-check')
  where exists (select 1 from private.consent_floors f where f.purpose = 'buddy_sharing' and f.required_major < 1);"

# $1: consents rows to insert; $2: extra SQL run before the check (optional).
run_check_with() {
  {
    echo "begin;"
    echo "delete from public.consents where consent_version ~ '^0+\.' or purpose in ('health_processing', 'ai_logging');"
    echo "$raise_floors"
    echo "insert into auth.users (id, email) values ('${user_id}', 'launch-check@example.test');"
    echo "insert into public.consents (user_id, purpose, consent_version, language, granted, decided_at) values $1;"
    echo "${2:-}"
    cat scripts/check-launch-consents.sql
    echo "rollback;"
  } | docker_psql "$db_container" >/dev/null 2>&1
}

fail() {
  echo "FAIL launch consents check: $1"
  exit 1
}

real_rows="('${user_id}', 'health_processing', '1.0-eu', 'en', true, now()), ('${user_id}', 'ai_logging', '1.0-eu', 'en', true, now())"

run_check_with "$real_rows" || fail "failed with only 1.0 rows and floors of 1"
if run_check_with "${real_rows}, ('${user_id}', 'ai_logging', '0.3-eu', 'en', true, now())"; then
  fail "passed with a 0.3-eu AI row"
fi
if run_check_with "${real_rows}, ('${user_id}', 'ai_logging', '1.0-az', null, true, now())"; then
  fail "passed with an AI row without a language (RF-172)"
fi
if run_check_with "${real_rows}, ('${user_id}', 'ai_logging', '1.0-en', 'en', true, now())"; then
  fail "passed with an AI row whose version names no country (RF-172)"
fi
if run_check_with "${real_rows}, ('${user_id}', 'health_processing', '2026-11-29-eu', null, true, now())"; then
  fail "passed with a dated health row (major 0, C1)"
fi
if run_check_with "${real_rows}, ('${user_id}', 'health_processing', 'test-default', null, true, now())"; then
  fail "passed with an unparseable health version"
fi
# The floor tables refuse direct writes (C6), so a missing market is simulated with a guard trigger turned off.
missing_market="alter table private.consent_floors disable trigger guard_write;
  delete from private.consent_floors where market = 'az';"
if run_check_with "$real_rows" "$missing_market"; then
  fail "passed with no floor for az"
fi
floor_zero="select private.set_consent_floor('health_processing', 'jp', 0, '0.1-jp', 'launch check test, rolled back', 'test-launch-consents-check', 'test');"
if run_check_with "$real_rows" "$floor_zero"; then
  fail "passed with a jp floor of 0"
fi
missing_sharing="alter table private.consent_floors disable trigger guard_write;
  delete from private.consent_floors where purpose = 'buddy_sharing';"
if run_check_with "$real_rows" "$missing_sharing"; then
  fail "passed with no buddy-sharing floor"
fi
sharing_zero="select private.set_consent_floor('buddy_sharing', 'all', 0, '0.1-en', 'launch check test, rolled back', 'test-launch-consents-check', 'test');"
if run_check_with "$real_rows" "$sharing_zero"; then
  fail "passed with a buddy-sharing floor of 0"
fi
echo "ok   launch consents check (passes with 1.0 rows and floors of 1; fails on dated, 0.3-eu and unparseable rows, a missing floor and a floor of 0, health or buddy sharing)"
