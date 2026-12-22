-- F10 PR 1 part B (migration 20270104100100): a sharing decision counts for one buddy only (G1), below the required
-- sharing version nothing is shared, and a health "no" turns every item off for good (G8). Focus areas (G7) are in 30,
-- the shape of the buddy view in 03 and 32, two sessions in scripts/test-buddy-locks.sh.
-- A = 1111... shares with B = 2222... and C = 3333...; D = 4444... shares the score with B.
begin;
create extension if not exists pgtap with schema extensions;
select plan(56);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@example.test'),
  ('22222222-2222-2222-2222-222222222222', 'b@example.test'),
  ('33333333-3333-3333-3333-333333333333', 'c@example.test'),
  ('44444444-4444-4444-4444-444444444444', 'd@example.test');
insert into public.user_settings (user_id, consent_market) select u.id, 'eu' from auth.users u;

-- Every floor at 1 (seed.sql may have lowered them), so the result is the same on any project.
select private.set_consent_floor('health_processing', 'eu', 1, '1.0-eu', 'pgTAP 38: start at 1', 'test 38')
  where exists (select 1 from private.consent_floors f where f.purpose = 'health_processing' and f.market = 'eu' and f.required_major < 1);
select private.set_consent_floor('buddy_sharing', 'all', 1, '1.0-en', 'pgTAP 38: start at 1', 'test 38')
  where exists (select 1 from private.consent_floors f where f.purpose = 'buddy_sharing' and f.required_major < 1);

insert into public.consents (user_id, purpose, consent_version, language, granted, decided_at)
  select u.id, 'health_processing', '1.0-eu', 'en', true, now() - interval '10 days' from auth.users u;
insert into public.score_snapshots (user_id, day, score, measured_count, config_version) values
  ('11111111-1111-1111-1111-111111111111', current_date, 72, 8, 'v1'),
  ('44444444-4444-4444-4444-444444444444', current_date, 44, 8, 'v1');
insert into public.checkins (user_id, day, mood, done_at) values
  ('11111111-1111-1111-1111-111111111111', current_date, 3, now());
