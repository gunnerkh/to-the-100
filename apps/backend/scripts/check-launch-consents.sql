-- Pre-launch check (Dr. Fatima's consent ruling, 30 Nov 2026, condition 3 of section 1; health-consent versions,
-- 1 Dec 2026, C1 and C6; architecture 13.2 rule (b) and 13.4). Before real users arrive, the project must have:
--   1. no consents row with major version 0 in any purpose ("0.3-eu", the older "0.x-test"), deleted or not;
--   2. no health_processing row whose version is major 0 or does not parse (dated "2026-11-29-eu" rows are
--      major 0, C1; "test-default" does not parse);
--   3. a health floor of at least 1 for every market in public.consent_markets();
--   4. a buddy-sharing floor of at least 1 (F10; one row, market 'all');
--   5. no ai_logging row without a language, or whose version doesn't name a country of public.consent_markets()
--      (RF-172: before it the version ended in the language, "1.0-en", and no language was saved).
-- Fails (psql exit status 3 with ON_ERROR_STOP) on the first broken rule. Read-only: it changes nothing.
--
-- Run by scripts/check-launch.sh, or by hand:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -X -q -f apps/backend/scripts/check-launch-consents.sql
-- Fix (founder's call, docs/process/first-testflight.md section 6): delete the rows, or don't launch on this
-- project; raise a floor only through private.set_consent_floor in a reviewed migration.

do $$
declare
  test_rows bigint;
  test_users bigint;
  health_rows bigint;
  health_users bigint;
  low_markets text;
  sharing_floor integer;
  ai_rows bigint;
  ai_users bigint;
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

  select count(*), count(distinct user_id)
    into health_rows, health_users
  from public.consents
  where purpose = 'health_processing'
    and coalesce(public.consent_major(consent_version), 0) = 0;

  if health_rows > 0 then
    raise exception 'launch check FAILED: % health consent row(s) of % user(s) are major 0, dated or unparseable (C1)',
      health_rows, health_users
      using hint = 'Delete them or launch on a clean project: docs/process/first-testflight.md, section 6.';
  end if;

  select string_agg(m || '=' || coalesce(f.required_major::text, 'missing'), ', ' order by m)
    into low_markets
  from unnest(public.consent_markets()) as m
  left join private.consent_floors f on f.purpose = 'health_processing' and f.market = m
  where coalesce(f.required_major, 0) < 1;

  if low_markets is not null then
    raise exception 'launch check FAILED: health-consent floors under 1 or missing: %', low_markets
      using hint = 'This project ran supabase/seed.sql (local only) or lost a floor. Raise floors with private.set_consent_floor.';
  end if;

  select f.required_major into sharing_floor
  from private.consent_floors f
  where f.purpose = 'buddy_sharing' and f.market = 'all';

  if coalesce(sharing_floor, 0) < 1 then
    raise exception 'launch check FAILED: buddy-sharing consent floor under 1 or missing: all=%',
      coalesce(sharing_floor::text, 'missing')
      using hint = 'This project ran supabase/seed.sql (local only) or lost the floor. Raise it with private.set_consent_floor.';
  end if;

  select count(*), count(distinct user_id)
    into ai_rows, ai_users
  from public.consents
  where purpose = 'ai_logging'
    and (language is null or coalesce(public.consent_major(consent_version), 0) = 0);

  if ai_rows > 0 then
    raise exception 'launch check FAILED: % AI reading row(s) of % user(s) have no language or no country (RF-172)',
      ai_rows, ai_users
      using hint = 'Delete them or launch on a clean project: docs/process/first-testflight.md, section 6.';
  end if;

  raise notice 'launch check OK: no major-0 or unparseable consents, every health and sharing floor is at least 1';
end
$$;
