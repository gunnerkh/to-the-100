// Server tables the phone syncs (apps/backend/supabase/migrations). Names match on both sides.
// `consents` and `events` are append-only on the server: a change is a new row, never an update.
export const syncTables = [
  'profile',
  'consents',
  'checkins',
  'food_days',
  'activities',
  'health_daily',
  'extras',
  'buddies',
  'health_numbers',
  'weekly_answers',
  'periodic_answers',
  'tobacco',
  'focus',
  'score_snapshots',
  'events',
] as const

// Tables pulled by default: all but `events`, which are write-only product events (another
// device has no use for them).
export const defaultPullTables = syncTables.filter((table) => table !== 'events')
