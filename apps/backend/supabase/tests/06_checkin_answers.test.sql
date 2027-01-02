-- Check-in answers over sync: every card's answer round-trips through sync_push and sync_pull
-- in the snake_case wire format, null ("not answered") stays distinct from "no" and from an
-- empty list ("None of these"), and invalid answers are rejected as `invalid`.
-- A = 1111.... Setup runs as postgres; pushes and pulls run as A through the authenticated role.
begin;
create extension if not exists pgtap with schema extensions;
select plan(28);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@example.test');

-- A health-data grant that counts (architecture 13.4): a market setting and a 1.0 grant with its language, which
-- passes whether the local floors are 0 (seed.sql) or 1. sync_push, sync_pull and buddy_shared_status need it.
insert into public.user_settings (user_id, consent_market)
  select u.id, 'eu' from auth.users u where u.id in ('11111111-1111-1111-1111-111111111111');
insert into public.consents (user_id, purpose, consent_version, language, granted, decided_at)
  select u.id, 'health_processing', '1.0-eu', 'en', true, now() - interval '1 day'
  from auth.users u where u.id in ('11111111-1111-1111-1111-111111111111');

-- A check-in old enough to pass the pull's 10-second settle window.
alter table public.checkins disable trigger set_updated_at;
insert into public.checkins (id, user_id, day, mood, rested, drinks, smoke_free, good_groups,
                             limit_answer, limit_groups, extras, device_id, updated_at) values
  ('c0000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', '2026-11-20',
   4, 3, 2, true, '{vegetables,fishSeafood}', true, '{sweetsPastries}', '{sunscreen}', 'phone-a',
   now() - interval '1 hour');
alter table public.checkins enable trigger set_updated_at;

create temporary table pushes (name text primary key, result jsonb) on commit drop;
grant select, insert on pushes to authenticated;

-- Columns.
select col_type_is('public', 'checkins', 'good_groups', 'text[]', 'good_groups is a text array');
select col_type_is('public', 'checkins', 'limit_answer', 'boolean', 'limit_answer is a boolean');
select col_type_is('public', 'checkins', 'limit_groups', 'text[]', 'limit_groups is a text array');
select col_type_is('public', 'checkins', 'extras', 'text[]', 'extras is a text array');
select is_empty(
  $$ select column_name from information_schema.columns
     where table_schema = 'public' and table_name = 'checkins'
       and column_name in ('mood', 'rested', 'drinks', 'smoke_free', 'good_groups',
                           'limit_answer', 'limit_groups', 'extras', 'mood_tags')
       and (is_nullable <> 'YES' or column_default is not null) $$,
  'every answer column is nullable with no default, so a blank card stays "not answered"');
select is(public.sync_table_mode('checkins'), 'edit', 'check-ins are still pushed in edit mode');

select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
set local role authenticated;

-- A full check-in, as the phone sends it.
insert into pushes values ('full', public.sync_push('checkins', $$[{"op": "insert", "record": {
  "id": "c0000000-0000-0000-0000-000000000002", "day": "2026-11-30",
  "mood": 2, "mood_tags": ["work", "sleep"], "rested": 4, "drinks": 7, "smoke_free": false,
  "good_groups": ["vegetables", "fruit", "wholeGrains", "beansLentilsSoy", "nutsSeeds",
                  "fishSeafood", "healthyOils"],
  "limit_answer": true,
  "limit_groups": ["processedMeat", "sugaryDrinks", "friedOrFastFood", "sweetsPastries", "verySalty"],
  "extras": ["waterGoal", "timeOutdoors"], "deleted": false, "device_id": "phone-a"}}]$$));
select is(jsonb_array_length((select result -> 'accepted' from pushes where name = 'full')), 1,
  'a full check-in is accepted');
select is(
  (select (result -> 'accepted' -> 0) - '{updated_at}'::text[] from pushes where name = 'full'),
  $${"id": "c0000000-0000-0000-0000-000000000002", "day": "2026-11-30",
     "mood": 2, "mood_tags": ["work", "sleep"], "rested": 4, "drinks": 7, "smoke_free": false,
     "good_groups": ["vegetables", "fruit", "wholeGrains", "beansLentilsSoy", "nutsSeeds",
                     "fishSeafood", "healthyOils"],
     "limit_answer": true,
     "limit_groups": ["processedMeat", "sugaryDrinks", "friedOrFastFood", "sweetsPastries", "verySalty"],
     "extras": ["waterGoal", "timeOutdoors"], "done_at": null, "sleep_start": null, "sleep_end": null, "sleep_only_if_empty": null, "sleep_cleared": null, "drinks_seen": null, "drinks_by": "phone-a", "drinks_from_log": null, "log_good_groups": null, "log_limit_groups": null,
     "deleted": false, "device_id": "phone-a"}$$::jsonb,
  'the stored row is the pushed record, field for field (drinks above 3 is kept as the real count)');

-- Only the mood card answered: everything else must stay null, never "no" or "none".
insert into pushes values ('mood_only', public.sync_push('checkins', $$[{"op": "insert", "record": {
  "id": "c0000000-0000-0000-0000-000000000003", "day": "2026-11-29", "mood": 3,
  "device_id": "phone-a"}}]$$));
select is(
  (select jsonb_build_array(r -> 'rested', r -> 'drinks', r -> 'smoke_free', r -> 'good_groups',
                            r -> 'limit_answer', r -> 'limit_groups', r -> 'extras')
   from pushes, jsonb_array_elements(result -> 'accepted') as r where name = 'mood_only'),
  '[null, null, null, null, null, null, null]'::jsonb,
  'unanswered cards are stored as null, not as no or an empty list');

