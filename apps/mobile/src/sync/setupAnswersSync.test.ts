/**
 * @jest-environment node
 */
import type { AuthService } from '@tothe100/platform-auth'
import { calculateScore } from '@tothe100/core-scoring'
import { createOnboardingRepository, migrations, runMigrations, setupAnswersCopiedKey, setupQuestions, setupAnswerUnknownKey, setupAnswerValues, type SetupChoiceChanges, type SqlDatabase } from '@tothe100/platform-storage'
import { setupAnswerChoices, type RpcCaller } from '@tothe100/platform-sync'
import { checkInHistoryFor, checkInScoringInputFor } from '../checkInScore'
import { hasLowWeight } from '../setupAnswers'
import { emptyAnswers, emptyBaseline, emptyDrinking, emptyProfile, type DrinkingAnswers, type OnboardingAnswers } from '../onboardingAnswers'
import { setAlcohol } from '../onboardingFlow'
import { changedSetupChoices, createOnboardingStore } from '../onboardingStore'
import { toPeriodicAnswerInput } from '../weeklyReviewScore'
import { createAppSync, onAnyTableChanged, setupAnswersSyncTables, type AppSyncDependencies } from './appSync'
import { openAgreedDatabase, storeSyncedHealthYes } from '../healthConsentTestHarness'
import { openTestDatabase } from './testDatabase'

// RF-210 part A through sync (docs/architecture/rf210-answers-sync.md section 3): the one-time copy, two phones, the
// sign-out check and an answer from a newer app.

jest.mock('expo-secure-store', () => ({}))

let ids = 0
const newId = () => `00000000-0000-4000-8000-${String((ids += 1)).padStart(12, '0')}`
const now = () => new Date('2026-12-26T10:00:00.000Z')
const setupAt = '2026-12-01T10:00:00.000Z'

const fakeAuth = (): AuthService => ({
  sendEmailCode: jest.fn(async () => 'sent' as const),
  verifyEmailCode: jest.fn(async () => 'signedIn' as const),
  signInWithProvider: jest.fn(async () => 'unavailable' as const),
  hasProvider: () => false,
  current: async () => ({ userId: 'user-1' }),
  storedUserId: async () => 'user-1',
  currentSession: async () => ({ userId: 'user-1', accessToken: 'token' }),
  onChange: () => () => undefined,
  signOut: async () => undefined,
})

type Row = Record<string, unknown> & { id: string }

/** One account: keeps the rows pushed to it, and gives every row younger than the cursor to a pull. */
const fakeAccount = (rows: Record<string, Row[]> = {}) => {
  const heldBack: string[] = []
  let clock = 0
  const stamp = () => `2026-12-26T10:00:${String((clock += 1)).padStart(2, '0')}.000000+00:00`
  const tables: Record<string, Row[]> = Object.fromEntries(
    Object.entries(rows).map(([table, list]) => [table, list.map((row) => ({ deleted: false, device_id: 'phone-b', ...row, updated_at: stamp() }))]),
  )
  const pushed: { table: string; record: Row }[] = []
  const rpc: RpcCaller = async (fn, args) => {
    if (fn === 'health_consent_floors') return { data: [], error: null }
    if (fn === 'health_erase_status') return { data: [{ epoch: 0, erased_at: null }], error: null }
    const table = String(args.p_table)
    if (fn === 'sync_push') {
      const accepted = (args.p_records as unknown as { record: Row }[]).map(({ record }) => ({ ...record, updated_at: stamp() }))
      for (const record of accepted) {
        pushed.push({ table, record })
        tables[table] = [...(tables[table] ?? []).filter(({ id }) => id !== record.id), record]
      }
      return { data: { accepted }, error: null }
    }
    const cursor = args.p_cursor === null || args.p_cursor === undefined ? '' : String(args.p_cursor)
    const records = (tables[table] ?? []).filter((row) => String(row.updated_at) > cursor)
    const next = records.map((row) => String(row.updated_at)).sort().at(-1) ?? (cursor || null)
    return { data: { records, next_cursor: next, has_more: false, held_back: heldBack.includes(table) }, error: null }
  }
  return { rpc, pushed, tables, heldBack }
}

type Account = ReturnType<typeof fakeAccount>

const opened: { stop: () => void }[] = []
afterEach(() => {
  opened.splice(0).forEach((sync) => sync.stop())
})

