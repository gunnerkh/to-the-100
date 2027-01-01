import { createOnboardingRepository } from '../src/onboardingRepository'
import type { SqlDatabase } from '../src/types'

let ids = 0

/**
 * An answer to the health agreement, "yes" by default, as one the account already has: nothing of it waits to be sent. Without
 * a "yes" the repositories save no health information (RF-250).
 */
export const storeHealthYes = async (db: SqlDatabase, { granted = true, recordedAt = '2026-11-01T09:00:00.000Z' } = {}): Promise<void> => {
  const id = `health-answer-${(ids += 1)}`
  await createOnboardingRepository(db).recordConsent({ id, purpose: 'healthProcessing', version: '1.0-eu', granted, recordedAt })
  await db.run('DELETE FROM sync_outbox WHERE record_id = ?', [id])
}
