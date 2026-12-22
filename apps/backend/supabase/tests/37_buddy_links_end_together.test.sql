-- F10 PR 1 part A (migration 20270104100000): both directions of a buddy link end together (G2), a person reads only
-- their own active links (G3), ended links are purged after 30 days (G4), and buddies is not synced (G6). The locks need
-- two sessions: scripts/test-buddy-locks.sh. A = 1111..., B = 2222..., C = 3333..., D = 4444...
begin;
create extension if not exists pgtap with schema extensions;
select plan(27);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@example.test'),
  ('22222222-2222-2222-2222-222222222222', 'b@example.test'),
  ('33333333-3333-3333-3333-333333333333', 'c@example.test'),
  ('44444444-4444-4444-4444-444444444444', 'd@example.test');
insert into public.buddies (id, user_id, buddy_user_id, share_score) values
  ('d3700000-0000-4000-8000-0000000000ab', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', true),
  ('d3700000-0000-4000-8000-0000000000ba', '22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', true),
  ('d3700000-0000-4000-8000-0000000000ac', '11111111-1111-1111-1111-111111111111', '33333333-3333-3333-3333-333333333333', true),
  ('d3700000-0000-4000-8000-0000000000ca', '33333333-3333-3333-3333-333333333333', '11111111-1111-1111-1111-111111111111', true),
  ('d3700000-0000-4000-8000-0000000000bc', '22222222-2222-2222-2222-222222222222', '33333333-3333-3333-3333-333333333333', true),
  ('d3700000-0000-4000-8000-0000000000cb', '33333333-3333-3333-3333-333333333333', '22222222-2222-2222-2222-222222222222', true);

-- G6: out of sync --------------------------------------------------------------------------------------------------------

select is(public.sync_table_mode('buddies'), null, 'buddies is not a synced table');
select ok(not has_table_privilege('sync_writer', 'public.buddies', 'UPDATE')
  and not has_table_privilege('sync_writer', 'public.buddies', 'INSERT'), 'sync_writer cannot write buddies');
select is((select count(*)::int from pg_policies where schemaname = 'public' and tablename = 'buddies' and cmd <> 'SELECT'), 0,
  'buddies has no write policy');

-- G3: own active links only ----------------------------------------------------------------------------------------------

select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
set local role authenticated;
select results_eq($$ select id::text from public.buddies order by id $$,
  $$ values ('d3700000-0000-4000-8000-0000000000ba'), ('d3700000-0000-4000-8000-0000000000bc') $$,
  'B reads B''s own two rows, not the rows where B is the buddy');

-- G2: both directions end together ---------------------------------------------------------------------------------------

-- Another link of A must survive, so the trigger is tested on the right pair.
select lives_ok($$ select public.leave_buddy_link('d3700000-0000-4000-8000-0000000000ab') $$, 'B leaves the link with A');
select results_eq($$ select id::text from public.buddies $$, $$ values ('d3700000-0000-4000-8000-0000000000bc') $$,
  'B no longer reads the ended link');
reset role;
select results_eq(
  $$ select id::text, status from public.buddies order by id $$,
  $$ values ('d3700000-0000-4000-8000-0000000000ab', 'ended'), ('d3700000-0000-4000-8000-0000000000ac', 'active'),
            ('d3700000-0000-4000-8000-0000000000ba', 'ended'), ('d3700000-0000-4000-8000-0000000000bc', 'active'),
            ('d3700000-0000-4000-8000-0000000000ca', 'active'), ('d3700000-0000-4000-8000-0000000000cb', 'active') $$,
  'both directions between A and B ended, and no other link did');
select is((select count(distinct updated_at)::int from public.buddies where status = 'ended'), 1,
  'both rows carry the same time, so they are purged together');

update public.buddies set share_steps = true where id = 'd3700000-0000-4000-8000-0000000000ac';
select is((select status from public.buddies where id = 'd3700000-0000-4000-8000-0000000000ca'), 'active',
  'a switch change does not end the opposite row');
update public.buddies set deleted = true where id = 'd3700000-0000-4000-8000-0000000000ac';
select is((select status from public.buddies where id = 'd3700000-0000-4000-8000-0000000000ca'), 'ended',
  'a deleted link ends the opposite row too');
update public.buddies set status = 'ended' where user_id = '22222222-2222-2222-2222-222222222222' or buddy_user_id = '22222222-2222-2222-2222-222222222222';
select is((select count(*)::int from public.buddies where status = 'active' and not deleted), 0,
  'ending both rows in one statement works');

-- A changed app must not see an ended link through the Data API either.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}', true);
select is_empty($$ select 1 from public.buddies $$, 'C, whose links others ended, reads no trace of them');
reset role;

