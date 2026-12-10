-- Sync: sync_pull pages the caller's own changes after a cursor (tombstones included, ties on
-- updated_at never split or repeated); sync_push inserts new records and updates existing ones
-- with the server's clock, record by record; a tombstone is never changed (delete wins).
-- A = 1111..., B = 2222.... Setup runs as postgres; every call runs as the authenticated role
-- with the JWT claims set, like a request through the Data API.
begin;
create extension if not exists pgtap with schema extensions;
select plan(63);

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

-- Rows with known server times in the past. The trigger always stamps now(), so it is turned
-- off for this setup only (inside this rolled-back transaction).
-- a2 and a3 share an updated_at; a5 is a tombstone; b1 is B's.
alter table public.checkins disable trigger set_updated_at;
insert into public.checkins (id, user_id, day, mood, deleted, updated_at) values
  ('a0000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', '2026-11-01', 3, false, now() - interval '5 hours'),
  ('a0000000-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', '2026-11-02', 3, false, now() - interval '4 hours'),
  ('a0000000-0000-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111', '2026-11-03', 3, false, now() - interval '4 hours'),
  ('a0000000-0000-0000-0000-000000000004', '11111111-1111-1111-1111-111111111111', '2026-11-04', 3, false, now() - interval '3 hours'),
  ('a0000000-0000-0000-0000-000000000005', '11111111-1111-1111-1111-111111111111', '2026-11-05', 3, true, now() - interval '2 hours'),
  ('b0000000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', '2026-11-01', 4, false, now() - interval '4 hours');
alter table public.checkins enable trigger set_updated_at;

-- A shares with B; B is the buddy on this link.
-- Dated in the past like the check-ins, so the pull's 10-second settle window doesn't hold it back.
alter table public.buddies disable trigger set_updated_at;
insert into public.buddies (id, user_id, buddy_user_id, updated_at) values
  ('d0000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', now() - interval '1 hour');
alter table public.buddies enable trigger set_updated_at;

-- Call results, so each push runs exactly once and later assertions can read it.
create temporary table pages (n integer primary key, page jsonb) on commit drop;
create temporary table pushes (name text primary key, result jsonb) on commit drop;
grant select, insert on pages, pushes to authenticated;

-- Guards.
select is_empty(
  $$ select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind = 'r' and public.sync_table_mode(c.relname) is null $$,
  'every public table has a sync mode');
select is_empty(
  $$ select t, public.sync_table_mode(t) from (
       select c.relname::text as t from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relkind = 'r') as x
     where case public.sync_table_mode(t)
       when 'edit' then not (has_table_privilege('sync_writer', 'public.' || t, 'insert')
                             and has_table_privilege('sync_writer', 'public.' || t, 'update'))
       when 'append' then not has_table_privilege('sync_writer', 'public.' || t, 'insert')
                          or has_table_privilege('sync_writer', 'public.' || t, 'update')
       when 'update' then has_table_privilege('sync_writer', 'public.' || t, 'insert')
                          or not has_table_privilege('sync_writer', 'public.' || t, 'update')
     end $$,
  'each sync mode matches sync_writer''s grants (edit: insert and update; append: insert only; update: update only)');
select is_empty(
  $$ select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind = 'r'
       and not exists (select 1 from pg_trigger t
                       where t.tgrelid = c.oid and t.tgname = 'tombstone_wins' and not t.tgisinternal) $$,
  'every public table has the tombstone_wins trigger (delete wins)');
select is_empty(
  $$ select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname in ('sync_pull', 'sync_table_mode')
       and p.prosecdef $$,
  'sync_pull and sync_table_mode run as the caller (security invoker)');
select ok(
  (select p.prosecdef and pg_get_userbyid(p.proowner) = 'sync_writer'
   from pg_proc p where p.oid = 'public.sync_push(text, jsonb, integer)'::regprocedure),
  'RF-15: sync_push is security definer, owned by sync_writer');
select ok(
  not has_function_privilege('anon', 'public.sync_push(text, jsonb, integer)', 'execute')
  and not has_function_privilege('anon', 'public.sync_pull(text, text, integer, integer)', 'execute')
  and has_function_privilege('authenticated', 'public.sync_push(text, jsonb, integer)', 'execute')
  and has_function_privilege('authenticated', 'public.sync_pull(text, text, integer, integer)', 'execute'),
  'only signed-in users can call sync_push and sync_pull');

-- Act as A.
select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
set local role authenticated;

