-- Rollback of 20270117200000_health_number_settings_flag_default.sql: a new settings row must name the flag again.
-- No stored row changes and nothing is lost on the server. ONLY WHILE NO PHONE SENDS CHANGED FIELDS ALONE (RF-251): from such a
-- phone, a first row with only a unit is refused as invalid afterwards. It then waits on the phone and isn't lost, but it
-- doesn't reach the account until the default is back. Changes of a stored row still work.

alter table public.health_number_settings alter column blood_sugar_left_out drop default;

delete from supabase_migrations.schema_migrations where version = '20270117200000';
