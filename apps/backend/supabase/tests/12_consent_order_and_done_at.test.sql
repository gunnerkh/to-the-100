-- Decision 44 (AI logging needs the health-data consent first) and checkins.done_at over sync
-- (architecture 5.3.4 decision 9).
-- A = 1111... (grants health, then AI), B = 2222... (no health consent), C = 3333... (withdraws
-- health). Setup runs as postgres; pushes and pulls run as each user through the authenticated role.
begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@example.test'),
  ('22222222-2222-2222-2222-222222222222', 'b@example.test'),
  ('33333333-3333-3333-3333-333333333333', 'c@example.test');

-- A check-in of A old enough to pass the pull's settle window, with a Done time.
alter table public.checkins disable trigger set_updated_at;
insert into public.checkins (id, user_id, day, mood, done_at, device_id, updated_at) values
  ('d0000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', '2026-11-20',
   4, '2026-11-20T21:15:00+00', 'phone-a', now() - interval '1 hour');
alter table public.checkins enable trigger set_updated_at;

-- Market settings for A (eu) and C (jp): a health grant counts only in the user's market (architecture 13.4).
insert into public.user_settings (user_id, consent_market) values
  ('11111111-1111-1111-1111-111111111111', 'eu'),
  ('33333333-3333-3333-3333-333333333333', 'jp');

create temporary table pushes (name text primary key, result jsonb) on commit drop;
grant select, insert on pushes to authenticated;

-- Schema.
select col_type_is('public', 'checkins', 'done_at', 'timestamp with time zone', 'checkins.done_at is a timestamptz');
select col_is_null('public', 'checkins', 'done_at', 'done_at is nullable: null = not done');
select is(
  (select count(*)::int from pg_policies where schemaname = 'public' and tablename = 'consents' and cmd = 'INSERT'),
  1, 'consents have exactly one insert policy (the health-first one)');

