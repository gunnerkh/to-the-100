// Server tables the phone syncs (apps/backend/supabase/migrations). Names match on both sides.
// `consents` and `events` are append-only on the server: a change is a new row, never an update. `user_settings` holds
// only the consent market (architecture 13.4, C3) and syncs without the health-data consent, like `consents`.
export const syncTables = [
  'profile',
  'consents',
  // Before `checkins`: a pull that stops between them must not leave a drinks answer without the day's meals (RF-157).
  'food_days',
  'checkins',
  'activities',
  'extras',
  // Before the numbers: a blood sugar number must not arrive without "Leave blood sugar out of my score" (RF-264).
  'health_number_settings',
  'health_numbers',
  'weekly_answers',
  'periodic_answers',
  'tobacco',
  'focus',
  'focus_days',
  'score_snapshots',
  // After the scores: a phone empties a replaced weight only once the past days' scores are saved, so another phone must
  // get those scores before it sees the older weight gone.
  'health_daily',
  'setup_answers',
  'review_days',
  'events',
  'user_settings',
] as const

// Tables pulled by default: all but `events`, which are write-only product events (another
// device has no use for them).
export const defaultPullTables = syncTables.filter((table) => table !== 'events')
