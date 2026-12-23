// Test helper only: nothing in the app imports this file.
import type { HealthDecisionInput, SqlDatabase } from '@tothe100/platform-storage'
import { healthConsentVersionFor } from './consts'
import { openOnboardingRepository } from './healthConsent'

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
