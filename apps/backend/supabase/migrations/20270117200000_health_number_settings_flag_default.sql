-- RF-251: a new health number settings row may leave out the "Leave blood sugar out of my score" flag (architecture 5.3.7).
--
-- A phone now sends only the settings the person changed. So a phone that was offline no longer sends its old flag along with
-- a new unit, and no longer undoes a newer choice made on another phone. For an update nothing is needed here: sync_push
-- writes only the columns a record names. But the first row of a person who only changed a unit has no flag, and
-- health_number_settings_blood_sugar_left_out_live_check refuses a live row without one. The default says what no row says
-- already: blood sugar counts.
-- - A record that names the flag as null is still refused, and so is a flag that doesn't match its date.
-- - A deleted row still keeps no flag: tombstone_clear empties it.
-- - Stored rows don't change. Row-level security, the health agreement, both deletes and the export stay as they are.
-- Nothing here depends on a region. The server goes live before the phone part.
-- pgTAP: 52_health_number_settings_flag_default.
-- Rollback: supabase/rollbacks/20270117200000_health_number_settings_flag_default.down.sql

alter table public.health_number_settings alter column blood_sugar_left_out set default false;