-- Pull: pages of 2.
insert into pages values (1, public.sync_pull('checkins', null, 2));
insert into pages select 2, public.sync_pull('checkins', page ->> 'next_cursor', 2) from pages where n = 1;
insert into pages select 3, public.sync_pull('checkins', page ->> 'next_cursor', 2) from pages where n = 2;
insert into pages select 4, public.sync_pull('checkins', page ->> 'next_cursor', 2) from pages where n = 3;

select is(
  (select jsonb_path_query_array(page -> 'records', '$[*].id') from pages where n = 1),
  '["a0000000-0000-0000-0000-000000000001", "a0000000-0000-0000-0000-000000000002"]'::jsonb,
  'first page: the oldest two changes, in server-time order');
select is((select (page ->> 'has_more')::boolean from pages where n = 1), true, 'first page says more follow');
select matches(
  (select page ->> 'next_cursor' from pages where n = 1),
  '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z,a0000000-0000-0000-0000-000000000002$',
  'cursor is the last row''s UTC server time (microseconds) and id');
select is(
  (select jsonb_path_query_array(page -> 'records', '$[*].id') from pages where n = 2),
  '["a0000000-0000-0000-0000-000000000003", "a0000000-0000-0000-0000-000000000004"]'::jsonb,
  'second page: a row sharing updated_at with the previous page''s last row is neither skipped nor repeated');
select is(
  (select jsonb_path_query_array(page -> 'records', '$[*].id') from pages where n = 3),
  '["a0000000-0000-0000-0000-000000000005"]'::jsonb,
  'third page: the last change');
select is((select (page ->> 'has_more')::boolean from pages where n = 3), false, 'third page says nothing follows');
select is(
  (select (page -> 'records' -> 0 ->> 'deleted')::boolean from pages where n = 3), true,
  'tombstones are pulled like any change');
select is(
  (select page -> 'records' from pages where n = 4), '[]'::jsonb,
  'a pull from the end returns no records');
select is(
  (select p4.page ->> 'next_cursor' from pages p4 where n = 4),
  (select p3.page ->> 'next_cursor' from pages p3 where n = 3),
  'an empty page keeps the cursor');
select ok(
  not exists (select 1 from pages, jsonb_array_elements(page -> 'records') as r where r ? 'user_id'),
  'pulled records never carry user_id');
select is(
  jsonb_path_query_array(public.sync_pull('checkins', null, 1000) -> 'records', '$[*].id'),
  '["a0000000-0000-0000-0000-000000000001", "a0000000-0000-0000-0000-000000000002",
    "a0000000-0000-0000-0000-000000000003", "a0000000-0000-0000-0000-000000000004",
    "a0000000-0000-0000-0000-000000000005"]'::jsonb,
  'A pulls exactly A''s rows, never B''s');
select is(
  public.sync_pull('buddies', null, 10) -> 'records' -> 0 ->> 'id', 'd0000000-0000-0000-0000-000000000001',
  'the owner pulls their own buddy link');

-- Pull input checks.
select throws_ok($$ select public.sync_pull('checkins', 'garbage', 10) $$, '22023', null, 'a malformed cursor is refused');
select throws_ok($$ select public.sync_pull('checkins', 'not-a-time,not-a-uuid', 10) $$, '22023', null,
  'a cursor with an invalid time or id is refused');
select throws_ok($$ select public.sync_pull('checkins', null, 0) $$, '22023', null, 'a limit below 1 is refused');
select throws_ok($$ select public.sync_pull('checkins', null, 1001) $$, '22023', null, 'a limit above 1000 is refused');
select throws_ok($$ select public.sync_pull('shared_status', null, 10) $$, '22023', null, 'a table that is not synced cannot be pulled');

-- Insert: a record created on the phone. Its updated_at (far in the future) and user_id (B)
-- are ignored.
insert into pushes values ('new', public.sync_push('checkins', $$[{"op": "insert", "record": {
  "id": "a0000000-0000-0000-0000-000000000006", "day": "2026-11-06", "mood": 3,
  "updated_at": "2099-01-01T00:00:00Z", "user_id": "22222222-2222-2222-2222-222222222222",
  "device_id": "phone-a"}}]$$));
select is((select result -> 'rejected' from pushes where name = 'new'), '[]'::jsonb, 'a new record is accepted');
select is(
  (select (result -> 'accepted' -> 0 ->> 'updated_at')::timestamptz from pushes where name = 'new'), now(),
  'server time wins: a client updated_at in the future is replaced by the server clock');