const openPhone = async (account: Account, { db, ...overrides }: Partial<AppSyncDependencies> = {}) => {
  const database = db ?? (await openAgreedDatabase())
  const sync = await createAppSync({
    db: database,
    backend: { auth: fakeAuth(), rpc: account.rpc },
    hasHealthConsent: async () => true,
    allowsProductEvents: async () => false,
    appVersion: '1.0.0',
    newId,
    now,
    ...overrides,
  })
  opened.push(sync)
  const onChanged = onAnyTableChanged(sync, setupAnswersSyncTables)
  const store = createOnboardingStore(createOnboardingRepository(database), {
    now,
    newId,
    region: 'GB',
    language: () => 'en',
    deviceId: sync.deviceId,
    setupAnswers: sync.setupAnswers,
    onSetupAnswersChanged: onChanged,
  })
  return { db: database, sync, store, onChanged }
}

const finishSetup = (db: SqlDatabase, answers: Partial<OnboardingAnswers>, completedAt: string | null = setupAt) =>
  createOnboardingRepository(db).saveState({ currentStep: 'done', answers: JSON.stringify({ ...emptyAnswers, ...answers }), completedAt, updatedAt: setupAt })

const everything: Partial<OnboardingAnswers> = {
  alcohol: 'yes',
  mainFocus: 'sleep',
  profile: { ...emptyProfile, weightKg: 70 },
  baseline: { ...emptyBaseline, closePeople: '3-5' },
}

const setupRow = (question: string, answer: string | null): Row => ({ id: `11111111-1111-4111-8111-${setupQuestions.findIndex((known) => known === question) + 1}00000000000`, question, answer })
const sentTo = ({ pushed }: Account, table: string) => pushed.filter((entry) => entry.table === table).map(({ record }) => record)
const isCopied = async (db: SqlDatabase) => (await db.getFirst('SELECT 1 FROM sync_state WHERE key = ?', [setupAnswersCopiedKey])) !== null

it('storage and sync know the same answers', () => {
  expect(setupAnswerValues).toEqual(setupAnswerChoices)
})

