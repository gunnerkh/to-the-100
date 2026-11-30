-- Rollback of 20261206100000_weekly_review_sync.sql. DESTROYS the server copy of typed weights
-- (periodic_answers rows with answer_type 'weight') and caps focus progress above 7 days at 7,
-- because the old checks cannot hold them. Phones keep their own copies; a re-pushed weight is
-- rejected as invalid (and parked) until the migration is re-applied. Buddies go back to the
-- 7-day focus join (an 8-10 day focus week loses its last days, a short one can show two rows).
delete from public.periodic_answers where answer_type = 'weight';
alter table public.periodic_answers drop constraint periodic_answers_weight_range_check;
alter table public.periodic_answers drop constraint periodic_answers_answer_type_check;
alter table public.periodic_answers add constraint periodic_answers_answer_type_check
  check (answer_type in ('who5', 'purpose', 'close_people', 'groups', 'waist'));
comment on column public.periodic_answers.value is null;

update public.focus set progress_days = 7 where progress_days > 7;
alter table public.focus drop constraint focus_progress_days_check;
alter table public.focus add constraint focus_progress_days_check
  check (progress_days between 0 and 7);

create or replace function public.buddy_shared_status()
returns table (
  owner_id uuid,
  day date,
  score smallint,
  steps integer,
  checkin_done boolean,
  focus_progress_days smallint
)
language sql
stable
security definer
set search_path = ''
as $$
  with links as (
    select
      b.user_id as owner_id,
      b.share_score and private.buddy_item_consented(b.user_id, 'score') as score_on,
      b.share_steps and private.buddy_item_consented(b.user_id, 'steps') as steps_on,
      b.share_checkin and private.buddy_item_consented(b.user_id, 'checkin') as checkin_on,
      b.share_focus and private.buddy_item_consented(b.user_id, 'focus') as focus_on
    from public.buddies b
    where b.buddy_user_id = (select auth.uid())
      and b.status = 'active'
      and not b.deleted
  ),
  days as (
    select g::date as day
    from generate_series(current_date - 6, current_date, interval '1 day') as g
  )
  select
    l.owner_id,
    d.day,
    case when l.score_on then s.score end,
    case when l.steps_on then h.steps end,
    case when l.checkin_on then c.id is not null end,
    case when l.focus_on then f.progress_days end
  from links l
  cross join days d
  left join public.score_snapshots s
    on s.user_id = l.owner_id and s.day = d.day and not s.deleted
  left join public.health_daily h
    on h.user_id = l.owner_id and h.day = d.day and not h.deleted
  left join public.checkins c
    on c.user_id = l.owner_id and c.day = d.day and not c.deleted
  left join public.focus f
    on f.user_id = l.owner_id and f.week_start > d.day - 7 and f.week_start <= d.day
       and not f.deleted
  where l.score_on or l.steps_on or l.checkin_on or l.focus_on;
$$;
revoke all on function public.buddy_shared_status() from public, anon;
grant execute on function public.buddy_shared_status() to authenticated;

drop function public.focus_week_max_days();

delete from supabase_migrations.schema_migrations where version = '20261206100000';
