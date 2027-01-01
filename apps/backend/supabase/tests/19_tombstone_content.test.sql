-- Tombstones keep no content (architecture 5.3.5 step 1; Dr. Fatima, Export privacy check R2): a deleted row keeps
-- id, user_id, its natural key, deleted, updated_at and device_id. The guard classifies every column of every public
-- table, so a new column cannot slip past. A = 1111... pushes; B = 2222... has tombstones from before the migration.
begin;
create extension if not exists pgtap with schema extensions;
select plan(29);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@example.test'),
  ('22222222-2222-2222-2222-222222222222', 'b@example.test');

-- A health-data grant that counts (architecture 13.4), as in 11_weekly_review_sync: sync_push needs it.
insert into public.user_settings (user_id, consent_market) values ('11111111-1111-1111-1111-111111111111', 'eu');
insert into public.consents (user_id, purpose, consent_version, language, granted, decided_at) values
  ('11111111-1111-1111-1111-111111111111', 'health_processing', '1.0-eu', 'en', true, now() - interval '1 day');

create temporary table pushes (name text primary key, result jsonb) on commit drop;
grant select, insert on pushes to authenticated;

-- Guard ----------------------------------------------------------------------------------------------------------------

-- Columns kept on a tombstone that are neither sync nor natural key columns, each with its reason.
create temporary table kept_columns (table_name text, column_name text, reason text) on commit drop;
insert into kept_columns values
  ('health_numbers', 'measured_at', 'the "deleted here" mark: only when a reading from the health app was measured (5.3.7)'),
  ('profile', 'birth_year', 'never tombstoned by the app (5.3.5)'),
  ('profile', 'sex', 'never tombstoned by the app (5.3.5)'),
  ('profile', 'height_cm', 'never tombstoned by the app (5.3.5)'),
  ('profile', 'wheelchair', 'never tombstoned by the app (5.3.5)'),
  ('profile', 'typical_day', 'never tombstoned by the app (5.3.5)'),
  ('profile', 'region', 'never tombstoned by the app (5.3.5)'),
  ('profile', 'language', 'never tombstoned by the app (5.3.5)'),
  ('profile', 'hide_weight', 'never tombstoned by the app (5.3.5)'),
  ('user_settings', 'consent_market', 'never tombstoned by the app; the market only (13.4)'),
  ('consents', 'purpose', 'append-only consent history (compliance 3.3)'),
  ('consents', 'item', 'append-only consent history (compliance 3.3)'),
  ('consents', 'consent_version', 'append-only consent history (compliance 3.3)'),
  ('consents', 'granted', 'append-only consent history (compliance 3.3)'),
  ('consents', 'decided_at', 'append-only consent history (compliance 3.3)'),
  ('consents', 'language', 'append-only consent history (compliance 3.3)'),
  ('consents', 'buddy_link_id', 'append-only consent history (compliance 3.3): each sharing decision was about one separate link'),
  ('consents', 'phone_decided_at', 'append-only consent history (compliance 3.3): the phone''s own time (RF-226)'),
  ('consents', 'made_after', 'append-only consent history (compliance 3.3): how far the phone had downloaded (RF-226)'),
  ('consents', 'order_unknown_with', 'append-only consent history (compliance 3.3): the other decision when the order is not known (RF-226)'),
  ('consents', 'sharing_stopped', 'append-only consent history (compliance 3.3): the sharing an uncertain health "no" switched off; link ids and items, no names (RF-226)'),
  ('events', 'name', 'append-only, write-once product events'),
  ('events', 'occurred_at', 'append-only, write-once product events'),
  ('events', 'app_version', 'append-only, write-once product events'),
  ('buddies', 'buddy_user_id', 'a link, not content: the server finds the opposite row by it; ending is silent'),
  ('buddies', 'status', 'a link, not content: nobody is told that it ended'),
  ('buddies', 'share_score', 'sharing switch of a link, not content'),
  ('buddies', 'share_steps', 'sharing switch of a link, not content'),
  ('buddies', 'share_checkin', 'sharing switch of a link, not content'),
  ('buddies', 'share_focus', 'sharing switch of a link, not content');

