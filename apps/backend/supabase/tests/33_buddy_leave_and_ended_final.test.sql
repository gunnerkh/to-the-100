-- RF-67 (G-09): the buddy can leave a link (public.leave_buddy_link), and an ended link stays ended on every path
-- (owner sync_push, direct update as authenticated, service_role or postgres). Active links keep working.
-- A = owner (1111...), B = buddy who leaves (2222...), C = stranger (3333...), D = A's second buddy (4444...),
-- E = A's third buddy (5555...). L1 = A -> B (B leaves), L2 = A -> D (stays active), L3 = A -> E (A ends it through
-- sync_push, a path that exists without this fix, so the reactivation checks do not depend on leave_buddy_link).
begin;
create extension if not exists pgtap with schema extensions;
select plan(24);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@example.test'),
  ('22222222-2222-2222-2222-222222222222', 'b@example.test'),
  ('33333333-3333-3333-3333-333333333333', 'c@example.test'),
  ('44444444-4444-4444-4444-444444444444', 'd@example.test'),
  ('55555555-5555-5555-5555-555555555555', 'e@example.test');

-- A health-data grant that counts (architecture 13.4), as in test 03: sync_push and buddy_shared_status need it.
insert into public.user_settings (user_id, consent_market)
  select u.id, 'eu' from auth.users u where u.email in ('a@example.test', 'b@example.test', 'c@example.test', 'd@example.test', 'e@example.test');
insert into public.consents (user_id, purpose, consent_version, language, granted, decided_at)
  select u.id, 'health_processing', '1.0-eu', 'en', true, now() - interval '1 day'
  from auth.users u where u.email in ('a@example.test', 'b@example.test', 'c@example.test', 'd@example.test', 'e@example.test');

-- A's score and steps today; A shares the score with both buddies (switch on, consent granted), steps consented only.
insert into public.score_snapshots (user_id, day, score, measured_count, config_version)
  values ('11111111-1111-1111-1111-111111111111', current_date, 72, 8, 'v1');
insert into public.health_daily (user_id, day, steps)
  values ('11111111-1111-1111-1111-111111111111', current_date, 8000);
insert into public.consents (user_id, purpose, item, consent_version, granted, decided_at) values
  ('11111111-1111-1111-1111-111111111111', 'buddy_sharing', 'score', 'v1', true, now() - interval '1 hour'),
  ('11111111-1111-1111-1111-111111111111', 'buddy_sharing', 'steps', 'v1', true, now() - interval '1 hour');
insert into public.buddies (id, user_id, buddy_user_id, share_score) values
  ('d6700000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
   '22222222-2222-2222-2222-222222222222', true),
  ('d6700000-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111',
   '44444444-4444-4444-4444-444444444444', true),
  ('d6700000-0000-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111',
   '55555555-5555-5555-5555-555555555555', true);

-- Push results, so each push runs once.
create temporary table pushes (name text primary key, result jsonb) on commit drop;
grant select, insert on pushes to authenticated;

-- The function exists, is a security-definer gate, and anonymous callers cannot reach it.
select has_function('public', 'leave_buddy_link', array['uuid'], 'public.leave_buddy_link(uuid) exists');
select ok(
  coalesce((select p.prosecdef from pg_proc p where p.oid = to_regprocedure('public.leave_buddy_link(uuid)')), false),
  'leave_buddy_link is security definer');
select ok(
  to_regprocedure('public.leave_buddy_link(uuid)') is not null
  and has_function_privilege('authenticated', 'public.leave_buddy_link(uuid)', 'execute')
  and not has_function_privilege('anon', 'public.leave_buddy_link(uuid)', 'execute'),
  'signed-in users can call leave_buddy_link, anonymous callers cannot');

-- As C (stranger): cannot end a link they are not on, nor probe ids that do not exist.
select set_config('request.jwt.claims',
  '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$ select public.leave_buddy_link('d6700000-0000-0000-0000-000000000001') $$, '42501', null,
  'a stranger cannot leave someone else''s link');
select throws_ok($$ select public.leave_buddy_link('d6700000-0000-0000-0000-0000000000ff') $$, '42501', null,
  'an id that does not exist gives the same error (no probing)');

-- As A (owner): leave is the buddy's call; the owner ends a link through sync_push instead.
select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
select throws_ok($$ select public.leave_buddy_link('d6700000-0000-0000-0000-000000000001') $$, '42501', null,
  'the owner cannot call leave on their own link as if they were the buddy');

