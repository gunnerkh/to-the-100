-- RF-261 (migration 20270120100000): the third part of a pull cursor says up to when deletes are known, and a cursor expires
-- only when that and its position are both more than 29 days old. now() doesn't move inside this transaction, so times are
-- given as "how long ago" and a cursor from an earlier sync is written by hand. A = 1111....
-- Not here: the grants (05, 36), a cursor of two parts on both sides of 29 days (34), the rollback
-- (scripts/test-cursor-rollback.sh).
begin;
create extension if not exists pgtap with schema extensions;
select plan(35);

insert into auth.users (id, email) values ('11111111-1111-1111-1111-111111111111', 'a@example.test');
insert into public.user_settings (user_id, consent_market) values ('11111111-1111-1111-1111-111111111111', 'eu');
insert into public.consents (user_id, purpose, consent_version, language, granted, decided_at)
  values ('11111111-1111-1111-1111-111111111111', 'health_processing', '1.0-eu', 'en', true, now() - interval '1 day');
insert into public.checkins (id, user_id, day, mood) values
  ('55000000-0000-4000-8000-000000000001', '11111111-1111-1111-1111-111111111111', '2026-10-01', 3),
  ('55000000-0000-4000-8000-000000000002', '11111111-1111-1111-1111-111111111111', '2026-10-02', 3),
  ('55000000-0000-4000-8000-000000000003', '11111111-1111-1111-1111-111111111111', '2026-10-03', 3);

-- Helpers ------------------------------------------------------------------------------------------------------------------

