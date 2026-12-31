-- RF-21: profile sync, the server half. One user P = 5555...; "phone A" and "phone B" are the same session with
-- different device ids and the health epoch each phone sends. A creates the profile, B's own first profile is adopted
-- into it, both pull it; A erases the health information (wheelchair back to unanswered, other fields kept, pulled by
-- B); B, still on the old epoch, cannot push its old wheelchair answer back but its other edits are kept; with the new
-- epoch it can answer again. Last, with no live profile, a new profile pushed with the old epoch is stored with
-- wheelchair unanswered. The phone half is Sulaman's (apps/mobile sync).
-- Q = 6666...: a profile sent as changed fields only (RF-252; the same for the health number settings: 52).
begin;
create extension if not exists pgtap with schema extensions;
select plan(21);

insert into auth.users (id, email) values ('55555555-5555-5555-5555-555555555555', 'p@example.test');

create temporary table pushes (name text primary key, result jsonb) on commit drop;
grant select, insert on pushes to authenticated;
create temporary table pulls (name text primary key, result jsonb) on commit drop;
grant select, insert on pulls to authenticated;

select private.set_consent_floor('health_processing', m, 1, '1.0-' || m, 'pgTAP 29: start every market at 1',
  'test 29', 'test 29')
from unnest(public.consent_markets()) as m
where exists (select 1 from private.consent_floors f
              where f.purpose = 'health_processing' and f.market = m and f.required_major <> 1);
insert into public.user_settings (user_id, consent_market) values ('55555555-5555-5555-5555-555555555555', 'eu');
insert into public.consents (user_id, purpose, item, consent_version, language, granted, decided_at) values
  ('55555555-5555-5555-5555-555555555555', 'health_processing', null, '1.0-eu', 'en', true, now() - interval '1 day');

select set_config('request.jwt.claims',
  '{"sub":"55555555-5555-5555-5555-555555555555","role":"authenticated"}', true);
set local role authenticated;

-- A creates the profile; B created its own before its first sync -------------------------------------------------------

insert into pushes values ('a_create', public.sync_push('profile', $$[{"op": "insert", "record": {
  "id": "f2100000-0000-0000-0000-0000000000a1", "birth_year": 1968, "sex": "female", "height_cm": 164.5,
  "wheelchair": true, "typical_day": "desk", "language": "az", "hide_weight": false, "device_id": "phone-a"}}]$$, 0));
select is((select result -> 'accepted' -> 0 ->> 'wheelchair' from pushes where name = 'a_create'), 'true',
  'A''s profile is stored with its answers');

insert into pushes values ('b_create', public.sync_push('profile', $$[{"op": "insert", "record": {
  "id": "f2100000-0000-0000-0000-0000000000b1", "birth_year": 1968, "sex": "female", "height_cm": 165,
  "wheelchair": true, "typical_day": "on_feet", "language": "az", "hide_weight": false, "device_id": "phone-b"}}]$$, 0));
select is((select result -> 'rekeyed' -> 0 ->> 'from_id' from pushes where name = 'b_create'),
  'f2100000-0000-0000-0000-0000000000b1', 'B''s own first profile is adopted into the live one (rekeyed)');
select is((select result -> 'rekeyed' -> 0 -> 'record' ->> 'id' from pushes where name = 'b_create'),
  'f2100000-0000-0000-0000-0000000000a1', 'B takes the live profile''s id');

-- Pulls return only rows older than the settle window: date the profile back as if it was pushed an hour ago.
reset role;
alter table public.profile disable trigger set_updated_at;
update public.profile set updated_at = now() - interval '1 hour'
where user_id = '55555555-5555-5555-5555-555555555555';
alter table public.profile enable trigger set_updated_at;
select set_config('request.jwt.claims',
  '{"sub":"55555555-5555-5555-5555-555555555555","role":"authenticated"}', true);