describe('the one-time copy', () => {
  it('goes up after the first complete pull, and a new phone gets the same answers', async () => {
    const account = fakeAccount()
    const phone = await openPhone(account)
    await finishSetup(phone.db, everything)
    const reviewReads = jest.fn()
    phone.sync.onTableChanged('periodic_answers', reviewReads)
    const answersRead = jest.fn(() => expect(reviewReads).toHaveBeenCalled())
    phone.onChanged(answersRead)

    await phone.sync.syncNow()
    expect(answersRead).toHaveBeenCalledTimes(1)
    await phone.sync.syncNow()

    expect(sentTo(account, 'setup_answers')).toEqual([
      expect.objectContaining({ question: 'alcohol', answer: 'yes', deleted: false }),
      expect.objectContaining({ question: 'main_focus', answer: 'sleep', deleted: false }),
    ])
    expect(sentTo(account, 'periodic_answers')).toEqual([
      expect.objectContaining({ answer_type: 'weight', value: 70, answered_on: '2026-12-01' }),
      expect.objectContaining({ answer_type: 'close_people', value: 3, answered_on: '2026-12-01' }),
    ])

    const other = await openPhone(account)
    await other.sync.syncNow()
    expect((await other.store.load()).answers).toMatchObject({ alcohol: 'yes', mainFocus: 'sleep' })
    expect(await other.sync.periodicAnswers.listAnswers('2026-01-01')).toHaveLength(2)
    expect(await other.sync.outbox.size()).toBe(0)
  })

  it('leaves the score as it was', async () => {
    const phone = await openPhone(fakeAccount())
    await finishSetup(phone.db, { ...everything, profile: { ...emptyProfile, heightCm: 170, weightKg: 70 } })
    const input = async () => {
      const { answers } = await phone.store.load()
      const periodic = (await phone.sync.periodicAnswers.listAnswers('2026-01-01')).map((row) => toPeriodicAnswerInput(row, '2026-12-26'))
      const context = { now: now(), country: 'GB', dateKeys: checkInHistoryFor('2026-12-26'), health: null, setupDay: '2026-12-01', weekly: { weeks: [], periodic, healthWeights: [], heightCm: 170 } }
      return checkInScoringInputFor(answers, [], context)
    }
    const before = await input()
    expect(before).toMatchObject({ body: expect.anything(), familyFriends: expect.anything(), alcohol: expect.anything() })
    await phone.sync.syncNow()
    expect(await isCopied(phone.db)).toBe(true)
    expect(await input()).toEqual(before)
  })

  // 50 kg at 170 cm is a low BMI, 70 kg isn't.
  it.each([
    [70, 50, true],
    [50, 70, false],
  ])('setup weight %s kg, then %s kg typed before the first sync: both stay, on both phones, and the newer one counts as before', async (fromSetup, typed, isLow) => {
    const account = fakeAccount()
    const phone = await openPhone(account)
    const heightCm = 170
    await finishSetup(phone.db, { ...everything, profile: { ...emptyProfile, birthYear: 1965, heightCm, weightKg: fromSetup } })
    await phone.sync.periodicAnswers.saveAnswer({ answerType: 'weight', answeredOn: '2026-12-11', value: typed, itemAnswers: null }, { updatedAt: '2026-12-11T10:00:00.000Z', newId })
    const effects = async () => {
      const { answers } = await phone.store.load()
      const rows = await phone.sync.periodicAnswers.listAnswers('2026-01-01')
      const setupDay = '2026-12-01'
      const periodic = rows.map((row) => toPeriodicAnswerInput(row, '2026-12-26'))
      const context = { now: now(), country: 'GB', dateKeys: checkInHistoryFor('2026-12-26'), health: null, setupDay, weekly: { weeks: [], periodic, healthWeights: [], heightCm } }
      const score = calculateScore(checkInScoringInputFor(answers, [], context))
      return { score: score.score, body: score.pillars.find(({ id }) => id === 'body'), isLow: hasLowWeight(answers, { periodic: rows, healthWeights: [], setupDay, now: now() }) }
    }
    const before = await effects()
    expect(before).toMatchObject({ body: { measured: true }, isLow })

    await phone.sync.syncNow()
    await phone.sync.syncNow()
    expect(await effects()).toEqual(before)
    const other = await openPhone(account)
    await other.sync.syncNow()
    for (const { sync } of [phone, other]) {
      expect((await sync.periodicAnswers.listAnswersOf(['weight'])).map(({ answeredOn, value }) => [answeredOn, value])).toEqual([
        ['2026-12-11', typed],
        ['2026-12-01', fromSetup],
      ])
    }
  })

  it('waits while a pull holds rows back, and asks for another pass', async () => {
    for (const table of ['setup_answers', 'periodic_answers']) {
      const account = fakeAccount()
      const phone = await openPhone(account)
      // The first pull is over, so only the copy can ask for the pass.
      await phone.sync.syncNow()
      await finishSetup(phone.db, everything)
      account.heldBack.push(table)
      const request = jest.spyOn(phone.sync.scheduler, 'request')
      await phone.sync.syncNow()
      expect(await isCopied(phone.db)).toBe(false)
      expect(request).toHaveBeenCalledWith('settleHeld')
      account.heldBack.length = 0
      await phone.sync.syncNow()
      expect(await isCopied(phone.db)).toBe(true)
    }
  })

  it('does nothing while health information is off: the answers stay and work as before', async () => {
    const account = fakeAccount({ setup_answers: [setupRow('alcohol', 'noOrRarely')] })
    const phone = await openPhone(account, { hasHealthConsent: async () => false })
    await finishSetup(phone.db, everything)
    await phone.sync.syncNow()
    expect(await isCopied(phone.db)).toBe(false)
    expect(account.pushed).toEqual([])
    expect((await phone.store.load()).answers).toMatchObject(everything)
  })
})

