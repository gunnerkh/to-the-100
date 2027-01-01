/**
 * @jest-environment node
 */
import { createOnboardingRepository, createRecordedStrengthDaysRepository, createWeeklyReviewStateRepository, storeConsentFloors, type HealthNumberInput, type HealthSaveRefusal, type PeriodicAnswer, type SqlDatabase, type TobaccoInput } from '@tothe100/platform-storage'
import { healthAgreementCheck, openOnboardingRepository } from '../healthConsent'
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

type CheckInPatch = Parameters<AppSync['checkIns']['saveAnswers']>[1]
const answer = (answers: CheckInPatch) => (sync: AppSync) => sync.checkIns.saveAnswers('2026-12-10', answers, options)
const addLog = (alcoholGrams: number) => (sync: AppSync) => sync.foodDays.addLog('2026-12-10', { goodGroups: ['vegetables'], limitGroups: [], alcoholGrams, source: 'photo' }, options)

const smoker: TobaccoInput = { status: 'current', quitDate: null, products: ['cigarettes'], smokingAtHome: false, answeredOn: '2026-11-20', stoppedAgo: null }
const plan: TobaccoInput = { ...smoker, status: 'quitting', quitDate: '2026-12-04' }

const typedReading: HealthNumberInput = { numberType: 'blood_pressure', value: 135, valueSecondary: 85, unit: 'mmHg', measuredOn: '2026-12-08', inTargetRange: 'yes', source: 'manual' }
const typedId = 'reading-1'
const addTyped = (sync: AppSync) => sync.healthNumbers.insertReading(typedReading, { ...options, newId: () => typedId })
const importedId = 'reading-2'
const readBloodPressure = (measuredAt: string | null, newReadingId = importedId) => (sync: AppSync) =>
  sync.healthNumbers.settleImported(
    { readings: measuredAt === null ? [] : [{ measuredAt, measuredOn: measuredAt.slice(0, 10), systolic: 128, diastolic: 82 }], from: '2026-11-20T00:00:00.000Z', to: at, isAllowed: true },
    { ...options, newId: () => newReadingId },
  )
const addImported = readBloodPressure('2026-12-09T08:00:00.000Z')
const weight: PeriodicAnswer = { answerType: 'weight', answeredOn: '2026-12-10', value: 74, itemAnswers: null }
const periodicAnswers: readonly PeriodicAnswer[] = [
  weight,
  { ...weight, answerType: 'waist', value: 85 },
  { ...weight, answerType: 'close_people', value: 3 },
  { ...weight, answerType: 'groups', value: 1 },
  { ...weight, answerType: 'purpose', value: 4, itemAnswers: [4, 4] },
]

type Save = { name: string; prepare?: (sync: AppSync, db: SqlDatabase) => Promise<unknown>; save: (sync: AppSync, db: SqlDatabase) => Promise<unknown> }

// For functions that save other things too: setup's part of the check-in, and the profile.
const withHealth = { ...options, needsHealthConsent: true }

const week = '2026-12-07'
const focus = { weekStart: week, pillar: 'sleep', action: 'sleep.sameBedtime', progressDays: 0, dismissedPillars: [] }
const saveWeekAnswers = (sync: AppSync) => sync.weeklyAnswers.saveAnswers(week, { strengthDays: 2, socialDays: 3 }, options)
const markFocusDay = (source: 'tap' | 'automatic') => (sync: AppSync) =>
  sync.focusDays.insertFocusDays([{ weekStart: week, day: '2026-12-10', action: 'activity.steps', source, markedOn: '2026-12-10' }], { ...options, newId: () => 'focus-day-1' })
const reviewState = (db: SqlDatabase) => createWeeklyReviewStateRepository(db, { checkHealthAgreement: healthAgreementCheck('GB') })