select ok(
  (select not (result -> 'accepted' -> 0 ? 'user_id') from pushes where name = 'new'),
  'accepted rows are returned without user_id');
select results_eq(
  $$ select user_id from public.checkins where id = 'a0000000-0000-0000-0000-000000000006' $$,
  $$ values (auth.uid()) $$,
  'a pushed record always belongs to the caller, whatever user_id it carries');

-- Insert again (a retry after a lost response): applied as an update of the caller's own row.
insert into pushes values ('retry', public.sync_push('checkins', $$[{"op": "insert", "record": {
  "id": "a0000000-0000-0000-0000-000000000006", "day": "2026-11-06", "mood": 4}}]$$));
select is((select (result -> 'accepted' -> 0 ->> 'mood')::int from pushes where name = 'retry'), 4,
  'an insert of an id the caller already has is applied as an update');

-- Update: an edit from a phone whose clock is far behind still becomes the latest write.
insert into pushes values ('edit', public.sync_push('checkins', $$[{"op": "update", "record": {
  "id": "a0000000-0000-0000-0000-000000000001", "day": "2026-11-01", "mood": 5,
  "updated_at": "2000-01-01T00:00:00Z"}}]$$));
select is((select (result -> 'accepted' -> 0 ->> 'mood')::int from pushes where name = 'edit'), 5,
  'an update changes the stored record');
select is(
  (select (result -> 'accepted' -> 0 ->> 'updated_at')::timestamptz from pushes where name = 'edit'), now(),
  'server time wins: a client updated_at in the past is replaced by the server clock');

-- Update: a delete is a tombstone.
insert into pushes values ('delete', public.sync_push('checkins', $$[{"op": "update", "record": {
  "id": "a0000000-0000-0000-0000-000000000004", "day": "2026-11-04", "mood": 3, "deleted": true}}]$$));
select is((select (result -> 'accepted' -> 0 ->> 'deleted')::boolean from pushes where name = 'delete'), true,
  'a pushed delete is stored as a tombstone');
select results_eq(
  $$ select count(*) from public.checkins where id = 'a0000000-0000-0000-0000-000000000004' $$,
  $$ values (1::bigint) $$,
  'the tombstone row is kept, not removed');

-- Delete wins: an update of a tombstone is ignored and the tombstone comes back.
insert into pushes values ('undelete', public.sync_push('checkins', $$[{"op": "update", "record": {
  "id": "a0000000-0000-0000-0000-000000000005", "day": "2026-11-05", "mood": 1, "deleted": false}}]$$));
select is((select (result -> 'accepted' -> 0 ->> 'deleted')::boolean from pushes where name = 'undelete'), true,
  'delete wins: pushing an edit of a tombstone returns the tombstone');
select is((select (result -> 'accepted' -> 0 ->> 'mood')::int from pushes where name = 'undelete'), null::int,
  'delete wins: the edit''s values are not stored (the tombstone holds no content, 5.3.5)');
select is(
  (select (result -> 'accepted' -> 0 ->> 'updated_at')::timestamptz from pushes where name = 'undelete'),
  now() - interval '2 hours',
  'delete wins: the tombstone keeps its updated_at, so it is not pulled again');
-- As postgres: only sync_push writes (RF-15), and it never sends this update; the trigger guards any writer.
reset role;
select results_eq(
  $$ with upd as (
       update public.checkins set deleted = false, mood = 2
       where id = 'a0000000-0000-0000-0000-000000000005' returning deleted, mood)
     select deleted, mood from upd $$,
  $$ values (true, null::smallint) $$,
  'delete wins: a direct update of a tombstone is ignored by the trigger');
set local role authenticated;

-- A day whose record was deleted can get a new record (unique only among live rows).
insert into pushes values ('same_day_after_delete', public.sync_push('checkins', $$[{"op": "insert", "record": {
  "id": "a0000000-0000-0000-0000-000000000010", "day": "2026-11-05", "mood": 4}}]$$));
select is((select result -> 'rejected' from pushes where name = 'same_day_after_delete'), '[]'::jsonb,
  'a new check-in for a day that only has a tombstone is accepted');

-- A second live record for the same day is adopted into the live row (architecture 5.3.2,
-- decision 1; more cases in 08_sync_round_two).
insert into pushes values ('natural_key', public.sync_push('checkins', $$[{"op": "insert", "record": {
  "id": "a0000000-0000-0000-0000-000000000009", "day": "2026-11-02", "mood": 3}}]$$));
