// Test helper only: nothing in the app imports this file.
import type { HealthDecisionInput, SqlDatabase } from '@tothe100/platform-storage'
import { healthConsentVersionFor } from './consts'
import { openOnboardingRepository } from './healthConsent'
import { openTestDatabase } from './sync/testDatabase'

let ids = 0

/** An answer to this build's health-data text, stored as the app stores it: with its market and language. Default: "yes" in the UK. */
export const storeHealthDecision = async (db: SqlDatabase, overrides: Partial<HealthDecisionInput> = {}): Promise<void> => {
  const market = overrides.market ?? 'uk'
  await openOnboardingRepository(db).recordHealthDecision({
    granted: true,
    market,
    version: healthConsentVersionFor(market),
    language: 'en',
    recordedAt: '2026-11-20T10:00:00.000Z',
    newId: () => `00000000-0000-4000-9000-${String((ids += 1)).padStart(12, '0')}`,
    ...overrides,
  })
}

/** A "yes" the account already has: it counts, and nothing of it waits to be sent. Without one no health information is saved (RF-250). */
export const storeSyncedHealthYes = async (db: SqlDatabase): Promise<void> => {
  await storeHealthDecision(db)
  await db.run("DELETE FROM sync_outbox WHERE table_name IN ('consents', 'user_settings')")
}

/** An empty phone database whose person has said "yes" to the health agreement, as far as the account knows too. */
export const openAgreedDatabase = async (): Promise<SqlDatabase> => {
  const db = await openTestDatabase()
  await storeSyncedHealthYes(db)
  return db
}