-- As B: no health-data consent.
select set_config('request.jwt.claims',
  '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
set local role authenticated;

insert into pushes values ('b_ai_grant', public.sync_push('consents', $$[{"op": "insert", "record": {
  "id": "e0000000-0000-0000-0000-000000000021", "purpose": "ai_logging", "item": null,
  "consent_version": "1.0-en", "granted": true, "decided_at": "2026-11-30T10:00:00Z",
  "deleted": false, "device_id": "phone-b"}}]$$));
select is((select result -> 'rejected' -> 0 ->> 'reason' from pushes where name = 'b_ai_grant'), 'forbidden',
  'decision 44: an AI grant without a health-data consent is refused as forbidden');
select is(public.has_consent('ai_logging'), false, 'nothing was stored for B');

insert into pushes values ('b_ai_decline', public.sync_push('consents', $$[{"op": "insert", "record": {
  "id": "e0000000-0000-0000-0000-000000000022", "purpose": "ai_logging", "item": null,
  "consent_version": "1.0-en", "granted": false, "decided_at": "2026-11-30T10:01:00Z",
  "deleted": false, "device_id": "phone-b"}}]$$));
select is(jsonb_array_length((select result -> 'accepted' from pushes where name = 'b_ai_decline')), 1,
  'an AI decline needs no health-data consent');

select throws_ok(
  $$ insert into public.consents (purpose, consent_version, granted, decided_at)
     values ('ai_logging', '1.0-en', true, now()) $$,
  '42501', null, 'a direct insert of a consent is refused too (RF-15: writes go through sync_push only)');
reset role;

-- As A: health grant and AI grant in one push, health first (the order the phone queues them).
select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
set local role authenticated;

insert into pushes values ('a_both', public.sync_push('consents', $$[
  {"op": "insert", "record": {"id": "e0000000-0000-0000-0000-000000000011", "purpose": "health_processing",
    "item": null, "consent_version": "1.0-eu", "language": "en", "granted": true, "decided_at": "2026-11-30T09:00:00Z",
    "deleted": false, "device_id": "phone-a"}},
  {"op": "insert", "record": {"id": "e0000000-0000-0000-0000-000000000012", "purpose": "ai_logging",
    "item": null, "consent_version": "1.0-en", "granted": true, "decided_at": "2026-11-30T09:00:00Z",
    "deleted": false, "device_id": "phone-a"}}
]$$));
select is(jsonb_array_length((select result -> 'accepted' from pushes where name = 'a_both')), 2,
  'decision 44: health grant then AI grant in one batch are both accepted');
select ok(public.has_consent('ai_logging') and public.has_consent('health_processing'), 'A has both consents');

-- done_at round trip: push a Done time, pull the older row with its Done time.
insert into pushes values ('a_done', public.sync_push('checkins', $$[{"op": "insert", "record": {
  "id": "d0000000-0000-0000-0000-000000000002", "day": "2026-11-29", "mood": 3,
  "done_at": "2026-11-29T20:00:00.123Z", "deleted": false, "device_id": "phone-a"}}]$$));
select is(
  ((select result -> 'accepted' -> 0 ->> 'done_at' from pushes where name = 'a_done'))::timestamptz,
  timestamptz '2026-11-29T20:00:00.123Z', 'decision 9: a pushed done_at is stored and returned');
select is(
  (select (r ->> 'done_at')::timestamptz
   from jsonb_array_elements(public.sync_pull('checkins', null, 100) -> 'records') r
   where r ->> 'id' = 'd0000000-0000-0000-0000-000000000001'),
  timestamptz '2026-11-20T21:15:00+00', 'decision 9: a pulled check-in carries its done_at');

insert into pushes values ('a_undone', public.sync_push('checkins', $$[{"op": "update", "record": {
  "id": "d0000000-0000-0000-0000-000000000002", "done_at": null}}]$$));
select is((select result -> 'accepted' -> 0 -> 'done_at' from pushes where name = 'a_undone'), 'null'::jsonb,
  'Done undone: done_at goes back to null');

insert into pushes values ('a_bad_done', public.sync_push('checkins', $$[{"op": "update", "record": {
  "id": "d0000000-0000-0000-0000-000000000002", "done_at": "2020-01-01T00:00:00Z"}}]$$));
select is((select result -> 'rejected' -> 0 ->> 'reason' from pushes where name = 'a_bad_done'), 'invalid',
  'a done_at before 2026 is invalid');
reset role;

-- As C: health granted, then withdrawn together with AI (the phone's cascade); a later AI grant is refused.
select set_config('request.jwt.claims',
  '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}', true);
set local role authenticated;

insert into pushes values ('c_history', public.sync_push('consents', $$[
  {"op": "insert", "record": {"id": "e0000000-0000-0000-0000-000000000031", "purpose": "health_processing",
    "item": null, "consent_version": "1.0-jp", "language": "ja", "granted": true, "decided_at": "2026-11-30T08:00:00Z",
    "deleted": false, "device_id": "phone-c"}},
  {"op": "insert", "record": {"id": "e0000000-0000-0000-0000-000000000032", "purpose": "ai_logging",
    "item": null, "consent_version": "1.0-ja", "granted": true, "decided_at": "2026-11-30T08:01:00Z",
    "deleted": false, "device_id": "phone-c"}},
  {"op": "insert", "record": {"id": "e0000000-0000-0000-0000-000000000033", "purpose": "health_processing",
    "item": null, "consent_version": "1.0-jp", "language": "ja", "granted": false, "decided_at": "2026-11-30T08:02:00Z",
    "deleted": false, "device_id": "phone-c"}},
  {"op": "insert", "record": {"id": "e0000000-0000-0000-0000-000000000034", "purpose": "ai_logging",
    "item": null, "consent_version": "1.0-ja", "granted": false, "decided_at": "2026-11-30T08:02:00Z",
    "deleted": false, "device_id": "phone-c"}},
  {"op": "insert", "record": {"id": "e0000000-0000-0000-0000-000000000035", "purpose": "ai_logging",
    "item": null, "consent_version": "1.0-ja", "granted": true, "decided_at": "2026-11-30T08:03:00Z",
    "deleted": false, "device_id": "phone-c"}}
]$$));
select is(jsonb_array_length((select result -> 'accepted' from pushes where name = 'c_history')), 4,
  'grant, AI grant, withdrawal and the cascaded AI withdrawal are all accepted');
select is((select result -> 'rejected' from pushes where name = 'c_history'),
  '[{"id": "e0000000-0000-0000-0000-000000000035", "reason": "forbidden"}]'::jsonb,
  'an AI grant after the health-data consent was withdrawn is refused');
select ok(not public.has_consent('ai_logging') and not public.has_consent('health_processing'),
  'after the cascade C has neither consent');
reset role;

select * from finish();
rollback;
