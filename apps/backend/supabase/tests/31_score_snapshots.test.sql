-- RF-23 score snapshots (docs/architecture/rf-23-score-snapshots-plan.md sections 2, 5, 6 and 8; migration
-- 20261229100000): the registry and sync values, owner-only and sync-only writes, the pillar_fractions shape check and
-- focus.pillar on one id list, push, pull and a two-phone rekey on the same day, tombstones keep no content, the health
-- erase and the export, and focus.progress_days gone (buddies still see focus days, an older phone may still send it).
-- A = 1111... (owner, two phones), B = 2222... (A's buddy, and another user).
-- Checks that would raise an error without the migration go through pg_temp helpers, so the file reports "not ok"
-- lines instead of stopping at the first missing function.
begin;
create extension if not exists pgtap with schema extensions;
select plan(32);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@example.test'),
  ('22222222-2222-2222-2222-222222222222', 'b@example.test');
insert into public.user_settings (user_id, consent_market)
  select u.id, 'eu' from auth.users u;
insert into public.consents (user_id, purpose, consent_version, language, granted, decided_at)
  select u.id, 'health_processing', '1.0-eu', 'en', true, now() - interval '1 day' from auth.users u;

create temporary table pushes (name text primary key, result jsonb) on commit drop;
grant select, insert on pushes to authenticated;

-- private.pillar_ids(), or null when it does not exist.
create function pg_temp.pillar_ids() returns text[] language plpgsql as $$
begin
  return private.pillar_ids();
exception when undefined_function then
  return null;
end;
$$;

-- One score snapshot push for A's phone, as a one-element batch.
create function pg_temp.push_day(p_name text, p_id text, p_day text, p_fractions jsonb, p_device text default 'phone-a',
                                 p_score int default 64, p_deleted boolean default false)
returns void language sql as $$
  insert into pushes values (p_name, public.sync_push('score_snapshots', jsonb_build_array(jsonb_build_object(
    'op', 'insert', 'record', jsonb_build_object(
      'id', p_id, 'day', p_day, 'score', p_score, 'measured_count', 8, 'config_version', 'v1',
      'pillar_fractions', p_fractions, 'deleted', p_deleted, 'device_id', p_device)))));
$$;
grant execute on function pg_temp.push_day(text, text, text, jsonb, text, int, boolean) to authenticated;

create function pg_temp.reason(p_name text) returns text language sql as $$
  select coalesce(result -> 'rejected' -> 0 ->> 'reason', 'accepted') from pushes where name = p_name;
$$;
grant execute on function pg_temp.reason(text) to authenticated;

-- Registry and sync (plan section 5 item 4) -----------------------------------------------------------------------------

select ok(
  (select erase_with_health and include_in_export from private.user_data_tables
   where table_schema = 'public' and table_name = 'score_snapshots' and user_column = 'user_id'),
  'score_snapshots is a health table in the registry: exported, erased with the health data');
select is(public.sync_table_mode('score_snapshots'), 'edit', 'score_snapshots syncs in edit mode');
select is(public.sync_natural_key('score_snapshots'), '{day}'::text[], 'the natural key is the day');
select is(private.tombstone_content_columns('score_snapshots'),
  '{"score": null, "measured_count": null, "config_version": null, "pillar_fractions": {}}'::jsonb,
  'a tombstone empties score, measured count, config version and fractions');

-- One pillar id list (plan section 2) ---------------------------------------------------------------------------------

select is(pg_temp.pillar_ids(),
  array['activity', 'food', 'smokeFree', 'fitness', 'healthNumbers', 'sleep',
        'familyFriends', 'alcohol', 'body', 'mood', 'purpose']::text[],
  'private.pillar_ids() holds the 11 pillar ids');
select matches(
  (select pg_get_constraintdef(oid) from pg_constraint where conname = 'focus_pillar_check'),
  'private\.pillar_ids\(\)', 'the focus.pillar check reads private.pillar_ids()');
select matches(
  (select pg_get_constraintdef(oid) from pg_constraint where conname = 'score_snapshots_pillar_fractions_check'),
  'private\.valid_pillar_fractions\(pillar_fractions\)', 'the pillar_fractions check is private.valid_pillar_fractions');
select is(
  (select convalidated from pg_constraint where conname = 'score_snapshots_pillar_fractions_check'), true,
  'the pillar_fractions check is validated against the stored rows');

-- Writes go through sync_push only, and only to the owner's rows -----------------------------------------------------

select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
set local role authenticated;
select throws_ok(
  $$ insert into public.score_snapshots (day, score, measured_count, config_version) values ('2026-12-01', 50, 6, 'v1') $$,
  '42501', null, 'a signed-in user cannot insert a snapshot directly (T-RS2)');

-- Shape: every one of the 11 ids, measured pillars only, {} for a tombstone.
select pg_temp.push_day('all_ids', 'a3100000-0000-0000-0000-000000000001', '2026-12-01',
  (select jsonb_object_agg(p, 0.5) from unnest(array['activity', 'food', 'smokeFree', 'fitness', 'healthNumbers',
     'sleep', 'familyFriends', 'alcohol', 'body', 'mood', 'purpose']) as p));
select is(pg_temp.reason('all_ids'), 'accepted', 'fractions for all 11 pillar ids are accepted');
select pg_temp.push_day('edges', 'a3100000-0000-0000-0000-000000000002', '2026-12-02',
  '{"activity": 0, "sleep": 1, "mood": 0.25, "food": 0.6, "body": 0.5, "purpose": 1}');
select is(pg_temp.reason('edges'), 'accepted', 'fractions of exactly 0 and 1 are accepted (unmeasured pillars absent)');
select pg_temp.push_day('unknown', 'a3100000-0000-0000-0000-000000000003', '2026-12-03', '{"activity": 0.5, "stress": 0.5}');
select is(pg_temp.reason('unknown'), 'invalid', 'an unknown pillar id is rejected');
select pg_temp.push_day('above', 'a3100000-0000-0000-0000-000000000004', '2026-12-03', '{"activity": 1.01}');
select is(pg_temp.reason('above'), 'invalid', 'a fraction above 1 is rejected');
select pg_temp.push_day('below', 'a3100000-0000-0000-0000-000000000005', '2026-12-03', '{"activity": -0.1}');
select is(pg_temp.reason('below'), 'invalid', 'a fraction below 0 is rejected');
select pg_temp.push_day('string', 'a3100000-0000-0000-0000-000000000006', '2026-12-03', '{"activity": "0.5"}');
select is(pg_temp.reason('string'), 'invalid', 'a fraction sent as a string is rejected');
select pg_temp.push_day('array', 'a3100000-0000-0000-0000-000000000007', '2026-12-03', '["activity"]');
select is(pg_temp.reason('array'), 'invalid', 'fractions that are not an object are rejected');
select pg_temp.push_day('empty', 'a3100000-0000-0000-0000-000000000008', '2026-12-03', '{}');
select is(pg_temp.reason('empty'), 'accepted', 'an empty object is accepted');

-- The focus check uses the same list: every id is a valid focus pillar, an unknown one is not.
reset role;
select lives_ok(
  $$ insert into public.focus (user_id, week_start, pillar, action)
     select '22222222-2222-2222-2222-222222222222', date '2026-01-05' + 7 * (n::int - 1), p, 'test.action'
     from unnest(array['activity', 'food', 'smokeFree', 'fitness', 'healthNumbers', 'sleep',
                       'familyFriends', 'alcohol', 'body', 'mood', 'purpose']) with ordinality as x (p, n) $$,
  'every one of the 11 ids is a valid focus pillar');
select throws_ok(
  $$ insert into public.focus (user_id, week_start, pillar, action)
     values ('22222222-2222-2222-2222-222222222222', '2026-06-01', 'stress', 'test.action') $$,
  '23514', null, 'an unknown focus pillar is refused');
delete from public.focus where user_id = '22222222-2222-2222-2222-222222222222';

-- Two phones, one day; tombstones; pull --------------------------------------------------------------------------------

set local role authenticated;
-- Phone B saves the same day (2 December) under its own id: rekeyed onto phone A's row, last write wins.
select pg_temp.push_day('phone_b', 'b3100000-0000-0000-0000-000000000002', '2026-12-02', '{"activity": 0.9}', 'phone-b', 71);
select is(
  (select jsonb_build_object('from', result -> 'rekeyed' -> 0 ->> 'from_id', 'to', result -> 'rekeyed' -> 0 -> 'record' ->> 'id',
     'score', result -> 'rekeyed' -> 0 -> 'record' -> 'score')
   from pushes where name = 'phone_b'),
  '{"from": "b3100000-0000-0000-0000-000000000002", "to": "a3100000-0000-0000-0000-000000000002", "score": 71}'::jsonb,
  'a second phone''s snapshot of the same day is rekeyed onto the stored row, with its score');
select is((select count(*)::int from public.score_snapshots where day = '2026-12-02'), 1, 'still one row for the day');

-- A tombstone keeps the day and nothing else.
insert into pushes values ('delete', public.sync_push('score_snapshots', $$[{"op": "update", "record": {
  "id": "a3100000-0000-0000-0000-000000000008", "day": "2026-12-03", "score": 40, "measured_count": 6,
  "config_version": "v1", "pillar_fractions": {"sleep": 0.4}, "deleted": true, "device_id": "phone-a"}}]$$));
select is(
  (select (result -> 'accepted' -> 0) - '{updated_at}'::text[] from pushes where name = 'delete'),
  '{"id": "a3100000-0000-0000-0000-000000000008", "day": "2026-12-03", "score": null, "measured_count": null,
    "config_version": null, "pillar_fractions": {}, "deleted": true, "device_id": "phone-a"}'::jsonb,
  'a deleted snapshot keeps its day only (architecture 5.3.5)');

