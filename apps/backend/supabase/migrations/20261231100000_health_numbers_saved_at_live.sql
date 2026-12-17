-- RF-72 (Hirao H-09): a live reading needs saved_at, the export's "date saved" (Dr. Fatima's ruling 6, 20261217100000).
--
-- The column had a default but no live-row check, so a push carrying "saved_at": null (or an update setting it) stored a
-- live reading with a blank "date saved". This adds the check every other content column has: required on a live row,
-- null only on a tombstone (5.3.5; private.clear_tombstone_content empties it there). The phone has the same check from
-- its migration 17 (packages/platform-storage), and its pull check drops a live row without one.
--
-- sync_push already turns a check violation into a rejected row ('invalid'), not an error, so no function changes.
-- No phone wrote the table before 20261217100000, so it should be empty; a live row without saved_at gets its
-- updated_at anyway, so a dev database can't block the migration (the phone backfills the same way).
-- No new table or column, so the export and both deletes are unchanged.
-- pgTAP: 35_health_numbers_entry.
-- Rollback: supabase/rollbacks/20261231100000_health_numbers_saved_at_live.down.sql

update public.health_numbers set saved_at = updated_at where not deleted and saved_at is null;

alter table public.health_numbers
  add constraint health_numbers_saved_at_live_check check (deleted or saved_at is not null);
