-- Two-phone tombstone run, the server half (Malik; architecture 5.3.5 "Malik"; docs/qa/tombstone-two-phone-test-plan.md
-- TS1-TS8). Runs on the local Supabase stack's database through scripts/two-phone-tombstones.sh, in ONE transaction that
-- always rolls back, so it leaves nothing behind. Not part of `supabase test db`: it checks the result of Gunduz's step 1
-- (server migration) from the outside, as two phones on one account would see it.
--
-- One throwaway user (random id). "Phone A" and "phone B" are the same session with device ids phone-a and phone-b, as
-- in pgTAP 16. A pushes a check-in, a food day, a WHO-5 answer and a focus (the four of 5.3.5), plus an activity and a
-- blood pressure (server-synced tables no phone holds yet, relaxed by the same step 1) and a live control check-in;
-- B pulls them, A deletes the six, then:
--   TS3 the server holds four tombstones with no content (key, natural key, deleted, updated_at, device_id only);
--   TS4 B's pull gets the tombstones with no content;
--   TS5-TS6 a late edit and an outbox replay from B leave every row deleted and empty;
--   TS7 export_user_data leaves the four out and keeps the live control row.
-- Two of A's tombstones are pushed WITH content (an older dev build) and two with nulls in the six relaxed columns (a
-- build with phone migration 10), so the emptying trigger and the relaxed NOT NULL are both exercised.
-- Expected to FAIL before step 1 is applied: tombstones keep their content, and the null pushes are refused.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(25);

create temporary table t_user on commit drop as select gen_random_uuid() as id;
grant select on t_user to authenticated;
create temporary table t_push (name text primary key, result jsonb) on commit drop;
grant select, insert on t_push to authenticated;
create temporary table t_pull (phase text, tbl text, records jsonb) on commit drop;
grant select, insert on t_pull to authenticated;

insert into auth.users (id, email) select id, 'tombstones-' || left(id::text, 8) || '@example.test' from t_user;

-- A health grant that counts for the user (as pgTAP 16), so the health tables sync.
select private.set_consent_floor('health_processing', m, 1, '1.0-' || m, 'two-phone tombstones: every market at 1',
  'malik tombstones', 'malik tombstones')
from unnest(public.consent_markets()) as m
where exists (select 1 from private.consent_floors f
              where f.purpose = 'health_processing' and f.market = m and f.required_major <> 1);
insert into public.user_settings (user_id, consent_market) select id, 'eu' from t_user;
insert into public.consents (user_id, purpose, item, consent_version, language, granted, decided_at)
select id, 'health_processing', null, '1.0-eu', 'en', true, now() - interval '1 day' from t_user;

-- The columns a row still holds beyond what sync needs: everything except id, user_id, deleted, updated_at,
-- device_id and the table's natural key, whose value is not null, an empty list or 0 (5.3.5's "empty default").
create function pg_temp.content_left(p_table text, p_row jsonb) returns text[]
language sql stable as $$
  select coalesce(array_agg(e.key order by e.key), '{}'::text[])
  from jsonb_each(p_row) as e
  where e.key not in ('id', 'user_id', 'deleted', 'updated_at', 'device_id')
    and e.key <> all (coalesce(public.sync_natural_key(p_table), '{}'::text[]))
    and e.value not in ('null'::jsonb, '[]'::jsonb, '0'::jsonb)
$$;

create function pg_temp.server_row(p_table text, p_id uuid) returns jsonb
language plpgsql stable as $$
declare
  v_row jsonb;
begin
  execute format('select to_jsonb(t) from public.%I t where t.id = $1', p_table) into v_row using p_id;
  return v_row;
end;
$$;

create function pg_temp.as_phone() returns void
language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true) from t_user;
$$;

-- The four records and the control. Ids are fixed (the user is random, everything rolls back).
--   e7000000-...-c1 check-in 2026-12-01 (deleted)    e7000000-...-c2 check-in 2026-12-02 (live control)
--   e7000000-...-f1 food day 2026-12-01 (deleted)    e7000000-...-a1 WHO-5 2026-12-01 (deleted)
--   e7000000-...-b1 focus week 2026-11-30 (deleted)

-- TS1. Phone A saves the four entries and a live check-in -------------------------------------------------------------
select pg_temp.as_phone();
set local role authenticated;
insert into t_push values ('a_checkins', public.sync_push('checkins', $$[
  {"op": "insert", "record": {"id": "e7000000-0000-0000-0000-0000000000c1", "day": "2026-12-01", "mood": 4,
   "mood_tags": ["calm"], "drinks": 1, "smoke_free": false, "rested": 3, "device_id": "phone-a"}},
  {"op": "insert", "record": {"id": "e7000000-0000-0000-0000-0000000000c2", "day": "2026-12-02", "mood": 3,
   "device_id": "phone-a"}}]$$::jsonb, 0));