reset role;
alter table public.score_snapshots disable trigger user;
update public.score_snapshots set updated_at = now() - interval '1 hour';
alter table public.score_snapshots enable trigger user;
set local role authenticated;
select is(
  (select jsonb_agg(r - 'updated_at' order by r ->> 'day')
   from jsonb_array_elements(public.sync_pull('score_snapshots', null, 100) -> 'records') r
   where r ->> 'day' in ('2026-12-02', '2026-12-03')),
  '[{"id": "a3100000-0000-0000-0000-000000000002", "day": "2026-12-02", "score": 71, "measured_count": 8,
     "config_version": "v1", "pillar_fractions": {"activity": 0.9}, "deleted": false, "device_id": "phone-b"},
    {"id": "a3100000-0000-0000-0000-000000000008", "day": "2026-12-03", "score": null, "measured_count": null,
     "config_version": null, "pillar_fractions": {}, "deleted": true, "device_id": "phone-a"}]'::jsonb,
  'pull returns the wire format without user_id: the rekeyed day and the tombstone');

select set_config('request.jwt.claims',
  '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
select is_empty($$ select 1 from public.score_snapshots $$, 'another user reads none of A''s snapshots');
select is(jsonb_array_length(public.sync_pull('score_snapshots', null, 100) -> 'records'), 0,
  'another user pulls none of A''s snapshots');
reset role;

-- Export holds live rows only ----------------------------------------------------------------------------------------

select is(
  (select jsonb_agg(r ->> 'day' order by r ->> 'day')
   from jsonb_array_elements(public.export_user_data('11111111-1111-1111-1111-111111111111') -> 'tables' -> 'score_snapshots') r),
  '["2026-12-01", "2026-12-02"]'::jsonb,
  'the export holds the live snapshots, not the tombstone');

-- focus.progress_days is gone (plan section 6) -----------------------------------------------------------------------

select hasnt_column('public', 'focus', 'progress_days', 'focus.progress_days is dropped');
select is(private.tombstone_content_columns('focus') ? 'progress_days', false,
  'the focus tombstone list no longer names progress_days');

-- An older phone still sends progress_days: accepted, key ignored. Then the buddy view still counts focus days.
select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
set local role authenticated;
insert into pushes values ('old_phone', public.sync_push('focus', format($$[{"op": "insert", "record": {
  "id": "f3100000-0000-0000-0000-000000000001", "week_start": "%s", "pillar": "sleep", "action": "sleep.sameBedtime",
  "progress_days": 3, "dismissed_pillars": [], "counts_from": null, "deleted": false, "device_id": "phone-old"}}]$$,
  current_date - 2)::jsonb));
select is(
  (select jsonb_build_object('rejected', result -> 'rejected', 'has_progress_days', (result -> 'accepted' -> 0) ? 'progress_days')
   from pushes where name = 'old_phone'),
  '{"rejected": [], "has_progress_days": false}'::jsonb,
  'a focus push from an older phone with progress_days is accepted and the key is ignored');
reset role;
insert into public.focus_days (user_id, week_start, day, action, source, marked_on) values
  ('11111111-1111-1111-1111-111111111111', current_date - 2, current_date - 1, 'sleep.sameBedtime', 'tap', current_date - 1),
  ('11111111-1111-1111-1111-111111111111', current_date - 2, current_date, 'sleep.sameBedtime', 'tap', current_date);
insert into public.consents (user_id, purpose, item, buddy_link_id, consent_version, granted, decided_at) values
  ('11111111-1111-1111-1111-111111111111', 'buddy_sharing', 'focus', 'd0000000-0000-4000-8000-0000000000ab', '1.0-en', true, now() - interval '1 hour');
insert into public.buddies (id, user_id, buddy_user_id, share_focus) values
  ('d0000000-0000-4000-8000-0000000000ab', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', true),
  ('d0000000-0000-4000-8000-0000000000ba', '22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', false);
select set_config('request.jwt.claims',
  '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
set local role authenticated;
select is(
  (select focus_progress_days::int from public.shared_status),
  2, 'the buddy view still counts focus days (from focus_days, not the dropped column)');
reset role;

-- Delete my health information ---------------------------------------------------------------------------------------

select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
set local role authenticated;
select is(public.erase_my_health_data(gen_random_uuid()), 1, 'A deletes the health information');
reset role;
select is_empty($$ select 1 from public.score_snapshots where user_id = '11111111-1111-1111-1111-111111111111' $$,
  'Delete my health information removes every snapshot, tombstones included');

select * from finish();
rollback;
