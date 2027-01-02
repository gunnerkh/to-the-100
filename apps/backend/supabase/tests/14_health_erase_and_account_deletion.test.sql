-- F15: "Delete my health information" (erase_my_health_data, health epoch, decision 53 import floor) and account
-- deletion (account_deletions log). A = 1111... erases; B = 2222... is A's buddy and keeps everything; C = 3333...
-- deletes the account; D = 4444... has a phone that still sends while the account is deleted (RF-270). Setup runs as postgres; user calls run as the authenticated role with the JWT claims set.
begin;
create extension if not exists pgtap with schema extensions;
select plan(47);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@example.test'),
  ('22222222-2222-2222-2222-222222222222', 'b@example.test'),
  ('33333333-3333-3333-3333-333333333333', 'c@example.test');

create temporary table results (name text primary key, value jsonb) on commit drop;
grant select, insert on results to authenticated, service_role;

-- Every market at 1 (seed.sql may have lowered them), then a health grant that counts for A and B.
select private.set_consent_floor('health_processing', m, 1, '1.0-' || m, 'pgTAP 14: start every market at 1',
  'test 14', 'test 14')
from unnest(public.consent_markets()) as m
where exists (select 1 from private.consent_floors f
              where f.purpose = 'health_processing' and f.market = m and f.required_major <> 1);
insert into public.user_settings (user_id, consent_market) values
  ('11111111-1111-1111-1111-111111111111', 'eu'),
  ('22222222-2222-2222-2222-222222222222', 'eu');
insert into public.consents (user_id, purpose, item, consent_version, language, granted, decided_at) values
  ('11111111-1111-1111-1111-111111111111', 'health_processing', null, '1.0-eu', 'en', true, now() - interval '1 day'),
  ('22222222-2222-2222-2222-222222222222', 'health_processing', null, '1.0-eu', 'en', true, now() - interval '1 day');
insert into public.consents (user_id, purpose, item, buddy_link_id, consent_version, language, granted, decided_at) values
  ('11111111-1111-1111-1111-111111111111', 'buddy_sharing', 'score', 'd0000000-0000-4000-8000-0000000000ab', '1.0-en', 'en', true, now() - interval '1 day');

insert into public.profile (user_id, birth_year, sex, height_cm, wheelchair) values
  ('11111111-1111-1111-1111-111111111111', 1960, 'female', 165, true),
  ('22222222-2222-2222-2222-222222222222', 1970, 'male', 180, true);
insert into public.checkins (user_id, day, mood) values
  ('11111111-1111-1111-1111-111111111111', '2026-11-27', 4),
  ('11111111-1111-1111-1111-111111111111', '2026-11-28', 3),
  ('22222222-2222-2222-2222-222222222222', '2026-11-28', 5);
insert into public.health_daily (user_id, day, steps) values
  ('11111111-1111-1111-1111-111111111111', current_date, 6000),
  ('22222222-2222-2222-2222-222222222222', current_date, 7000);
insert into public.tobacco (user_id, status) values
  ('11111111-1111-1111-1111-111111111111', 'former'),
  ('22222222-2222-2222-2222-222222222222', 'never');
insert into public.focus (user_id, week_start, pillar, action) values
  ('11111111-1111-1111-1111-111111111111', current_date - 1, 'activity', 'walk'),
  ('22222222-2222-2222-2222-222222222222', current_date - 1, 'sleep', 'bed'),
  ('33333333-3333-3333-3333-333333333333', current_date - 1, 'mood', 'call');
insert into public.score_snapshots (user_id, day, score, measured_count, config_version) values
  ('11111111-1111-1111-1111-111111111111', current_date, 72, 8, 'v1'),
  ('22222222-2222-2222-2222-222222222222', current_date, 65, 8, 'v1');