-- "None of these" and "No" are answers, distinct from null.
insert into pushes values ('none', public.sync_push('checkins', $$[{"op": "insert", "record": {
  "id": "c0000000-0000-0000-0000-000000000004", "day": "2026-11-28", "good_groups": [],
  "limit_answer": false, "drinks": 0, "extras": [], "device_id": "phone-a"}}]$$));
select is(
  (select jsonb_build_array(r -> 'good_groups', r -> 'limit_answer', r -> 'drinks', r -> 'extras')
   from pushes, jsonb_array_elements(result -> 'accepted') as r where name = 'none'),
  '[[], false, 0, []]'::jsonb,
  '"None of these", "No", no drinks and no extras are stored as answers');

-- "Yes" before any chip is chosen.
insert into pushes values ('yes_no_chip', public.sync_push('checkins', $$[{"op": "insert", "record": {
  "id": "c0000000-0000-0000-0000-000000000005", "day": "2026-11-27", "limit_answer": true,
  "limit_groups": [], "device_id": "phone-a"}}]$$));
select is(jsonb_array_length((select result -> 'accepted' from pushes where name = 'yes_no_chip')), 1,
  '"Yes" with no chip chosen yet is accepted');

-- Changing answers on the same record (the check-in can be reopened until midnight).
insert into pushes values ('change', public.sync_push('checkins', $$[{"op": "update", "record": {
  "id": "c0000000-0000-0000-0000-000000000002", "day": "2026-11-30", "mood": 2, "rested": 4,
  "drinks": 7, "smoke_free": false, "good_groups": ["fruit"], "limit_answer": false,
  "limit_groups": null, "extras": null, "mood_tags": null, "deleted": false, "device_id": "phone-b"}}]$$));
select is(
  (select jsonb_build_array(r -> 'good_groups', r -> 'limit_answer', r -> 'limit_groups',
                            r -> 'extras', r -> 'device_id')
   from pushes, jsonb_array_elements(result -> 'accepted') as r where name = 'change'),
  '[["fruit"], false, null, null, "phone-b"]'::jsonb,
  'an update replaces the answers, including back to null');

-- Invalid answers: each is rejected on its own as `invalid`, and nothing is stored.
create temporary table bad_cases (n integer primary key, label text, record jsonb) on commit drop;
grant select on bad_cases to authenticated;
reset role;
insert into bad_cases values
  (1, 'drinks above 50', '{"drinks": 51}'),
  (2, 'negative drinks', '{"drinks": -1}'),
  (3, 'an unknown good group', '{"good_groups": ["vegetables", "pizza"]}'),
  (4, 'a limit group among the good groups', '{"good_groups": ["sweetsPastries"]}'),
  (5, 'a duplicate good group', '{"good_groups": ["fruit", "fruit"]}'),
  (6, 'a null good group', '{"good_groups": ["fruit", null]}'),
  (7, 'an unknown limit group', '{"limit_answer": true, "limit_groups": ["alcohol"]}'),
  (8, 'limit chips after "No"', '{"limit_answer": false, "limit_groups": ["verySalty"]}'),
  (9, 'limit chips without an answer', '{"limit_groups": ["verySalty"]}'),
  (10, 'an extra that is not an id', '{"extras": ["Water goal"]}'),
  (11, 'more than 12 extras', '{"extras": ["a1","a2","a3","a4","a5","a6","a7","a8","a9","a10","a11","a12","a13"]}'),
  (12, 'a mood outside 1-5', '{"mood": 6}'),
  (13, 'a rested answer outside 1-5', '{"rested": 0}'),
  (14, 'a food answer that is not a list', '{"good_groups": "vegetables"}');
set local role authenticated;

insert into pushes
  select 'bad_' || n, public.sync_push('checkins', jsonb_build_array(jsonb_build_object(
    'op', 'insert',
    'record', record || jsonb_build_object(
      'id', format('c0000000-0000-0000-0001-%s', lpad(n::text, 12, '0')),
      'day', ('2026-10-01'::date + n)::text))))
  from bad_cases;

select is(
  (select p.result -> 'rejected' -> 0 ->> 'reason' from pushes p where p.name = 'bad_' || b.n),
  'invalid', 'rejected as invalid: ' || b.label)
from bad_cases b order by b.n;

select is(
  (select count(*)::int from public.checkins where day < '2026-11-01'), 0,
  'no invalid check-in was stored');

-- Pull carries the same fields back.
select is(
  (select r - '{updated_at}'::text[]
   from jsonb_array_elements(public.sync_pull('checkins', null, 100) -> 'records') as r
   where r ->> 'id' = 'c0000000-0000-0000-0000-000000000001'),
  $${"id": "c0000000-0000-0000-0000-000000000001", "day": "2026-11-20", "mood": 4,
     "mood_tags": null, "rested": 3, "drinks": 2, "smoke_free": true,
     "good_groups": ["vegetables", "fishSeafood"], "limit_answer": true,
     "limit_groups": ["sweetsPastries"], "extras": ["sunscreen"], "done_at": null, "sleep_start": null, "sleep_end": null, "sleep_only_if_empty": null, "sleep_cleared": null, "drinks_seen": null, "drinks_by": "phone-a", "drinks_from_log": null, "log_good_groups": null, "log_limit_groups": null,
     "deleted": false,
     "device_id": "phone-a"}$$::jsonb,
  'a pulled check-in has every answer field in snake_case, without user_id');

select * from finish();
rollback;