create temporary view column_classes as
  select x.table_name, x.column_name,
    (x.column_name in ('id', 'user_id', 'updated_at', 'deleted', 'device_id'))::int
    + (x.column_name = any (coalesce(public.sync_natural_key(x.table_name), '{}'::text[])))::int
    + (coalesce(private.tombstone_content_columns(x.table_name) ? x.column_name, false))::int
    + (exists (select 1 from kept_columns k where k.table_name = x.table_name and k.column_name = x.column_name))::int
      as classes
  from (
    select c.table_name::text collate "default" as table_name, c.column_name::text collate "default" as column_name
    from information_schema.columns c
    join information_schema.tables t on t.table_schema = c.table_schema and t.table_name = c.table_name
    where c.table_schema = 'public' and t.table_type = 'BASE TABLE'
  ) as x;

select is_empty(
  $$ select table_name, column_name from column_classes where classes = 0 $$,
  'guard: every column of every public table is a sync, natural key or content column, or kept with a reason');
select is_empty(
  $$ select table_name, column_name from column_classes where classes > 1 $$,
  'guard: no column is in two classes');
select is_empty(
  $$ select k.table_name, k.column_name from kept_columns k
     where not exists (select 1 from column_classes c where c.table_name = k.table_name and c.column_name = k.column_name) $$,
  'guard: every kept column exists (the list is not stale)');
select is_empty(
  $$ select t.table_name, e.key from information_schema.tables t
     cross join lateral jsonb_each(private.tombstone_content_columns(t.table_name::text)) as e
     where t.table_schema = 'public' and t.table_type = 'BASE TABLE'
       and not exists (select 1 from information_schema.columns c
                       where c.table_schema = 'public' and c.table_name = t.table_name
                         and c.column_name::text collate "default" = e.key) $$,
  'guard: every listed content column exists');
select is_empty(
  $$ select t.table_name, e.key from information_schema.tables t
     cross join lateral jsonb_each(private.tombstone_content_columns(t.table_name::text)) as e
     join information_schema.columns c
       on c.table_schema = 'public' and c.table_name = t.table_name and c.column_name::text collate "default" = e.key
     where t.table_schema = 'public' and t.table_type = 'BASE TABLE'
       and e.value = 'null'::jsonb and c.is_nullable <> 'YES' $$,
  'guard: a column a tombstone holds as null is nullable');
select set_eq(
  $$ select c.relname::text collate "default" from pg_trigger t join pg_class c on c.oid = t.tgrelid
     join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and t.tgname = 'tombstone_clear' and not t.tgisinternal $$,
  $$ values ('activities'), ('checkins'), ('extras'), ('focus'), ('focus_days'), ('food_days'), ('health_daily'), ('health_numbers'),
            ('health_number_settings'), ('periodic_answers'), ('review_days'), ('score_snapshots'), ('setup_answers'), ('tobacco'),
            ('weekly_answers') $$,
  'every public synced table with content has the tombstone_clear trigger (not profile, user_settings, consents, events, buddies)');
select is_empty(
  $$ select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind = 'r'
       and private.tombstone_content_columns(c.relname::text) is not null
       and not exists (select 1 from pg_trigger t where t.tgrelid = c.oid and t.tgname = 'tombstone_clear' and not t.tgisinternal) $$,
  'every table with a content list has the trigger');
select ok(
  'set_updated_at'::text collate "C" < 'tombstone_clear'::text collate "C"
  and 'tombstone_clear'::text collate "C" < 'tombstone_wins'::text collate "C",
  'trigger names fire in order: set_updated_at, tombstone_clear, tombstone_wins');
select set_eq(
  $$ select (con.conrelid::regclass::text || '.' || con.conname::text) collate "default" from pg_constraint con
     join pg_namespace n on n.oid = con.connamespace
     where n.nspname = 'public' and con.contype = 'c' and con.conname::text like '%\_live\_check' $$,
  $$ values ('activities.activities_activity_type_live_check'), ('activities.activities_day_live_check'),
            ('activities.activities_met_live_check'), ('activities.activities_minutes_live_check'),
            ('activities.activities_source_live_check'), ('focus.focus_action_live_check'), ('focus.focus_pillar_live_check'),
            ('focus_days.focus_days_action_live_check'), ('focus_days.focus_days_day_live_check'),
            ('focus_days.focus_days_marked_on_live_check'), ('focus_days.focus_days_source_live_check'),
            ('focus_days.focus_days_week_start_live_check'),
            ('food_days.food_days_source_live_check'),
            ('health_number_settings.health_number_settings_blood_sugar_left_out_live_check'),
            ('health_numbers.health_numbers_in_target_range_live_check'),
            ('health_numbers.health_numbers_measured_on_live_check'),
            ('health_numbers.health_numbers_number_type_live_check'),
            ('health_numbers.health_numbers_saved_at_live_check'), ('health_numbers.health_numbers_source_live_check'),
            ('health_numbers.health_numbers_unit_live_check'), ('health_numbers.health_numbers_value_live_check'),
            ('periodic_answers.periodic_answers_answer_type_live_check'),
            ('periodic_answers.periodic_answers_answered_on_live_check'),
            ('periodic_answers.periodic_answers_value_live_check'),
            ('review_days.review_days_day_live_check'),
            ('score_snapshots.score_snapshots_config_version_live_check'),
            ('score_snapshots.score_snapshots_measured_count_live_check'),
            ('score_snapshots.score_snapshots_score_live_check'),
            ('setup_answers.setup_answers_answer_live_check'), ('tobacco.tobacco_status_live_check') $$,
  'each relaxed column has its live-row check');