insert into public.buddies (id, user_id, buddy_user_id, share_score) values
  ('d0000000-0000-4000-8000-0000000000ab', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', true),
  ('d0000000-0000-4000-8000-0000000000ba', '22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', false);

-- Schema ----------------------------------------------------------------------------------------------------------------

-- Every registry row has a deliberate value: a new table fails here until someone decides whether it is health data.
-- set_eq, not results_eq: 'health_number_settings' and 'health_numbers' sort differently under C and en_US collations.
select set_eq(
  $$ select table_schema::text, table_name::text, user_column::text, erase_with_health
     from private.user_data_tables order by 1, 2, 3 $$,
  $$ values
       ('private'::text, 'account_deletion_requests'::text, 'user_id'::text, false),
       ('private', 'ai_log_attempts', 'user_id', false),
       ('private', 'entitlements', 'user_id', false),
       ('private', 'health_epochs', 'user_id', false),
       ('private', 'health_erase_requests', 'user_id', false),
       ('private', 'restored_row_stamps', 'user_id', false),
       ('public', 'activities', 'user_id', true),
       ('public', 'buddies', 'buddy_user_id', false),
       ('public', 'buddies', 'user_id', false),
       ('public', 'checkins', 'user_id', true),
       ('public', 'consents', 'user_id', false),
       ('public', 'events', 'user_id', false),
       ('public', 'extras', 'user_id', true),
       ('public', 'focus', 'user_id', true),
       ('public', 'focus_days', 'user_id', true),
       ('public', 'food_days', 'user_id', true),
       ('public', 'health_daily', 'user_id', true),
       ('public', 'health_number_settings', 'user_id', true),
       ('public', 'health_numbers', 'user_id', true),
       ('public', 'people_time', 'user_id', true),
       ('public', 'periodic_answers', 'user_id', true),
       ('public', 'profile', 'user_id', false),
       ('public', 'review_days', 'user_id', false),
       ('public', 'score_snapshots', 'user_id', true),
       ('public', 'setup_answers', 'user_id', true),
       ('public', 'tobacco', 'user_id', true),
       ('public', 'user_settings', 'user_id', false),
       ('public', 'weekly_answers', 'user_id', true) $$,
  'registry guard: every table has a decided erase_with_health value (F15 5.1)');
select results_eq(
  $$ select column_name::text collate "default" from information_schema.columns
     where table_schema = 'private' and table_name = 'health_epochs' order by 1 $$,
  $$ values ('epoch'), ('erased_at'), ('user_id') $$,
  'health_epochs holds only user_id, epoch and erased_at (no content)');
select ok(
  has_function_privilege('authenticated', 'public.erase_my_health_data(uuid, integer, bigint)', 'execute')
  and has_function_privilege('authenticated', 'public.health_erase_status()', 'execute')
  and has_function_privilege('authenticated', 'public.health_import_since()', 'execute')
  and not has_function_privilege('anon', 'public.erase_my_health_data(uuid, integer, bigint)', 'execute')
  and not has_function_privilege('anon', 'public.health_import_since()', 'execute'),
  'signed-in users (not anonymous ones) can erase and read their erase status');
select ok(
  not has_function_privilege('authenticated', 'public.account_deletion_start(uuid, boolean, bytea)', 'execute')
  and not has_function_privilege('authenticated', 'public.account_deletion_step(uuid, text, text)', 'execute')
  and not has_function_privilege('authenticated', 'public.account_deletions_due(integer)', 'execute')
  and has_function_privilege('service_role', 'public.account_deletion_start(uuid, boolean, bytea)', 'execute')
  and has_function_privilege('service_role', 'public.account_deletion_step(uuid, text, text)', 'execute')
  and has_function_privilege('service_role', 'public.account_deletions_due(integer)', 'execute'),
  'account deletion functions are for the service role only');
select ok(
  not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
              where n.nspname = 'public' and p.proname in ('sync_push', 'sync_pull') and p.pronargs < 3),
  'the old sync_push and sync_pull signatures are gone (one overload each for PostgREST)');

-- Before any erase --------------------------------------------------------------------------------------------------------

select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
set local role authenticated;

select results_eq($$ select epoch, erased_at from public.health_erase_status() $$,
  $$ values (0, null::timestamptz) $$, 'before any erase: epoch 0, no erase time');
select is(public.health_import_since(), null::timestamptz, 'before any erase: no import floor');
select is(jsonb_array_length(public.sync_pull('checkins', null, 500) -> 'records') >= 0, true,
  'a pull without an epoch works before any erase (old phones keep working)');
select is((select count(*)::int from public.buddy_shared_status()), 0, 'B shares nothing with A');