insert into t_push values ('a_food', public.sync_push('food_days', $$[
  {"op": "insert", "record": {"id": "e7000000-0000-0000-0000-0000000000f1", "day": "2026-12-01",
   "good_groups": ["fruit", "vegetables"], "limit_groups": ["sweets"], "source": "photo", "device_id": "phone-a"}}]$$::jsonb, 0));
insert into t_push values ('a_who5', public.sync_push('periodic_answers', $$[
  {"op": "insert", "record": {"id": "e7000000-0000-0000-0000-0000000000a1", "answer_type": "who5",
   "answered_on": "2026-12-01", "value": 18, "item_answers": [3, 3, 4, 4, 4], "device_id": "phone-a"}}]$$::jsonb, 0));
insert into t_push values ('a_focus', public.sync_push('focus', $$[
  {"op": "insert", "record": {"id": "e7000000-0000-0000-0000-0000000000b1", "week_start": "2026-11-30",
   "pillar": "sleep", "action": "In bed by 23:00", "progress_days": 2, "dismissed_pillars": ["alcohol"],
   "device_id": "phone-a"}}]$$::jsonb, 0));
-- Server-synced tables no phone holds yet (Gunduz's step 1 relaxes their columns too): an activity and a blood
-- pressure. Same path, so the same checks.
insert into t_push values ('a_activity', public.sync_push('activities', $$[
  {"op": "insert", "record": {"id": "e7000000-0000-0000-0000-0000000000d1", "day": "2026-12-01",
   "activity_type": "walking", "met": 3.5, "minutes": 40, "source": "tap", "device_id": "phone-a"}}]$$::jsonb, 0));
insert into t_push values ('a_number', public.sync_push('health_numbers', $$[
  {"op": "insert", "record": {"id": "e7000000-0000-0000-0000-0000000000e1", "number_type": "blood_pressure",
   "value": 138, "value_secondary": 88, "unit": "mmHg", "measured_on": "2026-12-01", "in_target_range": "no",
   "source": "manual", "device_id": "phone-a"}}]$$::jsonb, 0));
select is(
  (select sum(jsonb_array_length(result -> 'accepted'))::int from t_push where name like 'a\_%' escape '\'),
  7, 'TS1: phone A''s check-ins, food day, WHO-5 answer, focus, activity and blood pressure are accepted');

-- TS2. Phone B pulls them --------------------------------------------------------------------------------------------
insert into t_pull select 'before', tbl, public.sync_pull(tbl, null, 500, 0) -> 'records'
from unnest(array['checkins', 'food_days', 'periodic_answers', 'focus', 'activities', 'health_numbers']) as tbl;
select is(
  (select count(*)::int from t_pull p, jsonb_array_elements(p.records) r
   where p.phase = 'before' and not (r ->> 'deleted')::boolean
     and r ->> 'id' in ('e7000000-0000-0000-0000-0000000000c1', 'e7000000-0000-0000-0000-0000000000f1',
                        'e7000000-0000-0000-0000-0000000000a1', 'e7000000-0000-0000-0000-0000000000b1',
                        'e7000000-0000-0000-0000-0000000000d1', 'e7000000-0000-0000-0000-0000000000e1')),
  6, 'TS2: phone B pulls the six live entries');

-- TS3. Phone A deletes the four. Check-in and WHO-5 as an older build (content still in the push); food day and focus
-- as a build with phone migration 10 (content null or empty) ----------------------------------------------------------
insert into t_push values ('a_delete_checkin', public.sync_push('checkins', $$[
  {"op": "update", "record": {"id": "e7000000-0000-0000-0000-0000000000c1", "day": "2026-12-01", "mood": 4,
   "mood_tags": ["calm"], "drinks": 1, "smoke_free": false, "rested": 3, "deleted": true, "device_id": "phone-a"}}]$$::jsonb, 0));
insert into t_push values ('a_delete_who5', public.sync_push('periodic_answers', $$[
  {"op": "update", "record": {"id": "e7000000-0000-0000-0000-0000000000a1", "answer_type": "who5",
   "answered_on": "2026-12-01", "value": 18, "item_answers": [3, 3, 4, 4, 4], "deleted": true,
   "device_id": "phone-a"}}]$$::jsonb, 0));
insert into t_push values ('a_delete_food', public.sync_push('food_days', $$[
  {"op": "update", "record": {"id": "e7000000-0000-0000-0000-0000000000f1", "day": "2026-12-01", "good_groups": [],
   "limit_groups": [], "source": null, "deleted": true, "device_id": "phone-a"}}]$$::jsonb, 0));
insert into t_push values ('a_delete_focus', public.sync_push('focus', $$[
  {"op": "update", "record": {"id": "e7000000-0000-0000-0000-0000000000b1", "week_start": "2026-11-30",
   "pillar": null, "action": null, "progress_days": 0, "dismissed_pillars": [], "deleted": true,
   "device_id": "phone-a"}}]$$::jsonb, 0));
insert into t_push values ('a_delete_activity', public.sync_push('activities', $$[
  {"op": "update", "record": {"id": "e7000000-0000-0000-0000-0000000000d1", "day": "2026-12-01",
   "activity_type": "walking", "met": 3.5, "minutes": 40, "source": "tap", "deleted": true,
   "device_id": "phone-a"}}]$$::jsonb, 0));
insert into t_push values ('a_delete_number', public.sync_push('health_numbers', $$[
  {"op": "update", "record": {"id": "e7000000-0000-0000-0000-0000000000e1", "number_type": null, "value": null,
   "value_secondary": null, "unit": null, "measured_on": null, "in_target_range": null, "source": null,
   "deleted": true, "device_id": "phone-a"}}]$$::jsonb, 0));
select is(
  (select sum(jsonb_array_length(result -> 'accepted'))::int from t_push where name like 'a\_delete\_%' escape '\'),
  6, 'TS3: phone A''s six deletes are accepted (the null pushes need step 1''s relaxed columns)');

reset role;
select results_eq(
  $$ select (pg_temp.server_row('checkins', 'e7000000-0000-0000-0000-0000000000c1') ->> 'deleted')::boolean,
            pg_temp.content_left('checkins', pg_temp.server_row('checkins', 'e7000000-0000-0000-0000-0000000000c1')) $$,
  $$ values (true, '{}'::text[]) $$,
  'TS3: the server''s check-in tombstone holds no content (pushed with content)');
select results_eq(
  $$ select (pg_temp.server_row('food_days', 'e7000000-0000-0000-0000-0000000000f1') ->> 'deleted')::boolean,
            pg_temp.content_left('food_days', pg_temp.server_row('food_days', 'e7000000-0000-0000-0000-0000000000f1')) $$,
  $$ values (true, '{}'::text[]) $$,
  'TS3: the server''s food-day tombstone holds no content, source included');
select results_eq(
  $$ select (pg_temp.server_row('periodic_answers', 'e7000000-0000-0000-0000-0000000000a1') ->> 'deleted')::boolean,
            pg_temp.content_left('periodic_answers', pg_temp.server_row('periodic_answers', 'e7000000-0000-0000-0000-0000000000a1')) $$,
  $$ values (true, '{}'::text[]) $$,
  'TS3: the server''s WHO-5 tombstone holds no content: no type, date, score or items (no natural key)');
select results_eq(
  $$ select (pg_temp.server_row('focus', 'e7000000-0000-0000-0000-0000000000b1') ->> 'deleted')::boolean,
            pg_temp.content_left('focus', pg_temp.server_row('focus', 'e7000000-0000-0000-0000-0000000000b1')) $$,
  $$ values (true, '{}'::text[]) $$,
  'TS3: the server''s focus tombstone holds no content: no area, action, progress or dismissed areas');
select results_eq(
  $$ select (pg_temp.server_row('activities', 'e7000000-0000-0000-0000-0000000000d1') ->> 'deleted')::boolean,
            pg_temp.content_left('activities', pg_temp.server_row('activities', 'e7000000-0000-0000-0000-0000000000d1')) $$,
  $$ values (true, '{}'::text[]) $$,
  'TS3: the server''s activity tombstone holds no content (pushed with content)');
select results_eq(
  $$ select (pg_temp.server_row('health_numbers', 'e7000000-0000-0000-0000-0000000000e1') ->> 'deleted')::boolean,
            pg_temp.content_left('health_numbers', pg_temp.server_row('health_numbers', 'e7000000-0000-0000-0000-0000000000e1')) $$,
  $$ values (true, '{}'::text[]) $$,
  'TS3: the server''s blood-pressure tombstone holds no content: no type, values, unit, date or range');

-- TS4. Phone B pulls the tombstones: what it stores has no content ---------------------------------------------------
select pg_temp.as_phone();
set local role authenticated;
insert into t_pull select 'after', tbl, public.sync_pull(tbl, null, 500, 0) -> 'records'
from unnest(array['checkins', 'food_days', 'periodic_answers', 'focus', 'activities', 'health_numbers']) as tbl;
reset role;
select results_eq(
  $$ select (r ->> 'deleted')::boolean, pg_temp.content_left(p.tbl, r) from t_pull p, jsonb_array_elements(p.records) r
     where p.phase = 'after' and r ->> 'id' = 'e7000000-0000-0000-0000-0000000000c1' $$,
  $$ values (true, '{}'::text[]) $$, 'TS4: B pulls the check-in as an empty tombstone');
select results_eq(
  $$ select (r ->> 'deleted')::boolean, pg_temp.content_left(p.tbl, r) from t_pull p, jsonb_array_elements(p.records) r
     where p.phase = 'after' and r ->> 'id' = 'e7000000-0000-0000-0000-0000000000f1' $$,
  $$ values (true, '{}'::text[]) $$, 'TS4: B pulls the food day as an empty tombstone');
select results_eq(
  $$ select (r ->> 'deleted')::boolean, pg_temp.content_left(p.tbl, r) from t_pull p, jsonb_array_elements(p.records) r
     where p.phase = 'after' and r ->> 'id' = 'e7000000-0000-0000-0000-0000000000a1' $$,
  $$ values (true, '{}'::text[]) $$, 'TS4: B pulls the WHO-5 answer as an empty tombstone');
select results_eq(
  $$ select (r ->> 'deleted')::boolean, pg_temp.content_left(p.tbl, r) from t_pull p, jsonb_array_elements(p.records) r
     where p.phase = 'after' and r ->> 'id' = 'e7000000-0000-0000-0000-0000000000b1' $$,
  $$ values (true, '{}'::text[]) $$, 'TS4: B pulls the focus as an empty tombstone');
select results_eq(
  $$ select (r ->> 'deleted')::boolean, pg_temp.content_left(p.tbl, r) from t_pull p, jsonb_array_elements(p.records) r
     where p.phase = 'after' and r ->> 'id' = 'e7000000-0000-0000-0000-0000000000d1' $$,
  $$ values (true, '{}'::text[]) $$, 'TS4: B pulls the activity as an empty tombstone');
select results_eq(
  $$ select (r ->> 'deleted')::boolean, pg_temp.content_left(p.tbl, r) from t_pull p, jsonb_array_elements(p.records) r
     where p.phase = 'after' and r ->> 'id' = 'e7000000-0000-0000-0000-0000000000e1' $$,
  $$ values (true, '{}'::text[]) $$, 'TS4: B pulls the blood pressure as an empty tombstone');

-- TS5-TS6. A late edit from phone B (made offline before it pulled), and an outbox replay of B's original insert ----
select pg_temp.as_phone();
set local role authenticated;
insert into t_push values ('b_late_checkin', public.sync_push('checkins', $$[
  {"op": "update", "record": {"id": "e7000000-0000-0000-0000-0000000000c1", "day": "2026-12-01", "mood": 2,
   "rested": 5, "deleted": false, "device_id": "phone-b"}}]$$::jsonb, 0));
insert into t_push values ('b_replay_food', public.sync_push('food_days', $$[
  {"op": "insert", "record": {"id": "e7000000-0000-0000-0000-0000000000f1", "day": "2026-12-01",
   "good_groups": ["fruit"], "limit_groups": [], "source": "tap", "device_id": "phone-b"}}]$$::jsonb, 0));
insert into t_push values ('b_late_who5', public.sync_push('periodic_answers', $$[
  {"op": "update", "record": {"id": "e7000000-0000-0000-0000-0000000000a1", "answer_type": "who5",
   "answered_on": "2026-12-01", "value": 20, "deleted": false, "device_id": "phone-b"}}]$$::jsonb, 0));
insert into t_push values ('b_late_focus', public.sync_push('focus', $$[
  {"op": "update", "record": {"id": "e7000000-0000-0000-0000-0000000000b1", "week_start": "2026-11-30",
   "pillar": "activity", "action": "Walk after lunch", "progress_days": 3, "deleted": false,
   "device_id": "phone-b"}}]$$::jsonb, 0));
insert into t_push values ('b_late_activity', public.sync_push('activities', $$[
  {"op": "update", "record": {"id": "e7000000-0000-0000-0000-0000000000d1", "day": "2026-12-01",
   "activity_type": "cycling", "met": 6, "minutes": 30, "source": "tap", "deleted": false,
   "device_id": "phone-b"}}]$$::jsonb, 0));
insert into t_push values ('b_replay_number', public.sync_push('health_numbers', $$[
  {"op": "insert", "record": {"id": "e7000000-0000-0000-0000-0000000000e1", "number_type": "blood_pressure",
   "value": 138, "value_secondary": 88, "unit": "mmHg", "measured_on": "2026-12-01", "in_target_range": "no",
   "source": "manual", "device_id": "phone-b"}}]$$::jsonb, 0));
reset role;
select results_eq(
  $$ select (pg_temp.server_row('checkins', 'e7000000-0000-0000-0000-0000000000c1') ->> 'deleted')::boolean,
            pg_temp.content_left('checkins', pg_temp.server_row('checkins', 'e7000000-0000-0000-0000-0000000000c1')) $$,
  $$ values (true, '{}'::text[]) $$, 'TS5: B''s late check-in edit brings nothing back');
select results_eq(
  $$ select (pg_temp.server_row('food_days', 'e7000000-0000-0000-0000-0000000000f1') ->> 'deleted')::boolean,
            pg_temp.content_left('food_days', pg_temp.server_row('food_days', 'e7000000-0000-0000-0000-0000000000f1')) $$,
  $$ values (true, '{}'::text[]) $$, 'TS6: B''s outbox replay of the food-day insert brings nothing back');
select results_eq(
  $$ select (pg_temp.server_row('periodic_answers', 'e7000000-0000-0000-0000-0000000000a1') ->> 'deleted')::boolean,
            pg_temp.content_left('periodic_answers', pg_temp.server_row('periodic_answers', 'e7000000-0000-0000-0000-0000000000a1')) $$,
  $$ values (true, '{}'::text[]) $$, 'TS5: B''s late WHO-5 edit brings nothing back');
select results_eq(
  $$ select (pg_temp.server_row('focus', 'e7000000-0000-0000-0000-0000000000b1') ->> 'deleted')::boolean,
            pg_temp.content_left('focus', pg_temp.server_row('focus', 'e7000000-0000-0000-0000-0000000000b1')) $$,
  $$ values (true, '{}'::text[]) $$, 'TS5: B''s late focus edit brings nothing back');
select results_eq(
  $$ select (pg_temp.server_row('activities', 'e7000000-0000-0000-0000-0000000000d1') ->> 'deleted')::boolean,
            pg_temp.content_left('activities', pg_temp.server_row('activities', 'e7000000-0000-0000-0000-0000000000d1')) $$,
  $$ values (true, '{}'::text[]) $$, 'TS5: B''s late activity edit brings nothing back');
select results_eq(
  $$ select (pg_temp.server_row('health_numbers', 'e7000000-0000-0000-0000-0000000000e1') ->> 'deleted')::boolean,
            pg_temp.content_left('health_numbers', pg_temp.server_row('health_numbers', 'e7000000-0000-0000-0000-0000000000e1')) $$,
  $$ values (true, '{}'::text[]) $$, 'TS6: B''s outbox replay of the blood-pressure insert brings nothing back');
select is(
  (select count(*)::int from t_push p, jsonb_array_elements(p.result -> 'accepted') r
   where p.name like 'b\_%' escape '\' and not coalesce((r ->> 'deleted')::boolean, false)),
  0, 'TS5: no answer to B''s pushes hands back a live row (B learns the records are deleted)');

-- TS7. Export my data on the server: the four are left out, the live check-in is in --------------------------------
select is(
  (select count(*)::int
   from jsonb_each(public.export_user_data((select id from t_user)) -> 'tables') as t, jsonb_array_elements(t.value) r
   where r ->> 'id' in ('e7000000-0000-0000-0000-0000000000c1', 'e7000000-0000-0000-0000-0000000000f1',
                        'e7000000-0000-0000-0000-0000000000a1', 'e7000000-0000-0000-0000-0000000000b1',
                        'e7000000-0000-0000-0000-0000000000d1', 'e7000000-0000-0000-0000-0000000000e1')),
  0, 'TS7: export_user_data has none of the six deleted entries, in any table');
select is(
  (select count(*)::int
   from jsonb_each(public.export_user_data((select id from t_user)) -> 'tables') as t, jsonb_array_elements(t.value) r
   where coalesce((r ->> 'deleted')::boolean, false)),
  0, 'TS7: export_user_data has no deleted row at all');
select is(
  (select count(*)::int
   from jsonb_array_elements(public.export_user_data((select id from t_user)) -> 'tables' -> 'checkins') r
   where r ->> 'id' = 'e7000000-0000-0000-0000-0000000000c2'),
  1, 'TS7: the live check-in is still in the export');

select * from finish();
rollback;
