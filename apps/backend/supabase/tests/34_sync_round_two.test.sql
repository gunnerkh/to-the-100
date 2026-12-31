-- Sync, round 2 (architecture 5.3.2): live-only natural keys, the pinned statement timeout and
-- settle window.
-- A = 1111.... Setup runs as postgres; calls run as the authenticated role with the JWT claims
-- set, like a request through the Data API.
begin;
create extension if not exists pgtap with schema extensions;
select plan(27);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@example.test'),
  ('22222222-2222-2222-2222-222222222222', 'b@example.test');

-- A health-data grant that counts (architecture 13.4): a market setting and a 1.0 grant with its language, which
-- passes whether the local floors are 0 (seed.sql) or 1. sync_push, sync_pull and buddy_shared_status need it.
insert into public.user_settings (user_id, consent_market)
  select u.id, 'eu' from auth.users u where u.id in ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222');
insert into public.consents (user_id, purpose, consent_version, language, granted, decided_at)
  select u.id, 'health_processing', '1.0-eu', 'en', true, now() - interval '1 day'
  from auth.users u where u.id in ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222');

-- Decision 7: the settle window is only safe while every app write ends sooner. The timeout is
-- read from the role settings (what PostgREST applies), not from this session.
create temporary view role_timeouts as
  select s.setdatabase, split_part(cfg, '=', 2) as raw,
    case when split_part(cfg, '=', 2) ~ '^\d+$' then (split_part(cfg, '=', 2) || ' ms')::interval
         else split_part(cfg, '=', 2)::interval end as timeout
  from pg_db_role_setting s
  join pg_roles r on r.oid = s.setrole
  cross join unnest(s.setconfig) as cfg
  where r.rolname = 'authenticated' and cfg like 'statement_timeout=%';

select ok(
  exists (select 1 from role_timeouts where setdatabase = 0),
  'the authenticated role has a statement timeout of its own');
select is_empty(
  $$ select raw from role_timeouts
     where timeout <= interval '0' or timeout + interval '2 seconds' > public.sync_settle_window() $$,
  'the authenticated statement timeout is set (not 0) and at least 2 seconds shorter than the settle window');
select is(public.sync_settle_window(), interval '10 seconds', 'the settle window is 10 seconds');
select ok(
  has_function_privilege('authenticated', 'public.sync_settle_window()', 'execute')
  and not has_function_privilege('anon', 'public.sync_settle_window()', 'execute'),
  'the settle window is readable by signed-in users only');

create temporary table pushes (name text primary key, result jsonb) on commit drop;
grant select, insert on pushes to authenticated;

-- A buddy link, ended (tombstone) by the owner, then created again by the invite function.
insert into public.buddies (id, user_id, buddy_user_id, deleted) values
  ('d0000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
   '22222222-2222-2222-2222-222222222222', true);
select lives_ok(
  $$ insert into public.buddies (id, user_id, buddy_user_id) values
       ('d0000000-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111',
        '22222222-2222-2222-2222-222222222222') $$,
  'decision 2: a buddy can be invited again while the ended link is still a tombstone');

select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
set local role authenticated;

-- Decision 2: a key whose only row is a tombstone takes a new live row.
insert into pushes values ('profile', public.sync_push('profile', $$[
  {"op": "insert", "record": {"id": "f0000000-0000-0000-0000-000000000001", "language": "en", "deleted": true}},
  {"op": "insert", "record": {"id": "f0000000-0000-0000-0000-000000000002", "language": "ja"}}]$$));
select is(
  (select jsonb_array_length(result -> 'accepted') from pushes where name = 'profile'), 2,
  'decision 2: a reset profile gets a new live row next to the old tombstone');

insert into pushes values ('focus', public.sync_push('focus', $$[
  {"op": "insert", "record": {"id": "f0000000-0000-0000-0000-000000000011", "week_start": "2026-11-23",
                              "pillar": "sleep", "action": "Lights out by 23:00", "deleted": true}},
  {"op": "insert", "record": {"id": "f0000000-0000-0000-0000-000000000012", "week_start": "2026-11-23",
                              "pillar": "activity", "action": "Walk after lunch"}}]$$));
select is(
  (select jsonb_array_length(result -> 'accepted') from pushes where name = 'focus'), 2,
  'decision 2: a week whose focus was deleted gets a new focus');

-- As postgres: only sync_push writes (RF-15); the unique index holds for any writer.
reset role;
select throws_ok(
  $$ insert into public.weekly_answers (user_id, week_start) values
       ('11111111-1111-1111-1111-111111111111', '2026-11-23'),
       ('11111111-1111-1111-1111-111111111111', '2026-11-23') $$,
  '23505', null,
  'decision 2: a key stays unique among live rows');
