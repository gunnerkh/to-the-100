import { healthConsentPurpose, latestConsentIn } from './consents'
import { healthErasedError, isHealthErasedSince } from './healthErase'
import { StorageError } from './StorageError'
import type { HealthSaveRefusal, SqlDatabase } from './types'
import type { RepositoryHooks } from './weeklyAnswersRepository'

// New or changed health information is stored only while the health agreement counts, checked in the save's own transaction
// (RF-250, Dr. Fatima's ruling of 1 January 2027; docs/architecture/rf250-agreement-inside-saves.md). Deleting and stopping
// don't go through here: they always work.

/**
 * For a page, in the `catch` of a save: why the agreement refused it. Nothing was stored then, and "Try again" can't help.
 * Null: another failure, with the page's usual message. Also null, until PR 4 of RF-250, for the setup answers and wheelchair
 * use, whose error doesn't say why.
 */
export const healthSaveRefusalOf = (error: unknown): HealthSaveRefusal | null =>
  error instanceof StorageError && error.code === 'healthConsentRequired' ? (error.refusedAs ?? null) : null

/** Null: the agreement counts. Asked with the save's transaction. */
export type CheckHealthAgreement = (transaction: SqlDatabase) => Promise<HealthSaveRefusal | null>

/** The default: only a latest "yes" will do. It knows no text versions or countries, so the app always gives its own check. */
export const checkLatestHealthAnswer: CheckHealthAgreement = async (transaction) => {
  const latest = await latestConsentIn(transaction, healthConsentPurpose)
  if (latest?.granted) return null
  return latest ? 'healthOff' : 'agreementNeeded'
}

export type HealthRepositoryOptions = RepositoryHooks & { checkHealthAgreement?: CheckHealthAgreement }

export type HealthSaveGuard = {
  checkHealthAgreement: CheckHealthAgreement
  // As in `WriteOptions`: after an erase since then it throws `healthErased`.
  unlessHealthErasedSince?: number
}

/** Throws `healthConsentRequired` with the reason when the agreement doesn't count. */
export const requireHealthAgreement = async (db: SqlDatabase, checkHealthAgreement: CheckHealthAgreement): Promise<void> => {
  const refusedAs = await checkHealthAgreement(db)
  if (refusedAs !== null) throw new StorageError('healthConsentRequired', 'The health agreement does not count; nothing was written.', { refusedAs })
}

/** Runs `save` in one transaction, after the checks. Refused: nothing is stored, and it throws. */
export const saveHealthInformation = (
  db: SqlDatabase,
  { checkHealthAgreement, unlessHealthErasedSince }: HealthSaveGuard,
  save: (transaction: SqlDatabase) => Promise<void>,
): Promise<void> =>
  db.transaction(async (transaction) => {
    if (await isHealthErasedSince(transaction, unlessHealthErasedSince)) throw healthErasedError()
    await requireHealthAgreement(transaction, checkHealthAgreement)
    await save(transaction)
  })
