-- RF-18 (Dr. Fatima 2026-12-06, 4.2): product events take only allow-listed neutral names, are kept 13 months from the
-- server's insert time, go with "Delete my health information" when the name reveals health, and all go when the
-- product-improvement consent is withdrawn; a push with an old health epoch cannot bring a health-revealing one back.
-- A = 1111..., B = 2222.... Setup runs as postgres; app calls run as the authenticated role with the JWT claims set.
begin;
create extension if not exists pgtap with schema extensions;
select plan(24);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@example.test'),
  ('22222222-2222-2222-2222-222222222222', 'b@example.test');
insert into public.user_settings (user_id, consent_market)
  select u.id, 'eu' from auth.users u
  where u.id in ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222');
insert into public.consents (user_id, purpose, consent_version, language, granted, decided_at)
  select u.id, 'health_processing', '1.0-eu', 'en', true, now() - interval '2 days' from auth.users u
  where u.id in ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222');
insert into public.consents (user_id, purpose, consent_version, granted, decided_at)
  select u.id, 'product_improvement', 'v1', true, now() - interval '2 days' from auth.users u
  where u.id in ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222');

create temporary table pushes (name text primary key, result jsonb) on commit drop;
grant select, insert on pushes to authenticated;

-- The allow-list -------------------------------------------------------------------------------------------------------

select has_table('private', 'event_names', 'the allow-list is a table');
select ok(
  not has_table_privilege('authenticated', 'private.event_names', 'select')
  and not has_table_privilege('anon', 'private.event_names', 'select'),
  'app users cannot read or change the allow-list');
select is_empty(
  $$ select name from private.event_names
     where name ~ '(drink|alcohol|smok|tobacco|quit|vape|mood|weight|bmi|sleep|glucose|sugar|pressure|cholesterol|hba1c|lab|pain|meds|period|pregnan|crisis|harm|suicid)' $$,
  'no allowed name reveals a health area or fact (compliance 3.6)');
select ok((select reveals_health from private.event_names where name = 'reading_saved'),
  'reading_saved shows stored health data (ruling 4.2.2)');
select ok(not (select reveals_health from private.event_names where name = 'sync_change_parked'),
  'sync_change_parked does not');
select col_is_fk('public', 'events', 'name', 'events.name references the allow-list');
-- Dr. Fatima's condition for leaving sync_change_parked unmarked: an event row has nowhere to carry a table name,
-- reason or other detail. Adding any column to public.events fails this test and needs her review.
select columns_are('public', 'events',
  array['id', 'user_id', 'name', 'occurred_at', 'app_version', 'updated_at', 'deleted', 'device_id'],
  'events has no column that could carry a table, reason or value');

select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
set local role authenticated;

insert into pushes values ('a_events', public.sync_push('events', $$[
  {"op": "insert", "record": {"id": "e2600000-0000-0000-0000-000000000001", "name": "sync_change_parked",
    "occurred_at": "2026-12-01T10:00:00Z", "table": "checkins", "reason": "invalid", "mood": 1}},
  {"op": "insert", "record": {"id": "e2600000-0000-0000-0000-000000000002", "name": "reading_saved",
    "occurred_at": "2026-12-01T10:01:00Z"}},
  {"op": "insert", "record": {"id": "e2600000-0000-0000-0000-000000000003", "name": "drinks_logged",
    "occurred_at": "2026-12-01T10:02:00Z"}}]$$));
select is(jsonb_array_length((select result -> 'accepted' from pushes where name = 'a_events')), 2,
  'allowed names are accepted');
select ok(
  (select to_jsonb(e)::text from public.events as e where e.id = 'e2600000-0000-0000-0000-000000000001')
    !~ '(checkins|"reason"|"mood")',
  'extra fields pushed with sync_change_parked (table, reason, a value) are not stored');
select is((select result -> 'rejected' -> 0 ->> 'reason' from pushes where name = 'a_events'), 'invalid',
  'a name that is not on the allow-list is refused as invalid');
select is((select result -> 'rejected' -> 0 ->> 'id' from pushes where name = 'a_events'),
  'e2600000-0000-0000-0000-000000000003', 'the refused one is drinks_logged');
reset role;

-- Retention: 13 months from the server's insert time ------------------------------------------------------------------

select is(private.events_retention(), interval '13 months', 'events are kept 13 months');
-- B's events: one inserted 14 months ago (even though the phone said it happened yesterday), one 12 months ago.
alter table public.events disable trigger set_updated_at;
insert into public.events (id, user_id, name, occurred_at, updated_at) values
  ('e2600000-0000-0000-0000-000000000011', '22222222-2222-2222-2222-222222222222', 'checkin_completed',
   now() - interval '1 day', now() - interval '14 months'),
  ('e2600000-0000-0000-0000-000000000012', '22222222-2222-2222-2222-222222222222', 'checkin_completed',
   now() - interval '12 months', now() - interval '12 months');