set local role authenticated;
insert into pulls values ('b_first', public.sync_pull('profile', null, 500, 0));
select is(jsonb_array_length((select result -> 'records' from pulls where name = 'b_first')), 1,
  'a pull returns the one live profile');

-- A deletes the health information ------------------------------------------------------------------------------------

select is(public.erase_my_health_data(gen_random_uuid()), 1, 'A''s erase returns epoch 1');
reset role;
select is(
  (select (wheelchair is null and updated_at = now())
   from public.profile where user_id = '55555555-5555-5555-5555-555555555555' and not deleted), true,
  'the erase sets wheelchair to unanswered (null) and stamps updated_at, so other phones pull it');
select is(
  (select typical_day from public.profile where user_id = '55555555-5555-5555-5555-555555555555' and not deleted),
  'on_feet', 'the other profile fields are kept');
select set_config('request.jwt.claims',
  '{"sub":"55555555-5555-5555-5555-555555555555","role":"authenticated"}', true);
set local role authenticated;

-- B has not seen the erase: its old answer cannot come back -----------------------------------------------------------

insert into pushes values ('b_stale', public.sync_push('profile', $$[{"op": "update", "record": {
  "id": "f2100000-0000-0000-0000-0000000000a1", "birth_year": 1968, "sex": "female", "height_cm": 166,
  "wheelchair": true, "typical_day": "on_feet", "language": "az", "hide_weight": true, "device_id": "phone-b"}}]$$, 0));
select is((select result -> 'accepted' -> 0 -> 'wheelchair' from pushes where name = 'b_stale'), 'null'::jsonb,
  'B is told the stored answer (unanswered), not its own');
reset role;
select is(
  (select wheelchair from public.profile where user_id = '55555555-5555-5555-5555-555555555555' and not deleted),
  null::boolean, 'a push with the old epoch cannot set wheelchair again');
select is(
  (select (height_cm, hide_weight)::text from public.profile
   where user_id = '55555555-5555-5555-5555-555555555555' and not deleted),
  '(166.0,t)', 'the other fields of that push are stored');
select set_config('request.jwt.claims',
  '{"sub":"55555555-5555-5555-5555-555555555555","role":"authenticated"}', true);
set local role authenticated;

-- With the new epoch the person can answer again ----------------------------------------------------------------------

insert into pushes values ('a_answer', public.sync_push('profile', $$[{"op": "update", "record": {
  "id": "f2100000-0000-0000-0000-0000000000a1", "wheelchair": false, "device_id": "phone-a"}}]$$, 1));
reset role;
select is(
  (select wheelchair from public.profile where user_id = '55555555-5555-5555-5555-555555555555' and not deleted),
  false, 'a push with the current epoch answers the question again');

-- Clearing is always allowed, even with an old epoch (the erase itself clears it in a transaction that may follow a push).
update public.profile set wheelchair = null where user_id = '55555555-5555-5555-5555-555555555555' and not deleted;
select is(
  (select wheelchair from public.profile where user_id = '55555555-5555-5555-5555-555555555555' and not deleted),
  null::boolean, 'wheelchair can always be cleared');

-- No live profile: a phone still on the old epoch creates a new one ---------------------------------------------------

select set_config('request.jwt.claims',
  '{"sub":"55555555-5555-5555-5555-555555555555","role":"authenticated"}', true);
set local role authenticated;
insert into pushes values ('a_tombstone', public.sync_push('profile', $$[{"op": "update", "record": {
  "id": "f2100000-0000-0000-0000-0000000000a1", "deleted": true, "device_id": "phone-a"}}]$$, 1));
insert into pushes values ('b_stale_insert', public.sync_push('profile', $$[{"op": "insert", "record": {
  "id": "f2100000-0000-0000-0000-0000000000b2", "birth_year": 1968, "sex": "female", "height_cm": 167,
  "wheelchair": true, "typical_day": "desk", "language": "az", "hide_weight": false, "device_id": "phone-b"}}]$$, 0));
