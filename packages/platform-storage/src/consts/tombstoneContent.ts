// What a tombstone keeps (Dr. Fatima, Export privacy check R2): id, the natural key, deleted, updated_at and device_id.
// Every other column is content and is emptied the moment a row becomes a tombstone, on every path (a delete on this
// phone, a rekey, markDeleted, a tombstone pulled from the server) and for tombstones already stored (migration 9).
//
// Only columns that may be empty on the phone AND on the server are listed, so a pushed tombstone stays valid for
// sync_push. Still kept, because both schemas make them NOT NULL (see the PR, a coordinated change is needed):
// food_days.source, periodic_answers.answer_type, answered_on and value, focus.pillar and action. No stand-in values
// are written for those: a made-up answer would look like a real one.
//
// Values are SQL literals: NULL, or the column's empty default ('[]', 0) where the column is NOT NULL.
export const tombstoneContent: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  checkins: {
    mood: 'NULL',
    mood_tags: 'NULL',
    rested: 'NULL',
    drinks: 'NULL',
    smoke_free: 'NULL',
    good_groups: 'NULL',
    limit_answer: 'NULL',
    limit_groups: 'NULL',
    extras: 'NULL',
    sleep_start: 'NULL',
    sleep_end: 'NULL',
    done_at: 'NULL',
  },
  food_days: {
    good_groups: "'[]'",
    limit_groups: "'[]'",
    alcohol_grams: '0',
    log_count: '0',
  },
  weekly_answers: {
    social_days: 'NULL',
    call_share: 'NULL',
    strength_days: 'NULL',
    sitting_hours: 'NULL',
    tv_hours: 'NULL',
    cigarettes: 'NULL',
    completed_at: 'NULL',
  },
  periodic_answers: {
    item_answers: 'NULL',
  },
  focus: {
    progress_days: '0',
    dismissed_pillars: "'[]'",
  },
}

const assignments = (content: Readonly<Record<string, string>>) =>
  Object.entries(content)
    .map(([column, value]) => `${column} = ${value}`)
    .join(', ')

// True while any content column still holds something: the guard that stops the trigger from firing on its own write.
const holdsContent = (content: Readonly<Record<string, string>>) =>
  Object.entries(content)
    .map(([column, value]) => `NEW.${column} IS NOT ${value}`)
    .join(' OR ')

// Two triggers per table (an update that makes or rewrites a tombstone, and an inserted tombstone), then the backfill.
export const tombstoneContentStatements = (): string[] =>
  Object.entries(tombstoneContent).flatMap(([table, content]) => [
    `CREATE TRIGGER ${table}_tombstone_clear_update AFTER UPDATE ON ${table}
     WHEN NEW.deleted = 1 AND (${holdsContent(content)})
     BEGIN UPDATE ${table} SET ${assignments(content)} WHERE id = NEW.id; END`,
    `CREATE TRIGGER ${table}_tombstone_clear_insert AFTER INSERT ON ${table}
     WHEN NEW.deleted = 1 AND (${holdsContent(content)})
     BEGIN UPDATE ${table} SET ${assignments(content)} WHERE id = NEW.id; END`,
    `UPDATE ${table} SET ${assignments(content)} WHERE deleted = 1`,
  ])
