-- RF-111: sync_pull says when it held rows back (held_back). A = 1111..., B = 2222.... Setup runs as postgres; calls
-- run as the authenticated role with the JWT claims set, like a request through the Data API. Inside one transaction
-- now() does not move, so a row written here is younger than the settle window until it is dated back.
begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@example.test'),
  ('22222222-2222-2222-2222-222222222222', 'b@example.test');

-- A health-data grant that counts (architecture 13.4), as in test 34: tobacco is a health table.
insert into public.user_settings (user_id, consent_market)
  select u.id, 'eu' from auth.users u where u.id in ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222');
insert into public.consents (user_id, purpose, consent_version, language, granted, decided_at)
  select u.id, 'health_processing', '1.0-eu', 'en', true, now() - interval '1 day'
  from auth.users u where u.id in ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222');

create temporary table pulls (name text primary key, result jsonb) on commit drop;
grant select, insert on pulls to authenticated;

select ok(
  (select not p.prosecdef and p.provolatile = 's'
          and p.proconfig @> array['search_path=""']
   from pg_proc p where p.oid = 'public.sync_pull(text, text, integer, integer, uuid)'::regprocedure),
  'sync_pull is still stable, security invoker, with an empty search_path');
select ok(
  has_function_privilege('authenticated', 'public.sync_pull(text, text, integer, integer, uuid)', 'execute')
  and not has_function_privilege('anon', 'public.sync_pull(text, text, integer, integer, uuid)', 'execute'),
  'sync_pull is still for signed-in users only');

-- Phone A writes a quit plan -------------------------------------------------------------------------------------------

select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
set local role authenticated;

select is(
  (public.sync_pull('tobacco', null, 500, 0) -> 'held_back'), 'false'::jsonb,
  'no rows at all: held_back is false');

select is(
  jsonb_array_length(public.sync_push('tobacco', $$[{"op": "insert", "record": {
    "id": "c3600000-0000-0000-0000-0000000000a1", "status": "quitting", "quit_date": "2026-12-20",
    "products": ["cigarettes"], "smoking_at_home": false, "answered_on": "2026-12-01", "stopped_ago": null,
    "deleted": false, "device_id": "phone-a"}}]$$, 0) -> 'accepted'),
  1, 'A''s quit plan is stored');

-- Phone B's first pull, inside the settle window: nothing comes back, and the answer says so.
insert into pulls values ('young', public.sync_pull('tobacco', null, 500, 0));
select is((select jsonb_array_length(result -> 'records') from pulls where name = 'young'), 0,
  'a first pull inside the settle window returns no records');
select is((select result -> 'has_more' from pulls where name = 'young'), 'false'::jsonb,
  'and has_more is false, so the page alone looks complete');
select is((select result -> 'held_back' from pulls where name = 'young'), 'true'::jsonb,
  'held_back is true: a row younger than the settle window was left out');

-- Another user's young row is not the caller's: B's pull holds nothing back.
reset role;
select set_config('request.jwt.claims',
  '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
set local role authenticated;
select is(public.sync_pull('tobacco', null, 500, 0) -> 'held_back', 'false'::jsonb,
  'another user''s young row does not set held_back');

-- The plan settles: dated back past the window, as if written a minute ago ---------------------------------------------

reset role;
alter table public.tobacco disable trigger set_updated_at;
update public.tobacco set updated_at = now() - interval '1 minute'
where user_id = '11111111-1111-1111-1111-111111111111';
alter table public.tobacco enable trigger set_updated_at;
select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
set local role authenticated;

insert into pulls values ('settled', public.sync_pull('tobacco', null, 500, 0));
select is(
  (select jsonb_build_array(result -> 'records' -> 0 ->> 'id', result -> 'records' -> 0 ->> 'status',
                            result -> 'has_more', result -> 'held_back')
   from pulls where name = 'settled'),
  '["c3600000-0000-0000-0000-0000000000a1", "quitting", false, false]'::jsonb,
  'after the window the plan comes back, and held_back is false: the pull is the whole table');

-- A changes the plan: the row is young again, so a pull from the last cursor holds it back.
select is(
  jsonb_array_length(public.sync_push('tobacco', $$[{"op": "update", "record": {
    "id": "c3600000-0000-0000-0000-0000000000a1", "status": "former", "quit_date": "2026-12-20",
    "products": ["cigarettes"], "smoking_at_home": false, "answered_on": "2026-12-21", "stopped_ago": null,
    "deleted": false, "device_id": "phone-a"}}]$$, 0) -> 'accepted'),
  1, 'A finishes the plan');
select is(
  (select jsonb_build_array(jsonb_array_length(p -> 'records'), p -> 'held_back')
   from (select public.sync_pull('tobacco', (select result ->> 'next_cursor' from pulls where name = 'settled'), 500, 0) as p) as x),
  '[0, true]'::jsonb,
  'a pull from the cursor while the change is young: no records, held_back true');
reset role;

select * from finish();
rollback;
