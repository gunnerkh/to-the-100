-- F14 (Malik's F15 test plan): two phones on one account and "Delete my health information", the server half.
-- One user D = 4444...; "phone A" and "phone B" are the same session with different device ids and the health epoch
-- each phone sends. A erases; B, which has not seen the erase, is refused with health_erased (PT409, detail = the
-- current epoch) for every health push and pull, so its queued rows from before the erase never come back; consents
-- still sync; after B takes the epoch from health_erase_status it syncs again. Then B is offline while A erases a
-- second time. The phone half (B erases its own copy and drops its queue) is platform-sync twoPhoneHealthErase.test.ts.
begin;
create extension if not exists pgtap with schema extensions;
select plan(24);

insert into auth.users (id, email) values ('44444444-4444-4444-4444-444444444444', 'd@example.test');

create temporary table pushes (name text primary key, result jsonb) on commit drop;
grant select, insert on pushes to authenticated;
create temporary table refusals (name text primary key, code text, detail text) on commit drop;
grant select, insert on refusals to authenticated;

-- Every market at 1 (seed.sql may have lowered them), then a health grant that counts for D.
select private.set_consent_floor('health_processing', m, 1, '1.0-' || m, 'pgTAP 16: start every market at 1',
  'test 16', 'test 16')
from unnest(public.consent_markets()) as m
where exists (select 1 from private.consent_floors f
              where f.purpose = 'health_processing' and f.market = m and f.required_major <> 1);
insert into public.user_settings (user_id, consent_market) values ('44444444-4444-4444-4444-444444444444', 'eu');
insert into public.consents (user_id, purpose, item, consent_version, language, granted, decided_at) values
  ('44444444-4444-4444-4444-444444444444', 'health_processing', null, '1.0-eu', 'en', true, now() - interval '1 day');

-- Runs one sync call and keeps its SQLSTATE and detail (throws_ok can't read the detail).
create function pg_temp.refusal(p_name text, p_call text) returns void
language plpgsql as $$
declare
  v_code text;
  v_detail text;
begin
  execute p_call;
  insert into refusals values (p_name, null, null);
exception when others then
  get stacked diagnostics v_code = returned_sqlstate, v_detail = pg_exception_detail;
  insert into refusals values (p_name, v_code, v_detail);
end;
$$;

select set_config('request.jwt.claims',
  '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated"}', true);
set local role authenticated;

-- Both phones synced before the erase ------------------------------------------------------------------------------------

insert into pushes values ('b_before', public.sync_push('checkins', $$[{"op": "insert", "record": {
  "id": "d0000000-0000-0000-0000-0000000000b1", "day": "2026-11-29", "mood": 3, "device_id": "phone-b"}}]$$::jsonb, 0));
insert into pushes values ('a_before', public.sync_push('checkins', $$[{"op": "insert", "record": {
  "id": "d0000000-0000-0000-0000-0000000000a1", "day": "2026-11-30", "mood": 4, "device_id": "phone-a"}}]$$::jsonb, 0));
select is(
  (select jsonb_array_length(result -> 'accepted') from pushes where name = 'b_before')
    + (select jsonb_array_length(result -> 'accepted') from pushes where name = 'a_before'),
  2, 'before the erase both phones push with epoch 0');

-- Phone A deletes the health information ----------------------------------------------------------------------------------

select is(public.erase_my_health_data(gen_random_uuid()), 1, 'A''s erase returns epoch 1');
reset role;
select is((select count(*)::int from public.checkins where user_id = '44444444-4444-4444-4444-444444444444'), 0,
  'both phones'' check-ins are gone from the server');
select set_config('request.jwt.claims',
  '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated"}', true);
set local role authenticated;

-- Phone B has not seen the erase (epoch 0) ----------------------------------------------------------------------------------

select pg_temp.refusal('b_pull', $$ select public.sync_pull('checkins', null, 500, 0) $$);
select results_eq($$ select code, detail from refusals where name = 'b_pull' $$, $$ values ('PT409', '1') $$,
  'B''s pull with epoch 0: health_erased, and the detail is the epoch to adopt');
select pg_temp.refusal('b_queued_insert', $$ select public.sync_push('checkins', '[{"op": "insert", "record": {
  "id": "d0000000-0000-0000-0000-0000000000b2", "day": "2026-12-01", "mood": 2, "device_id": "phone-b"}}]'::jsonb, 0) $$);
select results_eq($$ select code, detail from refusals where name = 'b_queued_insert' $$, $$ values ('PT409', '1') $$,
  'B''s queued insert from before the erase is refused');
select pg_temp.refusal('b_queued_update', $$ select public.sync_push('checkins', '[{"op": "update", "record": {
  "id": "d0000000-0000-0000-0000-0000000000b1", "mood": 1, "device_id": "phone-b"}}]'::jsonb, 0) $$);
select results_eq($$ select code, detail from refusals where name = 'b_queued_update' $$, $$ values ('PT409', '1') $$,
  'B''s queued edit of an erased check-in is refused');
select pg_temp.refusal('b_no_epoch', $$ select public.sync_push('food_days', '[{"op": "insert", "record": {
  "id": "d0000000-0000-0000-0000-0000000000f1", "day": "2026-11-29", "good_groups": [], "limit_groups": [],
  "source": "tap", "device_id": "phone-b"}}]'::jsonb) $$);
select is((select code from refusals where name = 'b_no_epoch'), 'PT409',
  'an older app that sends no epoch is refused the same way (food days)');

