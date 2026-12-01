-- F15 "Export my data", server part (F15 plan section 4, compliance 3.5, GDPR Art. 15 and 20).
--
-- public.export_data_document(p_user_id): the readable document the export-data edge function returns. It wraps
-- public.export_user_data (unchanged: every registered table with include_in_export, tombstones included, rows as
-- stored) and adds a format header and the time of the last "Delete my health information" (erased_at, decision 53),
-- which is the user's own data and explains why older days are missing. One statement, so every table is read from the
-- same snapshot: an erase that commits during an export is either wholly in it or wholly absent.
--
-- Health erase: erase_my_health_data hard-deletes the erased rows (tombstones too), so they cannot appear here; pgTAP 15
-- checks it. Nothing is filtered by date: a row written after the erase is the user's data and must be exported.
--
-- Security invoker, executable by service_role only (the edge function, after it verified the user's token). The
-- account fields (email, created and last sign-in times, sign-in methods) are added by the edge function from Supabase
-- Auth's answer, so this function never reads auth.users.
-- Rollback: supabase/rollbacks/20261210100000_export_data_document.down.sql

create function public.export_data_document(p_user_id uuid)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'format', 'tothe100-server-export',
    'formatVersion', 1,
    'exportedAt', d.doc -> 'exported_at',
    'userId', p_user_id,
    'healthErase', jsonb_build_object(
      'erasedAt', (select e.erased_at from private.health_epochs e where e.user_id = p_user_id)
    ),
    'tables', d.doc -> 'tables'
  )
  from (select public.export_user_data(p_user_id) as doc) as d
  where p_user_id is not null;
$$;
comment on function public.export_data_document(uuid) is
  'Export my data (F15 4): export_user_data plus a format header and the health erase time. Service role only.';

revoke all on function public.export_data_document(uuid) from public, anon, authenticated;
grant execute on function public.export_data_document(uuid) to service_role;
