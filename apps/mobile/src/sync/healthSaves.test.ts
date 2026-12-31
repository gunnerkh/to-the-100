/**
 * @jest-environment node
 */
import { createOnboardingRepository, createWeeklyReviewStateRepository, storeConsentFloors, type HealthSaveRefusal, type SqlDatabase, type TobaccoInput } from '@tothe100/platform-storage'
import { storeHealthDecision } from '../healthConsentTestHarness'
import { createAppSync, createRecordRepositories, type AppSync } from './appSync'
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

type Save = { name: string; prepare?: (sync: AppSync, db: SqlDatabase) => Promise<unknown>; save: (sync: AppSync) => Promise<unknown> }

// For what the app saves by itself through a function that people's taps use too. PR 4 makes it the rule for those.
const byTheApp = { ...options, needsHealthConsent: true }

const refused: readonly Save[] = [
  { name: "weeklyAnswers.saveAnswers, setup's strength answer", save: (sync) => sync.weeklyAnswers.saveAnswers('2026-12-07', { strengthDays: 2 }, byTheApp) },
  { name: "focus.saveFocus, setup's focus", save: (sync) => sync.focus.saveFocus({ weekStart: '2026-12-07', pillar: 'sleep', action: 'sleep.sameBedtime', progressDays: 0, dismissedPillars: [] }, byTheApp) },
  {
    name: 'focusDays.insertFocusDays, automatic',
    save: (sync) => sync.focusDays.insertFocusDays([{ weekStart: '2026-12-07', day: '2026-12-10', action: 'activity.steps', source: 'automatic', markedOn: '2026-12-10' }], byTheApp),
  },
  { name: "checkIns.saveAnswers, setup's mood and drinks", save: (sync) => sync.checkIns.saveAnswers('2026-12-10', { mood: 4, drinks: 0 }, { ...byTheApp, onlyIfNoRecord: true }) },
  { name: 'tobacco.save, first answer', save: (sync) => sync.tobacco.save(smoker, options) },
  { name: 'tobacco.save, a plan', prepare: (sync) => sync.tobacco.save(smoker, options), save: (sync) => sync.tobacco.save(plan, options) },
  { name: 'tobacco.edit', prepare: (sync) => sync.tobacco.save(smoker, options), save: (sync) => sync.tobacco.edit((row) => ({ ...row, products: ['vape'] }), options) },
  { name: 'tobacco.saveOnboardingCopy', save: (sync) => sync.tobacco.saveOnboardingCopy(smoker, options) },
]

const readWeights = (weights: readonly { day: string; kg: number }[]) => (sync: AppSync) =>
  sync.healthWeights.settleReading({ weights, fromDay: '2026-11-20', toDay: '2026-12-10', isAllowed: true }, { ...options, today: '2026-12-10', arePastDaysSaved: true, deviceId: 'phone-a' })
const score = { score: 70, measuredCount: 7, configVersion: '1', pillarFractions: { activity: 1 } } as const
const noScore = { ...score, score: null, measuredCount: 2 }
const removal = { ...options, changes: [], canRemove: true, deviceId: 'phone-a' }
const saveScore = (sync: AppSync) => sync.scoreSnapshots.saveScoreSnapshot('2026-12-09', score, { ...options, deviceId: 'phone-a' })

// What the app works out by itself: nobody waits for it, so it says `refused` and doesn't throw.
const refusedQuietly: readonly (Save & { says?: unknown })[] = [
  {
    name: 'setupAnswers.settleSetupAnswers',
    prepare: (_sync, db) =>
      createOnboardingRepository(db).saveState({ currentStep: 'save', answers: JSON.stringify({ alcohol: 'yes', profile: { weightKg: 74 } }), completedAt: at, updatedAt: at }),
    save: (sync) => sync.setupAnswers.settleSetupAnswers(options),
    says: 'none',
  },
  { name: 'healthWeights.settleReading, a new weight', save: readWeights([{ day: '2026-12-09', kg: 74 }]), says: { isChanged: false, goneDays: [] } },
  {
    name: 'healthWeights.settleReading, gone from the health app',
    prepare: readWeights([{ day: '2026-12-09', kg: 74 }]),
    save: readWeights([]),
    says: { isChanged: false, goneDays: [] },
  },
  { name: 'scoreSnapshots.saveScoreSnapshot', save: saveScore },
  { name: 'scoreSnapshots.saveShownScore', save: (sync) => sync.scoreSnapshots.saveShownScore('2026-12-09', score, { ...removal, isStillLoading: false }) },
  { name: 'scoreSnapshots.saveShownScore, no number', prepare: saveScore, save: (sync) => sync.scoreSnapshots.saveShownScore('2026-12-09', noScore, { ...removal, isStillLoading: false }) },
  { name: 'scoreSnapshots.removeScoreSnapshot', prepare: saveScore, save: (sync) => sync.scoreSnapshots.removeScoreSnapshot('2026-12-09', removal) },
]

const allowed: readonly Save[] = [{ name: 'tobacco.stopPlan', prepare: (sync) => sync.tobacco.save(plan, options), save: (sync) => sync.tobacco.stopPlan(options) }]

