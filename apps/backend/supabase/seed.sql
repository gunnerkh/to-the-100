-- LOCAL DEVELOPMENT ONLY. Loaded by `supabase start` and `supabase db reset` ([db.seed] in config.toml); never run
-- on a hosted project (`supabase db push` does not load it). The launch check (scripts/check-launch-consents.sql)
-- fails any project with a health-consent floor under 1.
--
-- Development and test builds record the health consent as major 0 (dated versions such as "2026-11-29-eu", and
-- later "0.1-{market}"), so every floor is lowered to 0 here, through the audited path (C6).
select private.set_consent_floor('health_processing', m, 0, '0.1-' || m,
  'Local development: major-0 test texts must count on this machine only.',
  'supabase/seed.sql', 'local development seed')
from unnest(public.consent_markets()) as m
where exists (
  select 1 from private.consent_floors f
  where f.purpose = 'health_processing' and f.market = m and f.required_major > 0
);

-- The same for the sharing consent (F10): one floor for every market, so a "0.1-en" sharing text counts here only.
select private.set_consent_floor('buddy_sharing', 'all', 0, '0.1-en',
  'Local development: major-0 test texts must count on this machine only.',
  'supabase/seed.sql', 'local development seed')
where exists (
  select 1 from private.consent_floors f
  where f.purpose = 'buddy_sharing' and f.market = 'all' and f.required_major > 0
);
