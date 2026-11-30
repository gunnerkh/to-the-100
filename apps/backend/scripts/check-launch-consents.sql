-- Pre-launch check (Dr. Fatima's consent ruling, 30 Nov 2026, condition 3 of section 1): before real users
-- arrive, a project that ever accepted test consents (major version 0, for example "0.1-en", or the older
-- "0.x-test") must have no such rows left. Fails (psql exit status 3 with ON_ERROR_STOP) when any row has
-- major 0, in any purpose and whether or not it is marked deleted. Dated health versions ("2026-11-29-eu")
-- never match. Read-only: it changes nothing.
--
-- Run by scripts/check-launch.sh, or by hand:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -X -q -f apps/backend/scripts/check-launch-consents.sql
-- Fix (founder's call, docs/process/first-testflight.md section 6): delete the rows, or don't launch on this project.

do $$
declare
  test_rows bigint;
  test_users bigint;
begin
  select count(*), count(distinct user_id)
    into test_rows, test_users
  from public.consents
  where consent_version ~ '^0+\.';

  if test_rows > 0 then
    raise exception 'launch check FAILED: % consents row(s) of % user(s) have major version 0 (test consent text)',
      test_rows, test_users
      using hint = 'Delete them or launch on a clean project: docs/process/first-testflight.md, section 6.';
  end if;

  raise notice 'launch check OK: no consents rows with major version 0';
end
$$;
