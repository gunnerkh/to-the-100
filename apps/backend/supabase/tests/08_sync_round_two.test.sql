-- Sync, round 2 (architecture 5.3.2): live-only natural keys, the pinned statement timeout and
-- settle window.
-- A = 1111.... Setup runs as postgres; calls run as the authenticated role with the JWT claims
-- set, like a request through the Data API.
begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@example.test'),
  ('22222222-2222-2222-2222-222222222222', 'b@example.test');

-- Decision 7: the settle window is only safe while every app write ends sooner. The timeout is
-- read from the role settings (what PostgREST applies), not from this session.
create temporary view role_timeouts as
  select s.setdatabase, split_part(cfg, '=', 2) as raw,
    case when split_part(cfg, '=', 2) ~ '^\d+$' then (split_part(cfg, '=', 2) || ' ms')::interval
         else split_part(cfg, '=', 2)::interval end as timeout
  from pg_db_role_setting s
  join pg_roles r on r.oid = s.setrole
  cross join unnest(s.setconfig) as cfg
  where r.rolname = 'authenticated' and cfg like 'statement_timeout=%';

select ok(
  exists (select 1 from role_timeouts where setdatabase = 0),
  'the authenticated role has a statement timeout of its own');
select is_empty(
  $$ select raw from role_timeouts
     where timeout <= interval '0' or timeout + interval '2 seconds' > public.sync_settle_window() $$,
  'the authenticated statement timeout is set (not 0) and at least 2 seconds shorter than the settle window');
select is(public.sync_settle_window(), interval '10 seconds', 'the settle window is 10 seconds');
select ok(
  has_function_privilege('authenticated', 'public.sync_settle_window()', 'execute')
  and not has_function_privilege('anon', 'public.sync_settle_window()', 'execute'),
  'the settle window is readable by signed-in users only');

create temporary table pushes (name text primary key, result jsonb) on commit drop;
grant select, insert on pushes to authenticated;

-- A buddy link, ended (tombstone) by the owner, then created again by the invite function.
insert into public.buddies (id, user_id, buddy_user_id, deleted) values
  ('d0000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
   '22222222-2222-2222-2222-222222222222', true);
select lives_ok(
  $$ insert into public.buddies (id, user_id, buddy_user_id) values
       ('d0000000-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111',
        '22222222-2222-2222-2222-222222222222') $$,
  'decision 2: a buddy can be invited again while the ended link is still a tombstone');

select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
set local role authenticated;

-- Decision 2: a key whose only row is a tombstone takes a new live row.
insert into pushes values ('profile', public.sync_push('profile', $$[
  {"op": "insert", "record": {"id": "f0000000-0000-0000-0000-000000000001", "language": "en", "deleted": true}},
  {"op": "insert", "record": {"id": "f0000000-0000-0000-0000-000000000002", "language": "ja"}}]$$));
select is(
  (select jsonb_array_length(result -> 'accepted') from pushes where name = 'profile'), 2,
  'decision 2: a reset profile gets a new live row next to the old tombstone');

insert into pushes values ('focus', public.sync_push('focus', $$[
  {"op": "insert", "record": {"id": "f0000000-0000-0000-0000-000000000011", "week_start": "2026-11-23",
                              "pillar": "sleep", "action": "Lights out by 23:00", "deleted": true}},
  {"op": "insert", "record": {"id": "f0000000-0000-0000-0000-000000000012", "week_start": "2026-11-23",
                              "pillar": "activity", "action": "Walk after lunch"}}]$$));
select is(
  (select jsonb_array_length(result -> 'accepted') from pushes where name = 'focus'), 2,
  'decision 2: a week whose focus was deleted gets a new focus');

insert into pushes values ('second_live', public.sync_push('tobacco', $$[
  {"op": "insert", "record": {"id": "f0000000-0000-0000-0000-000000000021", "status": "never"}},
  {"op": "insert", "record": {"id": "f0000000-0000-0000-0000-000000000022", "status": "former"}}]$$));
select is(
  (select jsonb_array_length(result -> 'accepted') from pushes where name = 'second_live'), 1,
  'decision 2: a key stays unique among live rows');
select is(
  (select count(*)::int from public.tobacco where not deleted), 1,
  'decision 2: there is still only one live tobacco row');

select * from finish();
rollback;