describe('the setup weight deleted in Profile', () => {
  const withWeight = { ...emptyAnswers, ...everything }
  const deleteWeight = async ({ store }: Awaited<ReturnType<typeof openPhone>>) => {
    const { answers, currentStep, completed } = await store.load()
    await store.save({ answers: { ...answers, profile: { ...answers.profile, weightKg: null } }, currentStep, completed }, { deletedSetupWeightKg: 70 })
  }
  const liveWeights = (account: Account) => (account.tables.periodic_answers ?? []).filter((row) => !row.deleted && row.answer_type === 'weight')

  it('before the copy: it never goes up, also when the agreement is given again', async () => {
    const account = fakeAccount()
    let hasConsent = false
    const phone = await openPhone(account, { hasHealthConsent: async () => hasConsent })
    await finishSetup(phone.db, withWeight)
    await phone.store.load()
    await phone.sync.syncNow()
    expect(await isCopied(phone.db)).toBe(false)
    await deleteWeight(phone)
    hasConsent = true
    await phone.sync.syncNow()
    await phone.sync.syncNow()
    expect(await isCopied(phone.db)).toBe(true)
    expect(sentTo(account, 'periodic_answers')).toEqual([expect.objectContaining({ answer_type: 'close_people' })])
  })

  it('while the copy runs: no phone keeps it', async () => {
    const account = fakeAccount()
    const phone = await openPhone(account)
    await finishSetup(phone.db, withWeight)
    await phone.store.load()
    await Promise.all([phone.sync.syncNow(), deleteWeight(phone)])
    await phone.sync.syncNow()
    expect(await isCopied(phone.db)).toBe(true)
    expect(liveWeights(account)).toEqual([])
    expect((await phone.store.load()).answers.profile.weightKg).toBeNull()
  })

  it('after the copy, from a screen that still shows "From setup": it goes from the account and the other phone', async () => {
    const account = fakeAccount()
    const phone = await openPhone(account)
    await finishSetup(phone.db, withWeight)
    const shown = await phone.store.load()
    await phone.sync.syncNow()
    await phone.sync.syncNow()
    const other = await openPhone(account)
    await other.sync.syncNow()
    expect(await other.sync.periodicAnswers.listAnswersOf(['weight'])).toHaveLength(1)

    const { answers, currentStep, completed } = shown
    await phone.store.save({ answers: { ...answers, profile: { ...answers.profile, weightKg: null } }, currentStep, completed }, { deletedSetupWeightKg: 70 })
    // Another screen saves what it held before.
    await phone.store.save({ answers, currentStep, completed })
    await phone.sync.syncNow()
    await other.sync.syncNow()
    expect(liveWeights(account)).toEqual([])
    expect(await phone.sync.periodicAnswers.listAnswersOf(['weight'])).toEqual([])
    expect(await other.sync.periodicAnswers.listAnswersOf(['weight'])).toEqual([])
    expect((await phone.store.load()).answers.profile.weightKg).toBeNull()
  })
})

describe('two phones', () => {
  it('setup repeated on a second phone: the account answers win, and nothing of the old ones is sent', async () => {
    const account = fakeAccount({ setup_answers: [setupRow('alcohol', 'noOrRarely')] })
    const phone = await openPhone(account)
    await finishSetup(phone.db, { alcohol: 'yes', mainFocus: 'stress' })
    await phone.sync.syncNow()
    await phone.sync.syncNow()
    expect(sentTo(account, 'setup_answers')).toEqual([expect.objectContaining({ question: 'main_focus', answer: 'stress' })])
    expect((await phone.store.load()).answers).toMatchObject({ alcohol: 'noOrRarely', mainFocus: 'stress' })
  })

  it('a change on one phone reaches the other; the other question keeps its answer', async () => {
    const account = fakeAccount()
    const first = await openPhone(account)
    await finishSetup(first.db, { alcohol: 'yes', mainFocus: 'sleep' })
    await first.sync.syncNow()
    await first.sync.syncNow()
    const second = await openPhone(account)
    await finishSetup(second.db, {})
    await second.sync.syncNow()

    const save = async (setupChoices: SetupChoiceChanges, change: Partial<OnboardingAnswers>) => {
      const { answers } = await second.store.load()
      await second.store.save({ answers: { ...answers, ...change }, currentStep: 'save', completed: true }, { setupChoices })
    }
    await save({ alcohol: 'noOrRarely' }, { alcohol: 'noOrRarely' })
    await second.sync.syncNow()
    await first.sync.syncNow()
    expect((await first.store.load()).answers).toMatchObject({ alcohol: 'noOrRarely', mainFocus: 'sleep' })
  })
})