const refused: readonly Save[] = [
  { name: 'weeklyAnswers.saveAnswers', save: saveWeekAnswers },
  { name: 'weeklyAnswers.saveAnswers, one answer cleared and a new one', prepare: saveWeekAnswers, save: (sync) => sync.weeklyAnswers.saveAnswers(week, { strengthDays: null, socialDays: 1 }, options) },
  { name: 'weeklyAnswers.markCompleted', save: (sync) => sync.weeklyAnswers.markCompleted(week, at, options) },
  { name: 'weeklyAnswers.markCompleted, with a focus', prepare: saveWeekAnswers, save: (sync) => sync.weeklyAnswers.markCompleted(week, at, { ...options, focus }) },
  { name: 'focus.saveFocus', save: (sync) => sync.focus.saveFocus(focus, options) },
  { name: 'focus.saveFocus, another one', prepare: (sync) => sync.focus.saveFocus(focus, options), save: (sync) => sync.focus.saveFocus({ ...focus, pillar: 'activity', action: 'activity.steps' }, options) },
  { name: 'focusDays.insertFocusDays', save: markFocusDay('tap') },
  { name: 'focusDays.insertFocusDays, automatic', save: markFocusDay('automatic') },
  { name: 'reviewState.set', save: (_sync, db) => reviewState(db).set('review', '{}', at) },
  { name: 'reviewState.setTypicalDay', save: (_sync, db) => reviewState(db).setTypicalDay('onFeet', at) },
  {
    name: 'reviewState.setTypicalDay, on the profile',
    prepare: (sync) => sync.profile.save({ heightCm: 170 }, options),
    save: (_sync, db) => reviewState(db).setTypicalDay('onFeet', at),
  },
  { name: 'profile.save, wheelchair use', save: (sync) => sync.profile.save({ wheelchair: false }, withHealth) },
  { name: "checkIns.saveAnswers, setup's mood alone", save: (sync) => sync.checkIns.saveAnswers('2026-12-10', { mood: 4 }, { ...withHealth, onlyIfNoRecord: true }) },
  { name: "checkIns.saveAnswers, setup's mood and drinks", save: (sync) => sync.checkIns.saveAnswers('2026-12-10', { mood: 4, drinks: 0 }, { ...withHealth, onlyIfNoRecord: true }) },
  { name: 'checkIns.saveAnswers, alcohol', save: answer({ drinks: 2 }) },
  { name: 'checkIns.saveAnswers, no alcohol', save: answer({ drinks: 0 }) },
  { name: 'checkIns.saveAnswers, smoke-free', save: answer({ smokeFree: true }) },
  { name: 'checkIns.saveAnswers, mood together with alcohol', save: answer({ mood: 4, drinks: 0 }) },
  { name: 'foodDays.addLog, food and alcohol', save: addLog(0.1) },
  { name: 'foodDays.addLog, alcohol after a meal', prepare: addLog(0), save: addLog(14) },
  { name: 'tobacco.save, first answer', save: (sync) => sync.tobacco.save(smoker, options) },
  { name: 'tobacco.save, a plan', prepare: (sync) => sync.tobacco.save(smoker, options), save: (sync) => sync.tobacco.save(plan, options) },
  { name: 'tobacco.edit', prepare: (sync) => sync.tobacco.save(smoker, options), save: (sync) => sync.tobacco.edit((row) => ({ ...row, products: ['vape'] }), options) },
  ...periodicAnswers.map((answer) => ({ name: `periodicAnswers.saveAnswer, ${answer.answerType}`, save: (sync: AppSync) => sync.periodicAnswers.saveAnswer(answer, options) })),
  { name: 'periodicAnswers.saveAnswer, again on the same day', prepare: (sync) => sync.periodicAnswers.saveAnswer(weight, options), save: (sync) => sync.periodicAnswers.saveAnswer({ ...weight, value: 75 }, options) },
  { name: 'healthNumbers.insertReading', save: addTyped },
  { name: 'healthNumbers.updateReading', prepare: addTyped, save: (sync) => sync.healthNumbers.updateReading(typedId, { ...typedReading, value: 140 }, options) },
  { name: 'healthNumbers.answerImported', prepare: addImported, save: (sync) => sync.healthNumbers.answerImported(importedId, 'no', options) },
  {
    name: 'healthNumberSettings.saveSettings, leave blood sugar out',
    save: (sync) => sync.healthNumberSettings.saveSettings({ bloodSugarLeftOut: true, bloodSugarLeftOutOn: '2026-12-10' }, options),
  },
  {
    name: 'healthNumberSettings.saveSettings, count it again',
    prepare: (sync) => sync.healthNumberSettings.saveSettings({ bloodSugarLeftOut: true, bloodSugarLeftOutOn: '2026-12-09' }, options),
    save: (sync) => sync.healthNumberSettings.saveSettings({ bloodSugarLeftOut: false }, options),
  },
  { name: 'healthNumberSettings.saveSettings, the remembered unit', save: (sync) => sync.healthNumberSettings.saveSettings({ glucoseUnit: 'mg/dL' }, options) },
  { name: 'tobacco.saveOnboardingCopy', save: (sync) => sync.tobacco.saveOnboardingCopy(smoker, options) },
]