const stored = async (db: SqlDatabase) => {
  const tables = await db.getAll<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")
  return Promise.all(tables.map(({ name }) => db.getAll(`SELECT * FROM "${name}"`)))
}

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
  await prepare?.(sync, db)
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
    expect(await save.save(sync)).toEqual(save.says ?? 'refused')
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

// Every function of the app's repositories is in exactly one of the lists below, or a new one could save health information
// without anyone noticing that it isn't checked.

/** Saves of health information without the check, with the PR of RF-250 that adds it. RF-250 closes only when this is empty. */
const notYetChecked: Readonly<Record<string, 3 | 4 | 5>> = {
  'healthNumbers.insertReading': 3,
  'healthNumbers.updateReading': 3,
  'healthNumbers.settleImported': 3,
  'healthNumbers.answerImported': 3,
  'healthNumberSettings.saveSettings': 3,
  'periodicAnswers.saveAnswer': 3,
  // Checked for the app's own saves (`needsHealthConsent`), not for a tap.
  'weeklyAnswers.saveAnswers': 4,
  'focus.saveFocus': 4,
  'focusDays.insertFocusDays': 4,
  'reviewState.set': 4,
  'weeklyAnswers.markCompleted': 4,
  'reviewState.setTypicalDay': 4,
  // Checked for setup's mood and drinks. Of a tap only alcohol and smoke-free will be refused.
  'checkIns.saveAnswers': 5,
  // Only a log with alcohol will be refused.
  'foodDays.addLog': 5,
}

/** Checked, with tests of their own because the check or what it saves is another one. */
const checkedElsewhere: Readonly<Record<string, string>> = {
  'profile.save': 'wheelchair use, with `needsHealthConsent` (RF-248; the end of profileSync.test.ts). The rest of the profile needs no agreement, except the typical day, which goes through `reviewState.setTypicalDay`',
}

/** May run without the agreement, and why. */
const needsNoCheck: Readonly<Record<string, readonly string[]>> = {
  'delete, stop or clear': [
    'checkIns.deleteDay', 'weeklyAnswers.deleteWeek', 'periodicAnswers.deleteAnswer', 'focus.deleteFocus', 'focusDays.tombstoneFocusDays', 'tobacco.stopPlan',
    'healthNumbers.deleteReading', 'healthWeights.deleteWeight', 'setupAnswers.deleteUncountedDrinking', 'reviewState.remove',
  ],
  'not a health answer ("Done" in the check-in, the review day)': ['checkIns.setDoneAt', 'reviewDays.change', 'reviewDays.settleReviewDay', 'reviewDays.markUnknownDay', 'reviewDays.removeRefused'],
  'only queues what the phone has already, for a sync that has its own check': ['tobacco.settleOnboardingCopy', 'profile.settleOnboardingCopy'],
  'sync, which has its own check': ['checkIns.markSent', 'checkIns.hasSleepTimesToSend', 'setupAnswers.setUnknownAnswer'],
  'only reads': [
    'checkIns.loadDay', 'checkIns.listDays', 'checkIns.firstDay', 'checkIns.hasFoodBefore', 'foodDays.loadDay', 'foodDays.listDays', 'weeklyAnswers.loadWeek', 'weeklyAnswers.listWeeks',
    'periodicAnswers.listAnswers', 'periodicAnswers.listAnswersOf', 'focus.listFocus', 'focusDays.listFocusDays', 'tobacco.load', 'tobacco.requireAgreement', 'profile.load',
    'healthNumbers.listReadings', 'healthNumbers.listImportedReadings', 'healthNumbers.whatBecameOf', 'healthNumberSettings.getSettings', 'scoreSnapshots.listScoreSnapshots',
    'scoreSnapshots.latestSnapshotDay', 'scoreSnapshots.latestScoreSnapshot', 'scoreSnapshots.earliestSnapshotDay', 'setupAnswers.load', 'setupAnswers.isCopied', 'setupAnswers.hasUncountedDrinking',
    'reviewDays.load', 'reviewDays.isCopyWaiting', 'reviewDays.hasUnknownDay', 'healthWeights.load', 'reviewState.get', 'reviewState.getTypicalDay',
  ],
}

// Every synced repository has these; sync has its own check.
const syncFunctions = ['getSyncRecords', 'putSyncRecords', 'markDeleted', 'removeRecords', 'listIds']

// `tobacco.save, a plan` is a case of `tobacco.save`.
const checkedHere = [...new Set([...refused, ...refusedQuietly].map(({ name }) => name.split(',')[0]!))]

it("every function of the app's repositories is in one of the lists", async () => {
  const db = await openTestDatabase()
  const repositories = {
    ...createRecordRepositories(db, async () => undefined, { checkHealthAgreement: async () => null }),
    reviewState: createWeeklyReviewStateRepository(db),
  }
  const functions = Object.entries(repositories).flatMap(([name, repository]) =>
    Object.keys(repository).filter((key) => !syncFunctions.includes(key)).map((key) => `${name}.${key}`),
  )
  // Those with a check for the app's own saves only are in both.
  const listed = [...new Set([...checkedHere, ...Object.keys(notYetChecked)]), ...Object.keys(checkedElsewhere), ...Object.values(needsNoCheck).flat()]
  expect([...listed].sort()).toEqual([...functions].sort())
})