reset role;
select is((select status from public.buddies where id = 'd6700000-0000-0000-0000-000000000001'), 'active',
  'the refused calls left the link active');
set local role authenticated;

-- As B (buddy): sees A's score, leaves, then sees nothing.
select set_config('request.jwt.claims',
  '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
select is((select score from public.buddy_shared_status() where day = current_date), 72::smallint,
  'before leaving, the buddy sees the shared score');
select lives_ok($$ select public.leave_buddy_link('d6700000-0000-0000-0000-000000000001') $$,
  'the buddy can leave the link');
select is((select status from public.buddies where id = 'd6700000-0000-0000-0000-000000000001'), 'ended',
  'after leaving, the buddy sees the link as ended');
select is_empty($$ select 1 from public.buddy_shared_status() $$,
  'after leaving, buddy_shared_status() gives the buddy nothing');
select is_empty($$ select 1 from public.shared_status $$, 'after leaving, shared_status gives the buddy nothing');
select lives_ok($$ select public.leave_buddy_link('d6700000-0000-0000-0000-000000000001') $$,
  'leaving an ended link again is harmless (a retry from the phone)');

-- As A (owner): ends L3 through sync_push, then cannot bring L1 or L3 back through sync_push, the only write path
-- for users (RF-15).
select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
insert into pushes values ('end_l3', public.sync_push('buddies', $$[{"op": "update", "record": {
  "id": "d6700000-0000-0000-0000-000000000003", "status": "ended"}}]$$));
select is((select result -> 'accepted' -> 0 ->> 'status' from pushes where name = 'end_l3'), 'ended',
  'the owner can still end an active link through sync_push');
insert into pushes values ('reactivate_left', public.sync_push('buddies', $$[{"op": "update", "record": {
  "id": "d6700000-0000-0000-0000-000000000001", "status": "active"}}]$$));
select is((select result -> 'rejected' -> 0 ->> 'reason' from pushes where name = 'reactivate_left'), 'forbidden',
  'the owner cannot reactivate a link the buddy left, through sync_push');
insert into pushes values ('reactivate_ended', public.sync_push('buddies', $$[{"op": "update", "record": {
  "id": "d6700000-0000-0000-0000-000000000003", "status": "active", "share_score": true}}]$$));
select is((select result -> 'rejected' -> 0 ->> 'reason' from pushes where name = 'reactivate_ended'), 'forbidden',
  'the owner cannot reactivate a link they ended, through sync_push');
select throws_ok($$ update public.buddies set status = 'active' where id = 'd6700000-0000-0000-0000-000000000003' $$,
  '42501', null, 'the owner cannot reactivate it with a direct update either');

-- No server-side path can either: service_role (edge functions) and postgres hit the same trigger.
reset role;
set local role service_role;
select throws_ok($$ update public.buddies set status = 'active' where id = 'd6700000-0000-0000-0000-000000000003' $$,
  '42501', null, 'service_role cannot reactivate an ended link');
reset role;
select throws_ok($$ update public.buddies set status = 'active'
                    where id in ('d6700000-0000-0000-0000-000000000001', 'd6700000-0000-0000-0000-000000000003') $$,
  '42501', null, 'postgres cannot reactivate an ended link');
select results_eq(
  $$ select id::text, status from public.buddies where user_id = '11111111-1111-1111-1111-111111111111' order by id $$,
  $$ values ('d6700000-0000-0000-0000-000000000001', 'ended'), ('d6700000-0000-0000-0000-000000000002', 'active'),
            ('d6700000-0000-0000-0000-000000000003', 'ended') $$,
  'both ended links are still ended after every attempt, and L2 is still active');
select lives_ok($$ update public.buddies set share_score = false where id = 'd6700000-0000-0000-0000-000000000001' $$,
  'other columns of an ended link can still change (ended to ended is allowed)');

-- L2 is untouched and still works both ways.
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated"}', true);
select is((select score from public.buddy_shared_status() where day = current_date), 72::smallint,
  'the owner''s other active link still shares the score');
select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
insert into pushes values ('switch_steps', public.sync_push('buddies', $$[{"op": "update", "record": {
  "id": "d6700000-0000-0000-0000-000000000002", "share_steps": true}}]$$));
select is(jsonb_array_length((select result -> 'accepted' from pushes where name = 'switch_steps')), 1,
  'the owner can still change switches on an active link');
select set_config('request.jwt.claims',
  '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated"}', true);
select is((select steps from public.buddy_shared_status() where day = current_date), 8000,
  'the active buddy now sees steps');

select * from finish();
rollback;