const readWeights = (weights: readonly { day: string; kg: number }[]) => (sync: AppSync) =>
  sync.healthWeights.settleReading({ weights, fromDay: '2026-11-20', toDay: '2026-12-10', isAllowed: true }, { ...options, today: '2026-12-10', arePastDaysSaved: true, deviceId: 'phone-a' })
const score = { score: 70, measuredCount: 7, configVersion: '1', pillarFractions: { activity: 1 } } as const
const noScore = { ...score, score: null, measuredCount: 2 }
const removal = { ...options, changes: [], canRemove: true, deviceId: 'phone-a' }
const saveScore = (sync: AppSync) => sync.scoreSnapshots.saveScoreSnapshot('2026-12-09', score, { ...options, deviceId: 'phone-a' })

const saveStrengthDays = (hasStrength: boolean) => (_sync: AppSync, db: SqlDatabase) =>
  createRecordedStrengthDaysRepository(db, { checkHealthAgreement: healthAgreementCheck('GB') }).saveReading(
    { readOn: '2026-12-10', canRead: true, hasWorkouts: true, days: [{ day: '2026-12-09', hasStrength }] },
    { firstWeekEnd: '2026-12-13', unlessHealthErasedSince: 0 },
  )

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
  { name: 'healthNumbers.settleImported, a new reading', save: addImported, says: { isChanged: false } },
  { name: 'healthNumbers.settleImported, a newer reading', prepare: addImported, save: readBloodPressure('2026-12-10T08:00:00.000Z', 'reading-3'), says: { isChanged: false } },
  { name: 'healthNumbers.settleImported, gone from the health app', prepare: addImported, save: readBloodPressure(null), says: { isChanged: false } },
  { name: 'recordedStrengthDays.saveReading', save: saveStrengthDays(true), says: [] },
  { name: 'recordedStrengthDays.saveReading, a day that changed', prepare: saveStrengthDays(true), save: saveStrengthDays(false), says: [] },
  { name: 'scoreSnapshots.saveScoreSnapshot', save: saveScore },
  { name: 'scoreSnapshots.saveShownScore', save: (sync) => sync.scoreSnapshots.saveShownScore('2026-12-09', score, { ...removal, isStillLoading: false }) },
  { name: 'scoreSnapshots.saveShownScore, no number', prepare: saveScore, save: (sync) => sync.scoreSnapshots.saveShownScore('2026-12-09', noScore, { ...removal, isStillLoading: false }) },
  { name: 'scoreSnapshots.removeScoreSnapshot', prepare: saveScore, save: (sync) => sync.scoreSnapshots.removeScoreSnapshot('2026-12-09', removal) },
]

// Saved on this phone only (the exception in Dr. Fatima's ruling): sync and the score have their own check.
const onThisPhone: readonly CheckInPatch[] = [
  { mood: 4 },
  { moodTags: ['lonely'] },
  { rested: 3 },
  { sleepStart: '2026-12-09T23:00:00+00:00', sleepEnd: '2026-12-10T07:00:00+00:00' },
  { goodGroups: ['vegetables'] },
  { limitAnswer: true, limitGroups: ['sweets'] },
  { extras: ['sauna'] },
]