select ok(
  not has_function_privilege('authenticated', 'private.clear_stored_tombstones()', 'execute')
  and not has_function_privilege('authenticated', 'private.tombstone_content_columns(text)', 'execute'),
  'app users cannot call the clean-up or the column list');

-- Live rows still need their content -------------------------------------------------------------------------------

select throws_ok(
  $$ insert into public.food_days (user_id, day, source) values ('11111111-1111-1111-1111-111111111111', '2026-12-01', null) $$,
  '23514', null, 'a live food day with a null source is refused');
select throws_ok(
  $$ insert into public.focus (user_id, week_start, pillar, action) values
       ('11111111-1111-1111-1111-111111111111', '2026-12-01', 'sleep', null) $$,
  '23514', null, 'a live focus with a null action is refused');
select throws_ok(
  $$ insert into public.periodic_answers (user_id, answer_type, answered_on, value) values
       ('11111111-1111-1111-1111-111111111111', 'who5', null, 17) $$,
  '23514', null, 'a live periodic answer with a null date is refused');

-- Pushed tombstones are stored empty ---------------------------------------------------------------------------------

select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
set local role authenticated;

-- A tombstone inserted with content (an older phone that still sends it).
insert into pushes values ('food_tombstone', public.sync_push('food_days', $$[{"op": "insert", "record": {
  "id": "d1900000-0000-0000-0000-000000000001", "day": "2026-11-28", "good_groups": ["fruit"],
  "limit_groups": ["sweetsPastries"], "source": "photo", "deleted": true, "device_id": "phone-a"}}]$$));
select is(
  (select (result -> 'accepted' -> 0) - '{updated_at}'::text[] from pushes where name = 'food_tombstone'),
  '{"id": "d1900000-0000-0000-0000-000000000001", "day": "2026-11-28", "good_groups": [], "limit_groups": [],
    "source": null, "several_phones": false, "deleted": true, "device_id": "phone-a"}'::jsonb,
  'an inserted tombstone keeps only id, day, deleted and device_id (groups empty, source null, no mark)');

-- A tombstone the new phone sends: null where the server allows it now.
insert into pushes values ('food_tombstone_null', public.sync_push('food_days', $$[{"op": "insert", "record": {
  "id": "d1900000-0000-0000-0000-000000000002", "day": "2026-11-27", "good_groups": [], "limit_groups": [],
  "source": null, "deleted": true}}]$$));
select is((select result -> 'rejected' from pushes where name = 'food_tombstone_null'), '[]'::jsonb,
  'a tombstone with a null source is accepted');

-- Live, then deleted with an update that still carries the values.
insert into pushes values ('who5', public.sync_push('periodic_answers', $$[{"op": "insert", "record": {
  "id": "d1900000-0000-0000-0000-000000000003", "answer_type": "who5", "answered_on": "2026-11-29", "value": 17,
  "item_answers": [4, 3, 3, 4, 3], "deleted": false}}]$$));
insert into pushes values ('who5_delete', public.sync_push('periodic_answers', $$[{"op": "update", "record": {
  "id": "d1900000-0000-0000-0000-000000000003", "answer_type": "who5", "answered_on": "2026-11-29", "value": 17,
  "item_answers": [4, 3, 3, 4, 3], "deleted": true}}]$$));
select is(
  (select jsonb_build_object('type', r -> 'answer_type', 'on', r -> 'answered_on', 'value', r -> 'value',
                             'items', r -> 'item_answers', 'deleted', r -> 'deleted')
   from (select result -> 'accepted' -> 0 as r from pushes where name = 'who5_delete') x),
  '{"type": null, "on": null, "value": null, "items": null, "deleted": true}'::jsonb,
  'a live WHO-5 answer deleted by an update keeps no type, date, value or items');