describe('the three alcohol questions', () => {
  const three: DrinkingAnswers = { days: '6', usual: '2', most: '4to5' }
  const threeRows = [setupRow('alcohol_days', '6'), setupRow('alcohol_usual', '2'), setupRow('alcohol_most', '4to5')]
  type Phone = Awaited<ReturnType<typeof openPhone>>
  const save = async ({ store }: Phone, setupChoices: SetupChoiceChanges, change: Partial<OnboardingAnswers>) => {
    const { answers, currentStep, completed } = await store.load()
    await store.save({ answers: { ...answers, ...change }, currentStep, completed }, { setupChoices })
  }
  const sayNo = (phone: Phone) => save(phone, { alcohol: 'noOrRarely' }, { alcohol: 'noOrRarely', drinking: emptyDrinking })
  const drinkingOn = async ({ store }: Phone) => (await store.load()).answers.drinking
  const liveInAccount = ({ tables }: Account) => (tables.setup_answers ?? []).filter(({ deleted }) => !deleted).map(({ question, answer }) => [question, answer])
  const liveOnPhone = async ({ sync }: Phone) => sync.setupAnswers.load()
  const syncAll = async (...phones: Phone[]) => {
    for (const { sync } of phones) await sync.syncNow()
  }

  // Today's repositories fill the queue of the older database and write these columns; migration 31 adds them itself.
  const laterColumns = ['server_stamp', 'changes_after']
  const atVersion25 = async () => {
    const db = await openTestDatabase(migrations.filter(({ version }) => version < 26))
    for (const column of laterColumns) await db.run(`ALTER TABLE sync_outbox ADD COLUMN ${column} TEXT`)
    return db
  }
  const update = async (db: SqlDatabase) => {
    for (const column of laterColumns) await db.run(`ALTER TABLE sync_outbox DROP COLUMN ${column}`)
    await runMigrations(db, migrations)
  }

  it.each([true, false])('"Yes" saved before the update to migration 26 is still there after it, and the three are open (copied before: %s)', async (wasCopied) => {
    const db = await atVersion25()
    await storeSyncedHealthYes(db)
    const { drinking: _notYetAsked, ...older } = { ...emptyAnswers, alcohol: 'yes', mainFocus: 'sleep' }
    // As the app before the update left them: rows and an empty setup state after the copy, else only the setup state.
    const held = wasCopied ? { ...older, alcohol: null, mainFocus: null } : older
    await createOnboardingRepository(db).saveState({ currentStep: 'done', answers: JSON.stringify(held), completedAt: setupAt, updatedAt: setupAt })
    if (wasCopied) {
      await db.run("INSERT INTO setup_answers (id, question, answer, updated_at) VALUES ('a', 'alcohol', 'yes', 't'), ('b', 'main_focus', 'sleep', 't')")
      await db.run("INSERT INTO sync_state (key, value) VALUES (?, '1')", [setupAnswersCopiedKey])
    }
    await update(db)
    const phone = await openPhone(fakeAccount(), { db })
    const expected = { alcohol: 'yes', mainFocus: 'sleep', drinking: emptyDrinking }
    expect((await phone.store.load()).answers).toMatchObject(expected)
    await syncAll(phone, phone)
    expect((await phone.store.load()).answers).toMatchObject(expected)
  })

  it('the full download after migration 26 keeps a new answer that still waits, and one only a newer app knows', async () => {
    const db = await atVersion25()
    await storeSyncedHealthYes(db)
    await finishSetup(db, {})
    await db.run("INSERT INTO setup_answers (id, question, answer, updated_at) VALUES ('gone', 'alcohol', 'yes', 't'), ('waiting', 'main_focus', 'sleep', 't')")
    await db.run("INSERT INTO sync_state (key, value) VALUES (?, '1'), ('cursor.setup_answers', 'old')", [setupAnswersCopiedKey])
    await update(db)

    // The account no longer has the alcohol row. It refuses what is sent, so the new answer still waits when the download ends.
    const account = fakeAccount({ setup_answers: [setupRow('alcohol_days', 'everyDay')] })
    const sent: unknown[] = []
    const rpc: RpcCaller = async (fn, args) => {
      if (fn !== 'sync_push' || args.p_table !== 'setup_answers') return account.rpc(fn, args)
      const records = (args.p_records as unknown as { record: Row }[]).map(({ record }) => record)
      sent.push(...records.map(({ id, deleted }) => ({ id, deleted })))
      return { data: { accepted: [], rejected: records.map(({ id }) => ({ id, reason: 'invalid' })) }, error: null }
    }
    const phone = await openPhone({ ...account, rpc }, { db })
    await phone.sync.outbox.enqueue('setup_answers', { id: 'waiting', updatedAt: 't', deleted: false, deviceId: null }, 'insert')
    await syncAll(phone)

    // Without the alcohol row: the download was a complete one, and it is over.
    expect(await liveOnPhone(phone)).toEqual({ main_focus: 'sleep' })
    expect(await db.getFirst("SELECT 1 FROM sync_state WHERE key = 'fullPull.setup_answers'")).toBeNull()
    expect([...(await phone.sync.outbox.pendingIds('setup_answers', 'insert'))]).toEqual(['waiting'])
    expect(await db.getFirst('SELECT 1 AS found FROM sync_state WHERE key = ?', [setupAnswerUnknownKey('alcohol_days')])).not.toBeNull()
    expect(liveInAccount(account)).toEqual([['alcohol_days', 'everyDay']])
    expect(sent).toEqual([{ id: 'waiting', deleted: false }])
  })

  it('answers from setup go up with the copy and reach a new phone; Clear there reaches the first one', async () => {
    const account = fakeAccount()
    const first = await openPhone(account)
    await finishSetup(first.db, { alcohol: 'yes', drinking: three })
    const second = await openPhone(account)
    await syncAll(first, first, second)
    expect(await drinkingOn(second)).toEqual(three)

    await finishSetup(second.db, {})
    await syncAll(second)
    await save(second, { alcohol_days: null }, { drinking: { ...three, days: null } })
    await syncAll(second, first)
    for (const phone of [first, second]) expect(await drinkingOn(phone)).toEqual({ ...three, days: null })
    expect(liveInAccount(account)).toEqual([['alcohol', 'yes'], ['alcohol_usual', '2'], ['alcohol_most', '4to5']])
  })

  it('an answer cleared on one phone stays gone when another phone, whose setup had taken it over, finishes setup', async () => {
    const account = fakeAccount()
    const first = await openPhone(account)
    await finishSetup(first.db, { alcohol: 'yes', drinking: three })
    await syncAll(first, first)
    const second = await openPhone(account)
    await syncAll(second)
    // The second phone is in setup: its screens show the account's answers, and each step saves all of them.
    const inSetup = (await second.store.load()).answers
    expect(inSetup.drinking).toEqual(three)
    await second.store.save({ answers: inSetup, currentStep: 'alcohol', completed: false })
    expect(await drinkingOn(second)).toEqual(three)

    await save(first, { alcohol_days: null }, { drinking: { ...three, days: null } })
    await syncAll(first, second)
    const { answers } = await second.store.load()
    expect(answers.drinking).toEqual({ ...three, days: null })
    await second.store.save({ answers, currentStep: 'save', completed: true })
    await syncAll(second, second, first)
    expect(await isCopied(second.db)).toBe(true)
    for (const phone of [first, second]) expect(await drinkingOn(phone)).toEqual({ ...three, days: null })
    expect(liveInAccount(account)).toEqual([['alcohol', 'yes'], ['alcohol_usual', '2'], ['alcohol_most', '4to5']])
  })

  it('"No or rarely" on one phone, then the answers of a phone that was offline: gone from both and the account', async () => {
    const account = fakeAccount()
    const first = await openPhone(account)
    await finishSetup(first.db, { alcohol: 'yes' })
    const second = await openPhone(account)
    await finishSetup(second.db, {})
    await syncAll(first, first, second)
    // The second phone is offline: its answers wait.
    await save(second, { alcohol_days: '6', alcohol_usual: '2', alcohol_most: '4to5' }, { drinking: three })
    await sayNo(first)
    await syncAll(first)

    const told = jest.fn()
    second.onChanged(told)
    const request = jest.spyOn(second.sync.scheduler, 'request')
    await syncAll(second)
    expect(told).toHaveBeenCalled()
    expect(request).toHaveBeenCalledWith('recordSaved')
    expect(await liveOnPhone(second)).toEqual({ alcohol: 'noOrRarely' })

    await syncAll(second, first, second)
    for (const phone of [first, second]) {
      expect(await liveOnPhone(phone)).toEqual({ alcohol: 'noOrRarely' })
      expect(await phone.sync.outbox.size()).toBe(0)
    }
    expect(liveInAccount(account)).toEqual([['alcohol', 'noOrRarely']])
  })

  it('"Yes" again before the clean-up could run: the late answers of the other phone do not come back', async () => {
    const account = fakeAccount()
    const first = await openPhone(account)
    await finishSetup(first.db, { alcohol: 'yes' })
    const second = await openPhone(account)
    await finishSetup(second.db, {})
    await syncAll(first, first, second)
    await save(second, { alcohol_days: '6', alcohol_usual: '2', alcohol_most: '4to5' }, { drinking: three })
    await sayNo(first)
    await syncAll(first)
    // The pulls hold rows back: the late answers are saved on the first phone too, and not cleaned up yet.
    account.heldBack.push('setup_answers')
    await syncAll(second, first)
    expect(await liveOnPhone(first)).toEqual({ alcohol: 'noOrRarely', alcohol_days: '6', alcohol_usual: '2', alcohol_most: '4to5' })
    const { answers } = await first.store.load()
    expect(answers.drinking).toEqual(emptyDrinking)

    const drinks = setAlcohol(answers, 'yes')
    await first.store.save({ answers: drinks, currentStep: 'save', completed: true }, { setupChoices: changedSetupChoices(answers, drinks, true) })
    expect(await drinkingOn(first)).toEqual(emptyDrinking)
    account.heldBack.length = 0
    await syncAll(first, second, first)
    for (const phone of [first, second]) expect(await liveOnPhone(phone)).toEqual({ alcohol: 'yes' })
    expect(liveInAccount(account)).toEqual([['alcohol', 'yes']])
  })

  // The rule for every answer: the last one to reach the account counts (rf210-answers-sync.md, "Known limit").
  it('answers that first reach the account after a newer "Yes" count and are shown, also when they are from before the "No or rarely"', async () => {
    const account = fakeAccount()
    const first = await openPhone(account)
    await finishSetup(first.db, { alcohol: 'yes' })
    const second = await openPhone(account)
    await finishSetup(second.db, {})
    await syncAll(first, first, second)
    await save(second, { alcohol_days: '6', alcohol_usual: '2', alcohol_most: '4to5' }, { drinking: three })
    await sayNo(first)
    await syncAll(first)
    await save(first, { alcohol: 'yes' }, { alcohol: 'yes' })
    await syncAll(first)

    await syncAll(second, first)
    for (const phone of [first, second]) expect(await drinkingOn(phone)).toEqual(three)
  })

  it('the clean-up runs after the copy: a "Yes" from this phone\'s setup keeps the account\'s answers', async () => {
    const account = fakeAccount({ setup_answers: threeRows })
    const phone = await openPhone(account)
    await finishSetup(phone.db, { alcohol: 'yes' })
    await syncAll(phone, phone)
    expect(await drinkingOn(phone)).toEqual(three)
    expect(liveInAccount(account)).toHaveLength(4)
  })

  it('waits while a pull holds rows back, and asks for another pass', async () => {
    for (const table of ['setup_answers', 'periodic_answers']) {
      const account = fakeAccount({ setup_answers: [setupRow('alcohol', 'noOrRarely'), ...threeRows] })
      const phone = await openPhone(account)
      account.heldBack.push(table)
      await syncAll(phone)
      const request = jest.spyOn(phone.sync.scheduler, 'request')
      await syncAll(phone)
      expect(await liveOnPhone(phone)).toMatchObject({ alcohol_days: '6' })
      // The first full pull isn't over either; that one asks for a pass of its own.
      expect(request).toHaveBeenCalledWith('settleHeld')
      account.heldBack.length = 0
      await syncAll(phone)
      expect(await liveOnPhone(phone)).toEqual({ alcohol: 'noOrRarely' })
    }
  })

  it('after the first full pull, only the answers that are left ask for that pass', async () => {
    const account = fakeAccount()
    const phone = await openPhone(account)
    await finishSetup(phone.db, { alcohol: 'noOrRarely' })
    await syncAll(phone, phone)
    account.heldBack.push('setup_answers')
    const request = jest.spyOn(phone.sync.scheduler, 'request')
    await syncAll(phone)
    expect(request).not.toHaveBeenCalledWith('settleHeld')
    await phone.sync.setupAnswers.putSyncRecords([{ id: 'late', updatedAt: 't', deleted: false, deviceId: null, question: 'alcohol_days', answer: '6' }])
    await syncAll(phone)
    expect(request).toHaveBeenCalledWith('settleHeld')
  })

  it.each<[string, () => { account: Account; hasConsent?: boolean; answers?: Partial<OnboardingAnswers>; completedAt?: string | null }]>([
    ['the health agreement is off', () => ({ account: fakeAccount(), hasConsent: false })],
    ['the account has an alcohol answer only a newer app knows', () => ({ account: fakeAccount({ setup_answers: [setupRow('alcohol', 'sometimes')] }) })],
    ['a "Yes" waits in an unfinished setup', () => ({ account: fakeAccount(), answers: { alcohol: 'yes' }, completedAt: null })],
  ])('nothing is deleted while %s', async (_name, prepare) => {
    const { account, hasConsent = true, answers = {}, completedAt = setupAt } = prepare()
    const phone = await openPhone(account, { hasHealthConsent: async () => hasConsent })
    await finishSetup(phone.db, answers, completedAt)
    await phone.sync.setupAnswers.putSyncRecords([{ id: 'left', updatedAt: 't', deleted: false, deviceId: null, question: 'alcohol_days', answer: '6' }])
    await syncAll(phone, phone)
    expect(await liveOnPhone(phone)).toMatchObject({ alcohol_days: '6' })
    expect(sentTo(account, 'setup_answers').filter(({ deleted }) => deleted)).toEqual([])
  })

  it('an answer only a newer app knows is remembered, and never replaced by the one from this phone\'s setup', async () => {
    const account = fakeAccount({ setup_answers: [setupRow('alcohol', 'yes'), setupRow('alcohol_days', 'everyDay')] })
    const phone = await openPhone(account)
    await finishSetup(phone.db, { alcohol: 'yes', drinking: three })
    await syncAll(phone, phone)
    expect(await phone.db.getFirst('SELECT 1 AS found FROM sync_state WHERE key = ?', [setupAnswerUnknownKey('alcohol_days')])).not.toBeNull()
    expect(sentTo(account, 'setup_answers').map(({ question }) => question)).toEqual(['alcohol_usual', 'alcohol_most'])
  })

  it.each([true, false])('"No or rarely" deletes an answer only a newer app knows when this phone has a row of it (%s)', async (hasRow) => {
    const account = fakeAccount({ setup_answers: [setupRow('alcohol', 'yes'), ...(hasRow ? [setupRow('alcohol_days', '6')] : [])] })
    const phone = await openPhone(account)
    await finishSetup(phone.db, {})
    await syncAll(phone)
    const newer = { ...setupRow('alcohol_days', 'everyDay'), deleted: false, device_id: 'phone-b', updated_at: '2026-12-26T10:00:59.000000+00:00' }
    account.tables.setup_answers = [...(account.tables.setup_answers ?? []).filter(({ id }) => id !== newer.id), newer]
    await syncAll(phone)
    // The older answer stays on this phone.
    expect((await liveOnPhone(phone)).alcohol_days).toBe(hasRow ? '6' : undefined)

    await sayNo(phone)
    await syncAll(phone)
    expect(liveInAccount(account)).toEqual([...(hasRow ? [] : [['alcohol_days', 'everyDay']]), ['alcohol', 'noOrRarely']])
  })
})