reset role;
select is(
  (select count(*)::integer from public.profile
   where user_id = '55555555-5555-5555-5555-555555555555' and not deleted and id <> 'f2100000-0000-0000-0000-0000000000b2'),
  0, 'the old profile is a tombstone: there was no live profile to adopt into');
select is((select result -> 'accepted' -> 0 ->> 'id' from pushes where name = 'b_stale_insert'),
  'f2100000-0000-0000-0000-0000000000b2', 'the old-epoch insert is stored as a new profile, not rekeyed');
select is((select result -> 'accepted' -> 0 -> 'wheelchair' from pushes where name = 'b_stale_insert'), 'null'::jsonb,
  'B is told the new profile''s wheelchair is unanswered');
select is(
  (select (wheelchair is null, height_cm, typical_day)::text from public.profile
   where user_id = '55555555-5555-5555-5555-555555555555' and not deleted),
  '(t,167.0,desk)', 'an insert with the old epoch stores wheelchair as unanswered and keeps the other answers');

select has_trigger('public', 'profile', 'keep_erased_wheelchair', 'the old-epoch guard is on the profile table');

-- Changed fields only (RF-252): a first profile has the default for what it doesn't name, a later push keeps it --------

insert into auth.users (id, email) values ('66666666-6666-6666-6666-666666666666', 'q@example.test');
insert into public.user_settings (user_id, consent_market) values ('66666666-6666-6666-6666-666666666666', 'eu');
insert into public.consents (user_id, purpose, item, consent_version, language, granted, decided_at) values
  ('66666666-6666-6666-6666-666666666666', 'health_processing', null, '1.0-eu', 'en', true, now() - interval '1 day');
select set_config('request.jwt.claims',
  '{"sub":"66666666-6666-6666-6666-666666666666","role":"authenticated"}', true);
set local role authenticated;

insert into pushes values ('q_first', public.sync_push('profile', $$[{"op": "insert", "record": {
  "id": "f2520000-0000-0000-0000-0000000000a1", "birth_year": 1970, "deleted": false, "device_id": "phone-a"}}]$$, 0));
select is((select jsonb_array_length(result -> 'accepted') from pushes where name = 'q_first'), 1,
  'a first profile with only a birth year is accepted');
reset role;
select is(
  (select (birth_year, height_cm, wheelchair, hide_weight)::text from public.profile
   where user_id = '66666666-6666-6666-6666-666666666666' and not deleted),
  '(1970,,,f)', 'the wheelchair question is unanswered, and "Hide my weight" is off');
select set_config('request.jwt.claims',
  '{"sub":"66666666-6666-6666-6666-666666666666","role":"authenticated"}', true);
set local role authenticated;

insert into pushes values ('q_answers', public.sync_push('profile', $$[{"op": "update", "record": {
  "id": "f2520000-0000-0000-0000-0000000000a1", "wheelchair": true, "hide_weight": true, "deleted": false,
  "device_id": "phone-a"}}]$$, 0));
insert into pushes values ('q_second_phone', public.sync_push('profile', $$[{"op": "insert", "record": {
  "id": "f2520000-0000-0000-0000-0000000000b1", "height_cm": 171, "deleted": false, "device_id": "phone-b"}}]$$, 0));
select is((select result -> 'rekeyed' -> 0 ->> 'from_id' from pushes where name = 'q_second_phone'),
  'f2520000-0000-0000-0000-0000000000b1', 'a second phone''s first profile, with only a height, lands on the stored one');
reset role;
select is(
  (select (id, birth_year, height_cm, wheelchair, hide_weight)::text from public.profile
   where user_id = '66666666-6666-6666-6666-666666666666' and not deleted),
  '(f2520000-0000-0000-0000-0000000000a1,1970,171.0,t,t)',
  'it keeps the birth year, the wheelchair answer and "Hide my weight" on');

select * from finish();
rollback;
