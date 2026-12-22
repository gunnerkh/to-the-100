-- Health-consent versions, floors per market and the market setting (Dr. Fatima's ruling of 1 Dec 2026, C1-C7;
-- architecture 13.4 server checklist). A = 1111... (market eu), B = 2222... (A's buddy), C = 3333... (no market
-- setting). Setup runs as postgres; user calls run as the authenticated role with the JWT claims set.
-- Floors are set here (all markets to 1 first), so the result does not depend on the local seed.sql.
begin;
create extension if not exists pgtap with schema extensions;
select plan(59);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@example.test'),
  ('22222222-2222-2222-2222-222222222222', 'b@example.test'),
  ('33333333-3333-3333-3333-333333333333', 'c@example.test');

create temporary table pushes (name text primary key, result jsonb) on commit drop;
grant select, insert on pushes to authenticated;

-- Every market at 1, through the audited path (seed.sql may have lowered them to 0).
select private.set_consent_floor('health_processing', m, 1, '1.0-' || m, 'pgTAP 13: start every market at 1',
  'test 13', 'test 13')
from unnest(public.consent_markets()) as m
where exists (select 1 from private.consent_floors f
              where f.purpose = 'health_processing' and f.market = m and f.required_major <> 1);

-- Markets and parsing (C1, C2) -------------------------------------------------------------------------------------

select is(public.consent_markets(), array['eu', 'uk', 'us', 'jp', 'az', 'ww'],
  'markets: eu, uk, us, jp, az and ww (Dr. Fatima, 1 Dec 2026)');
select results_eq(
  $$ select public.consent_major(v), public.consent_market(v)
     from unnest(array['1.0-eu', '12.3-jp', '0.1-ww', '2026-11-29-eu', '2026-11-29-default', '1.0-uk', '1.0-us'])
       with ordinality as t (v, n)
     order by n $$,
  $$ values (1, 'eu'), (12, 'jp'), (0, 'ww'), (0, 'eu'), (0, 'ww'), (1, 'uk'), (1, 'us') $$,
  'C1: versions parse to major and market; dated rows are major 0 and "default" is ww');
select is_empty(
  $$ select v from unnest(array['1.0-EU', '1.0', '1.0-xx', 'x', '', null, '1.0-en', 'v1']) as v
     where public.consent_major(v) is not null or public.consent_market(v) is not null $$,
  'C2: anything else (wrong case, no market, unknown market, empty, null) parses to nothing');

-- Schema -------------------------------------------------------------------------------------------------------------

-- Dr. Fatima, 1 Dec 2026: user_settings syncs without the health consent, so it may carry only the market and the
-- sync columns. Adding any other column (a hide-weight flag, say) must fail this test.
select results_eq(
  $$ select column_name::text collate "default" from information_schema.columns
     where table_schema = 'public' and table_name = 'user_settings' order by 1 $$,
  $$ values ('consent_market'), ('deleted'), ('device_id'), ('id'), ('updated_at'), ('user_id') $$,
  'user_settings holds the market and the sync columns only (column allow-list)');
select is(public.sync_table_mode('user_settings'), 'edit', 'user_settings syncs in edit mode');
select is(public.sync_natural_key('user_settings'), '{}'::text[], 'one live user_settings row per user');
select results_eq(
  $$ select t from unnest(array['consents', 'user_settings', 'events', 'checkins', 'profile', 'buddies']) as t
     where not public.sync_table_needs_health_consent(t) order by t $$,
  $$ values ('consents'), ('events'), ('user_settings') $$,
  'only consents, user_settings and events sync without a health grant that counts');
select ok(
  not has_function_privilege('authenticated', 'private.set_consent_floor(text, text, integer, text, text, text, text)', 'execute')
  and has_function_privilege('service_role', 'private.set_consent_floor(text, text, integer, text, text, text, text)', 'execute'),
  'C6: set_consent_floor is for the service role only');
select throws_ok(
  $$ insert into public.user_settings (user_id, consent_market) values ('33333333-3333-3333-3333-333333333333', 'xx') $$,
  '23514', null, 'a market not in the list is refused');

-- C4: language ----------------------------------------------------------------------------------------------------------

select throws_ok(
  $$ insert into public.consents (user_id, purpose, consent_version, granted, decided_at)
     values ('33333333-3333-3333-3333-333333333333', 'health_processing', '1.0-eu', true, '2026-12-01T09:00:00Z') $$,
  '23514', null, 'C4: a health grant of major 1 without language is refused');