set local role authenticated;

-- Decision 1: two phones fill in the same day offline. Phone A's check-in arrives first, then
-- phone B's insert for the same day with its own id.
insert into pushes values ('day_a', public.sync_push('checkins', $$[{"op": "insert", "record": {
  "id": "a0000000-0000-0000-0000-000000000001", "day": "2026-11-20", "mood": 2, "drinks": 1,
  "device_id": "phone-a"}}]$$));
insert into pushes values ('day_b', public.sync_push('checkins', $$[{"op": "insert", "record": {
  "id": "a0000000-0000-0000-0000-000000000002", "day": "2026-11-20", "mood": 4, "drinks": null,
  "good_groups": ["fruit", "nutsSeeds"], "device_id": "phone-b"}}]$$));
select is(
  (select result - 'rekeyed' from pushes where name = 'day_b'),
  '{"accepted": [], "rejected": [], "dropped": []}'::jsonb,
  'decision 1: the second insert for the same day is neither accepted as new nor rejected');
select is(
  (select result -> 'rekeyed' -> 0 ->> 'from_id' from pushes where name = 'day_b'),
  'a0000000-0000-0000-0000-000000000002',
  'decision 1: rekeyed names the id the phone sent');
select is(
  (select result -> 'rekeyed' -> 0 -> 'record' ->> 'id' from pushes where name = 'day_b'),
  'a0000000-0000-0000-0000-000000000001',
  'decision 1: rekeyed carries the stored row under the server''s id');
select results_eq(
  $$ select id::text, mood::int, drinks::int, good_groups, device_id from public.checkins
     where day = '2026-11-20' and not deleted $$,
  $$ values ('a0000000-0000-0000-0000-000000000001', 4, 1, '{fruit,nutsSeeds}'::text[], 'phone-b') $$,
  'decision 1: the whole record is written over the live row, so the last copy wins; only a number of drinks it had not seen stays (54)');
select is(
  (select (result -> 'rekeyed' -> 0 -> 'record' ->> 'updated_at')::timestamptz from pushes where name = 'day_b'),
  now(),
  'decision 1: the rekeyed row has the server''s time');
select is_empty(
  $$ select id from public.checkins where id = 'a0000000-0000-0000-0000-000000000002' $$,
  'decision 1: no row is stored under the second phone''s id');

-- One per user: a second profile insert is adopted into the live profile.
insert into pushes values ('profile_b', public.sync_push('profile', $$[{"op": "insert", "record": {
  "id": "f0000000-0000-0000-0000-000000000003", "language": "az"}}]$$));
select is(
  (select result -> 'rekeyed' -> 0 -> 'record' ->> 'id' from pushes where name = 'profile_b'),
  'f0000000-0000-0000-0000-000000000002',
  'decision 1: a profile created on a second phone is adopted into the live profile');

-- Two keys: extras match on day and extra type together.
insert into pushes values ('extras', public.sync_push('extras', $$[
  {"op": "insert", "record": {"id": "e0000000-0000-0000-0000-000000000001", "day": "2026-11-20", "extra_type": "sauna"}},
  {"op": "insert", "record": {"id": "e0000000-0000-0000-0000-000000000002", "day": "2026-11-20", "extra_type": "coldExposure"}},
  {"op": "insert", "record": {"id": "e0000000-0000-0000-0000-000000000003", "day": "2026-11-20", "extra_type": "sauna", "device_id": "phone-b"}}]$$));
select is(
  (select jsonb_build_array(jsonb_array_length(result -> 'accepted'), result -> 'rekeyed' -> 0 -> 'record' ->> 'id')
   from pushes where name = 'extras'),
  '[2, "e0000000-0000-0000-0000-000000000001"]'::jsonb,
  'decision 1: extras are adopted only when both day and extra type match');

-- Not adopted: an update that moves a record onto a day that already has a live row.
insert into pushes values ('move', public.sync_push('checkins', $$[
  {"op": "insert", "record": {"id": "a0000000-0000-0000-0000-000000000003", "day": "2026-11-21", "mood": 3}},
  {"op": "update", "record": {"id": "a0000000-0000-0000-0000-000000000003", "day": "2026-11-20", "mood": 3}}]$$));
select is(
  (select jsonb_build_object('rejected', result -> 'rejected', 'rekeyed', result -> 'rekeyed') from pushes where name = 'move'),
  '{"rejected": [{"id": "a0000000-0000-0000-0000-000000000003", "reason": "conflict"}], "rekeyed": []}'::jsonb,
  'decision 1: an update onto a day that has a live row stays a conflict');