-- Inviting again after an ended pair (PR 2a tombstones the old pair first): the new pair is not touched.
update public.buddies set deleted = true
  where 'd3700000-0000-4000-8000-0000000000ab' = id or 'd3700000-0000-4000-8000-0000000000ba' = id;
insert into public.buddies (id, user_id, buddy_user_id) values
  ('d3700000-0000-4000-8000-000000001ab0', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222'),
  ('d3700000-0000-4000-8000-000000001ba0', '22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111');
select is((select count(*)::int from public.buddies where status = 'active' and not deleted), 2,
  'a new pair can be made after the old one, and both rows are active');

-- G4: purge --------------------------------------------------------------------------------------------------------------

delete from public.buddies;
alter table public.buddies disable trigger set_updated_at;
insert into public.buddies (id, user_id, buddy_user_id, status, deleted, updated_at) values
  ('d3700000-0000-4000-8000-000000000001', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222',
   'ended', false, now() - private.tombstone_retention() - interval '1 minute'),
  ('d3700000-0000-4000-8000-000000000002', '22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111',
   'ended', false, now() - private.tombstone_retention() + interval '1 minute'),
  ('d3700000-0000-4000-8000-000000000003', '11111111-1111-1111-1111-111111111111', '33333333-3333-3333-3333-333333333333',
   'active', false, now() - interval '400 days'),
  ('d3700000-0000-4000-8000-000000000004', '11111111-1111-1111-1111-111111111111', '44444444-4444-4444-4444-444444444444',
   'active', true, now() - interval '31 days');
alter table public.buddies enable trigger set_updated_at;
select is(private.purge_ended_buddy_links_batch(1), 1, 'a batch deletes at most its size');
select is(private.purge_ended_buddy_links_batch(1), 1, 'the next batch deletes the next one');
select is(private.purge_ended_buddy_links_batch(1), 0, 'then nothing is left to delete');
select results_eq($$ select id::text from public.buddies order by id $$,
  $$ values ('d3700000-0000-4000-8000-000000000002'), ('d3700000-0000-4000-8000-000000000003') $$,
  'links ended or deleted over 30 days ago go; a younger ended link and an old active link stay');
select throws_ok($$ select private.purge_ended_buddy_links_batch(0) $$, '22023', null, 'the batch size must be at least 1');
select ok(
  (select p.prosrc like '%purge_ended_buddy_links_batch%' and p.prosrc like '%purge_events_batch%'
     and p.prosrc like '%purge_ai_log_attempts_batch%' and p.prosrc like '%purge_tombstones_batch%'
   from pg_proc p where p.oid = 'private.purge_expired_rows(integer)'::regprocedure),
  'the daily job has all four steps, the 13-month events purge included');

-- Locks and access -------------------------------------------------------------------------------------------------------

select lives_ok($$ select private.lock_people('22222222-2222-2222-2222-222222222222', null,
  '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222') $$,
  'lock_people takes ids in any order, twice, or null');
select is((select count(*)::int from pg_locks where locktype = 'advisory' and pid = pg_backend_pid() and granted), 2,
  'and holds one lock per person (leave_buddy_link above took the same two)');
select ok(not has_function_privilege('authenticated', 'private.lock_people(uuid[])', 'execute')
  and not has_function_privilege('authenticated', 'private.end_opposite_buddy_link()', 'execute')
  and not has_function_privilege('authenticated', 'private.purge_ended_buddy_links_batch(integer)', 'execute')
  and not has_function_privilege('anon', 'private.purge_ended_buddy_links_batch(integer)', 'execute'),
  'app users can call none of the new private functions');

-- Account deletion and export still cover the table -----------------------------------------------------------------------

select is((select count(*)::int from private.user_data_tables where table_name = 'buddies'), 2,
  'buddies is still in the registry on both sides, although it is not synced');
set local role service_role;
select is(jsonb_array_length(public.export_user_data('11111111-1111-1111-1111-111111111111') -> 'tables' -> 'buddies'), 1,
  'the export still has A''s own link');
select ok((select sum(rows_deleted) = 2 from public.delete_user_data('11111111-1111-1111-1111-111111111111')
           where table_name = 'buddies'), 'deletion removes A''s link and the one where A is the buddy');
reset role;
select is((select count(*)::int from public.buddies), 0, 'no link of A is left on either side');
select is_empty($$ select 1 from pg_trigger t where t.tgrelid = 'public.buddies'::regclass and t.tgenabled = 'D' $$,
  'every trigger on buddies is enabled');

select * from finish();
rollback;
