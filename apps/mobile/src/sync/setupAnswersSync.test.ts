/**
 * @jest-environment node
 */
import type { AuthService } from '@tothe100/platform-auth'
import { calculateScore } from '@tothe100/core-scoring'
import { createOnboardingRepository, setupAnswersCopiedKey, setupAnswerValues, type SetupChoices, type SqlDatabase } from '@tothe100/platform-storage'
import { setupAnswerChoices, type RpcCaller } from '@tothe100/platform-sync'
import { checkInHistoryFor, checkInScoringInputFor } from '../checkInScore'
import { hasLowWeight } from '../setupAnswers'
import { emptyAnswers, emptyBaseline, emptyProfile, type OnboardingAnswers } from '../onboardingAnswers'
import { createOnboardingStore } from '../onboardingStore'
import { toPeriodicAnswerInput } from '../weeklyReviewScore'
import { createAppSync, onAnyTableChanged, setupAnswersSyncTables, type AppSyncDependencies } from './appSync'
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
  const database = db ?? (await openTestDatabase())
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

const setupRow = (question: string, answer: string | null): Row => ({ id: `11111111-1111-4111-8111-${question === 'alcohol' ? '1' : '2'}00000000000`, question, answer })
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

    const save = async (setupChoices: SetupChoices, change: Partial<OnboardingAnswers>) => {
      const { answers } = await second.store.load()
      await second.store.save({ answers: { ...answers, ...change }, currentStep: 'save', completed: true }, { setupChoices })
    }
    await save({ alcohol: 'noOrRarely' }, { alcohol: 'noOrRarely' })
    await second.sync.syncNow()
    await first.sync.syncNow()
    expect((await first.store.load()).answers).toMatchObject({ alcohol: 'noOrRarely', mainFocus: 'sleep' })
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