-- A time as the cursor writes it. A negative age is in the future.
create function pg_temp.ago(p_age interval) returns text language sql as $$
  select to_char((now() - p_age) at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"');
$$;
create function pg_temp.id(p_n integer) returns text language sql as $$
  select '55000000-0000-4000-8000-00000000000' || p_n;
$$;
-- The cursor after row p_n, with the third part when one is given.
create function pg_temp.cursor_at(p_age interval, p_n integer, p_known interval default null) returns text language sql as $$
  select pg_temp.ago(p_age) || ',' || pg_temp.id(p_n) || coalesce(',' || pg_temp.ago(p_known), '');
$$;
create function pg_temp.age_row(p_n integer, p_age interval) returns void language plpgsql as $$
begin
  alter table public.checkins disable trigger user;
  update public.checkins set updated_at = now() - p_age where id = pg_temp.id(p_n)::uuid;
  alter table public.checkins enable trigger user;
end;
$$;
create function pg_temp.pull(p_cursor text, p_limit integer default 500, p_table text default 'checkins') returns jsonb language plpgsql as $$
declare
  v_page jsonb;
begin
  perform set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
  perform set_config('role', 'authenticated', true);
  v_page := public.sync_pull(p_table, p_cursor, p_limit, 0);
  perform set_config('role', 'none', true);
  return v_page;
end;
$$;
-- What a page says: the last digit of each row's id, whether more follow, whether the cursor expired, the next cursor.
create function pg_temp.said(p_page jsonb) returns jsonb language sql as $$
  select jsonb_build_array(
    (select coalesce(string_agg(right(r.value ->> 'id', 1), '' order by r.ordinality), '')
     from jsonb_array_elements(p_page -> 'records') with ordinality as r),
    p_page -> 'has_more', p_page -> 'cursor_expired', p_page -> 'next_cursor');
$$;
create function pg_temp.page(p_rows text, p_more boolean, p_next text) returns jsonb language sql as $$
  select jsonb_build_array(p_rows, p_more, false, p_next);
$$;

-- 1. A table whose rows are all old ----------------------------------------------------------------------------------------

select pg_temp.age_row(n, make_interval(days => 41 - n)) from generate_series(1, 3) as n;

select is(pg_temp.said(pg_temp.pull(null)), pg_temp.page('123', false, pg_temp.cursor_at('38 days', 3, '0')),
  'a full pull of old rows: the position is the last row, and deletes are known up to now');
select matches(pg_temp.pull(null) ->> 'next_cursor',
  '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z,55000000-0000-4000-8000-000000000003,\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$',
  'both times are in UTC with six decimals');
select is(pg_temp.said(pg_temp.pull(pg_temp.pull(null) ->> 'next_cursor')), pg_temp.page('', false, pg_temp.cursor_at('38 days', 3, '0')),
  'the next sync goes on from it: nothing new, and no new full pull');

-- The endless download: page 2 was called expired.
select is(pg_temp.said(pg_temp.pull(null, 1)), pg_temp.page('1', true, pg_temp.cursor_at('40 days', 1, '0')),
  'the first page of a full pull: deletes are known up to its start');
select is(pg_temp.said(pg_temp.pull(pg_temp.pull(null, 1) ->> 'next_cursor', 1)), pg_temp.page('2', true, pg_temp.cursor_at('39 days', 2, '0')),
  'its second page comes, although the position is 40 days old');
-- The same download two days later, so that "kept" and "now" differ.
select is(pg_temp.said(pg_temp.pull(pg_temp.cursor_at('40 days', 1, '2 days'), 1)), pg_temp.page('2', true, pg_temp.cursor_at('39 days', 2, '2 days')),
  'a page in the middle keeps the third part as it came');
select is(pg_temp.said(pg_temp.pull(pg_temp.cursor_at('39 days', 2, '2 days'), 1)), pg_temp.page('3', false, pg_temp.cursor_at('38 days', 3, '0')),
  'the last page sets it to now');

-- A download that stopped halfway.
select is(pg_temp.said(pg_temp.pull(pg_temp.cursor_at('40 days', 1, '28 days'), 1)), pg_temp.page('2', true, pg_temp.cursor_at('39 days', 2, '28 days')),
  'stopped for 28 days: it goes on');
select is(pg_temp.pull(pg_temp.cursor_at('40 days', 1, '30 days'), 1),
  '{"records": [], "next_cursor": null, "has_more": false, "cursor_expired": true}'::jsonb,
  'stopped for 30 days: expired');

-- 2. When a cursor expires -------------------------------------------------------------------------------------------------

select is(pg_temp.pull(pg_temp.cursor_at(c.place, 3, c.known)) -> 'cursor_expired', to_jsonb(c.expired), c.what)
from (values
  (1, interval '40 days', interval '30 days', true, 'both old: expired'),
  (2, interval '40 days', interval '29 days 1 second', true, 'both just past 29 days: expired'),
  (3, interval '40 days', interval '29 days', false, 'the third part exactly 29 days old: not expired'),
  (4, interval '40 days', interval '1 hour', false, 'only the position old: not expired'),
  (5, interval '28 days', interval '40 days', false, 'only the third part old: not expired'),
  (6, interval '28 days', interval '1 hour', false, 'both young: not expired'),
  (7, interval '40 days', null, true, 'two parts, old: expired'),
  (8, interval '28 days', null, false, 'two parts, young: not expired'),
  (9, interval '40 days', interval '-1 day', true, 'a third part in the future says nothing: an old position is expired'),
  (10, interval '28 days', interval '-1 day', false, 'and a young one is not')
) as c (n, place, known, expired, what)
order by c.n;

select is(pg_temp.pull(pg_temp.cursor_at('40 days', 3)),
  '{"records": [], "next_cursor": null, "has_more": false, "cursor_expired": true}'::jsonb,
  'a two-part cursor, 40 days old, of a quiet table: expired, and no new cursor');

-- 3. A cursor of two parts, from before the migration, and a quiet table ---------------------------------------------------

select pg_temp.age_row(1, '20 days'), pg_temp.age_row(2, '10 days'), pg_temp.age_row(3, '5 days');

select is(pg_temp.said(pg_temp.pull(pg_temp.cursor_at('28 days', 9), 1)), pg_temp.page('1', true, pg_temp.cursor_at('20 days', 1)),
  'two parts, more pages follow: no third part yet');
select is(pg_temp.said(pg_temp.pull(pg_temp.cursor_at('10 days', 2), 1)), pg_temp.page('3', false, pg_temp.cursor_at('5 days', 3, '0')),
  'two parts, the last page: it gets one');
select is(pg_temp.said(pg_temp.pull(pg_temp.cursor_at('5 days', 3))), pg_temp.page('', false, pg_temp.cursor_at('5 days', 3, '0')),
  'two parts, nothing new: it gets one too');
select is(pg_temp.said(pg_temp.pull(pg_temp.cursor_at('5 days', 3, '23 hours'))), pg_temp.page('', false, pg_temp.cursor_at('5 days', 3, '23 hours')),
  'nothing new for 23 hours: the cursor stays the same');
select is(pg_temp.said(pg_temp.pull(pg_temp.cursor_at('5 days', 3, '25 hours'))), pg_temp.page('', false, pg_temp.cursor_at('5 days', 3, '0')),
  'nothing new for 25 hours: deletes are known up to now');
select is(pg_temp.said(pg_temp.pull(pg_temp.cursor_at('5 days', 3, '-1 day'))), pg_temp.page('', false, pg_temp.cursor_at('5 days', 3, '0')),
  'a third part in the future is replaced');
select is(pg_temp.said(pg_temp.pull(null, 500, 'tobacco')), pg_temp.page('', false, null),
  'a table without a row: the cursor stays null');

-- 4. Nothing is skipped ----------------------------------------------------------------------------------------------------

insert into public.checkins (id, user_id, day, mood)
  values ('55000000-0000-4000-8000-000000000004', '11111111-1111-1111-1111-111111111111', '2026-10-04', 3);
select is(pg_temp.said(pg_temp.pull(pg_temp.cursor_at('5 days', 3))), pg_temp.page('', false, pg_temp.cursor_at('5 days', 3, '0')),
  'a row younger than the settle window is held back, and the position doesn''t pass it');
select pg_temp.age_row(4, '11 seconds');
select is(pg_temp.said(pg_temp.pull(pg_temp.cursor_at('5 days', 3, '0'))), pg_temp.page('4', false, pg_temp.cursor_at('11 seconds', 4, '0')),
  'it comes with the next pull, although the third part is later than the row');

update public.checkins set deleted = true where id = pg_temp.id(1)::uuid;
select pg_temp.age_row(1, '1 minute');
select is(pg_temp.pull(pg_temp.cursor_at('5 days', 3, '1 hour')) #> '{records,0}' ->> 'id', pg_temp.id(1),
  'a row deleted after the third part comes with the next pull');
select is(pg_temp.pull(pg_temp.cursor_at('5 days', 3, '1 hour')) #> '{records,0,deleted}', 'true'::jsonb, 'as a deleted one');

-- 5. What is refused, and the time zone ------------------------------------------------------------------------------------

select throws_ok(format('select pg_temp.pull(%L)', pg_temp.cursor_at('5 days', 3) || ',soon'), '22023', 'invalid sync cursor',
  'a third part that is no time is refused, like any other bad cursor');

set local timezone to 'Asia/Tokyo';
select is(pg_temp.said(pg_temp.pull(pg_temp.cursor_at('5 days', 3, '23 hours'), 1)) ->> 3, pg_temp.cursor_at('1 minute', 1, '23 hours'),
  'the cursor is in UTC whatever the time zone of the connection');

-- 6. The real page size: a new phone, 505 rows, and the 500th is 100 days old ----------------------------------------------

insert into public.checkins (id, user_id, day, mood)
  select gen_random_uuid(), '11111111-1111-1111-1111-111111111111', '2024-01-01'::date + n, 3 from generate_series(1, 501) as n;
alter table public.checkins disable trigger user;
update public.checkins set updated_at = now() - interval '100 days' + make_interval(secs => day - '2024-01-01'::date)
where day < '2026-01-01';
alter table public.checkins enable trigger user;

create temporary table pages (n integer primary key, page jsonb) on commit drop;
insert into pages values (1, pg_temp.pull(null));
insert into pages select 2, pg_temp.pull(page ->> 'next_cursor') from pages where n = 1;
select is((select jsonb_build_array(jsonb_array_length(page -> 'records'), page -> 'has_more') from pages where n = 1), '[500, true]'::jsonb,
  'the first page is full, and more follow');
select is((select jsonb_build_array(jsonb_array_length(page -> 'records'), page -> 'has_more', page -> 'cursor_expired') from pages where n = 2),
  '[5, false, false]'::jsonb, 'the second page brings the rest: the download ends');

select * from finish();
rollback;
