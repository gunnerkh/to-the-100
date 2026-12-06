-- RF-18 (review sprint 5 Dec 2026, P1; Dr. Fatima's ruling 2026-12-06, section 4.2): product events get an allow-list,
-- a 13-month retention, and are deleted with "Delete my health information" (health-revealing names) and when the
-- product-improvement consent is withdrawn (all of them). Must merge before the app sends any new event (RF-22).
--
--   1. private.event_names: the only names public.events accepts (foreign key). Neutral names only: a name that
--      reveals a health area or fact ("drinks_logged", "quit_mode_opened") is never added (compliance 3.6).
--      `reveals_health` marks names that show the person stored health data, i.e. a row in a table that "Delete my
--      health information" erases (registry erase_with_health). Adding a name is a migration with a reviewer.
--   2. Retention: 13 months from the server's insert time (events are write-once, so updated_at is the insert time,
--      stamped by the server trigger, never the phone's clock). private.purge_expired_rows gets an events step and
--      keeps running daily (20261203100000).
--   3. public.erase_my_health_data also deletes the caller's events whose name reveals health. Account deletion
--      already removes every event (registry and on delete cascade).
--   4. A withdrawal of product_improvement that is the person's latest decision deletes all their stored events
--      (GDPR Art. 17(1)(b)). The insert policy already refuses new events without the consent.
--   5. The table comment no longer says "pseudonymised": rows carry user_id, so they are linked to the account.
--   6. (Hirao's review of #239) A push that carries a health epoch older than the person's latest erase cannot store a
--      health-revealing event: phone B could otherwise push a queued reading_saved after phone A's erase and bring it
--      back. sync_push refuses the push for a health table (PT409); events are not a health table, so the check is
--      per row: health_erase_conflict records the push's epoch for the transaction and a trigger on events refuses
--      a health-revealing name when it is behind (rejected as 'invalid'; neutral names in the same push are stored).
--      sync_push itself is not replaced, so RF-15's owner change is untouched.
--   7. An index on events (updated_at) for the daily purge.
--
-- No new user data table: event_names holds no personal data, so export and deletion are unchanged.
-- pgTAP: 26_events_allow_list_and_retention. Rollback: supabase/rollbacks/20261220100000_events_allow_list.down.sql

-- 1. The allow-list ---------------------------------------------------------------------------------------------------

create table private.event_names (
  name text primary key check (name ~ '^[a-z][a-z0-9_]{1,47}$'),
  reveals_health boolean not null,
  description text not null check (char_length(description) between 1 and 200)
);
alter table private.event_names enable row level security;
revoke all on private.event_names from public, anon, authenticated;
comment on table private.event_names is
  'RF-18: the neutral product event names public.events accepts. reveals_health: erased with health data.';

-- sync_change_parked is the one event the app sends today (architecture 5.3.2). The other five are RF-22's, with F7's
-- reading_saved (ruling 4.2.1); RF-22 may rename them in its own migration before the app sends any of them.
insert into private.event_names (name, reveals_health, description) values
  ('sync_change_parked', false, 'A synced change was parked on the phone (no table, reason or value)'),
  ('first_score_seen', true, 'The first score was shown (a score is stored health data)'),
  ('checkin_completed', true, 'A daily check-in was finished with Done'),
  ('weekly_review_completed', true, 'A weekly review was finished'),
  ('focus_day_counted', true, 'A focus day was counted'),
  ('reading_saved', true, 'A health number reading was saved (F7)');

-- Any event already stored with another name would block the foreign key: the app has sent only sync_change_parked,
-- so the migration fails loudly rather than deleting anything if that is not so.
alter table public.events
  add constraint events_name_allowed foreign key (name) references private.event_names (name) on delete restrict;

-- 2. Retention ---------------------------------------------------------------------------------------------------------

create function private.events_retention()
returns interval
language sql
immutable
set search_path = ''
as $$
  select interval '13 months';
$$;

-- One batch of events older than the retention, any user. Returns the number of rows deleted.
create function private.purge_events_batch(p_batch_size integer default 1000)
returns integer
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_count integer;
begin
  if p_batch_size is null or p_batch_size < 1 or p_batch_size > 10000 then
    raise exception 'batch size must be between 1 and 10000' using errcode = '22023';
  end if;
  delete from public.events
  where id in (
    select e.id from public.events as e
    where e.updated_at < now() - private.events_retention()
    limit p_batch_size);
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;
-- 7: the purge reads by updated_at across all users.
create index events_updated_at_idx on public.events (updated_at);

revoke all on function private.events_retention() from public, anon, authenticated;
revoke all on function private.purge_events_batch(integer) from public, anon, authenticated;

-- As in 20261203100000_purge_job, plus the events step.
create or replace procedure private.purge_expired_rows(p_batch_size integer default 1000)
language plpgsql
as $$
declare
  v_table text;
  v_count integer;
begin
  for v_table in
    select c.relname::text
    from pg_catalog.pg_class as c
    join pg_catalog.pg_namespace as n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' and public.sync_table_mode(c.relname::text) is not null
    order by c.relname
  loop
    loop
      v_count := private.purge_tombstones_batch(v_table, p_batch_size);
      commit;
      exit when v_count < p_batch_size;
    end loop;
  end loop;
  loop
    v_count := private.purge_ai_log_attempts_batch(p_batch_size);
    commit;
    exit when v_count < p_batch_size;
  end loop;
  -- RF-18: product events older than 13 months (server insert time).
  loop
    v_count := private.purge_events_batch(p_batch_size);
    commit;
    exit when v_count < p_batch_size;
  end loop;
end;
$$;

revoke all on procedure private.purge_expired_rows(integer) from public, anon, authenticated;

-- 3. "Delete my health information" ----------------------------------------------------------------------------------

-- As in 20261209100000_health_erase_and_account_deletion, plus the health-revealing events.
create or replace function public.erase_my_health_data()
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_epoch integer;
  v_entry record;
begin
  if v_user is null then
    raise exception 'erase_my_health_data needs a signed-in user' using errcode = '42501';
  end if;

  -- First, so a running push finishes before the deletes and a later push sees the new epoch.
  insert into private.health_epochs as e (user_id, epoch, erased_at)
  values (v_user, 1, now())
  on conflict (user_id) do update set epoch = e.epoch + 1, erased_at = now()
  returning e.epoch into v_epoch;

  for v_entry in
    select r.table_name, r.user_column
    from private.user_data_tables r
    where r.table_schema = 'public' and r.erase_with_health
    order by r.table_name
  loop
    execute format('delete from public.%I where %I = $1', v_entry.table_name, v_entry.user_column)
    using v_user;
  end loop;

  -- RF-18 (Dr. Fatima 2026-12-06, 4.2 condition 2): events that show the person stored health data go too. The
  -- other events stay (they are not health data); account deletion removes all of them.
  delete from public.events ev
  where ev.user_id = v_user
    and ev.name in (select n.name from private.event_names n where n.reveals_health);

  -- Wheelchair use goes back to unanswered (null), never "No", so Activity asks again before it scores steps.
  update public.profile set wheelchair = null
  where user_id = v_user and wheelchair is not null and not deleted;

  return v_epoch;
end;
$$;
revoke all on function public.erase_my_health_data() from public, anon;
grant execute on function public.erase_my_health_data() to authenticated;

-- 4. Withdrawal deletes the events -------------------------------------------------------------------------------------

create function private.delete_events_on_withdrawal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Only when this withdrawal is the latest decision (an older one that syncs late changes nothing), as has_consent
  -- orders them.
  if coalesce((
       select c.granted
       from public.consents c
       where c.user_id = new.user_id
         and c.purpose = 'product_improvement'
         and c.item is null
         and not c.deleted
       order by c.decided_at desc, c.updated_at desc
       limit 1), false) = false then
    delete from public.events where user_id = new.user_id;
  end if;
  return null;
end;
$$;
revoke all on function private.delete_events_on_withdrawal() from public, anon, authenticated;

create trigger delete_events_on_withdrawal
  after insert on public.consents
  for each row
  when (new.purpose = 'product_improvement' and new.item is null and not new.granted and not new.deleted)
  execute function private.delete_events_on_withdrawal();

-- 6. An old health epoch cannot bring back a health-revealing event -------------------------------------------------------

-- As in 20261209100000_health_erase_and_account_deletion, plus: a push (p_for_write) records the epoch it carries for
-- the rest of the transaction, for private.refuse_stale_health_event. Every push calls this before any row is written,
-- so a stale value from an earlier call in the same transaction is always overwritten.
create or replace function public.health_erase_conflict(p_table text, p_health_epoch integer, p_for_write boolean default false)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_epoch integer;
begin
  if p_for_write then
    perform set_config('tothe100.push_health_epoch', coalesce(p_health_epoch, 0)::text, true);
  end if;
  if v_user is null then
    return null;
  end if;
  if not exists (
    select 1 from private.user_data_tables r
    where r.table_schema = 'public' and r.table_name = p_table and r.erase_with_health
  ) then
    return null;
  end if;

  if p_for_write then
    insert into private.health_epochs (user_id) values (v_user) on conflict (user_id) do nothing;
    select e.epoch into v_epoch from private.health_epochs e where e.user_id = v_user for share;
  else
    select e.epoch into v_epoch from private.health_epochs e where e.user_id = v_user;
  end if;

  if coalesce(v_epoch, 0) > coalesce(p_health_epoch, 0) then
    return v_epoch;
  end if;
  return null;
end;
$$;
revoke all on function public.health_erase_conflict(text, integer, boolean) from public, anon;
grant execute on function public.health_erase_conflict(text, integer, boolean) to authenticated;

-- Refuses a health-revealing event from a push whose epoch is behind the person's latest erase. The error is an
-- integrity violation, so sync_push rejects only that row as 'invalid' and stores the rest. The phone learns of the
-- erase on its next health push or pull (PT409) and erases its own copy. An insert outside sync_push (no recorded
-- epoch: service role, tests) is not checked.
create function private.refuse_stale_health_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_push_epoch text := nullif(current_setting('tothe100.push_health_epoch', true), '');
  v_epoch integer;
begin
  if v_push_epoch is null
     or not exists (select 1 from private.event_names n where n.name = new.name and n.reveals_health) then
    return new;
  end if;
  -- Locked like health_erase_conflict: an erase running now finishes first (and this sees its epoch), or waits for
  -- this push and then deletes the row.
  insert into private.health_epochs (user_id) values (new.user_id) on conflict (user_id) do nothing;
  select e.epoch into v_epoch from private.health_epochs e where e.user_id = new.user_id for share;
  if coalesce(v_epoch, 0) > v_push_epoch::integer then
    raise exception 'health_erased' using errcode = '23514', detail = v_epoch::text;
  end if;
  return new;
end;
$$;
revoke all on function private.refuse_stale_health_event() from public, anon, authenticated;

create trigger refuse_stale_health_event
  before insert on public.events
  for each row
  execute function private.refuse_stale_health_event();

-- 5. The comment ---------------------------------------------------------------------------------------------------------

comment on table public.events is
  'Product events, linked to the account by user_id (personal data, not pseudonymised). Names from '
  'private.event_names only; written only with product_improvement consent; kept 13 months (RF-18).';
