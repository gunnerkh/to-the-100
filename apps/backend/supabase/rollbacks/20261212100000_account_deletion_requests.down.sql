-- Rollback of 20261212100000_account_deletion_requests.sql.
-- Roll back the account-deletion-status change (`pending`) and the phone's registration step with it: without the
-- table, register_account_deletion is gone (the phone's first "Delete" then fails with nothing sent), and
-- account-deletion-status would answer `not_found` for a live account, which the phone reads as "gone" and wipes.
-- DESTROYS the registrations: run it only with no deletion in flight, and only together with those code rollbacks.

drop function public.account_deletion_request_found(bytea);
drop function public.cancel_account_deletion(bytea);
drop function public.register_account_deletion(bytea);
drop table private.account_deletion_refusals;
delete from private.user_data_tables where table_schema = 'private' and table_name = 'account_deletion_requests';
drop table private.account_deletion_requests;

delete from supabase_migrations.schema_migrations where version = '20261212100000';
