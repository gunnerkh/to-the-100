-- RF-82 (Dr. Fatima, #218 review; migration 20261228100000): a buddy never sees progress on a Smoke-free or Alcohol
-- focus. With "Focus progress" shared, B sees A's day count for a Sleep focus, and null (no number) once A's latest
-- focus is smokeFree or alcohol, even with marked days. A = 1111... (owner), B = 2222... (A's buddy).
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
insert into public.consents (user_id, purpose, item, consent_version, granted, decided_at) values
  ('11111111-1111-1111-1111-111111111111', 'buddy_sharing', 'focus', 'v1', true, now() - interval '1 hour');
insert into public.buddies (user_id, buddy_user_id, share_focus) values
  ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', true);

insert into public.focus (user_id, week_start, pillar, action) values
  ('11111111-1111-1111-1111-111111111111', current_date - 2, 'sleep', 'sleep.sameBedtime');
insert into public.focus_days (user_id, week_start, day, action, source, marked_on) values
  ('11111111-1111-1111-1111-111111111111', current_date - 2, current_date - 1, 'sleep.sameBedtime', 'tap', current_date - 1),
  ('11111111-1111-1111-1111-111111111111', current_date - 2, current_date, 'sleep.sameBedtime', 'tap', current_date);

create temporary table seen (pillar text primary key, days smallint, rows int, numbers int) on commit drop;
grant select, insert on seen to authenticated;

-- What B sees for today, as B.
create function pg_temp.look(p text) returns void language sql as $$
  select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
  set local role authenticated;
  insert into seen select p,
    (select focus_progress_days from public.shared_status
     where owner_id = '11111111-1111-1111-1111-111111111111' and day = current_date),
    (select count(*)::int from public.shared_status where owner_id = '11111111-1111-1111-1111-111111111111'),
    (select count(focus_progress_days)::int from public.shared_status
     where owner_id = '11111111-1111-1111-1111-111111111111');
  reset role;
$$;

select pg_temp.look('sleep');
update public.focus set pillar = 'smokeFree', action = 'smokeFree.delayFirst'
  where user_id = '11111111-1111-1111-1111-111111111111';
update public.focus_days set action = 'smokeFree.delayFirst' where user_id = '11111111-1111-1111-1111-111111111111';
select pg_temp.look('smokeFree');
update public.focus set pillar = 'alcohol', action = 'alcohol.dryDay'
  where user_id = '11111111-1111-1111-1111-111111111111';
update public.focus_days set action = 'alcohol.dryDay' where user_id = '11111111-1111-1111-1111-111111111111';
select pg_temp.look('alcohol');

select is((select days::int from seen where pillar = 'sleep'), 2, 'Sleep focus: B sees 2 days');
select is((select days from seen where pillar = 'smokeFree'), null::smallint,
  'Smoke-free focus with 2 marked days: B sees no number');
select is((select days from seen where pillar = 'alcohol'), null::smallint,
  'Alcohol focus with 2 marked days: B sees no number');
select is((select count(distinct rows)::int from seen), 1, 'B still gets the same 7 days of rows (nothing else hidden)');
select is((select rows from seen where pillar = 'alcohol'), 7, 'one row per day for the last 7 days');
select is((select numbers from seen where pillar = 'smokeFree'), 0, 'Smoke-free: no number on any of the 7 days');
select is((select numbers from seen where pillar = 'alcohol'), 0, 'Alcohol: no number on any of the 7 days');
select hasnt_column('public', 'shared_status', 'pillar', 'the focus area is never in the buddy view');

select * from finish();
rollback;