const allowed: readonly Save[] = [
  ...onThisPhone.map((answers) => ({ name: `checkIns.saveAnswers, ${Object.keys(answers).join(' and ')}`, save: answer(answers) })),
  { name: 'checkIns.saveAnswers, alcohol and smoke-free cleared', prepare: answer({ drinks: 2, smokeFree: true }), save: answer({ drinks: null, smokeFree: null }) },
  { name: 'checkIns.setDoneAt', save: (sync) => sync.checkIns.setDoneAt('2026-12-10', at, options) },
  { name: 'checkIns.deleteDay', prepare: answer({ mood: 4 }), save: (sync) => sync.checkIns.deleteDay('2026-12-10', options) },
  { name: 'foodDays.addLog, without alcohol', save: addLog(0) },
  { name: 'tobacco.stopPlan', prepare: (sync) => sync.tobacco.save(plan, options), save: (sync) => sync.tobacco.stopPlan(options) },
  { name: 'weeklyAnswers.saveAnswers, only cleared', prepare: saveWeekAnswers, save: (sync) => sync.weeklyAnswers.saveAnswers(week, { strengthDays: null }, options) },
  { name: 'weeklyAnswers.deleteWeek', prepare: saveWeekAnswers, save: (sync) => sync.weeklyAnswers.deleteWeek(week, options) },
  { name: 'focus.deleteFocus', prepare: (sync) => sync.focus.saveFocus(focus, options), save: (sync) => sync.focus.deleteFocus(week, options) },
  { name: 'focusDays.tombstoneFocusDays', prepare: markFocusDay('tap'), save: (sync) => sync.focusDays.tombstoneFocusDays(['focus-day-1'], options) },
  { name: 'profile.save, height', save: (sync) => sync.profile.save({ heightCm: 170 }, options) },
  { name: 'healthNumbers.deleteReading, typed', prepare: addTyped, save: (sync) => sync.healthNumbers.deleteReading(typedId, options) },
  { name: 'healthNumbers.deleteReading, from the health app', prepare: addImported, save: (sync) => sync.healthNumbers.deleteReading(importedId, options) },
  {
    name: 'periodicAnswers.deleteAnswer',
    prepare: (sync) => sync.periodicAnswers.saveAnswer(weight, { ...options, newId: () => 'answer-1' }),
    save: (sync) => sync.periodicAnswers.deleteAnswer('answer-1', options),
  },
]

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
    await expect(save.save(sync, db)).rejects.toMatchObject({ code: 'healthConsentRequired', refusedAs })
    expect(await stored(db)).toEqual(before)
  })

  it.each(refusedQuietly)('$name is refused quietly and stores nothing', async (save) => {
    const { db, sync } = await open(save, change)
    const before = await stored(db)
    expect(await save.save(sync, db)).toEqual(save.says ?? 'refused')
    expect(await stored(db)).toEqual(before)
  })

  // The answers held from setup (alcohol, its three questions, tobacco): in no synced repository.
  it('onboarding_state with a health answer is refused and stores nothing', async () => {
    const { db } = await open({ name: '', save: async () => undefined }, change)
    const before = await stored(db)
    const save = openOnboardingRepository(db, { region: 'GB' }).saveState({ currentStep: 'save', answers: JSON.stringify({ alcohol: 'yes' }), completedAt: at, updatedAt: at }, { needsHealthConsent: true })
    await expect(save).rejects.toMatchObject({ code: 'healthConsentRequired', refusedAs })
    expect(await stored(db)).toEqual(before)
  })

  it('clearing the answers of a week or a day without a row creates none', async () => {
    const { db, sync } = await open({ name: '', save: async () => undefined }, change)
    const before = await stored(db)
    await sync.weeklyAnswers.saveAnswers(week, { strengthDays: null }, options)
    await answer({ drinks: null })(sync)
    expect(await stored(db)).toEqual(before)
  })

  it.each(allowed)('$name works', async (save) => {
    const { db, sync } = await open(save, change)
    const before = await stored(db)
    await save.save(sync, db)
    expect(await stored(db)).not.toEqual(before)
  })
})