insert into pushes values ('focus', public.sync_push('focus', $$[{"op": "insert", "record": {
  "id": "d1900000-0000-0000-0000-000000000004", "week_start": "2026-11-30", "pillar": "sleep", "action": "bedBy23",
  "dismissed_pillars": ["food"], "deleted": false}}]$$));
insert into pushes values ('focus_delete', public.sync_push('focus', $$[{"op": "update", "record": {
  "id": "d1900000-0000-0000-0000-000000000004", "week_start": "2026-11-30", "pillar": null, "action": null,
  "dismissed_pillars": [], "deleted": true}}]$$));
select is(
  (select jsonb_build_object('week', r -> 'week_start', 'pillar', r -> 'pillar', 'action', r -> 'action',
                             'dismissed', r -> 'dismissed_pillars')
   from (select result -> 'accepted' -> 0 as r from pushes where name = 'focus_delete') x),
  '{"week": "2026-11-30", "pillar": null, "action": null, "dismissed": []}'::jsonb,
  'a deleted focus keeps its week; pillar and action are null, dismissed pillars empty');

-- Delete wins still: an update of a tombstone is ignored (and its updated_at kept).
insert into pushes values ('focus_revive', public.sync_push('focus', $$[{"op": "update", "record": {
  "id": "d1900000-0000-0000-0000-000000000004", "week_start": "2026-11-30", "pillar": "food", "action": "veg",
  "dismissed_pillars": [], "deleted": false}}]$$));
select is(
  (select jsonb_build_object('deleted', r -> 'deleted', 'pillar', r -> 'pillar') from (
     select result -> 'accepted' -> 0 as r from pushes where name = 'focus_revive') x),
  '{"deleted": true, "pillar": null}'::jsonb,
  'delete wins: an update of a tombstone returns the empty tombstone');

-- A live record is untouched.
insert into pushes values ('live', public.sync_push('food_days', $$[{"op": "insert", "record": {
  "id": "d1900000-0000-0000-0000-000000000005", "day": "2026-11-29", "good_groups": ["fruit"],
  "limit_groups": [], "source": "tap", "deleted": false}}]$$));
select is(
  (select jsonb_build_object('groups', r -> 'good_groups', 'source', r -> 'source') from (
     select result -> 'accepted' -> 0 as r from pushes where name = 'live') x),
  '{"groups": ["fruit"], "source": "tap"}'::jsonb,
  'a live food day keeps its content');
reset role;

-- Direct writes (the trigger, not sync_push): every other table with content.
insert into public.score_snapshots (user_id, day, score, measured_count, config_version, pillar_fractions, deleted) values
  ('11111111-1111-1111-1111-111111111111', '2026-11-29', 64, 7, '1.0', '{"sleep": 0.5}', true);
select results_eq(
  $$ select score, measured_count, config_version, pillar_fractions from public.score_snapshots
     where user_id = '11111111-1111-1111-1111-111111111111' and day = '2026-11-29' $$,
  $$ values (null::smallint, null::smallint, null::text, '{}'::jsonb) $$,
  'a score snapshot tombstone keeps only its day');
insert into public.tobacco (user_id, status, quit_date, products, smoking_at_home, answered_on, stopped_ago, deleted)
  values ('11111111-1111-1111-1111-111111111111', 'former', '2020-01-01', '{cigarettes}', false, '2026-11-20', '5to15',
          true);
select results_eq(
  $$ select status, quit_date, products, smoking_at_home, answered_on, stopped_ago from public.tobacco
     where user_id = '11111111-1111-1111-1111-111111111111' $$,
  $$ values (null::text, null::date, '{}'::text[], null::boolean, null::date, null::text) $$,
  'a tobacco tombstone keeps nothing (no quit date, answer date or "when did you stop")');
insert into public.health_numbers (id, user_id, number_type, value, value_secondary, unit, measured_on, in_target_range,
                                   source) values
  ('d1900000-0000-0000-0000-000000000006', '11111111-1111-1111-1111-111111111111', 'blood_pressure', 128, 82, 'mmHg',
   '2026-11-29', 'yes', 'manual');