select throws_ok(
  $$ insert into public.consents (user_id, purpose, consent_version, granted, decided_at)
     values ('33333333-3333-3333-3333-333333333333', 'health_processing', '1.0-eu', false, '2026-12-01T09:00:00Z') $$,
  '23514', null, 'C4: a health decline of major 1 without language is refused too');
select lives_ok(
  $$ insert into public.consents (user_id, purpose, consent_version, granted, decided_at)
     values ('33333333-3333-3333-3333-333333333333', 'ai_logging', '1.0-en', false, '2026-12-01T09:00:00Z') $$,
  'C4: an AI row needs no language (its suffix is the language)');
select lives_ok(
  $$ insert into public.consents (user_id, purpose, consent_version, granted, decided_at)
     values ('33333333-3333-3333-3333-333333333333', 'health_processing', '2026-11-29-eu', false, '2026-12-01T09:00:00Z') $$,
  'C4: a dated (major 0) health row needs no language');
select throws_ok(
  $$ insert into public.consents (user_id, purpose, consent_version, language, granted, decided_at)
     values ('33333333-3333-3333-3333-333333333333', 'ai_logging', '1.0-en', 'de', false, '2026-12-01T09:00:00Z') $$,
  '23514', null, 'C4: language is en, az or ja');

-- C2, C3: health_consent_ok, case by case (A's market setting is eu) ------------------------------------------------

insert into public.user_settings (id, user_id, consent_market) values
  ('5e000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'eu');

select is(private.health_consent_ok_for('11111111-1111-1111-1111-111111111111'), false, 'no decision: false');

insert into public.consents (user_id, purpose, consent_version, language, granted, decided_at) values
  ('11111111-1111-1111-1111-111111111111', 'health_processing', '1.0-eu', 'en', false, '2026-12-01T10:00:00Z');
select is(private.health_consent_ok_for('11111111-1111-1111-1111-111111111111'), false, 'a decline: false');

insert into public.consents (user_id, purpose, consent_version, granted, decided_at) values
  ('11111111-1111-1111-1111-111111111111', 'health_processing', '2026-11-29-eu', true, '2026-12-01T10:01:00Z');
select is(private.health_consent_ok_for('11111111-1111-1111-1111-111111111111'), false,
  'C1: a dated grant is major 0, below a floor of 1');

insert into public.consents (user_id, purpose, consent_version, granted, decided_at) values
  ('11111111-1111-1111-1111-111111111111', 'health_processing', '0.1-eu', true, '2026-12-01T10:02:00Z');
select is(private.health_consent_ok_for('11111111-1111-1111-1111-111111111111'), false,
  'C1: a 0.1-eu test grant is below a floor of 1');

insert into public.consents (user_id, purpose, consent_version, granted, decided_at) values
  ('11111111-1111-1111-1111-111111111111', 'health_processing', '1.0-xx', true, '2026-12-01T10:03:00Z');
select is(private.health_consent_ok_for('11111111-1111-1111-1111-111111111111'), false,
  'C2: an unknown market fails closed');

insert into public.consents (user_id, purpose, consent_version, language, granted, decided_at) values
  ('11111111-1111-1111-1111-111111111111', 'health_processing', '1.0-jp', 'ja', true, '2026-12-01T10:04:00Z');
select is(private.health_consent_ok_for('11111111-1111-1111-1111-111111111111'), false,
  'C3: a grant for another market than the setting does not count');

insert into public.consents (user_id, purpose, consent_version, language, granted, decided_at) values
  ('11111111-1111-1111-1111-111111111111', 'health_processing', '1.0-eu', 'en', true, '2026-12-01T10:05:00Z'),
  ('33333333-3333-3333-3333-333333333333', 'health_processing', '1.0-eu', 'en', true, '2026-12-01T10:05:00Z');
select is(private.health_consent_ok_for('11111111-1111-1111-1111-111111111111'), true,
  '1.0-eu with floor eu = 1 and setting eu: true');
select is(private.health_consent_ok_for('33333333-3333-3333-3333-333333333333'), false,
  'C3: the same grant with no user_settings row: false');

-- A's buddy link: score shared and consented, for the H15 check below.
insert into public.consents (user_id, purpose, item, buddy_link_id, consent_version, granted, decided_at) values
  ('11111111-1111-1111-1111-111111111111', 'buddy_sharing', 'score', 'd0000000-0000-4000-8000-0000000000ab', '1.0-en', true, '2026-12-01T10:05:00Z');
insert into public.buddies (id, user_id, buddy_user_id, share_score) values
  ('d0000000-0000-4000-8000-0000000000ab', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', true),
  ('d0000000-0000-4000-8000-0000000000ba', '22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', false);
insert into public.score_snapshots (user_id, day, score, measured_count, config_version)
  values ('11111111-1111-1111-1111-111111111111', current_date, 72, 8, 'v1');

-- As A, at the floor: health OK, sync works, an AI grant is accepted.
select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
set local role authenticated;

select is(public.health_consent_ok(), true, 'the caller''s own answer: true at the floor');
select is((select count(*)::int from public.health_consent_floors()), 6, 'C5: the phone can read every market''s floor');
insert into pushes values ('a_checkin', public.sync_push('checkins', $$[{"op": "insert", "record": {
  "id": "c1300000-0000-0000-0000-000000000001", "day": "2026-11-30", "mood": 3, "deleted": false}}]$$));
select is(jsonb_array_length((select result -> 'accepted' from pushes where name = 'a_checkin')), 1,
  'at the floor a check-in syncs');
insert into pushes values ('a_ai_grant', public.sync_push('consents', $$[{"op": "insert", "record": {
  "id": "c1300000-0000-0000-0000-0000000000b1", "purpose": "ai_logging", "item": null,
  "consent_version": "1.0-en", "granted": true, "decided_at": "2026-12-01T10:06:00Z"}}]$$));
select is(jsonb_array_length((select result -> 'accepted' from pushes where name = 'a_ai_grant')), 1,
  'decision 44: an AI grant is accepted while the health grant counts');
reset role;

select set_config('request.jwt.claims',
  '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.shared_status where link_id = 'd0000000-0000-4000-8000-0000000000ba'), 1,
  'H15: the buddy sees the owner while the owner''s health grant counts');
reset role;

-- C6: the eu floor goes to 2 (a forcing text 2.0-eu), through the audited path.
select lives_ok(
  $$ select private.set_consent_floor('health_processing', 'eu', 2, '2.0-eu',
       'New processor for EU users (pgTAP 13); app 1.4.0 ships 2.0-eu', 'test 13') $$,
  'C6: raising a floor with a matching text version works');
select results_eq(
  $$ select old_required_major, new_required_major, text_version, changed_by, approved_by
     from private.consent_floor_changes where market = 'eu' order by id desc limit 1 $$,
  $$ values (1, 2, '2.0-eu', 'test 13', null::text) $$,
  'C6: the change is in the history with old and new floor, text version and who');

select set_config('request.jwt.claims',
  '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.shared_status), 0,
  'H15: below the floor the owner shares nothing');
reset role;

-- As A, below the floor.
select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
set local role authenticated;

select is(public.health_consent_ok(), false, 'C2: 1.0-eu is below a floor of 2');
select throws_ok(
  $$ select public.sync_push('checkins', '[{"op": "update", "record": {"id": "c1300000-0000-0000-0000-000000000001", "mood": 4}}]') $$,
  'PT403', 'consent_required', 'C2: sync_push of a health table answers consent_required');
select throws_ok(
  $$ select public.sync_pull('checkins', null, 10) $$,
  'PT403', 'consent_required', 'C2: sync_pull of a health table answers consent_required');
select lives_ok($$ select public.sync_pull('consents', null, 10) $$, 'consents still pull');
select lives_ok($$ select public.sync_pull('user_settings', null, 10) $$, 'user_settings still pull');
insert into pushes values ('a_settings', public.sync_push('user_settings', $$[{"op": "update", "record": {
  "id": "5e000000-0000-0000-0000-000000000001", "consent_market": "eu", "device_id": "phone-a"}}]$$));
select is(jsonb_array_length((select result -> 'accepted' from pushes where name = 'a_settings')), 1,
  'user_settings still pushes below the floor');
insert into pushes values ('a_ai_grant_below', public.sync_push('consents', $$[{"op": "insert", "record": {
  "id": "c1300000-0000-0000-0000-0000000000b2", "purpose": "ai_logging", "item": null,
  "consent_version": "1.0-en", "granted": true, "decided_at": "2026-12-01T10:07:00Z"}}]$$));
select is((select result -> 'rejected' -> 0 ->> 'reason' from pushes where name = 'a_ai_grant_below'), 'forbidden',
  'decision 44 with C2: a new AI grant is refused while the health grant is below the floor');

-- C7: agreeing again to the new major keeps the AI grant (no new AI row needed).
insert into pushes values ('a_regrant', public.sync_push('consents', $$[{"op": "insert", "record": {
  "id": "c1300000-0000-0000-0000-0000000000a1", "purpose": "health_processing", "item": null,
  "consent_version": "2.0-eu", "language": "en", "granted": true, "decided_at": "2026-12-01T10:08:00Z",
  "deleted": false, "device_id": "phone-a"}}]$$));
select is(jsonb_array_length((select result -> 'accepted' from pushes where name = 'a_regrant')), 1,
  'C7: the 2.0-eu grant is accepted below the floor (consents always sync)');
select is(public.health_consent_ok(), true, 'C7: the 2.0-eu grant counts');
select ok(public.has_consent('ai_logging'), 'C7: the earlier AI grant still stands');
select is((select count(*)::int from public.consents where purpose = 'ai_logging'), 1, 'C7: no new AI row was needed');

-- C7: declining runs the cascade: health and AI granted = false, both accepted.
insert into pushes values ('a_decline', public.sync_push('consents', $$[
  {"op": "insert", "record": {"id": "c1300000-0000-0000-0000-0000000000a2", "purpose": "health_processing",
    "item": null, "consent_version": "2.0-eu", "language": "en", "granted": false,
    "decided_at": "2026-12-01T10:09:00Z", "deleted": false, "device_id": "phone-a"}},
  {"op": "insert", "record": {"id": "c1300000-0000-0000-0000-0000000000a3", "purpose": "ai_logging",
    "item": null, "consent_version": "1.0-en", "granted": false,
    "decided_at": "2026-12-01T10:09:00Z", "deleted": false, "device_id": "phone-a"}}
]$$));
select is(jsonb_array_length((select result -> 'accepted' from pushes where name = 'a_decline')), 2,
  'C7: a decline and the cascaded AI withdrawal are both accepted');
select ok(not public.health_consent_ok() and not public.has_consent('ai_logging'),
  'C7: after the decline neither consent counts');
reset role;

-- C6: floors and history can't be changed any other way --------------------------------------------------------

set local role service_role;
select throws_ok(
  $$ insert into private.consent_floors (purpose, market, required_major) values ('health_processing', 'eu', 0) $$,
  '42501', null, 'C6: the service role cannot insert a floor directly');
select throws_ok($$ update private.consent_floors set required_major = 0 $$,
  '42501', null, 'C6: the service role cannot update a floor directly');
select throws_ok($$ delete from private.consent_floors $$,
  '42501', null, 'C6: the service role cannot delete a floor');
select lives_ok(
  $$ select private.set_consent_floor('health_processing', 'eu', 1, '1.0-eu',
       'pgTAP 13: fixing a test mistake', 'test 13', 'Dr. Fatima (test)') $$,
  'C6: the service role lowers a floor through set_consent_floor with an approver');
reset role;

select throws_ok($$ update private.consent_floors set required_major = 0 $$,
  '42501', null, 'C6: not even the owner updates a floor directly (trigger)');
select throws_ok($$ delete from private.consent_floors where market = 'az' $$,
  '42501', null, 'C6: not even the owner deletes a floor (trigger)');
select throws_ok($$ update private.consent_floor_changes set reason = 'rewritten history' $$,
  '42501', null, 'C6: the history cannot be updated');
select throws_ok($$ delete from private.consent_floor_changes $$,
  '42501', null, 'C6: the history cannot be deleted');
select throws_ok(
  $$ select private.set_consent_floor('health_processing', 'jp', 0, '0.1-jp', 'pgTAP 13: lowering', 'test 13') $$,
  '22023', null, 'C6: lowering without an approver is refused');
select throws_ok(
  $$ select private.set_consent_floor('health_processing', 'jp', 3, '2.0-jp', 'pgTAP 13: raising', 'test 13') $$,
  '22023', null, 'C6: raising with a text version of another major is refused');
select throws_ok(
  $$ select private.set_consent_floor('health_processing', 'jp', 2, '2.0-eu', 'pgTAP 13: raising', 'test 13') $$,
  '22023', null, 'C6: raising with a text version of another market is refused');

-- Export and deletion -------------------------------------------------------------------------------------------------

set local role service_role;
create temporary table export_a on commit drop as
  select public.export_user_data('11111111-1111-1111-1111-111111111111') as doc;
select is((select jsonb_array_length(doc -> 'tables' -> 'user_settings') from export_a), 1,
  'export includes the user_settings row');
select ok(
  (select bool_and(r ? 'language') from export_a, jsonb_array_elements(doc -> 'tables' -> 'consents') as r),
  'export includes consents.language');
select ok(
  (select sum(rows_deleted) > 0 from public.delete_user_data('11111111-1111-1111-1111-111111111111')
   where table_name = 'user_settings'),
  'deletion removes the user_settings row');
reset role;
select is((select count(*)::int from public.user_settings where user_id = '11111111-1111-1111-1111-111111111111'), 0,
  'nothing of A is left in user_settings');
select is((select count(*)::int from private.consent_floors), 7,
  'deletion leaves the floors alone (6 health markets and buddy sharing)');

select * from finish();
rollback;