insert into public.buddies (id, user_id, buddy_user_id, share_score, share_checkin) values
  ('d3800000-0000-4000-8000-0000000000ab', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', true, true),
  ('d3800000-0000-4000-8000-0000000000ba', '22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', false, false),
  ('d3800000-0000-4000-8000-0000000000ac', '11111111-1111-1111-1111-111111111111', '33333333-3333-3333-3333-333333333333', true, true),
  ('d3800000-0000-4000-8000-0000000000ca', '33333333-3333-3333-3333-333333333333', '11111111-1111-1111-1111-111111111111', false, false),
  ('d3800000-0000-4000-8000-0000000000db', '44444444-4444-4444-4444-444444444444', '22222222-2222-2222-2222-222222222222', true, false),
  ('d3800000-0000-4000-8000-0000000000bd', '22222222-2222-2222-2222-222222222222', '44444444-4444-4444-4444-444444444444', false, false);

-- A decision by the owner of a link, as the server functions will write it.
create function pg_temp.decide(p_link text, p_item text, p_granted boolean, p_version text, p_at timestamptz)
returns void language sql as $$
  insert into public.consents (user_id, purpose, item, buddy_link_id, consent_version, language, granted, decided_at)
  select b.user_id, 'buddy_sharing', p_item, b.id, p_version, private.buddy_consent_language(p_version), p_granted, p_at
  from public.buddies b where b.id = ('d3800000-0000-4000-8000-0000000000' || p_link)::uuid;
$$;
-- What a buddy gets from A (or D) through their own link id: "score checkin", "nothing" when there is no row.
create function pg_temp.sees(p_user text, p_link text) returns text language plpgsql as $$
declare v text;
begin
  perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', repeat(p_user, 32)::uuid), true);
  set local role authenticated;
  select coalesce(s.score::text, '-') || ' ' || coalesce(s.checkin_done::text, '-') into v
  from public.shared_status s where s.link_id = ('d3800000-0000-4000-8000-0000000000' || p_link)::uuid;
  reset role;
  return coalesce(v, 'nothing');
end;
$$;
-- A phone of A pushes consent rows through sync_push; returns how many were accepted.
create function pg_temp.push_consents(p_user text, p_records jsonb) returns integer language plpgsql as $$
declare v jsonb;
begin
  perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', repeat(p_user, 32)::uuid), true);
  set local role authenticated;
  select public.sync_push('consents', jsonb_agg(jsonb_build_object('op', 'insert', 'record', r))) into v
  from jsonb_array_elements(p_records) as r;
  reset role;
  return jsonb_array_length(v -> 'accepted');
end;
$$;
create function pg_temp.health(p_id text, p_granted boolean, p_at timestamptz) returns jsonb language sql as $$
  select jsonb_build_object('id', 'c3800000-0000-4000-8000-0000000000' || p_id, 'purpose', 'health_processing', 'item', null,
    'consent_version', '1.0-eu', 'language', 'en', 'granted', p_granted, 'decided_at', p_at);
$$;
create function pg_temp.switches_on(p_link text) returns integer language sql as $$
  select b.share_score::int + b.share_steps::int + b.share_checkin::int + b.share_focus::int
  from public.buddies b where b.id = ('d3800000-0000-4000-8000-0000000000' || p_link)::uuid;
$$;

-- Schema -----------------------------------------------------------------------------------------------------------------

select throws_ok($$ insert into public.consents (user_id, purpose, item, consent_version, granted, decided_at)
  values ('11111111-1111-1111-1111-111111111111', 'buddy_sharing', 'score', '1.0-en', true, now()) $$, '23514', null,
  'a sharing decision must name the link');
select throws_ok($$ insert into public.consents (user_id, purpose, buddy_link_id, consent_version, granted, decided_at)
  values ('11111111-1111-1111-1111-111111111111', 'marketing', gen_random_uuid(), '1.0-en', true, now()) $$, '23514', null,
  'no other decision may name one');
select is((select count(*)::int from pg_constraint where conrelid = 'public.consents'::regclass and contype = 'f'
           and conkey @> array[(select attnum from pg_attribute where attrelid = 'public.consents'::regclass and attname = 'buddy_link_id')]), 0,
  'buddy_link_id has no foreign key: the decision outlives the link');

-- A row from before the migration: no link id, stored because the check is `not valid`.
alter table public.consents drop constraint consents_buddy_link_check;
insert into public.consents (user_id, purpose, item, consent_version, granted, decided_at) values
  ('11111111-1111-1111-1111-111111111111', 'buddy_sharing', 'score', '1.0-en', true, now() - interval '1 day');
alter table public.consents add constraint consents_buddy_link_check
  check ((purpose = 'buddy_sharing') = (buddy_link_id is not null)) not valid;
select is(pg_temp.sees('2', 'ba'), 'nothing', 'an old decision without a link never counts, for any buddy');

-- G1: one decision, one buddy --------------------------------------------------------------------------------------------

select pg_temp.decide('ab', 'score', true, '1.0-en', now() - interval '9 days');
select is(pg_temp.sees('2', 'ba'), '72 -', 'a "yes" for B: B sees the score');
select is(pg_temp.sees('3', 'ca'), 'nothing', 'and C sees nothing, although the switch for C is on');
select pg_temp.decide('ac', 'score', true, '1.0-az', now() - interval '9 days');
select pg_temp.decide('ab', 'score', false, '1.0-en', now() - interval '8 days');
select is(pg_temp.sees('2', 'ba'), 'nothing', 'a "no" for B stops B');
select is(pg_temp.sees('3', 'ca'), '72 -', 'and C still sees the score');

-- B pushes a "yes" of B's own that names A's link: it has no effect.
select is(pg_temp.push_consents('2', jsonb_build_array(jsonb_build_object(
    'id', 'c3800000-0000-4000-8000-0000000000e1', 'purpose', 'buddy_sharing', 'item', 'score',
    'buddy_link_id', 'd3800000-0000-4000-8000-0000000000ab', 'consent_version', '1.0-en', 'granted', true,
    'decided_at', now()))), 1, 'B can store a decision of B''s own that names A''s link');
select is(pg_temp.sees('2', 'ba'), 'nothing', 'and it opens nothing: only the owner''s own decisions count');
select is(private.buddy_item_consented('11111111-1111-1111-1111-111111111111', 'd3800000-0000-4000-8000-0000000000ab', 'score'),
  false, 'the check itself says no');

-- The opposite row must be live: the caller gets their own link id.
select pg_temp.decide('db', 'score', true, '1.0-ja', now() - interval '9 days');
select is(pg_temp.sees('2', 'bd'), '44 -', 'B sees D''s score under B''s own id for D');

-- Sharing versions and the floor -----------------------------------------------------------------------------------------

select results_eq(
  $$ select v, private.buddy_consent_major(v), private.buddy_consent_language(v)
     from unnest(array['1.0-en', '1.2-az', '12.0-ja', '0.1-en']) with ordinality as t (v, n) order by n $$,
  $$ values ('1.0-en', 1, 'en'), ('1.2-az', 1, 'az'), ('12.0-ja', 12, 'ja'), ('0.1-en', 0, 'en') $$,
  'sharing versions parse to major and language, az as a language');
select is_empty(
  $$ select v from unnest(array['v1', '1.0', '1.0-eu', '1.0-jp', '1.0-EN', ' 1.0-en', '1.0-en ', '1-en', '2026-11-29-az',
                                '99999.0-en', '', null]) as v
     where private.buddy_consent_major(v) is not null or private.buddy_consent_language(v) is not null $$,
  'anything else parses to nothing');
select is((select f.required_major from private.consent_floors f where f.purpose = 'buddy_sharing' and f.market = 'all'), 1,
  'the sharing floor is one row for all markets');

select pg_temp.decide('ab', 'score', true, '0.9-en', now() - interval '7 days');
select is(pg_temp.sees('2', 'ba'), 'nothing', 'a major-0 "yes" does not count at a floor of 1');
select pg_temp.decide('ab', 'score', true, 'v1', now() - interval '6 days');
select is(pg_temp.sees('2', 'ba'), 'nothing', 'a version that does not parse does not count');
select pg_temp.decide('ab', 'score', true, '1.0-en', now() - interval '5 days');
select is(pg_temp.sees('2', 'ba'), '72 -', 'a 1.0 "yes" counts');
select lives_ok($$ select private.set_consent_floor('buddy_sharing', 'all', 2, '2.0-az', 'pgTAP 38: a new sharing text', 'test 38') $$,
  'the floor is raised through set_consent_floor, with a sharing version in any language');
select is(pg_temp.sees('2', 'ba') || ', ' || pg_temp.sees('3', 'ca'), 'nothing, nothing', 'below the new floor nothing is shared with anyone');
select pg_temp.decide('ab', 'score', true, '2.0-en', now() - interval '4 days');
select is(pg_temp.sees('2', 'ba'), '72 -', 'agreeing to the new text for B starts B again');
select is(pg_temp.sees('3', 'ca'), 'nothing', 'and not C');
select results_eq($$ select old_required_major, new_required_major, text_version from private.consent_floor_changes
                     where purpose = 'buddy_sharing' order by id desc limit 1 $$, $$ values (1, 2, '2.0-az') $$,
  'the change is in the history');
select throws_ok($$ select private.set_consent_floor('buddy_sharing', 'all', 1, '1.0-en', 'pgTAP 38: lowering', 'test 38') $$,
  '22023', null, 'lowering without an approver is refused');
select throws_ok($$ select private.set_consent_floor('buddy_sharing', 'eu', 3, '3.0-en', 'pgTAP 38: wrong market', 'test 38') $$,
  '22023', null, 'buddy sharing has no floor per market');
select throws_ok($$ select private.set_consent_floor('health_processing', 'all', 3, '3.0-eu', 'pgTAP 38: wrong market', 'test 38') $$,
  '22023', null, 'and health has none for all');
select throws_ok($$ select private.set_consent_floor('buddy_sharing', 'all', 3, '3.0-eu', 'pgTAP 38: wrong version', 'test 38') $$,
  '22023', null, 'a health version does not justify a sharing floor');
select throws_ok($$ select private.set_consent_floor('ai_logging', 'all', 1, '1.0-en', 'pgTAP 38: wrong purpose', 'test 38') $$,
  '22023', null, 'no other purpose has a floor');
select is((select count(*)::int from public.health_consent_floors()), 6, 'the phone''s list of health floors is unchanged');

-- A missing floor means not shared. The guard refuses the delete, so it is off for this check only.
savepoint missing_floor;
alter table private.consent_floors disable trigger guard_write;
delete from private.consent_floors where purpose = 'buddy_sharing';
select is(pg_temp.sees('2', 'ba'), 'nothing', 'with no sharing floor at all, nothing is shared');
rollback to savepoint missing_floor;

-- G8: health information off -----------------------------------------------------------------------------------------------

-- A shares the score and check-ins with B, and the score with C; C's check-in switch is on with no decision, and so is
-- B's steps switch.
select pg_temp.decide('ab', 'checkin', true, '2.0-en', now() - interval '3 days');
select pg_temp.decide('ac', 'score', true, '2.0-az', now() - interval '3 days');
select pg_temp.decide('db', 'score', true, '2.0-ja', now() - interval '3 days');
update public.buddies set share_steps = true where id = 'd3800000-0000-4000-8000-0000000000ab';
insert into public.buddies (id, user_id, buddy_user_id, status, share_score) values
  ('d3800000-0000-4000-8000-0000000000ad', '11111111-1111-1111-1111-111111111111', '44444444-4444-4444-4444-444444444444', 'ended', true);
select pg_temp.decide('ad', 'score', true, '2.0-en', now() - interval '3 days');
select is(pg_temp.sees('2', 'ba') || ', ' || pg_temp.sees('3', 'ca'), '72 true, 72 -', 'before the health "no", B and C see what they may');

-- A raised health floor pauses sharing and changes no switch.
select private.set_consent_floor('health_processing', 'eu', 2, '2.0-eu', 'pgTAP 38: a new health text', 'test 38');
select is(pg_temp.sees('2', 'ba'), 'nothing', 'after the health floor is raised, B gets nothing');
select is(pg_temp.switches_on('ab') + pg_temp.switches_on('ac'), 5, 'and no switch changed');
insert into public.consents (user_id, purpose, consent_version, language, granted, decided_at) values
  ('11111111-1111-1111-1111-111111111111', 'health_processing', '2.0-eu', 'en', true, now() - interval '2 days');
select is(pg_temp.sees('2', 'ba'), '72 true', 'a "yes" to the new health text brings the same items back');
select private.set_consent_floor('health_processing', 'eu', 1, '1.0-eu', 'pgTAP 38: back to 1', 'test 38', 'test 38');

create temporary table before_no on commit drop as select id from public.consents;
select is(pg_temp.push_consents('1', jsonb_build_array(
    pg_temp.health('01', false, now() - interval '1 minute'), pg_temp.health('02', true, now()))), 2,
  'health "no" then "yes" in one push: both are stored');
select is(public.has_consent('health_processing'), true, 'and the "yes" is in force (the claims are still A''s)');
select is(pg_temp.switches_on('ab') + pg_temp.switches_on('ac'), 0, 'every switch of A is off');
select is(pg_temp.sees('2', 'ba') || ', ' || pg_temp.sees('3', 'ca'), 'nothing, nothing', 'no buddy sees anything, although health is on again');
select is(pg_temp.sees('2', 'bd'), '44 -', 'D''s sharing with B is not touched');
select results_eq(
  $$ select right(c.buddy_link_id::text, 2), c.item, c.consent_version, c.language, c.granted from public.consents c
     where c.purpose = 'buddy_sharing' and c.id not in (select id from before_no) order by 1, 2 $$,
  $$ values ('ab', 'checkin', '2.0-en', 'en', false), ('ab', 'score', '2.0-en', 'en', false), ('ac', 'score', '2.0-az', 'az', false) $$,
  'one "no" per item that was on, with the version of the latest decision for that link; none where there was no decision');
select ok((select bool_and(c.decided_at > now() and c.user_id = '11111111-1111-1111-1111-111111111111') from public.consents c
           where c.purpose = 'buddy_sharing' and c.id not in (select id from before_no)),
  'each "no" is A''s own and has the server''s time, not the phone''s');
select is(pg_temp.switches_on('ad'), 1, 'an ended link is left alone, so its 30 days do not start again');

-- A resent "no" that is already stored changes nothing chosen since.
update public.buddies set share_score = true where id = 'd3800000-0000-4000-8000-0000000000ab';
select pg_temp.decide('ab', 'score', true, '2.0-en', clock_timestamp());
select is(pg_temp.push_consents('1', jsonb_build_array(pg_temp.health('01', false, now() - interval '1 minute'))), 1,
  'the same "no" sent again is accepted');
select is(pg_temp.sees('2', 'ba'), '72 -', 'and does not turn off what A chose afterwards');

-- A "no" from a second phone, older than the "yes" in force.
select is(pg_temp.push_consents('1', jsonb_build_array(pg_temp.health('03', false, now() - interval '1 day'))), 1,
  'an older "no" from a second phone is stored');
select is(public.has_consent('health_processing'), true, 'the later "yes" is still in force');
select is(pg_temp.sees('2', 'ba') || ', ' || pg_temp.switches_on('ab'), 'nothing, 0', 'and sharing is off all the same');

-- It never refuses the "no", whatever is stored.
update public.buddies set share_score = true, share_focus = true where id = 'd3800000-0000-4000-8000-0000000000ab';
select pg_temp.decide('ab', 'score', true, 'v1', clock_timestamp());
select is(pg_temp.push_consents('1', jsonb_build_array(pg_temp.health('04', false, now()))), 1,
  'a "no" is stored when the latest sharing version does not parse and another item has no decision');
select results_eq($$ select c.consent_version, c.language, c.granted from public.consents c
    where c.buddy_link_id = 'd3800000-0000-4000-8000-0000000000ab' and c.item = 'score' order by c.decided_at desc limit 1 $$,
  $$ values ('v1', null::text, false) $$, 'the version is copied as it is, with no language');
select is(pg_temp.switches_on('ab'), 0, 'and everything is off');

-- Other decisions do not touch the switches.
update public.buddies set share_score = true where id = 'd3800000-0000-4000-8000-0000000000ab';
select is(pg_temp.push_consents('1', jsonb_build_array(
    jsonb_build_object('id', 'c3800000-0000-4000-8000-0000000000f1', 'purpose', 'ai_logging', 'consent_version', '1.0-en',
      'granted', false, 'decided_at', now()),
    pg_temp.health('05', true, now() + interval '1 second'))), 2, 'an AI "no" and a health "yes" are stored');
select is(pg_temp.switches_on('ab'), 1, 'and change no switch');

-- "Delete my health information" writes no consent row, so it changes no switch.
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
set local role authenticated;
select public.erase_my_health_data(gen_random_uuid());
reset role;
select is(pg_temp.switches_on('ab'), 1, 'Delete my health information keeps the switches');

-- Access and export --------------------------------------------------------------------------------------------------------

select ok(not has_function_privilege('authenticated', 'private.buddy_item_consented(uuid, uuid, text)', 'execute')
  and not has_function_privilege('authenticated', 'private.stop_sharing_on_health_no()', 'execute')
  and not has_function_privilege('authenticated', 'private.shareable_focus_areas()', 'execute'),
  'app users can call none of the new private functions');
set local role service_role;
select is(
  (select count(*)::int from jsonb_array_elements(
     public.export_user_data('11111111-1111-1111-1111-111111111111') -> 'tables' -> 'consents') as r
   where r ->> 'buddy_link_id' is not null),
  (select count(*)::int from public.consents
   where user_id = '11111111-1111-1111-1111-111111111111' and buddy_link_id is not null),
  'the export of A''s decisions has the link id');
reset role;
delete from public.buddies where user_id = '11111111-1111-1111-1111-111111111111';
select ok((select count(*) > 0 from public.consents where buddy_link_id = 'd3800000-0000-4000-8000-0000000000ab'),
  'when the link itself is purged, the decisions stay');

select * from finish();
rollback;