-- A day whose only row is a tombstone gets a new live row, not a rekey.
insert into pushes values ('after_delete', public.sync_push('checkins', $$[
  {"op": "update", "record": {"id": "a0000000-0000-0000-0000-000000000003", "day": "2026-11-21", "deleted": true}},
  {"op": "insert", "record": {"id": "a0000000-0000-0000-0000-000000000004", "day": "2026-11-21", "mood": 5}}]$$));
select is(
  (select jsonb_build_array(jsonb_path_query_array(result -> 'accepted', '$[*].id'), result -> 'rekeyed')
   from pushes where name = 'after_delete'),
  '[["a0000000-0000-0000-0000-000000000003", "a0000000-0000-0000-0000-000000000004"], []]'::jsonb,
  'decision 1: an insert for a day whose only row is a tombstone is a new live row');

-- An insert whose id belongs to someone else stays a conflict, even for a day A has.
reset role;
insert into public.checkins (id, user_id, day) values
  ('b0000000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', '2026-11-20');
set local role authenticated;
select is(
  (select public.sync_push('checkins', $$[{"op": "insert", "record": {
     "id": "b0000000-0000-0000-0000-000000000001", "day": "2026-11-20", "mood": 1}}]$$)
   -> 'rejected' -> 0 ->> 'reason'),
  'conflict',
  'decision 1: an insert with another user''s id is still a conflict, never a rekey');
reset role;
select results_eq(
  $$ select mood::int from public.checkins where id = 'a0000000-0000-0000-0000-000000000001' $$,
  $$ values (4) $$,
  'decision 1: the foreign-id insert did not touch the caller''s live row');

-- Guard: the natural keys match the live-only unique indexes, table by table.
select is_empty(
  $$ select x.t, x.from_function, x.from_index
     from (
       select c.relname::text as t,
         case when public.sync_natural_key(c.relname) is null then null
              else array['user_id'] || public.sync_natural_key(c.relname) end as from_function,
         (select array_agg(a.attname::text order by k.ord)
          from pg_index i
          cross join unnest(i.indkey) with ordinality as k (attnum, ord)
          join pg_attribute a on a.attrelid = i.indrelid and a.attnum = k.attnum
          where i.indrelid = c.oid and i.indisunique and not i.indisprimary) as from_index
       from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relkind = 'r' and public.sync_table_mode(c.relname) = 'edit'
     ) as x
     where x.from_function is distinct from x.from_index $$,
  'decision 1: every edit table''s natural key matches its live-only unique index');
select is(
  (select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r' and public.sync_natural_key(c.relname) is not null),
  13,
  'decision 1: thirteen tables have a natural key (seven per day or week, setup_answers per question, review_days per '
  || 'from_day, plus profile, tobacco, user_settings and health_number_settings)');

-- Decision 4: a cursor older than the purge can guarantee is flagged, not continued.
select ok(
  public.sync_cursor_max_age() < private.tombstone_retention(),
  'decision 4: the cursor limit is shorter than the tombstone retention');
select ok(
  not has_function_privilege('authenticated', 'private.tombstone_retention()', 'execute')
  and has_function_privilege('authenticated', 'public.sync_cursor_max_age()', 'execute')
  and not has_function_privilege('anon', 'public.sync_cursor_max_age()', 'execute'),
  'decision 4: only the cursor limit is readable by signed-in users');

-- A's check-in from 2026-11-20 above, dated 31 days back so it is old enough to pull.
alter table public.checkins disable trigger set_updated_at;
update public.checkins set updated_at = now() - interval '31 days'
where id = 'a0000000-0000-0000-0000-000000000001';
alter table public.checkins enable trigger set_updated_at;
select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
set local role authenticated;
select is(
  public.sync_pull('checkins',
    to_char((now() - interval '30 days') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')
      || ',a0000000-0000-0000-0000-000000000001', 10),
  '{"records": [], "next_cursor": null, "has_more": false, "cursor_expired": true}'::jsonb,
  'decision 4: a cursor older than 29 days is answered with cursor_expired and no records');
select is(
  public.sync_pull('checkins',
    to_char((now() - interval '28 days') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')
      || ',a0000000-0000-0000-0000-000000000001', 10) -> 'cursor_expired',
  'false'::jsonb,
  'decision 4: a cursor younger than 29 days is continued, with cursor_expired false');
select is(
  (select jsonb_build_array(p -> 'cursor_expired', p -> 'records' -> 0 ->> 'id')
   from (select public.sync_pull('checkins', null, 1) as p) as x),
  '[false, "a0000000-0000-0000-0000-000000000001"]'::jsonb,
  'decision 4: a full pull from null is never expired');
reset role;

select * from finish();
rollback;