-- B sees A's score before the erase.
select set_config('request.jwt.claims',
  '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
select is((select score from public.buddy_shared_status()), 72::smallint,
  'before the erase, B sees A''s shared score');

-- A erases ----------------------------------------------------------------------------------------------------------------

select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
select is(public.erase_my_health_data(gen_random_uuid()), 1, 'the first erase returns epoch 1');

select is((select count(*)::int from public.buddy_shared_status()), 0, 'still nothing for A as a buddy');
reset role;

select is_empty(
  $$ select 1 from public.checkins where user_id = '11111111-1111-1111-1111-111111111111'
     union all select 1 from public.health_daily where user_id = '11111111-1111-1111-1111-111111111111'
     union all select 1 from public.tobacco where user_id = '11111111-1111-1111-1111-111111111111'
     union all select 1 from public.focus where user_id = '11111111-1111-1111-1111-111111111111'
     union all select 1 from public.score_snapshots where user_id = '11111111-1111-1111-1111-111111111111' $$,
  'A''s health rows are hard-deleted (no tombstones)');
select results_eq(
  $$ select birth_year, sex, height_cm::int, wheelchair from public.profile
     where user_id = '11111111-1111-1111-1111-111111111111' $$,
  $$ values (1960::smallint, 'female'::text, 165, null::boolean) $$,
  'profile: wheelchair back to unanswered (null, never false), the other fields kept');
select is((select count(*)::int from public.consents where user_id = '11111111-1111-1111-1111-111111111111'), 2,
  'A''s consent rows are kept (proof of consent and withdrawal)');
select is((select count(*)::int from public.user_settings where user_id = '11111111-1111-1111-1111-111111111111'), 1,
  'A''s market setting is kept');
select is((select count(*)::int from public.buddies where user_id = '11111111-1111-1111-1111-111111111111'), 1,
  'A''s buddy link is kept');
select results_eq(
  $$ select (select count(*) from public.checkins where user_id = '22222222-2222-2222-2222-222222222222'),
            (select count(*) from public.health_daily where user_id = '22222222-2222-2222-2222-222222222222'),
            (select count(*) from public.focus where user_id <> '11111111-1111-1111-1111-111111111111'),
            (select count(*) from public.profile where user_id = '22222222-2222-2222-2222-222222222222' and wheelchair) $$,
  $$ values (1::bigint, 1::bigint, 2::bigint, 1::bigint) $$,
  'other users'' rows are untouched');
select results_eq(
  $$ select epoch, erased_at = now() from private.health_epochs where user_id = '11111111-1111-1111-1111-111111111111' $$,
  $$ values (1, true) $$,
  'the epoch row records epoch 1 and the erase time (decision 53 marker, kept on the server)');

-- B no longer sees A's score, in the same transaction.
select set_config('request.jwt.claims',
  '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
set local role authenticated;
select is((select score from public.buddy_shared_status()), null::smallint,
  'after the erase, B sees no score for A');

-- A, after the erase: status and import floor ---------------------------------------------------------------------------

select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
select results_eq($$ select epoch, erased_at = now() from public.health_erase_status() $$,
  $$ values (1, true) $$, 'health_erase_status: epoch 1 and the erase time');
select is(public.health_import_since(), now(), 'health_import_since: the erase time, for a new phone or reinstall');

-- Sync with the epoch ------------------------------------------------------------------------------------------------------

select throws_ok($$ select public.sync_pull('checkins', null, 500) $$,
  'PT409', 'health_erased', 'a pull without an epoch (a phone that has not seen the erase) answers health_erased');
select throws_ok($$ select public.sync_pull('checkins', null, 500, 0) $$,
  'PT409', 'health_erased', 'a pull with an older epoch answers health_erased');
select throws_ok(
  $$ select public.sync_push('checkins', '[{"op": "insert", "record": {"id": "a1000000-0000-0000-0000-000000000001", "day": "2026-11-26", "mood": 2}}]'::jsonb, 0) $$,
  'PT409', 'health_erased', 'a push with an older epoch answers health_erased: an offline phone''s old rows never come back');
select is(jsonb_array_length(public.sync_pull('checkins', null, 500, 1) -> 'records'), 0,
  'a pull with the current epoch works and returns nothing');
insert into results values ('a_push', public.sync_push('checkins',
  '[{"op": "insert", "record": {"id": "a1000000-0000-0000-0000-000000000002", "day": "2026-12-01", "mood": 4}}]'::jsonb, 1));
select is(jsonb_array_length((select value -> 'accepted' from results where name = 'a_push')), 1,
  'a push with the current epoch is accepted (new data from today on)');
select lives_ok($$ select public.sync_pull('consents', null, 500, 0) $$,
  'consents sync with an old epoch: they are not health data');
select lives_ok($$ select public.sync_pull('user_settings', null, 500) $$,
  'user_settings sync with no epoch: not health data');

select is(public.erase_my_health_data(gen_random_uuid()), 2, 'a second erase raises the epoch to 2');
select throws_ok($$ select public.sync_pull('food_days', null, 500, 1) $$,
  'PT409', 'health_erased', 'after the second erase, epoch 1 is behind too');

select throws_ok($$ select public.account_deletion_start('11111111-1111-1111-1111-111111111111') $$,
  '42501', null, 'app users cannot start an account deletion for anyone');
reset role;

-- An erase needs a signed-in user.
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
select throws_ok($$ select public.erase_my_health_data(gen_random_uuid()) $$, '42501', null, 'anonymous callers cannot erase');
reset role;

-- Account deletion (C) ------------------------------------------------------------------------------------------------------

set local role service_role;
insert into results values ('c_start', public.account_deletion_start('33333333-3333-3333-3333-333333333333', true));
select ok((select value ->> 'data_deleted_at' is not null and (value ->> 'attempts')::int = 1
                  and (value ->> 'apple_required')::boolean
           from results where name = 'c_start'),
  'start: data deleted and recorded in one step, Apple revoke marked as required');
select is((select count(*)::int from public.focus where user_id = '33333333-3333-3333-3333-333333333333'), 0,
  'start ran delete_user_data for C');
insert into results values ('c_again', public.account_deletion_start('33333333-3333-3333-3333-333333333333', false));
select ok((select (value ->> 'attempts')::int = 2 and (value ->> 'apple_required')::boolean
                  and value ->> 'data_deleted_at' = (select value ->> 'data_deleted_at' from results where name = 'c_start')
           from results where name = 'c_again'),
  'a repeat counts the attempt and keeps the first deletion time and the Apple flag (idempotent)');
select results_eq(
  $$ select user_id, data_deleted, revenuecat_deleted, auth_deleted from public.account_deletions_due(10) $$,
  $$ values ('33333333-3333-3333-3333-333333333333'::uuid, true, false, false) $$,
  'the retry job sees the unfinished deletion');
select throws_ok($$ select public.account_deletion_step('33333333-3333-3333-3333-333333333333', 'email') $$,
  '22023', null, 'an unknown step is refused');
insert into results values ('c_rc_fail',
  public.account_deletion_step('33333333-3333-3333-3333-333333333333', 'revenuecat', 'revenuecat_http_500'));
select ok((select value ->> 'last_error_code' = 'revenuecat_http_500' and value ->> 'revenuecat_deleted_at' is null
           from results where name = 'c_rc_fail'),
  'a failed step keeps its error code and stays unfinished');
select lives_ok($$ select public.account_deletion_step('33333333-3333-3333-3333-333333333333', 'revenuecat'),
                          public.account_deletion_step('33333333-3333-3333-3333-333333333333', 'apple'),
                          public.account_deletion_step('33333333-3333-3333-3333-333333333333', 'auth'),
                          public.account_deletion_step('33333333-3333-3333-3333-333333333333', 'auth') $$,
  'steps are idempotent: marking auth done twice is fine');
select is_empty($$ select 1 from public.account_deletions_due(10) $$, 'a finished deletion is no longer due');
reset role;
select results_eq(
  $$ select last_error_code, revenuecat_deleted_at is not null, apple_revoked_at is not null, auth_deleted_at is not null
     from private.account_deletions where user_id = '33333333-3333-3333-3333-333333333333' $$,
  $$ values (null::text, true, true, true) $$,
  'the log holds times only, and the error code is cleared once the step succeeds');

-- The purge keeps a fresh row and removes one whose auth user went more than 30 days ago.
update private.account_deletions set auth_deleted_at = now() - interval '31 days'
where user_id = '33333333-3333-3333-3333-333333333333';
select is(private.purge_account_deletions(), 1, 'rows are purged 30 days after the auth user was deleted');

-- A phone that still sends during the deletion (D, RF-270) ------------------------------------------------------------------

insert into auth.users (id, email) values ('44444444-4444-4444-4444-444444444444', 'd@example.test');
insert into public.user_settings (user_id, consent_market) values ('44444444-4444-4444-4444-444444444444', 'eu');
insert into public.consents (user_id, purpose, item, consent_version, language, granted, decided_at) values
  ('44444444-4444-4444-4444-444444444444', 'health_processing', null, '1.0-eu', 'en', true, now() - interval '1 day');

select set_config('request.jwt.claims',
  '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated"}', true);
set local role authenticated;
insert into results values ('d_before', public.sync_push('checkins',
  '[{"op": "insert", "record": {"id": "d4000000-0000-0000-0000-000000000001", "day": "2026-12-01", "mood": 4}}]'::jsonb));
select is(jsonb_array_length((select value -> 'accepted' from results where name = 'd_before')), 1,
  'before the deletion, D''s check-in is stored');
reset role;

set local role service_role;
insert into results values ('d_start', public.account_deletion_start('44444444-4444-4444-4444-444444444444', false));
reset role;

set local role authenticated;
select throws_ok(
  $$ select public.sync_push('checkins', '[{"op": "insert", "record": {"id": "d4000000-0000-0000-0000-000000000002", "day": "2026-12-02", "mood": 3}}]'::jsonb) $$,
  'PT403', 'consent_required', 'after the start, a health push is refused: the consent went with the data');
insert into results values ('d_settings', public.sync_push('user_settings',
  '[{"op": "insert", "record": {"id": "d4000000-0000-0000-0000-000000000003", "consent_market": "eu"}}]'::jsonb));
reset role;
select is((select count(*)::int from public.user_settings
           where user_id = '44444444-4444-4444-4444-444444444444' and id = 'd4000000-0000-0000-0000-000000000003'), 1,
  'a settings row that arrives before the login is deleted is stored');

delete from auth.users where id = '44444444-4444-4444-4444-444444444444';
select is_empty($$ select 1 from public.user_settings where user_id = '44444444-4444-4444-4444-444444444444' $$,
  'deleting the login removes that row');

select * from finish();
rollback;