-- Consents are not health data: B's withdrawal made before it heard of the erase still reaches the server.
select lives_ok($$ select public.sync_pull('consents', null, 500, 0) $$, 'B pulls consents with epoch 0');
insert into pushes values ('b_consent', public.sync_push('consents', $$[{"op": "insert", "record": {
  "id": "d0000000-0000-0000-0000-0000000000c1", "purpose": "ai_logging", "item": null,
  "consent_version": "1.0-en", "granted": false, "decided_at": "2026-12-01T08:30:00Z",
  "deleted": false, "device_id": "phone-b"}}]$$::jsonb, 0));
select is((select jsonb_array_length(result -> 'accepted') from pushes where name = 'b_consent'), 1,
  'B''s consent decision with epoch 0 is accepted');

reset role;
select is_empty(
  $$ select id from public.checkins where user_id = '44444444-4444-4444-4444-444444444444'
     union all select id from public.food_days where user_id = '44444444-4444-4444-4444-444444444444' $$,
  'none of B''s refused rows was stored, and the erased ones did not come back');
select set_config('request.jwt.claims',
  '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated"}', true);
set local role authenticated;

-- B adopts the epoch and the import floor, then syncs cleanly ----------------------------------------------------------------

select results_eq($$ select epoch, erased_at = now() from public.health_erase_status() $$, $$ values (1, true) $$,
  'health_erase_status gives B epoch 1 and the erase time (its import floor)');
select is(jsonb_array_length(public.sync_pull('checkins', null, 500, 1) -> 'records'), 0,
  'B''s pull with epoch 1 works and returns nothing');
insert into pushes values ('b_after', public.sync_push('checkins', $$[{"op": "insert", "record": {
  "id": "d0000000-0000-0000-0000-0000000000b3", "day": "2026-12-01", "mood": 5, "device_id": "phone-b"}}]$$::jsonb, 1));
select is((select jsonb_array_length(result -> 'accepted') from pushes where name = 'b_after'), 1,
  'B''s new check-in with epoch 1 is accepted');
select pg_temp.refusal('a_current', $$ select public.sync_pull('checkins', null, 500, 1) $$);
select is((select code from refusals where name = 'a_current'), null, 'A, already at epoch 1, keeps syncing');

-- B offline while A erases again --------------------------------------------------------------------------------------------

select is(public.erase_my_health_data(gen_random_uuid()), 2, 'A erases again while B is offline: epoch 2');
select pg_temp.refusal('b_offline_push', $$ select public.sync_push('checkins', '[{"op": "insert", "record": {
  "id": "d0000000-0000-0000-0000-0000000000b4", "day": "2026-12-02", "mood": 3, "device_id": "phone-b"}}]'::jsonb, 1) $$);
select results_eq($$ select code, detail from refusals where name = 'b_offline_push' $$, $$ values ('PT409', '2') $$,
  'back online at epoch 1, B''s offline check-in is refused and told epoch 2');
select pg_temp.refusal('b_offline_pull', $$ select public.sync_pull('checkins', null, 500, 1) $$);
select results_eq($$ select code, detail from refusals where name = 'b_offline_pull' $$, $$ values ('PT409', '2') $$,
  'and so is its pull');
select pg_temp.refusal('b_epoch_0', $$ select public.sync_pull('weekly_answers', null, 500, 0) $$);
select results_eq($$ select code, detail from refusals where name = 'b_epoch_0' $$, $$ values ('PT409', '2') $$,
  'a phone two erases behind gets the latest epoch in one answer (one follow, not two)');
select results_eq($$ select epoch from public.health_erase_status() $$, $$ values (2) $$,
  'health_erase_status gives epoch 2');
insert into pushes values ('b_epoch_2', public.sync_push('checkins', $$[{"op": "insert", "record": {
  "id": "d0000000-0000-0000-0000-0000000000b5", "day": "2026-12-02", "mood": 4, "device_id": "phone-b"}}]$$::jsonb, 2));
select is((select jsonb_array_length(result -> 'accepted') from pushes where name = 'b_epoch_2'), 1,
  'with epoch 2, B''s new data is accepted');

-- RF-161: a phone with health information off learns of the erase only here.
reset role;
insert into public.consents (user_id, purpose, item, consent_version, language, granted, decided_at) values
  ('44444444-4444-4444-4444-444444444444', 'health_processing', null, '1.0-eu', 'en', false, now());
select set_config('request.jwt.claims',
  '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated"}', true);
set local role authenticated;
select results_eq($$ select public.health_consent_ok(), epoch from public.health_erase_status() $$, $$ values (false, 2) $$,
  'health_erase_status is answered when the latest health answer is "no"');

reset role;
select results_eq(
  $$ select id::text from public.checkins where user_id = '44444444-4444-4444-4444-444444444444' order by id $$,
  $$ values ('d0000000-0000-0000-0000-0000000000b5') $$,
  'the server holds only what B wrote after adopting epoch 2 (b3 went with the second erase, b4 never arrived)');
select is((select count(*)::int from public.consents
           where user_id = '44444444-4444-4444-4444-444444444444' and purpose = 'ai_logging'), 1,
  'B''s consent decision is kept through both erases');
select results_eq(
  $$ select epoch from private.health_epochs where user_id = '44444444-4444-4444-4444-444444444444' $$,
  $$ values (2) $$, 'one epoch row for the account, at 2');

select * from finish();
rollback;
