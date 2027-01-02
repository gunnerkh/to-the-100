#!/usr/bin/env bash
# F10: rolling back 20270104100100_buddy_consent_per_link must not share anything with anyone (Dr. Fatima, 22 Dec 2026).
# The old check has no link: a "yes" for one buddy counts for every buddy whose switch is on. So the rollback turns all
# four switches off for everyone first. Checked here with real rows, which the rollback check in test.sh doesn't have.
# Called by scripts/test.sh with the running database container's name. Everything runs in one rolled-back transaction.
set -euo pipefail

db_container="$1"
target="20270104100100"
cd "$(dirname "$0")/.."

# shellcheck source=lib/docker-timeout.sh
source scripts/lib/docker-timeout.sh

check_sql="
do \$\$
declare
  v_on text;
  v_rows integer;
begin
  select string_agg(b.id::text, ', ' order by b.id) into v_on
  from public.buddies b
  where b.share_score or b.share_steps or b.share_checkin or b.share_focus;
  if v_on is not null then
    raise exception 'buddy rollback: switches still on for links %', v_on;
  end if;
  perform set_config('request.jwt.claims', '{\"sub\":\"ffffffff-0000-4000-8000-00000000e0c0\",\"role\":\"authenticated\"}', true);
  select count(*) into v_rows from public.buddy_shared_status();
  if v_rows > 0 then
    raise exception 'buddy rollback: the buddy without a yes gets % rows', v_rows;
  end if;
  if (select count(*) from public.buddies where id::text like 'ffffffff-0000-4000-8000-00000000e1%'
      and status = 'ended' and updated_at < now() - interval '19 days') <> 1 then
    raise exception 'buddy rollback: the 30 days of the ended link started again';
  end if;
end
\$\$;"

# A shares with B (a "yes" for that link) and has the same switches on for C with no decision for C's link.
{
  echo "begin;"
  # 20270201100000 refuses while a number of drinks is marked as from a log; this transaction is rolled back.
  echo "set local tothe100.accept_log_mark_loss = 'yes';"
  # 20270202100000 refuses while there is time with people.
  echo "set local tothe100.accept_people_time_loss = 'yes';"
  # On the way: 20270108200000 refuses while a check-in has sleep times, 20270113100000 while there are deleted weights,
  # 20270115100000 while a reading has a stored day, 20270117100000 while there are alcohol answers,
  # 20270118100000 while there are readings from the health app.
  echo "set local tothe100.accept_sleep_time_loss = 'yes';"
  echo "set local tothe100.accept_weight_mark_loss = 'yes';"
  echo "set local tothe100.accept_reading_day_loss = 'yes';"
  echo "set local tothe100.accept_alcohol_answer_loss = 'yes';"
  echo "set local tothe100.accept_health_reading_loss = 'yes';"
  cat <<'SQL'
insert into auth.users (id, email)
select ('ffffffff-0000-4000-8000-00000000e0' || n)::uuid, 'buddy-rollback-' || n || '@example.test'
from unnest(array['a0', 'b0', 'c0', 'd0']) as n;
insert into public.user_settings (user_id, consent_market) values ('ffffffff-0000-4000-8000-00000000e0a0', 'eu');
insert into public.consents (user_id, purpose, consent_version, language, granted, decided_at)
values ('ffffffff-0000-4000-8000-00000000e0a0', 'health_processing', '1.0-eu', 'en', true, now() - interval '1 day');
insert into public.score_snapshots (user_id, day, score, measured_count, config_version)
values ('ffffffff-0000-4000-8000-00000000e0a0', current_date, 72, 8, 'v1');
alter table public.buddies disable trigger set_updated_at;
insert into public.buddies
  (id, user_id, buddy_user_id, status, share_score, share_steps, share_checkin, share_focus, updated_at)
select ('ffffffff-0000-4000-8000-00000000e1' || l.n)::uuid, 'ffffffff-0000-4000-8000-00000000e0a0',
       ('ffffffff-0000-4000-8000-00000000e0' || l.n)::uuid, l.status, true, true, true, true, now() - interval '20 days'
from (values ('b0', 'active'), ('c0', 'active'), ('d0', 'ended')) as l (n, status);
alter table public.buddies enable trigger set_updated_at;
insert into public.consents (user_id, purpose, item, buddy_link_id, consent_version, granted, decided_at)
select 'ffffffff-0000-4000-8000-00000000e0a0', 'buddy_sharing', i, 'ffffffff-0000-4000-8000-00000000e1b0', '1.0-en', true,
       now() - interval '1 hour'
from unnest(array['score', 'steps', 'checkin', 'focus']) as i;
SQL
  for down in $(ls supabase/rollbacks/*.down.sql | sort -r); do
    [[ "$(basename "$down")" < "$target" ]] && break
    cat "$down"
  done
  echo "$check_sql"
  for up in $(ls supabase/migrations/*.sql | sort); do
    [[ "$(basename "$up")" < "$target" ]] || cat "$up"
  done
  echo "rollback;"
} | docker_psql "$db_container" -o /dev/null

echo "ok   buddy rollback (every sharing switch is off before the old consent check comes back; it re-applies)"