alter table public.events enable trigger set_updated_at;
select is(private.purge_events_batch(100), 1, 'the purge deletes events older than 13 months by insert time');
select results_eq(
  $$ select id::text from public.events where user_id = '22222222-2222-2222-2222-222222222222' $$,
  $$ values ('e2600000-0000-0000-0000-000000000012') $$,
  'an event inserted 12 months ago stays, whatever its occurred_at');
select throws_ok($$ select private.purge_events_batch(0) $$, '22023', null, 'the batch size must be at least 1');
select ok(
  not has_function_privilege('authenticated', 'private.purge_events_batch(integer)', 'execute')
  and not has_function_privilege('anon', 'private.purge_events_batch(integer)', 'execute'),
  'app users cannot purge events');
select matches(
  (select pg_get_functiondef(p.oid) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'private' and p.proname = 'purge_expired_rows'),
  'purge_events_batch', 'the daily purge job includes the events step');

-- "Delete my health information" ------------------------------------------------------------------------------------

select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
set local role authenticated;
select lives_ok($$ select public.erase_my_health_data(gen_random_uuid()) $$, 'A deletes the health information');
reset role;
select results_eq(
  $$ select name from public.events where user_id = '11111111-1111-1111-1111-111111111111' order by name $$,
  $$ values ('sync_change_parked'::text) $$,
  'reading_saved went with the health data; the neutral event stayed');

-- Phone B has not seen A's erase (epoch 0, the erase made it 1) and pushes a queued reading_saved and a neutral event.
select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
set local role authenticated;
insert into pushes values ('a_old_epoch', public.sync_push('events', $$[
  {"op": "insert", "record": {"id": "e2600000-0000-0000-0000-000000000021", "name": "reading_saved",
    "occurred_at": "2026-12-01T09:00:00Z"}},
  {"op": "insert", "record": {"id": "e2600000-0000-0000-0000-000000000022", "name": "sync_change_parked",
    "occurred_at": "2026-12-01T09:01:00Z"}}]$$, 0));
-- Phone A, which made the erase, pushes a new reading_saved with the current epoch.
insert into pushes values ('a_new_epoch', public.sync_push('events', $$[
  {"op": "insert", "record": {"id": "e2600000-0000-0000-0000-000000000023", "name": "reading_saved",
    "occurred_at": "2026-12-06T09:00:00Z"}}]$$, 1));
reset role;
select is((select result -> 'rejected' -> 0 ->> 'id' from pushes where name = 'a_old_epoch'),
  'e2600000-0000-0000-0000-000000000021',
  'a health-revealing event pushed with an old health epoch is refused');
select results_eq(
  $$ select id::text from public.events
     where id in ('e2600000-0000-0000-0000-000000000021', 'e2600000-0000-0000-0000-000000000022',
                  'e2600000-0000-0000-0000-000000000023')
     order by id $$,
  $$ values ('e2600000-0000-0000-0000-000000000022'), ('e2600000-0000-0000-0000-000000000023') $$,
  'the old-epoch reading_saved is not stored; the neutral event in the same push and a current-epoch one are');
select has_index('public', 'events', 'events_updated_at_idx', array['updated_at'],
  'events has an index on updated_at for the purge');

-- Withdrawing product_improvement -------------------------------------------------------------------------------------

-- A withdrawal older than the latest decision (synced late) changes nothing.
insert into public.consents (user_id, purpose, consent_version, granted, decided_at)
  values ('22222222-2222-2222-2222-222222222222', 'product_improvement', 'v1', false, now() - interval '3 days');
select is((select count(*)::int from public.events where user_id = '22222222-2222-2222-2222-222222222222'), 1,
  'a late, older withdrawal does not delete events while the latest decision is a grant');

-- B withdraws (the latest decision): all of B's events go, A's stay.
insert into public.consents (user_id, purpose, consent_version, granted, decided_at)
  values ('22222222-2222-2222-2222-222222222222', 'product_improvement', 'v1', false, now());
select ok(
  not exists (select 1 from public.events where user_id = '22222222-2222-2222-2222-222222222222')
  and exists (select 1 from public.events where user_id = '11111111-1111-1111-1111-111111111111'),
  'withdrawing the consent deletes that person''s stored events, and only theirs');

select * from finish();
rollback;