describe('an answer from a newer app', () => {
  it("isn't overwritten by this phone's older one, and is read after the app update", async () => {
    const account = fakeAccount({ setup_answers: [setupRow('main_focus', 'balance')] })
    const phone = await openPhone(account)
    await finishSetup(phone.db, { alcohol: 'yes', mainFocus: 'sleep' })
    await phone.sync.syncNow()
    await phone.sync.syncNow()
    expect(sentTo(account, 'setup_answers')).toEqual([expect.objectContaining({ question: 'alcohol' })])
    expect(await phone.sync.setupAnswers.load()).toEqual({ alcohol: 'yes' })
    phone.sync.stop()

    // The row itself never changes again. The newer app knows its answer: here one this build knows, at the same time stamp.
    const row = account.tables.setup_answers?.find(({ question }) => question === 'main_focus')
    if (row) row.answer = 'stress'
    const same = await openPhone(account, { db: phone.db })
    await same.sync.syncNow()
    expect(await same.sync.setupAnswers.load()).toEqual({ alcohol: 'yes' })
    same.sync.stop()

    const updated = await openPhone(account, { db: phone.db, appVersion: '1.1.0' })
    await updated.sync.syncNow()
    expect(await updated.sync.setupAnswers.load()).toEqual({ alcohol: 'yes', main_focus: 'stress' })
  })
})