select is(
  (select result -> 'rekeyed' -> 0 ->> 'from_id' from pushes where name = 'natural_key'),
  'a0000000-0000-0000-0000-000000000009',
  'a second live check-in for the same day is rekeyed onto the live row, not rejected');

-- An update that matches nothing (a purged tombstone) is dropped, never inserted.
insert into pushes values ('purged', public.sync_push('checkins', $$[{"op": "update", "record": {
  "id": "a0000000-0000-0000-0000-000000000042", "day": "2026-11-12", "mood": 3}}]$$));
select is(
  (select result -> 'dropped' from pushes where name = 'purged'),
  '["a0000000-0000-0000-0000-000000000042"]'::jsonb,
  'an update of a record the server does not have is dropped');
select is_empty(
  $$ select id from public.checkins where id = 'a0000000-0000-0000-0000-000000000042' $$,
  'a dropped update creates no row');

-- One bad change does not fail the batch.
insert into pushes values ('partial', public.sync_push('checkins', $$[
  {"op": "insert", "record": {"id": "a0000000-0000-0000-0000-000000000007", "day": "2026-11-07", "mood": 9}},
  {"op": "insert", "record": {"id": "a0000000-0000-0000-0000-000000000008", "day": "2026-11-08", "mood": 2}},
  {"op": "insert", "record": {"day": "2026-11-09"}},
  {"op": "insert", "record": {"id": "not-a-uuid", "day": "2026-11-10"}},
  {"op": "upsert", "record": {"id": "a0000000-0000-0000-0000-000000000011", "day": "2026-11-11"}},
  "not an object"]$$));
select is(
  (select result -> 'rejected' from pushes where name = 'partial'),
  '[{"id": "a0000000-0000-0000-0000-000000000007", "reason": "invalid"},
    {"id": null, "reason": "invalid"},
    {"id": "not-a-uuid", "reason": "invalid"},
    {"id": "a0000000-0000-0000-0000-000000000011", "reason": "invalid"},
    {"id": null, "reason": "invalid"}]'::jsonb,
  'changes breaking a check, without an id, with a bad id or op, or not an object are rejected as invalid');
select is(
  (select jsonb_path_query_array(result -> 'accepted', '$[*].id') from pushes where name = 'partial'),
  '["a0000000-0000-0000-0000-000000000008"]'::jsonb,
  'the valid change in the same batch is stored');
select is_empty(
  $$ select id from public.checkins where id = 'a0000000-0000-0000-0000-000000000007' $$,
  'a rejected record is not stored');

-- Someone else's id.
insert into pushes values ('foreign', public.sync_push('checkins', $$[
  {"op": "insert", "record": {"id": "b0000000-0000-0000-0000-000000000001", "day": "2026-11-20", "mood": 1}},
  {"op": "update", "record": {"id": "b0000000-0000-0000-0000-000000000001", "day": "2026-11-21", "mood": 1}}]$$));
select is(
  (select result -> 'rejected' from pushes where name = 'foreign'),
  '[{"id": "b0000000-0000-0000-0000-000000000001", "reason": "conflict"}]'::jsonb,
  'an insert with another user''s id is rejected as a conflict');
select is(
  (select result -> 'dropped' from pushes where name = 'foreign'),
  '["b0000000-0000-0000-0000-000000000001"]'::jsonb,
  'an update of another user''s id matches nothing and is dropped');

-- Append-only consents. A retried insert returns the stored row and changes nothing.
insert into pushes values ('consent', public.sync_push('consents', $$[{"op": "insert", "record": {
  "id": "c0000000-0000-0000-0000-000000000001", "purpose": "marketing", "consent_version": "v1",
  "granted": true, "decided_at": "2026-11-28T10:00:00Z"}}]$$));
insert into pushes values ('consent_again', public.sync_push('consents', $$[{"op": "insert", "record": {
  "id": "c0000000-0000-0000-0000-000000000001", "purpose": "marketing", "consent_version": "v1",
  "granted": false, "decided_at": "2026-11-28T11:00:00Z"}}]$$));
insert into pushes values ('consent_update', public.sync_push('consents', $$[{"op": "update", "record": {
  "id": "c0000000-0000-0000-0000-000000000001", "granted": false}}]$$));
select is((select (result -> 'accepted' -> 0 ->> 'granted')::boolean from pushes where name = 'consent'), true,
  'a new consent decision is accepted');
select is((select result -> 'rejected' from pushes where name = 'consent_again'), '[]'::jsonb,
  'inserting a consent id again is not an error (a retry)');
