-- RF-82 (Dr. Fatima, #218 review) and F10 gap G7: a buddy sees focus progress only for an allow-list of areas. With
-- "Focus progress" shared, B sees A's day count for a Sleep focus, and nothing once A's latest focus is one of the five
-- areas that are never shown, even with marked days. A = 1111... (owner), B = 2222... (A's buddy).
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@example.test'),
  ('22222222-2222-2222-2222-222222222222', 'b@example.test');
insert into public.user_settings (user_id, consent_market)
  select u.id, 'eu' from auth.users u;
insert into public.consents (user_id, purpose, consent_version, language, granted, decided_at)
  select u.id, 'health_processing', '1.0-eu', 'en', true, now() - interval '1 day' from auth.users u;
insert into public.consents (user_id, purpose, item, buddy_link_id, consent_version, granted, decided_at)
  select '11111111-1111-1111-1111-111111111111', 'buddy_sharing', i.item, 'd0000000-0000-4000-8000-0000000000ab', '1.0-en',
    true, now() - interval '1 hour'
  from (values ('focus'), ('score')) as i (item);
insert into public.buddies (id, user_id, buddy_user_id, share_focus, share_score) values
  ('d0000000-0000-4000-8000-0000000000ab', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', true, true),
  ('d0000000-0000-4000-8000-0000000000ba', '22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', false, false);

insert into public.score_snapshots (user_id, day, score, measured_count, config_version) values
  ('11111111-1111-1111-1111-111111111111', current_date, 72, 8, 'v1');
-- An older focus that may be shown, still inside its longest week, then the latest one, whose area each check sets.
insert into public.focus (user_id, week_start, pillar, action) values
  ('11111111-1111-1111-1111-111111111111', current_date - 6, 'food', 'food.extraVegetables'),
  ('11111111-1111-1111-1111-111111111111', current_date - 2, 'sleep', 'test.action');
insert into public.focus_days (user_id, week_start, day, action, source, marked_on) values
  ('11111111-1111-1111-1111-111111111111', current_date - 6, current_date - 5, 'food.extraVegetables', 'tap', current_date - 5),
  ('11111111-1111-1111-1111-111111111111', current_date - 2, current_date - 1, 'test.action', 'tap', current_date - 1),
  ('11111111-1111-1111-1111-111111111111', current_date - 2, current_date, 'test.action', 'tap', current_date);

create temporary table seen (pillar text, moved boolean, last_day date, days smallint, score smallint,
  primary key (pillar, moved)) on commit drop;
grant select, insert on seen to authenticated;

-- What B sees when A's latest focus has this area, as B.
create function pg_temp.look(p_pillar text, p_moved boolean) returns void language sql as $$
  update public.focus set pillar = p_pillar
    where user_id = '11111111-1111-1111-1111-111111111111' and week_start = current_date - 2;
  select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
  set local role authenticated;
  insert into seen select p_pillar, p_moved, s.last_day, s.focus_progress_days, s.score from public.shared_status s;
  reset role;
$$;
create temporary table areas on commit drop as
  select unnest(array['activity', 'food', 'fitness', 'sleep', 'healthNumbers', 'smokeFree', 'familyFriends', 'alcohol',
                      'body', 'mood', 'purpose']) as pillar;

select pg_temp.look(pillar, false) from areas;
-- Again with a focus day on the day after the server's date (RF-104).
insert into public.focus_days (user_id, week_start, day, action, source, marked_on) values
  ('11111111-1111-1111-1111-111111111111', current_date - 2, current_date + 1, 'test.action', 'tap', current_date + 1);
select pg_temp.look(pillar, true) from areas;

select set_eq(
  $$ select pillar, days::int from seen where not moved and days is not null $$,
  $$ values ('activity', 2), ('food', 2), ('fitness', 2), ('sleep', 2), ('familyFriends', 2), ('purpose', 2) $$,
  'progress is shown for the six areas on the allow-list, with 2 days counted');
select set_eq(
  $$ select pillar from seen where not moved and days is null $$,
  $$ values ('smokeFree'), ('alcohol'), ('mood'), ('body'), ('healthNumbers') $$,
  'Smoke-free, Alcohol, Mood, Body and Health numbers give no number, not even the older Food focus''s');
select is((select count(*)::int from seen where score = 72), 22, 'the shared score is there whatever the focus');
select set_eq(
  $$ select pillar from seen where moved and last_day = current_date + 1 $$,
  $$ values ('activity'), ('food'), ('fitness'), ('sleep'), ('familyFriends'), ('purpose') $$,
  'a focus day on the next day moves the window for the six areas');
select set_eq(
  $$ select pillar from seen where moved and last_day = current_date $$,
  $$ values ('smokeFree'), ('alcohol'), ('mood'), ('body'), ('healthNumbers') $$,
  'and never for a hidden area, so the window does not give it away');
select set_eq($$ select pillar from areas $$, $$ select unnest(private.pillar_ids()) $$,
  'the 11 areas above are the areas a focus can have');
select hasnt_column('public', 'shared_status', 'pillar', 'the focus area is never in the buddy view');
select hasnt_column('public', 'shared_status', 'owner_id', 'the owner''s account id is never in the buddy view');

select * from finish();
rollback;
