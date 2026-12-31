/**
 * @jest-environment node
 */
import { storeConsentFloors, type HealthSaveRefusal, type SqlDatabase, type TobaccoInput } from '@tothe100/platform-storage'
import { storeHealthDecision } from '../healthConsentTestHarness'
import { createAppSync, type AppSync } from './appSync'
import { openTestDatabase } from './testDatabase'

// RF-250: every save of health information, on the app's own repositories, in each state without a valid agreement
// (docs/architecture/rf250-agreement-inside-saves.md, section 1). A new save function is added here.

jest.mock('expo-secure-store', () => ({}))

const at = '2026-12-10T10:00:00.000Z'
let ids = 0
const newId = () => `00000000-0000-4000-8000-${String((ids += 1)).padStart(12, '0')}`
const options = { updatedAt: at, newId }

const states: readonly [string, HealthSaveRefusal, (db: SqlDatabase) => Promise<unknown>][] = [
  ['"no"', 'healthOff', (db) => storeHealthDecision(db, { granted: false, recordedAt: at })],
  ['"no", and the text is too old', 'healthOff', async (db) => (await storeHealthDecision(db, { granted: false, recordedAt: at }), await storeConsentFloors(db, { uk: 9 }))],
  ['never answered', 'agreementNeeded', (db) => db.run('DELETE FROM consents')],
  ['must be asked again: another country', 'agreementNeeded', (db) => db.run("UPDATE user_settings SET consent_market = 'eu'")],
  ['the text is too old', 'updateFirst', (db) => storeConsentFloors(db, { uk: 9 })],
  // The phone's region (GB) says which text it would be.
  ['never answered, no country saved, and the text is too old', 'updateFirst', async (db) => {
    await db.run('DELETE FROM consents')
    await db.run('DELETE FROM user_settings')
    await storeConsentFloors(db, { uk: 9 })
  }],
]

const smoker: TobaccoInput = { status: 'current', quitDate: null, products: ['cigarettes'], smokingAtHome: false, answeredOn: '2026-11-20', stoppedAgo: null }
const plan: TobaccoInput = { ...smoker, status: 'quitting', quitDate: '2026-12-04' }

type Save = { name: string; prepare?: (sync: AppSync) => Promise<unknown>; save: (sync: AppSync) => Promise<unknown> }

const refused: readonly Save[] = [
  { name: 'tobacco.save, first answer', save: (sync) => sync.tobacco.save(smoker, options) },
  { name: 'tobacco.save, a plan', prepare: (sync) => sync.tobacco.save(smoker, options), save: (sync) => sync.tobacco.save(plan, options) },
  { name: 'tobacco.edit', prepare: (sync) => sync.tobacco.save(smoker, options), save: (sync) => sync.tobacco.edit((row) => ({ ...row, products: ['vape'] }), options) },
  { name: 'tobacco.saveOnboardingCopy', save: (sync) => sync.tobacco.saveOnboardingCopy(smoker, options) },
]

const score = { score: 70, measuredCount: 7, configVersion: '1', pillarFractions: { activity: 1 } } as const
const noScore = { ...score, score: null, measuredCount: 2 }
const removal = { ...options, changes: [], canRemove: true, deviceId: 'phone-a' }
const saveScore = (sync: AppSync) => sync.scoreSnapshots.saveScoreSnapshot('2026-12-09', score, { ...options, deviceId: 'phone-a' })

// What the app works out by itself: nobody waits for it, so it says `refused` and doesn't throw.
const refusedQuietly: readonly Save[] = [
  { name: 'scoreSnapshots.saveScoreSnapshot', save: saveScore },
  { name: 'scoreSnapshots.saveShownScore', save: (sync) => sync.scoreSnapshots.saveShownScore('2026-12-09', score, { ...removal, isStillLoading: false }) },
  { name: 'scoreSnapshots.saveShownScore, no number', prepare: saveScore, save: (sync) => sync.scoreSnapshots.saveShownScore('2026-12-09', noScore, { ...removal, isStillLoading: false }) },
  { name: 'scoreSnapshots.removeScoreSnapshot', prepare: saveScore, save: (sync) => sync.scoreSnapshots.removeScoreSnapshot('2026-12-09', removal) },
]

const allowed: readonly Save[] = [{ name: 'tobacco.stopPlan', prepare: (sync) => sync.tobacco.save(plan, options), save: (sync) => sync.tobacco.stopPlan(options) }]

const stored = (db: SqlDatabase) => Promise.all(['tobacco', 'score_snapshots', 'sync_state', 'sync_outbox'].map((table) => db.getAll(`SELECT * FROM ${table}`)))

const open = async ({ prepare }: Save, change: (db: SqlDatabase) => Promise<unknown>) => {
  const db = await openTestDatabase()
  await storeHealthDecision(db)
  const sync = await createAppSync({
    db,
    backend: null,
    // Sync's own gate; the saves ask the database.
    hasHealthConsent: async () => true,
    region: 'GB',
    allowsProductEvents: async () => false,
    appVersion: '1.0.0',
    newId,
    now: () => new Date(at),
  })
  await prepare?.(sync)
  await change(db)
  return { db, sync }
}

describe.each(states)('%s', (_state, refusedAs, change) => {
  it.each(refused)('$name is refused and stores nothing', async (save) => {
    const { db, sync } = await open(save, change)
    const before = await stored(db)
    await expect(save.save(sync)).rejects.toMatchObject({ code: 'healthConsentRequired', refusedAs })
    expect(await stored(db)).toEqual(before)
  })

  it.each(refusedQuietly)('$name is refused quietly and stores nothing', async (save) => {
    const { db, sync } = await open(save, change)
    const before = await stored(db)
    expect(await save.save(sync)).toBe('refused')
    expect(await stored(db)).toEqual(before)
  })

  it.each(allowed)('$name works', async (save) => {
    const { db, sync } = await open(save, change)
    const before = await stored(db)
    await save.save(sync)
    expect(await stored(db)).not.toEqual(before)
  })
})

it.each([...refused, ...refusedQuietly, ...allowed])('with a valid agreement $name works', async (save) => {
  const { db, sync } = await open(save, async () => undefined)
  const before = await stored(db)
  await save.save(sync)
  expect(await stored(db)).not.toEqual(before)
})