select is((select (result -> 'accepted' -> 0 ->> 'granted')::boolean from pushes where name = 'consent_again'), true,
  'inserting a consent id again returns the stored decision');
select is(
  (select result -> 'rejected' -> 0 ->> 'reason' from pushes where name = 'consent_update'), 'forbidden',
  'an update of a consent is rejected as forbidden');
select results_eq(
  $$ select granted from public.consents where id = 'c0000000-0000-0000-0000-000000000001' $$,
  $$ values (true) $$,
  'a stored consent decision is never changed by a push');

-- Events still need the product_improvement consent.
insert into pushes values ('event', public.sync_push('events', $$[{"op": "insert", "record": {
  "id": "e0000000-0000-0000-0000-000000000001", "name": "sync_change_parked",
  "occurred_at": "2026-11-28T10:00:00Z"}}]$$));
select is(
  (select result -> 'rejected' -> 0 ->> 'reason' from pushes where name = 'event'), 'forbidden',
  'events without product_improvement consent are rejected as forbidden');

-- Buddies are update-only for the owner.
insert into pushes values ('buddy', public.sync_push('buddies', $$[
  {"op": "update", "record": {"id": "d0000000-0000-0000-0000-000000000001", "share_score": true}},
  {"op": "update", "record": {"id": "d0000000-0000-0000-0000-000000000099", "share_score": true}},
  {"op": "insert", "record": {"id": "d0000000-0000-0000-0000-000000000098",
                              "buddy_user_id": "22222222-2222-2222-2222-222222222222"}}]$$));
select is(
  (select (result -> 'accepted' -> 0 ->> 'share_score')::boolean from pushes where name = 'buddy'), true,
  'the owner can push a sharing switch change');
select is(
  (select result -> 'dropped' from pushes where name = 'buddy'),
  '["d0000000-0000-0000-0000-000000000099"]'::jsonb,
  'an update of a buddy link that does not exist is dropped');
select is(
  (select result -> 'rejected' from pushes where name = 'buddy'),
  '[{"id": "d0000000-0000-0000-0000-000000000098", "reason": "forbidden"}]'::jsonb,
  'a buddy link cannot be created by a push');

-- Push input checks.
select throws_ok(
  $$ select public.sync_push('checkins',
       (select jsonb_agg(jsonb_build_object('op', 'insert', 'record', jsonb_build_object('id', gen_random_uuid())))
        from generate_series(1, 501))) $$,
  '22023', null, 'more than 500 changes in one push is refused');
select throws_ok($$ select public.sync_push('checkins', '{}') $$, '22023', null, 'changes must be an array');
select throws_ok($$ select public.sync_push('shared_status', '[]') $$, '22023', null, 'a table that is not synced cannot be pushed');

-- Settle window: changes younger than 10 seconds are not pulled yet (they could still be
-- followed by an older updated_at from a transaction that has not committed).
select is(
  (select public.sync_pull('checkins', page ->> 'next_cursor', 10) -> 'records' from pages where n = 3),
  '[]'::jsonb,
  'records written in the last 10 seconds are not pulled yet');

-- Act as B.
select set_config('request.jwt.claims',
  '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
select is(
  jsonb_path_query_array(public.sync_pull('checkins', null, 1000) -> 'records', '$[*].id'),
  '["b0000000-0000-0000-0000-000000000001"]'::jsonb,
  'B pulls exactly B''s rows, never A''s');
select is(
  public.sync_pull('buddies', null, 10) -> 'records', '[]'::jsonb,
  'the buddy does not pull the owner''s link');
select is(
  (select public.sync_push('buddies',
     $$[{"op": "update", "record": {"id": "d0000000-0000-0000-0000-000000000001", "share_steps": true}}]$$)
     -> 'dropped'),
  '["d0000000-0000-0000-0000-000000000001"]'::jsonb,
  'the buddy cannot change the owner''s sharing switches');

-- As postgres: B's row and A's switches were not touched by the other side's pushes.
reset role;
select results_eq(
  $$ select user_id, mood, day from public.checkins where id = 'b0000000-0000-0000-0000-000000000001' $$,
  $$ values ('22222222-2222-2222-2222-222222222222'::uuid, 4::smallint, '2026-11-01'::date) $$,
  'another user''s row is unchanged after the rejected and dropped pushes');
select results_eq(
  $$ select share_score, share_steps from public.buddies where id = 'd0000000-0000-0000-0000-000000000001' $$,
  $$ values (true, false) $$,
  'only the owner''s switch change was stored');

select * from finish();
rollback;
