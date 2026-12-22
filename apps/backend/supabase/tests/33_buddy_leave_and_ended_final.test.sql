-- RF-67 (G-09): the buddy can leave a link (public.leave_buddy_link), and an ended link stays ended on every path
-- (direct update as authenticated, service_role or postgres; buddies is not synced since F10). Active links keep working.
-- A = owner (1111...), B = buddy who leaves (2222...), C = stranger (3333...), D = A's second buddy (4444...),
-- E = A's third buddy (5555...). L1 = A -> B (B leaves), L2 = A -> D (stays active), L3 = A -> E (ended by the
-- server, so the reactivation checks do not depend on leave_buddy_link). Each has its opposite row (...b01 and so on).
begin;
create extension if not exists pgtap with schema extensions;
select plan(22);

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

-- A's score and check-in today; A shares the score with both buddies (switch on, consent granted), check-ins consented only.
insert into public.score_snapshots (user_id, day, score, measured_count, config_version)
  values ('11111111-1111-1111-1111-111111111111', current_date, 72, 8, 'v1');
insert into public.checkins (user_id, day, mood, done_at)
  values ('11111111-1111-1111-1111-111111111111', current_date, 3, now());
insert into public.consents (user_id, purpose, item, buddy_link_id, consent_version, granted, decided_at)
  select '11111111-1111-1111-1111-111111111111', 'buddy_sharing', i.item, l.id::uuid, '1.0-en', true, now() - interval '1 hour'
  from (values ('d6700000-0000-0000-0000-000000000001'), ('d6700000-0000-0000-0000-000000000002')) as l (id)
  cross join (values ('score'), ('checkin')) as i (item);
insert into public.buddies (id, user_id, buddy_user_id, share_score) values
  ('d6700000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
   '22222222-2222-2222-2222-222222222222', true),
  ('d6700000-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111',
   '44444444-4444-4444-4444-444444444444', true),
  ('d6700000-0000-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111',
   '55555555-5555-5555-5555-555555555555', true);
insert into public.buddies (id, user_id, buddy_user_id)
  select overlay(b.id::text placing 'b' from 34 for 1)::uuid, b.buddy_user_id, b.user_id from public.buddies b;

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

-- As A (owner): leave is the buddy's call.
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
select is((select score from public.buddy_shared_status()), 72::smallint,
  'before leaving, the buddy sees the shared score');
select lives_ok($$ select public.leave_buddy_link('d6700000-0000-0000-0000-000000000001') $$,
  'the buddy can leave the link');
select is_empty($$ select 1 from public.buddies $$, 'after leaving, neither row can be read by the person who left');
select is_empty($$ select 1 from public.buddy_shared_status() $$,
  'after leaving, buddy_shared_status() gives the buddy nothing');
select is_empty($$ select 1 from public.shared_status $$, 'after leaving, shared_status gives the buddy nothing');
select lives_ok($$ select public.leave_buddy_link('d6700000-0000-0000-0000-000000000001') $$,
  'leaving an ended link again is harmless (a retry from the phone)');

-- As A (owner): the row the buddy left is gone, and A cannot bring anything back.
select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
select results_eq($$ select buddy_user_id::text from public.buddies order by 1 $$,
  $$ values ('44444444-4444-4444-4444-444444444444'), ('55555555-5555-5555-5555-555555555555') $$,
  'the owner no longer sees the link the buddy left: nothing says that it ended');
reset role;
update public.buddies set status = 'ended' where id = 'd6700000-0000-0000-0000-000000000003';
set local role authenticated;
select throws_ok($$ select public.sync_push('buddies', '[{"op": "update", "record": {
  "id": "d6700000-0000-0000-0000-000000000003", "status": "active"}}]') $$, '22023', null,
  'the owner cannot reactivate a link through sync_push: buddies is not synced');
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
select is((select score from public.buddy_shared_status()), 72::smallint,
  'the owner''s other active link still shares the score');
reset role;
update public.buddies set share_checkin = true where id = 'd6700000-0000-0000-0000-000000000002';
set local role authenticated;
select is((select checkin_done from public.buddy_shared_status()), true,
  'a switch on an active link can still change, and the buddy now sees the check-in');

select * from finish();
rollback;