it.each([...refused, ...refusedQuietly, ...allowed])('with a valid agreement $name works', async (save) => {
  const { db, sync } = await open(save, async () => undefined)
  const before = await stored(db)
  await save.save(sync, db)
  expect(await stored(db)).not.toEqual(before)
})

it.each<[string, (sync: AppSync) => Promise<unknown>]>([
  ['healthNumbers.updateReading', (sync) => sync.healthNumbers.updateReading('gone', typedReading, options)],
  ['healthNumbers.answerImported', (sync) => sync.healthNumbers.answerImported('gone', 'yes', options)],
])('%s says why it is refused, also for a reading that is gone', async (name, save) => {
  const { sync } = await open({ name, save }, (db) => storeHealthDecision(db, { granted: false, recordedAt: at }))
  await expect(save(sync)).rejects.toMatchObject({ refusedAs: 'healthOff' })
})

// Every function of the app's repositories is in exactly one of the lists below, or a new one could save health information
// without anyone noticing that it isn't checked.
// It doesn't see a repository made outside `createRecordRepositories`, or a write without a repository. For
// `onboardingRepository` and `profile.save` the caller has to ask for the check itself (`needsHealthConsent`).

/** May run without the agreement, and why. */
const needsNoCheck: Readonly<Record<string, readonly string[]>> = {
  'delete, stop or clear': [
    'checkIns.deleteDay', 'weeklyAnswers.deleteWeek', 'periodicAnswers.deleteAnswer', 'focus.deleteFocus', 'focusDays.tombstoneFocusDays', 'tobacco.stopPlan',
    'healthNumbers.deleteReading', 'healthWeights.deleteWeight', 'setupAnswers.deleteUncountedDrinking', 'reviewState.remove',
    'recordedStrengthDays.deleteExpired',
  ],
  'not a health answer ("Done" in the check-in, the review day)': ['checkIns.setDoneAt', 'reviewDays.change', 'reviewDays.settleReviewDay', 'reviewDays.markUnknownDay', 'reviewDays.removeRefused'],
  'only queues what the phone has already, for a sync that has its own check': ['tobacco.settleOnboardingCopy', 'profile.settleOnboardingCopy'],
  'sync, which has its own check': ['checkIns.markSent', 'checkIns.hasSleepTimesToSend', 'setupAnswers.setUnknownAnswer'],
  'only reads': [
    'checkIns.loadDay', 'checkIns.listDays', 'checkIns.firstDay', 'checkIns.hasFoodBefore', 'foodDays.loadDay', 'foodDays.listDays', 'weeklyAnswers.loadWeek', 'weeklyAnswers.listWeeks',
    'periodicAnswers.listAnswers', 'periodicAnswers.listAnswersOf', 'periodicAnswers.requireAgreement', 'focus.listFocus', 'focusDays.listFocusDays', 'focusDays.requireAgreement', 'tobacco.load', 'tobacco.requireAgreement', 'profile.load',
    'healthNumbers.listReadings', 'healthNumbers.listImportedReadings', 'healthNumbers.whatBecameOf', 'healthNumberSettings.getSettings', 'scoreSnapshots.listScoreSnapshots',
    'scoreSnapshots.latestSnapshotDay', 'scoreSnapshots.latestScoreSnapshot', 'scoreSnapshots.earliestSnapshotDay', 'setupAnswers.load', 'setupAnswers.isCopied', 'setupAnswers.hasUncountedDrinking',
    'reviewDays.load', 'reviewDays.isCopyWaiting', 'reviewDays.hasUnknownDay', 'healthWeights.load', 'reviewState.get', 'reviewState.getTypicalDay',
    'recordedStrengthDays.listDays',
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
    // Not in the app yet: nothing saves recorded strength days.
    recordedStrengthDays: createRecordedStrengthDaysRepository(db, { checkHealthAgreement: async () => null }),
  }
  const functions = Object.entries(repositories).flatMap(([name, repository]) =>
    Object.keys(repository).filter((key) => !syncFunctions.includes(key)).map((key) => `${name}.${key}`),
  )
  const listed = [...checkedHere, ...Object.values(needsNoCheck).flat()]
  expect([...listed].sort()).toEqual([...functions].sort())
})