update public.health_numbers set deleted = true where id = 'd1900000-0000-0000-0000-000000000006';
select results_eq(
  $$ select number_type, value, value_secondary, unit, measured_on, source from public.health_numbers
     where id = 'd1900000-0000-0000-0000-000000000006' $$,
  $$ values (null::text, null::numeric, null::numeric, null::text, null::date, null::text) $$,
  'a deleted blood pressure keeps no value, unit, date or source');

-- Export leaves tombstones out ---------------------------------------------------------------------------------------

select is(
  (select jsonb_path_query_array(public.export_user_data('11111111-1111-1111-1111-111111111111') -> 'tables' -> 'food_days',
                                 '$[*].id')),
  '["d1900000-0000-0000-0000-000000000005"]'::jsonb,
  'export_user_data has the live food day only, not the tombstones');

-- One-time clean-up of tombstones stored before the migration ---------------------------------------------------------

-- B's rows as they were before: tombstones with content and an old updated_at (the triggers are off to plant them).
alter table public.checkins disable trigger set_updated_at;
alter table public.checkins disable trigger tombstone_clear;
alter table public.focus disable trigger set_updated_at;
alter table public.focus disable trigger tombstone_clear;
alter table public.food_days disable trigger set_updated_at;
alter table public.food_days disable trigger tombstone_clear;
insert into public.checkins (id, user_id, day, mood, drinks, done_at, deleted, updated_at) values
  ('e1900000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', '2026-11-20', 1, 3, now() - interval '13 days',
   true, '2026-11-21T08:00:00Z'),
  ('e1900000-0000-0000-0000-000000000002', '22222222-2222-2222-2222-222222222222', '2026-11-21', 4, 0, null,
   false, '2026-11-21T09:00:00Z');
insert into public.focus (id, user_id, week_start, pillar, action, dismissed_pillars, deleted, updated_at) values
  ('e1900000-0000-0000-0000-000000000003', '22222222-2222-2222-2222-222222222222', '2026-11-23', 'mood', 'callAFriend',
   '{sleep}', true, '2026-11-25T08:00:00Z');
insert into public.food_days (id, user_id, day, good_groups, limit_groups, source, deleted, updated_at) values
  ('e1900000-0000-0000-0000-000000000004', '22222222-2222-2222-2222-222222222222', '2026-11-20', '{fruit}', '{}', 'voice',
   true, '2026-11-22T08:00:00Z');
alter table public.checkins enable trigger set_updated_at;
alter table public.checkins enable trigger tombstone_clear;
alter table public.focus enable trigger set_updated_at;
alter table public.focus enable trigger tombstone_clear;
alter table public.food_days enable trigger set_updated_at;
alter table public.food_days enable trigger tombstone_clear;

select cmp_ok(private.clear_stored_tombstones(), '>=', 3::bigint, 'the clean-up touches the stored tombstones');
select results_eq(
  $$ select mood, drinks, done_at, updated_at from public.checkins where id = 'e1900000-0000-0000-0000-000000000001' $$,
  $$ values (null::smallint, null::smallint, null::timestamptz, '2026-11-21T08:00:00Z'::timestamptz) $$,
  'clean-up: an old check-in tombstone is emptied and keeps its updated_at (no phone pulls it again)');
select results_eq(
  $$ select week_start, pillar, action, dismissed_pillars, updated_at from public.focus
     where id = 'e1900000-0000-0000-0000-000000000003' $$,
  $$ values ('2026-11-23'::date, null::text, null::text, '{}'::text[], '2026-11-25T08:00:00Z'::timestamptz) $$,
  'clean-up: an old focus tombstone keeps its week and updated_at only');
select results_eq(
  $$ select good_groups, source, updated_at from public.food_days where id = 'e1900000-0000-0000-0000-000000000004' $$,
  $$ values ('{}'::text[], null::text, '2026-11-22T08:00:00Z'::timestamptz) $$,
  'clean-up: an old food day tombstone is emptied and keeps its updated_at');
select results_eq(
  $$ select mood, drinks, updated_at from public.checkins where id = 'e1900000-0000-0000-0000-000000000002' $$,
  $$ values (4::smallint, 0::smallint, '2026-11-21T09:00:00Z'::timestamptz) $$,
  'clean-up: a live row is not touched');
select is_empty(
  $$ select c.relname, t.tgname from pg_trigger t join pg_class c on c.oid = t.tgrelid
     join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and t.tgname in ('set_updated_at', 'tombstone_wins', 'tombstone_clear')
       and not t.tgisinternal and t.tgenabled <> 'O' $$,
  'clean-up: every trigger is on again afterwards');

select * from finish();
rollback;