describe('the sign-out check (Dr. Fatima, RF-210 ruling 4.2)', () => {
  it.each<[string, Partial<OnboardingAnswers>]>([
    ['a main focus', { mainFocus: 'sleep' }],
    ['an alcohol answer', { alcohol: 'noOrRarely' }],
    ['an answer to one of the three alcohol questions', { alcohol: 'yes', drinking: { ...emptyDrinking, days: '3' } }],
    ['a setup weight', { profile: { ...emptyProfile, weightKg: 70 } }],
    ['close people', { baseline: { ...emptyBaseline, closePeople: '1-2' } }],
  ])('says so when the only thing held on this phone is %s', async (_name, answers) => {
    const phone = await openPhone(fakeAccount(), { hasHealthConsent: async () => false })
    await finishSetup(phone.db, answers)
    expect(await phone.sync.signOut()).toMatchObject({ pending: 0, stuck: 0, heldOnPhone: true })
  })

  it('says nothing when nothing is held', async () => {
    const phone = await openPhone(fakeAccount(), { hasHealthConsent: async () => false })
    await finishSetup(phone.db, { reasons: ['travel'] })
    expect(await phone.sync.signOut()).toMatchObject({ pending: 0, heldOnPhone: false })
  })

  it('with the agreement on, the last pass copies them and only what was not sent yet counts', async () => {
    const phone = await openPhone(fakeAccount())
    await finishSetup(phone.db, { mainFocus: 'sleep' })
    // The main focus and the review day, which goes to the account with its own copy.
    expect(await phone.sync.signOut()).toMatchObject({ pending: 2, heldOnPhone: false })
    expect(await phone.sync.signOut()).toMatchObject({ pending: 0, heldOnPhone: false })
  })
})
